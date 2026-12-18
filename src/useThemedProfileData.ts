import { useEffect, useMemo, useState } from "react";
import { ResolvedHandle } from "@/fabricResolver";
import { lookupRecord, recordLink, paymentUri } from "@/recordRegistry";
import { buildPaySheet, isPaymentKey, type PaySheet } from "@/payment";
import { coinGlyph } from "@/coinGlyphs";
import { isProvableKey, verifyRecordClaim, type ProofResult } from "@/crossVerify";
import { proofLinkFor } from "@/ui/handleProfileNative";
import { GLYPHS, type GlyphShape } from "@/recordGlyphs";

// Derive a subtle two-stop gradient from a solid colour (mirrors RecordGlyph).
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

// Builds the native ThemedProfileView `profile` payload (see THEMED_PROFILE_SPEC)
// from a resolved handle, and runs the same live cross-verify as the RN view so
// seals stream in. All data/logic stays here in JS; the native side only renders.
// Returns the serialisable `profile` plus an action resolver (id → urls) so the
// native onAction({type,id}) can be turned into open/proof/pay behaviour.

// `fg` is the logo colour inside the squircle (default white). Icon tinting sets
// the chip gradient to the ink colour and `fg` to the page colour.
export type ThemedGlyph = { gradient: [string, string]; shape: GlyphShape | null; fg?: string };
export type ThemedRow = { id: string; kind: string; label: string; value: string; verified: boolean; glyph: ThemedGlyph };
export type ThemedDetail = { label: string; value: string };
export type ThemedProfile = {
  handle: string;
  local: string;
  sovereign: boolean;
  // Mirrors the default native profile's trust line: the on-device badge + copy.
  verifiedOwn: boolean;
  trustText: string;
  note?: string;
  // The pay sheet (PAY-BUTTON.md): the "Pay <name>" button + its rows. Absent when
  // the keyname has no payment record.
  pay?: PaySheet;
  verified: ThemedRow[];
  other: ThemedRow[];
  details: ThemedDetail[];
};

// Icon tinting (TintTokens.tintIcons): recolour the link squircles to a vivid take on
// the theme hue (`iconChip`) with a white logo (`iconFg`) instead of their brand
// colours. Applied at the render layer (each platform calls this after building the
// profile) so the brand data stays intact when the option is off. The Pay-sheet coins
// keep their brand colours.
export function applyIconTint(
  profile: ThemedProfile,
  tokens: { tintIcons: boolean; iconChip: string; iconFg: string },
): ThemedProfile {
  if (!tokens.tintIcons) return profile;
  const chip: [string, string] = [tokens.iconChip, tokens.iconChip];
  const ink = (rows: ThemedRow[]): ThemedRow[] =>
    rows.map((r) => ({ ...r, glyph: { gradient: chip, shape: r.glyph.shape, fg: tokens.iconFg } }));
  return { ...profile, verified: ink(profile.verified), other: ink(profile.other) };
}

function pubkeyFromZone(zone: ResolvedHandle["zone"]): string | null {
  const spk = zone.script_pubkey;
  if (typeof spk !== "string") return null;
  const m = /^5120([0-9a-fA-F]{64})$/.exec(spk);
  return m ? m[1] : spk;
}
const shortMid = (v: string) => (v.length > 20 ? `${v.slice(0, 8)}…${v.slice(-8)}` : v);

type Built = {
  rows: { id: string; kind: string; label: string; value: string; values: string[]; openUrl: string | null; proofUrl: string | null; provable: boolean; glyph: ThemedGlyph }[];
  note: string | null;
  payUri: string | null;
};

export function useThemedProfileData(result: ResolvedHandle): {
  profile: ThemedProfile;
  openUrlFor: (id: string) => string | null;
  proofUrlFor: (id: string) => string | null;
  copyValueFor: (id: string) => string | null;
  payUri: string | null;
} {
  const built = useMemo<Built>(() => {
    const rows: Built["rows"] = [];
    let note: string | null = null;
    let i = 0;
    for (const rec of result.zone.records ?? []) {
      if (typeof rec.key !== "string") continue;
      const values = (rec.value ?? []).map(String).filter(Boolean);
      if (!values.length) continue;
      if ((rec.key === "note" || rec.key === "notes") && !note) {
        note = values[0];
        continue;
      }
      if (rec.type !== "addr" && rec.type !== "txt") continue;
      if (rec.type === "txt" && rec.key === "theme") continue;
      const { def, known } = lookupRecord(rec.type, rec.key);
      const openUrl = def.action === "open" && known ? recordLink(def, values[0]) : null;
      const provable = isProvableKey(rec.key);
      const gradient: [string, string] = def.gradient
        ? [def.gradient[0], def.gradient[1]]
        : [shade(def.color, -0.12), shade(def.color, 0.16)];
      // Payment coins get their real brand logo (fill paths); others keep the
      // ported GLYPHS shape (null → native falls back to an SF Symbol).
      const coin = coinGlyph(rec.key);
      const shape: GlyphShape | null = coin
        ? { mode: "fill", d: coin.d }
        : GLYPHS[rec.key] ?? null;
      rows.push({
        id: `${rec.key}:${i++}`,
        kind: rec.key,
        label: def.label,
        value: values[0],
        values,
        openUrl,
        proofUrl: provable ? proofLinkFor(rec.key, values) : null,
        provable,
        glyph: { gradient, shape },
      });
    }
    const payUri = paymentUri(
      (result.zone.records ?? [])
        .filter((r) => r.type === "addr" && typeof r.key === "string")
        .map((r) => ({ rtype: "addr", key: r.key as string, value: (r.value ?? []).map(String)[0] ?? "" })),
    );
    return { rows, note, payUri };
  }, [result]);

  const [verify, setVerify] = useState<Record<string, ProofResult>>({});
  // Key the verification on the provable rows' CONTENT, not `built`/`result`
  // identity — so a theme edit (which makes a new result but the same records)
  // doesn't re-run verification and flash the rows through "unverified".
  const provableSig = built.rows
    .filter((r) => r.provable)
    .map((r) => `${r.id}|${r.kind}|${r.values.join(",")}`)
    .join(";");
  useEffect(() => {
    let active = true;
    setVerify({});
    for (const row of built.rows) {
      if (!row.provable) continue;
      // Pass the FULL values array (not just the first) so the proof reference
      // (e.g. the tweet / gist id in the 2nd value) reaches the verifier.
      verifyRecordClaim(row.kind, row.values, result.handle)
        .then((res) => active && setVerify((prev) => ({ ...prev, [row.id]: res })))
        .catch(() => {});
    }
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [provableSig, result.handle]);

  const handle = result.handle;
  const local = handle.split("@")[0].replace(/^@/, "");
  // Rows to render: every "open" link, PLUS copy-type records that aren't
  // payments (age/pgp/ssh/did, liquid, unknown keys). Payment records are left
  // out — they live behind the Pay button. (Previously only `openUrl` rows
  // showed, which silently dropped every key record.) A row with no openUrl is
  // copied on tap (see ThemedProfileView onAction).
  const links = built.rows.filter((r) => r.openUrl || !isPaymentKey(r.kind));
  const toRow = (r: Built["rows"][number]): ThemedRow => ({
    id: r.id,
    kind: r.kind,
    label: r.label,
    value: r.value,
    verified: verify[r.id]?.status === "verified",
    glyph: r.glyph,
  });

  // Trust line — identical copy to the default native profile.
  const verifiedOwn = result.badge === "orange";
  const trustText = verifiedOwn
    ? "Verified on-device with your trust anchor"
    : result.badge === "unverified"
      ? "Not verified against any anchor"
      : "Verified with fallback trust sources";

  const details: ThemedDetail[] = [];
  const pk = pubkeyFromZone(result.zone);
  if (pk) details.push({ label: "Public key", value: shortMid(pk) });
  const numId = typeof result.zone.num_id === "string" ? result.zone.num_id : undefined;
  if (numId) details.push({ label: "Numeric ID", value: shortMid(numId) });
  const alias = typeof result.zone.alias === "string" ? result.zone.alias : undefined;
  if (alias) details.push({ label: "Alias", value: alias });

  // The pay sheet from every addr payment record (first value per record).
  const payAddrs = (result.zone.records ?? [])
    .filter((r) => r.type === "addr" && typeof r.key === "string")
    .map((r) => ({ key: lookupRecord("addr", r.key as string).def.key, value: String((r.value ?? [])[0] ?? "") }))
    .filter((r) => r.value);
  const bareSheet = buildPaySheet(local, payAddrs);
  // Attach each coin's brand glyph so the native SwiftUI sheet (which can't read
  // the JS glyph table) can draw it from the serialized model.
  const paySheet: PaySheet | null = bareSheet
    ? {
        ...bareSheet,
        rows: bareSheet.rows.map((r) => ({
          ...r,
          icon: coinGlyph(r.iconKey),
          methods: r.methods.map((m) => ({ ...m, icon: coinGlyph(m.iconKey) })),
        })),
      }
    : null;

  const profile: ThemedProfile = {
    handle,
    local,
    sovereign: result.zone.sovereignty === "sovereign",
    verifiedOwn,
    trustText,
    note: built.note ?? undefined,
    pay: paySheet ?? undefined,
    verified: links.filter((r) => verify[r.id]?.status === "verified").map(toRow),
    other: links.filter((r) => verify[r.id]?.status !== "verified").map(toRow),
    details,
  };

  const byId = (id: string) => built.rows.find((r) => r.id === id) ?? null;
  return {
    profile,
    openUrlFor: (id) => byId(id)?.openUrl ?? null,
    proofUrlFor: (id) => byId(id)?.proofUrl ?? byId(id)?.openUrl ?? null,
    // The raw value to copy when a row has no openUrl (key/copy-type records).
    copyValueFor: (id) => byId(id)?.value ?? null,
    payUri: built.payUri,
  };
}
