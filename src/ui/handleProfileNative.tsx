import React, { useCallback, useEffect, useId, useMemo, useState } from "react";
import { WEB_TOP_INSET } from "@/ui/webInset";
import { Linking, View, StyleSheet } from "react-native";
import Svg, { Defs, LinearGradient, Stop, Rect, Path } from "react-native-svg";
import { coinGlyph } from "@/coinGlyphs";
import * as Clipboard from "expo-clipboard";
import {
  Host,
  Column,
  Row,
  Spacer,
  RNHostView,
  Button,
} from "@expo/ui";
import { FieldGroup } from "@/ui/fieldGroup";
import { Text } from "@/ui/text";
import { ListItem } from "@/ui/listItem";
import { Icon } from "@/ui/icon";
import type { SFSymbol } from "sf-symbols-typescript";
import { useRouter } from "expo-router";
import { useTheme, boundedHost, type Colors } from "@/theme";
import { Avatar } from "@/ui/Avatar";
import { NativeEmpty } from "@/ui/nativeEmpty";
import { ResolvedHandle } from "@/fabricResolver";
import { lookupRecord, paymentUri, recordLink, RecordDef } from "@/recordRegistry";
import { refreshable } from "@/ui/rowModifiers";
import { validateTint, resolveTint } from "@/profileTint";
import { appDefaultTokens } from "@/appDefaultTokens";
import { ThemedProfileView } from "@/ThemedProfileView";
import { isProvableKey, provePlatform, verifyRecordClaim, wellKnownUrl, type ProofResult } from "@/crossVerify";

// The URL to "view the proof" for a provable social record — its account's
// profile (where the back-link lives), or the specific verification tweet when
// the stored proof is a tweet ref. Lets a viewer check the proof themselves.
export function proofLinkFor(key: string, values: string[]): string | null {
  const p = provePlatform(key);
  if (!p || !values.length) return null;
  // Website → the /.well-known/spaces.txt proof file (where the back-link
  // lives), matching the web's canonical proofUrl.
  if (key === "website") return wellKnownUrl(values[0]);
  const account = p.normalizeAccount(values[0]);
  const base = p.profileUrl(account);
  for (const ref of values.slice(1)) {
    const tw = /^tweet:(\d+)$/.exec(ref);
    if (tw && key === "x") return `${base}/status/${tw[1]}`;
  }
  return base;
}

// A verified-account row, built on the iOS "accessory" pattern (the ⓘ button in
// the Wi-Fi list): tapping the row Visits the account, tapping the trailing seal
// opens its proof. The seal stays small but its tap zone is the full row height
// and ~60pt wide from the right edge (padding on a borderless Button, which also
// gives the scoped press-dim on just that end). Orange seal = the verified mark.
function VerifiedRow({
  row,
  colors,
  onVisit,
  onProof,
}: {
  row: { id: string; label: string; def: RecordDef; color: string; primary: string };
  colors: Colors;
  onVisit: () => void;
  onProof: () => void;
}) {
  return (
    <ListItem
      leading={<RecordGlyph def={row.def} size={28} color={row.color} />}
      trailing={
        <Row alignment="center" spacing={0}>
          <Text textStyle={{ color: colors.textSecondary }}>{shorten(row.primary)}</Text>
          <Button
            variant="text"
            onPress={onProof}
            style={{ paddingLeft: 22, paddingRight: 6, paddingVertical: 12 }}
          >
            <Icon name="checkmark.seal.fill" size={18} color={colors.accent} />
          </Button>
        </Row>
      }
      onPress={onVisit}
    >
      <Text>{row.label}</Text>
    </ListItem>
  );
}

// The handle view rendered with @expo/ui's cross-platform native widgets
// (FieldGroup / ListItem / Icon). Renders real SwiftUI on iOS, Compose on
// Android, DOM on web — one codebase. The gradient avatar is our own RN
// component embedded via RNHostView (shows native + custom RN mixing in one
// view). Mirrors the RN ResolvedProfile (src/ui/handleProfile) feature-for-
// feature: profile, trust caption, Pay, records (tap = copy / open), details.

// SF Symbol per record key — native Icon needs a symbol name, not our RN glyph.
const SF: Record<string, SFSymbol> = {
  btc: "bitcoinsign.circle.fill",
  sp: "eye.slash.fill",
  ln: "bolt.fill",
  liquid: "drop.fill",
  ark: "cube.fill",
  nostr: "at",
  pgp: "key.fill",
  ssh: "terminal.fill",
  age: "lock.fill",
  did: "key.fill",
  website: "globe",
  note: "note.text",
  tor: "globe",
  hyper: "number",
  bep44: "number",
  email: "envelope.fill",
};
export const sfFor = (key: string): SFSymbol => SF[key] ?? "doc.text";

// The record glyph, iOS-Settings style (img_27): a WHITE glyph centered in a
// filled rounded-square tinted with the record's color — not a bare tinted
// glyph. Uses the registry's own SVG icon (rendered white) so it's identical
// cross-platform; `size` is the square's edge. One helper so every record-icon
// site (picker, editor, profile, sign-request) stays in sync.

// Shift a #RRGGBB colour toward white (amt > 0) or black (amt < 0) by |amt|
// fraction — used to derive a subtle two-stop gradient from a solid brand colour.
function shade(hex: string, amt: number): string {
  const m = hex.replace("#", "");
  if (m.length < 6) return hex;
  const target = amt < 0 ? 0 : 255;
  const p = Math.min(1, Math.abs(amt));
  const ch = (i: number) => {
    const c = parseInt(m.slice(i, i + 2), 16);
    return Math.round(c + (target - c) * p)
      .toString(16)
      .padStart(2, "0");
  };
  return `#${ch(0)}${ch(2)}${ch(4)}`;
}

export function RecordGlyph({
  def,
  size,
  color,
  ink,
}: {
  def: RecordDef;
  size: number;
  color?: string;
  // Icon tinting: a monochrome chip (chip fill + logo colour) that replaces the
  // brand colour/gradient. See useThemedProfileData.applyIconTint.
  ink?: { chip: string; fg: string };
}) {
  const Glyph = def.Icon;
  // Payment coins render their real brand logo (white) over the gradient; every
  // other record keeps its lucide glyph.
  const coin = coinGlyph(def.key);
  // Sanitise the React id — useId() contains ":" which is invalid in an SVG id.
  const gid = `g${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  // Every glyph gets a gradient for a consistent, iOS-icon-like sheen. Brand
  // gradients (e.g. Instagram) win; otherwise derive a subtle darker→lighter
  // ramp from the solid colour (bottom-left → top-right). Ink tinting overrides
  // both with a flat ink chip + a page-coloured logo.
  const base = color ?? def.color;
  const stops = ink ? [ink.chip, ink.chip] : def.gradient ?? [shade(base, -0.12), shade(base, 0.16)];
  const logo = ink ? ink.fg : "#FFFFFF";
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: Math.round(size * 0.28),
        borderCurve: "continuous",
        overflow: "hidden",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Svg pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id={gid} x1="0" y1="1" x2="1" y2="0">
            {stops.map((c, i) => (
              <Stop
                key={i}
                offset={stops.length > 1 ? i / (stops.length - 1) : 0}
                stopColor={c}
              />
            ))}
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${gid})`} />
      </Svg>
      {coin ? (
        <Svg
          pointerEvents="none"
          width={Math.round(size * 0.62)}
          height={Math.round(size * 0.62)}
          viewBox={`0 0 ${coin.vb} ${coin.vb}`}
        >
          {coin.d.map((d, i) => (
            <Path key={i} d={d} fill={logo} fillRule="evenodd" />
          ))}
        </Svg>
      ) : (
        <Glyph size={Math.round(size * 0.62)} color={logo} />
      )}
    </View>
  );
}

export function shorten(v: string): string {
  return v.length <= 22 ? v : `${v.slice(0, 9)}…${v.slice(-7)}`;
}

// Count of renderable records (addr/txt with non-empty values) — for the Recents
// snapshot / any caller that needs the number without rendering.
export function recordCountOf(result: ResolvedHandle): number {
  let n = 0;
  for (const rec of result.zone.records ?? []) {
    if (rec.type !== "addr" && rec.type !== "txt") continue;
    if (typeof rec.key !== "string") continue;
    if (rec.type === "txt" && rec.key === "theme") continue;
    if ((rec.value ?? []).map(String).filter(Boolean).length === 0) continue;
    n++;
  }
  return n;
}
function pubkeyFromZone(zone: ResolvedHandle["zone"]): string | null {
  const spk = zone.script_pubkey;
  if (typeof spk !== "string") return null;
  const m = /^5120([0-9a-fA-F]{64})$/.exec(spk);
  return m ? m[1] : spk;
}

export function ResolvedProfileNative({
  result,
  onRefresh,
  immersive = false,
  onBack,
  hideBack = false,
  hideHeader = false,
}: {
  result: ResolvedHandle;
  onRefresh?: () => Promise<void>;
  // Forwarded to a themed profile: render it full-screen (no native header / tab
  // bar, custom back button). Only safe where there's nothing in the header to
  // lose — e.g. the Preview — never the owned management view.
  immersive?: boolean;
  // The themed page's custom back action (defaults to a stack pop).
  onBack?: () => void;
  // Suppress the immersive back button so the caller can overlay its own chrome
  // (the theme editor's X / ✓).
  hideBack?: boolean;
  // Hide the header avatar + name while the resolve loader lands on top of them.
  hideHeader?: boolean;
}) {
  const { scheme, colors } = useTheme();
  const router = useRouter();
  const [copied, setCopied] = useState<string | null>(null);
  // A resolve that couldn't be verified against ANY anchor is a security
  // warning, not a normal state — never a seal. Hide the records behind an
  // SSL-style interstitial until the user explicitly chooses to proceed.
  const unverified = result.badge === "unverified";
  const [revealed, setRevealed] = useState(false);
  // Cross-verify seals: each provable social record's live proof check, keyed by
  // row id. Filled in asynchronously after resolve (live third-party fetches).
  const [verify, setVerify] = useState<Record<string, ProofResult>>({});

  const copy = useCallback((id: string, text: string) => {
    Clipboard.setStringAsync(text);
    setCopied(id);
    setTimeout(() => setCopied((c) => (c === id ? null : c)), 1400);
  }, []);
  const openUri = useCallback(
    (uri: string, fallback: string, id: string) =>
      Linking.openURL(uri).catch(() => copy(id, fallback)),
    [copy],
  );

  const rows = useMemo(() => {
    const out: {
      id: string;
      recKey: string;
      label: string;
      def: RecordDef;
      color: string;
      primary: string;
      values: string[];
      known: boolean;
      openUrl: string | null;
      provable: boolean;
      proofUrl: string | null;
    }[] = [];
    let i = 0;
    for (const rec of result.zone.records ?? []) {
      if (rec.type !== "addr" && rec.type !== "txt") continue;
      if (typeof rec.key !== "string") continue;
      // The profile theme (txt:theme) is config, not a displayable record.
      if (rec.type === "txt" && rec.key === "theme") continue;
      const values = (rec.value ?? []).map(String).filter(Boolean);
      if (!values.length) continue;
      const { def, known } = lookupRecord(rec.type, rec.key);
      // Build the openable URL for "open" records (socials → profile URL,
      // website/tor → the URL itself); null falls back to copy.
      const openUrl =
        def.action === "open" && known ? recordLink(def, values[0]) : null;
      const provable = isProvableKey(rec.key);
      out.push({
        id: `${rec.key}:${i++}`,
        recKey: rec.key,
        label: def.label,
        def,
        color: def.color,
        primary: values[0],
        values,
        known,
        openUrl,
        provable,
        proofUrl: provable ? proofLinkFor(rec.key, values) : null,
      });
    }
    return out;
  }, [result]);

  // Run cross-verify on each provable social record and surface a seal. Each is
  // an independent live check; results stream in as they resolve. Reset on a new
  // handle so stale seals never carry over.
  useEffect(() => {
    let active = true;
    setVerify({});
    for (const row of rows) {
      if (!row.provable) continue;
      verifyRecordClaim(row.recKey, row.values, result.handle)
        .then((res) => {
          if (active) setVerify((prev) => ({ ...prev, [row.id]: res }));
        })
        .catch(() => {});
    }
    return () => {
      active = false;
    };
  }, [rows, result.handle]);

  const payUri = useMemo(
    () =>
      paymentUri(
        // reuse the registry via a light re-map
        (result.zone.records ?? [])
          .filter((r) => r.type === "addr" && typeof r.key === "string")
          .map((r) => ({
            rtype: "addr",
            key: r.key as string,
            value: (r.value ?? []).map(String)[0] ?? "",
          })),
      ),
    [result],
  );
  const payCopy = rows.find((r) => r.color === "#E08A2E")?.primary ?? "";

  const details = useMemo(() => {
    const d: { label: string; value: string; display: string }[] = [];
    const pk = pubkeyFromZone(result.zone);
    if (pk)
      d.push({
        label: "Public key",
        value: pk,
        display: pk.length > 20 ? `${pk.slice(0, 8)}…${pk.slice(-8)}` : pk,
      });
    const numId = typeof result.zone.num_id === "string" ? result.zone.num_id : undefined;
    if (numId)
      d.push({
        label: "Numeric ID",
        value: numId,
        display: numId.length > 18 ? `${numId.slice(0, 8)}…${numId.slice(-6)}` : numId,
      });
    const alias = typeof result.zone.alias === "string" ? result.zone.alias : undefined;
    if (alias) d.push({ label: "Alias", value: alias, display: alias });
    return d;
  }, [result]);

  const sovereign = result.zone.sovereignty === "sovereign";
  // Verified against the user's OWN pinned anchor — the strongest trust state, so
  // it gets a distinct green device-check glyph + brighter text than the fallback.
  const verifiedOwn = result.badge === "orange";
  const trustText =
    verifiedOwn
      ? "Verified on-device with your trust anchor"
      : result.badge === "unverified"
        ? "Not verified against any anchor"
        : "Verified with fallback trust sources";

  // The profile (avatar + name + status + trust) lives in a SECTION HEADER, so
  // it sits on the plain grouped background (centered, full-width) like the
  // iMessage/Contacts header — not inside a card. It's attached to whichever
  // section renders first.
  const profileHeader = (
    <FieldGroup.SectionHeader>
      {/* Spacers force the column to the horizontal center — a section header
          left-aligns and the column shrink-wraps, so alignment alone won't. */}
      <Row alignment="center">
        <Spacer flexible />
        <Column alignment="center" spacing={8} style={{ paddingTop: 10, paddingBottom: 14 }}>
          <RNHostView matchContents style={{ width: 76, height: 76 }}>
            <Avatar handle={result.handle} size={76} />
          </RNHostView>
          <Text textStyle={{ fontSize: 22, fontWeight: "700", color: colors.text }}>
            {result.handle}
          </Text>
          {/* Only the noteworthy states get a status line: the Sovereign seal and
              the Unverified warning. A plain "Registered" (clock) is noise on a
              resolved handle — the trust caption below already covers it. */}
          {unverified || sovereign ? (
            <Row alignment="center" spacing={5}>
              <Icon
                name={unverified ? "exclamationmark.triangle.fill" : "checkmark.seal.fill"}
                size={14}
                color={unverified ? colors.dangerText : colors.statusGreenFg}
              />
              <Text
                textStyle={{
                  fontSize: 13,
                  color: unverified ? colors.dangerText : colors.statusGreenFg,
                }}
              >
                {unverified ? "Unverified" : "Sovereign"}
              </Text>
            </Row>
          ) : null}
          <Row alignment="center" spacing={6}>
            <Icon
              name={
                unverified
                  ? "xmark.shield.fill"
                  : verifiedOwn
                    ? "iphone.badge.checkmark"
                    : "checkmark.shield"
              }
              size={13}
              color={
                unverified
                  ? colors.dangerText
                  : verifiedOwn
                    ? colors.statusGreenFg
                    : colors.textSecondary
              }
            />
            <Text
              textStyle={{
                fontSize: 12,
                color: unverified
                  ? colors.dangerText
                  : verifiedOwn
                    ? colors.text
                    : colors.textSecondary,
              }}
            >
              {trustText}
            </Text>
          </Row>
        </Column>
        <Spacer flexible />
      </Row>
    </FieldGroup.SectionHeader>
  );

  // Verified socials move into their own "Verified accounts" section (like the
  // web); everything else stays in Records. Verification streams in async, so a
  // row hops up to Verified as its check lands.
  const verifiedRows = rows.filter((r) => verify[r.id]?.status === "verified");
  const otherRows = rows.filter((r) => verify[r.id]?.status !== "verified");

  const renderRow = (row: (typeof rows)[number]) => {
    const tapUrl = row.openUrl;
    return (
      <ListItem
        key={row.id}
        leading={<RecordGlyph def={row.def} size={28} color={row.color} />}
        trailing={
          <Row alignment="center" spacing={5}>
            <Text textStyle={{ color: colors.textSecondary }}>
              {copied === row.id ? "Copied ✓" : shorten(row.primary)}
            </Text>
            {tapUrl ? (
              <Icon name="arrow.up.right" size={13} color={colors.chevron} />
            ) : null}
          </Row>
        }
        onPress={() =>
          tapUrl ? openUri(tapUrl, row.primary, row.id) : copy(row.id, row.primary)
        }
      >
        <Text>{row.label}</Text>
      </ListItem>
    );
  };

  // The handle's profile tint, from its `txt:theme` record — a hue + strength
  // (profileTint). Old six-theme records resolve to Default. Light/dark follows
  // the system, so re-resolve when the scheme flips. isDefault = strength off.
  const dark = scheme === "dark";
  const tokens = useMemo(() => {
    const rec = (result.zone.records ?? []).find(
      (r) => r.type === "txt" && r.key === "theme",
    );
    const raw = rec ? (rec.value ?? []).map(String)[0] : null;
    let parsed: unknown = null;
    if (raw) {
      try {
        parsed = JSON.parse(raw);
      } catch {
        parsed = null;
      }
    }
    return resolveTint(validateTint(parsed), result.handle, dark);
  }, [result, dark]);

  // Which section renders first (gets the profile header).
  const first = payUri
    ? "pay"
    : verifiedRows.length > 0
      ? "verified"
      : otherRows.length > 0
        ? "records"
        : "details";

  // Protective interstitial — records stay hidden until "Show anyway". The safe
  // path (Trust settings) is the prominent button; proceeding is the muted one.
  if (unverified && !revealed) {
    return (
      <NativeEmpty
        sf="exclamationmark.shield.fill"
        iconColor={colors.dangerText}
        title={result.handle}
        message="No configured anchor could verify this response — records may be forged."
        primary={{ label: "Trust settings", onPress: () => router.push("/(main)/trust") }}
        secondary={{ label: "Show anyway", onPress: () => setRevealed(true) }}
      />
    );
  }

  // One native renderer for everything (past the unverified gate above, so a
  // spoofed resolve can never present a custom skin). The default profile is just
  // the same view in the app's default colours — no separate implementation.
  // Default page keeps the neutral tokens, but the hue-based icon colours (which
  // appDefaultTokens can't know) are merged in so ink icons work on Default too.
  const renderTokens = tokens.isDefault
    ? { ...appDefaultTokens(colors, dark, tokens.tintIcons), iconChip: tokens.iconChip, iconFg: tokens.iconFg }
    : tokens;
  return <ThemedProfileView result={result} tokens={renderTokens} immersive={immersive} onBack={onBack} hideBack={hideBack} hideHeader={hideHeader} />;

}
