import React, { useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  Pressable,
  StyleSheet,
  Linking,
  Platform,
  LayoutAnimation,
  UIManager,
  useWindowDimensions,
} from "react-native";
import Svg, { Defs, RadialGradient, Stop, Rect, Path, SvgXml } from "react-native-svg";
import { keynameAvatarSvg } from "@/ui/keynameAvatar";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Stack, router } from "expo-router";
import { RecordGlyph, shorten, proofLinkFor } from "@/ui/handleProfileNative";
import { ResolvedHandle } from "@/fabricResolver";
import { lookupRecord, recordLink, RecordDef } from "@/recordRegistry";
import { isProvableKey, verifyRecordClaim, type ProofResult } from "@/crossVerify";
import * as Clipboard from "expo-clipboard";
import { buildPaySheet, isPaymentKey } from "@/payment";
import { PaySheetRN } from "@/ui/PaySheetRN";
import { setTabBarStyle, setTabBarHidden } from "@/tabBarStyle";
import { SEAL_ORANGE, SOVEREIGN_GREEN, type TintTokens } from "@/profileTint";

if (Platform.OS === "android" && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}
// Reflow used when a record's cross-verify lands and it moves into the
// "verified accounts" section — so the list glides instead of snapping.
const VERIFY_ANIM = LayoutAnimation.create(
  320,
  LayoutAnimation.Types.easeInEaseOut,
  LayoutAnimation.Properties.opacity,
);

// The public profile, rendered with plain RN views from the resolved tint tokens
// (profileTint). ONE layout — a centred column — recoloured by the tint, with an
// elliptical header wash. Default is the same layout with neutral tokens and a flat
// wash. (The six old themes are gone; see $HOME/nacho-themes-redesigned.html.)

function Seal({ size = 20, fill, tick = "#FFFFFF", outline }: { size?: number; fill: string; tick?: string; outline?: string | null }) {
  const os = outline ? { stroke: outline, strokeWidth: 1.4 } : {};
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Rect x="4.5" y="4.5" width="15" height="15" rx="4" fill={fill} {...os} />
      <Rect x="4.5" y="4.5" width="15" height="15" rx="4" fill={fill} transform="rotate(45 12 12)" {...os} />
      <Path d="M8.4 12.3l2.5 2.5 4.7-5.1" fill="none" stroke={tick} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}
function Bolt({ color, size = 17 }: { color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M13.5 2L5 13.5h5.5L9.5 22 19 10h-6z" fill={color} />
    </Svg>
  );
}

// A tint-aware translucent fill (the action-pill background / muted chevron): the
// token colour at low alpha, robust to hex or rgb() tokens.
function tintFill(color: string, a: number, dark: boolean): string {
  const hex = /^#?([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.exec(color.trim());
  if (hex) {
    let h = hex[1];
    if (h.length === 3) h = h.split("").map((c) => c + c).join("");
    const n = parseInt(h, 16);
    return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
  }
  const rgb = /^rgba?\(([^)]+)\)/.exec(color.trim());
  if (rgb) return `rgba(${rgb[1].split(",").slice(0, 3).map((s) => s.trim()).join(", ")}, ${a})`;
  return dark ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a})`;
}
function Chevron({ up, color }: { up: boolean; color: string }) {
  return (
    <Svg width={14} height={14} viewBox="0 0 24 24">
      <Path d={up ? "M6 15l6-6 6 6" : "M6 9l6 6 6-6"} fill="none" stroke={color} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}
function ArrowUpRight({ color, size = 15 }: { color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M7 17L17 7M8 7h9v9" fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

type Row = {
  id: string;
  recKey: string;
  def: RecordDef;
  label: string;
  primary: string;
  values: string[];
  openUrl: string | null;
  proofUrl: string | null;
  provable: boolean;
};

export function ThemedProfileNative({
  result,
  tokens: t,
  immersive = false,
  onBack,
  hideHeader = false,
}: {
  result: ResolvedHandle;
  tokens: TintTokens;
  // Full-screen page: hide the native header + tab bar and draw our own back
  // button. Only set where that's safe (the Preview / a resolved view).
  immersive?: boolean;
  // What the custom back button does. Defaults to popping the stack.
  onBack?: () => void;
  // Hide the header avatar + name (space kept) while the resolve loader lands its
  // identical seal on top; cleared the instant it lands.
  hideHeader?: boolean;
}) {
  const headerHide = hideHeader ? 0 : 1;
  const insets = useSafeAreaInsets();
  const { width: W } = useWindowDimensions();
  const handle = result.handle;
  const local = handle.split("@")[0].replace(/^@/, "");
  const sovereign = result.zone.sovereignty === "sovereign";

  useEffect(() => {
    if (immersive) {
      setTabBarHidden(true);
      return () => setTabBarHidden(false);
    }
    setTabBarStyle(t.dark ? "dark" : "light");
    return () => setTabBarStyle("unspecified");
  }, [immersive, t.dark]);

  const { rows, note } = useMemo(() => {
    const out: Row[] = [];
    let noteVal: string | null = null;
    let i = 0;
    for (const rec of result.zone.records ?? []) {
      if (typeof rec.key !== "string") continue;
      const values = (rec.value ?? []).map(String).filter(Boolean);
      if (!values.length) continue;
      if ((rec.key === "note" || rec.key === "notes") && !noteVal) {
        noteVal = values[0];
        continue;
      }
      if (rec.type !== "addr" && rec.type !== "txt") continue;
      if (rec.type === "txt" && rec.key === "theme") continue; // config, not a row
      const { def, known } = lookupRecord(rec.type, rec.key);
      const openUrl = def.action === "open" && known ? recordLink(def, values[0]) : null;
      const provable = isProvableKey(rec.key);
      out.push({
        id: `${rec.key}:${i++}`,
        recKey: rec.key,
        def,
        label: def.label,
        primary: values[0],
        values,
        openUrl,
        proofUrl: provable ? proofLinkFor(rec.key, values) : null,
        provable,
      });
    }
    return { rows: out, note: noteVal };
  }, [result]);

  // The full pay sheet — the Pay button opens it rather than launching a wallet.
  const paySheet = useMemo(
    () =>
      buildPaySheet(
        local,
        (result.zone.records ?? [])
          .filter((r) => r.type === "addr" && typeof r.key === "string")
          .map((r) => ({ key: lookupRecord("addr", r.key as string).def.key, value: String((r.value ?? [])[0] ?? "") }))
          .filter((r) => r.value),
      ),
    [result, local],
  );
  const [payOpen, setPayOpen] = useState(false);
  // The verified row currently expanded to its Visit page / View proof actions.
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const [verify, setVerify] = useState<Record<string, ProofResult>>({});
  useEffect(() => {
    let active = true;
    setVerify({});
    for (const row of rows) {
      if (!row.provable) continue;
      verifyRecordClaim(row.recKey, row.values, handle)
        .then((res) => {
          if (!active) return;
          LayoutAnimation.configureNext(VERIFY_ANIM);
          setVerify((prev) => ({ ...prev, [row.id]: res }));
        })
        .catch(() => {});
    }
    return () => {
      active = false;
    };
  }, [rows, handle]);

  const links = rows.filter((r) => r.openUrl || !isPaymentKey(r.recKey));
  const verified = links.filter((r) => verify[r.id]?.status === "verified");
  const others = links.filter((r) => verify[r.id]?.status !== "verified");
  const open = (url: string | null) => url && Linking.openURL(url).catch(() => {});
  const openOrCopy = (r: Row) =>
    r.openUrl ? open(r.openUrl) : Clipboard.setStringAsync(r.primary).catch(() => {});

  const topPad = immersive ? insets.top + 52 + 28 : 18;

  // Header + the area under the tab bar are the page colour so the native glass
  // blends instead of floating light over a tinted page.
  const screen = immersive ? (
    <Stack.Screen options={{ headerShown: false, contentStyle: { backgroundColor: t.page } }} />
  ) : (
    <Stack.Screen
      options={{
        headerTransparent: false,
        headerShadowVisible: false,
        headerStyle: { backgroundColor: t.page },
        headerTintColor: t.text,
        headerTitleStyle: { color: t.text },
        contentStyle: { backgroundColor: t.page },
      }}
    />
  );

  const backButton = immersive ? (
    <Pressable
      onPress={() => (onBack ? onBack() : router.back())}
      hitSlop={10}
      style={({ pressed }) => [
        styles.backBtn,
        { top: insets.top + 6, backgroundColor: t.dark ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.06)", opacity: pressed ? 0.6 : 1 },
      ]}
    >
      <Svg width={22} height={22} viewBox="0 0 24 24">
        <Path d="M15 18l-6-6 6-6" fill="none" stroke={t.text} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </Pressable>
  ) : null;

  const paySheetModal = paySheet ? (
    <PaySheetRN pay={paySheet} visible={payOpen} dark={t.dark} accent={SEAL_ORANGE} onClose={() => setPayOpen(false)} onOpenUrl={(url) => open(url)} />
  ) : null;

  // The header wash: radial-gradient(120% 375px at 50% -50px, wash, page), behind
  // the top of the content, scrolling with it. Flat (invisible) in Default.
  const WASH_H = 460;
  const wash = (
    <Svg pointerEvents="none" style={StyleSheet.absoluteFill} width={W} height={WASH_H}>
      <Defs>
        <RadialGradient id="wash" cx={W / 2} cy={-50} rx={1.2 * W} ry={375} gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor={t.wash} />
          <Stop offset="1" stopColor={t.page} />
        </RadialGradient>
      </Defs>
      <Rect x={0} y={0} width={W} height={WASH_H} fill="url(#wash)" />
    </Svg>
  );

  // A verified row expands on tap to its Visit page / View proof actions (parity
  // with the iOS native profile — the seal is tiny to hit); a plain link row just
  // opens/copies. The pills sit outside the row's Pressable, so a pill tap never
  // toggles the row (and never fights a nested Pressable on Android).
  const toggle = (r: Row) => {
    LayoutAnimation.configureNext(VERIFY_ANIM);
    setExpandedId((cur) => (cur === r.id ? null : r.id));
  };
  const pillBg = tintFill(t.text, 0.1, t.dark);
  const actionPill = (label: string, icon: React.ReactNode, onPress: () => void) => (
    <Pressable
      key={label}
      onPress={onPress}
      style={({ pressed }) => [styles.pill, { backgroundColor: pillBg, opacity: pressed ? 0.55 : 1 }]}
    >
      {icon}
      <Text style={{ fontSize: 14, fontWeight: "600", color: t.text }}>{label}</Text>
    </Pressable>
  );
  const row = (r: Row, isV: boolean) => {
    const expanded = isV && expandedId === r.id;
    return (
      <View key={r.id} style={[styles.card, { backgroundColor: t.row, borderColor: t.line }]}>
        <Pressable
          onPress={() => (isV ? toggle(r) : openOrCopy(r))}
          style={({ pressed }) => [styles.rowHead, { opacity: pressed ? 0.75 : 1 }]}
        >
          <RecordGlyph def={r.def} size={36} color={r.def.color} ink={t.tintIcons ? { chip: t.iconChip, fg: t.iconFg } : undefined} />
          <Text numberOfLines={1} style={{ fontSize: 17, fontWeight: "500", color: t.text }}>
            {r.label}
          </Text>
          <View style={styles.trailing}>
            <Text numberOfLines={1} style={{ fontSize: 15, color: t.secondary, maxWidth: 150 }}>
              {shorten(r.primary)}
            </Text>
            {isV ? <Seal size={20} fill={SEAL_ORANGE} /> : null}
            {isV ? <Chevron up={expanded} color={tintFill(t.text, 0.5, t.dark)} /> : null}
          </View>
        </Pressable>
        {expanded ? (
          <View style={styles.actions}>
            {r.openUrl ? actionPill("Visit page", <ArrowUpRight color={t.text} />, () => open(r.openUrl)) : null}
            {r.proofUrl ? actionPill("View proof", <Seal size={15} fill={t.text} tick={t.row} />, () => open(r.proofUrl)) : null}
          </View>
        ) : null}
      </View>
    );
  };
  const heading = (label: string) => (
    <Text style={[styles.stretch, { marginTop: 22, marginBottom: 12, textAlign: "center", fontSize: 13, fontWeight: "600", color: t.secondary }]}>
      {label}
    </Text>
  );

  return (
    <View style={{ flex: 1, backgroundColor: t.page }}>
      {screen}
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: topPad, paddingBottom: insets.bottom + 48 }]}>
        {wash}
        <View style={{ opacity: headerHide }}>
          <SvgXml xml={keynameAvatarSvg(handle, 84, "pfp" + local.replace(/[^a-z0-9]/gi, ""))} width={84} height={84} />
        </View>
        {/* Only the avatar is hidden during the loader's landing; the name reveals
            in place (matching web) rather than riding down with the avatar. */}
        <Text style={{ marginTop: 18, fontSize: 25, fontWeight: "700", color: t.text, textAlign: "center" }}>{handle}</Text>
        <View style={{ marginTop: 8, flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Seal size={18} fill={SOVEREIGN_GREEN} />
          <Text style={{ fontSize: 15, fontWeight: "500", color: t.text }}>{sovereign ? "Sovereign" : "Registered"}</Text>
        </View>
        {note ? <Text style={{ marginTop: 12, fontSize: 16, color: t.secondary, textAlign: "center", maxWidth: 340 }}>{note}</Text> : null}

        {paySheet ? (
          <Pressable
            onPress={() => setPayOpen(true)}
            style={({ pressed }) => [styles.pay, { backgroundColor: t.payBg, opacity: pressed ? 0.85 : 1 }]}
          >
            <Bolt color={t.payText} size={19} />
            <Text style={{ fontSize: 18, fontWeight: "600", color: t.payText }}>Pay {local}</Text>
          </Pressable>
        ) : null}

        {verified.length ? (
          <View style={[styles.stretch, { gap: 8 }]}>
            {heading("Verified accounts")}
            {verified.map((r) => row(r, true))}
          </View>
        ) : null}
        {others.length ? (
          <View style={[styles.stretch, { gap: 8 }]}>
            {heading(verified.length ? "Other links" : "Links")}
            {others.map((r) => row(r, false))}
          </View>
        ) : null}

        <Text style={{ marginTop: 30, fontSize: 13, color: t.secondary }}>nacho.io/{handle}</Text>
      </ScrollView>
      {backButton}
      {paySheetModal}
    </View>
  );
}

const styles = StyleSheet.create({
  stretch: { alignSelf: "stretch" },
  content: { alignItems: "center", paddingHorizontal: 18 },
  card: {
    borderRadius: 14,
    borderWidth: 1,
    overflow: "hidden",
  },
  rowHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  trailing: {
    marginLeft: "auto",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexShrink: 1,
  },
  actions: {
    flexDirection: "row",
    gap: 10,
    paddingHorizontal: 16,
    paddingBottom: 14,
    paddingTop: 2,
  },
  pill: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    borderRadius: 999,
  },
  pay: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    alignSelf: "stretch",
    marginTop: 22,
    paddingVertical: 16,
    borderRadius: 14,
  },
  backBtn: { position: "absolute", left: 14, width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center", overflow: "hidden" },
});
