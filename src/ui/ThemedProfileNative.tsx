import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  Pressable,
  StyleSheet,
  Linking,
  Platform,
  Animated,
  LayoutAnimation,
  UIManager,
  type LayoutChangeEvent,
} from "react-native";
import Svg, {
  Defs,
  LinearGradient,
  RadialGradient,
  Pattern,
  Stop,
  Rect,
  Path,
} from "react-native-svg";
import { SvgXml } from "react-native-svg";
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
import type { Tokens, FontName } from "@/profileTheme";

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

// The themed public profile, rendered with plain RN views from the resolved
// theme Tokens — the counterpart to the web ThemedProfile. Three families:
//   • terminal — left-aligned, `>` prompt + blinking cursor, wobbling outline
//     rows, a solid Pay bar, `##` / `[ sovereign ]` / `//` chrome.
//   • amber    — a framed phosphor screen: bracket rules, avatar beside the
//     name, uppercase headings with a rule + [count], clipped outline rows.
//   • card     — centred column (pop + any custom nacho-based theme).
// The web uses SVG turbulence filters for the terminal wobble; RN's SVG engine
// has no feTurbulence, so WobbleBorder approximates it with four hand-drawn
// squiggle frames swapped on the same cadence.

// ── helpers ───────────────────────────────────────────────────────────────
function fontFamilyOf(name: FontName): string | undefined {
  switch (name) {
    case "serif":
      return Platform.select({ ios: "Georgia", android: "serif", default: undefined });
    case "mono":
      return Platform.select({ ios: "Menlo", android: "monospace", default: undefined });
    default:
      return undefined; // inter / lexend → system sans for now
  }
}

function rgba(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}
function lighten(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  const m = (x: number) => Math.round(x + (255 - x) * a);
  return `#${((m((n >> 16) & 255) << 16) | (m((n >> 8) & 255) << 8) | m(n & 255)).toString(16).padStart(6, "0")}`;
}

function shadowStyle(kind: "none" | "soft" | "hard", color: string | null) {
  if (kind === "hard" && color)
    return { shadowColor: color, shadowOffset: { width: 0, height: 5 }, shadowRadius: 0, shadowOpacity: 1, elevation: 6 } as const;
  if (kind === "soft")
    return { shadowColor: "#000000", shadowOffset: { width: 0, height: 8 }, shadowRadius: 12, shadowOpacity: 0.14, elevation: 4 } as const;
  return {} as const;
}

// ── small SVG pieces ────────────────────────────────────────────────────────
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

// Themed avatar: the deterministic keyname seal (avatar-v1), with the theme's
// ring / outline / glow kept as a frame. The seal shape itself is always used —
// the theme's picture shape (circle/rounded/square) no longer clips it, so the
// avatar reads the same here as on the default profile and the web (see
// keynameAvatar.ts / SPEC). `radius`/`color` are kept for call-site compatibility.
function ThemedAvatar({
  handle,
  size,
  ring,
  outline,
  glow,
}: {
  handle: string;
  size: number;
  radius: number | "50%";
  ring: boolean;
  outline: string | null;
  glow: string | null;
  color?: string;
}) {
  const prefix = "kn" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const ringW = ring ? 5 : outline ? 1.5 : 0;
  const inner = size - ringW * 2;
  const xml = useMemo(() => keynameAvatarSvg(handle, inner, prefix), [handle, inner, prefix]);
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        borderWidth: ringW,
        borderColor: ring ? "#FFFFFF" : outline ?? "transparent",
        alignItems: "center",
        justifyContent: "center",
        ...(glow ? { shadowColor: glow, shadowOffset: { width: 0, height: 0 }, shadowRadius: 12, shadowOpacity: 0.5, elevation: 8 } : {}),
      }}
    >
      <SvgXml xml={xml} width={inner} height={inner} />
    </View>
  );
}

// Scanlines overlay (repeating 1px line every 3px), tinted for dark/light.
function Scanlines({ tone }: { tone: "onDark" | "onLight" }) {
  const c = tone === "onDark" ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.05)";
  return (
    <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
      <Defs>
        <Pattern id="scan" width="3" height="3" patternUnits="userSpaceOnUse">
          <Rect x="0" y="2" width="3" height="1" fill={c} />
        </Pattern>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill="url(#scan)" />
    </Svg>
  );
}

// A seeded squiggly rounded-rect outline, animated by swapping four frames at
// the web's cadence — the RN stand-in for the SVG-turbulence wobble.
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function squiggle(w: number, h: number, seed: number, amp = 1.6, step = 16): string {
  if (w < 4 || h < 4) return "";
  const rnd = mulberry32(seed);
  const pts: [number, number][] = [];
  const edge = (x0: number, y0: number, x1: number, y1: number) => {
    const len = Math.hypot(x1 - x0, y1 - y0);
    const n = Math.max(1, Math.round(len / step));
    for (let i = 0; i < n; i++) {
      const tt = i / n;
      pts.push([x0 + (x1 - x0) * tt + (rnd() - 0.5) * 2 * amp, y0 + (y1 - y0) * tt + (rnd() - 0.5) * 2 * amp]);
    }
  };
  const m = 1.5;
  edge(m, m, w - m, m);
  edge(w - m, m, w - m, h - m);
  edge(w - m, h - m, m, h - m);
  edge(m, h - m, m, m);
  return pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" ") + " Z";
}
function WobbleBorder({ color, radius }: { color: string; radius: number }) {
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [frame, setFrame] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setFrame((f) => (f + 1) % 4), 120);
    return () => clearInterval(id);
  }, []);
  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setSize((s) => (s && s.w === width && s.h === height ? s : { w: width, h: height }));
  };
  const paths = useMemo(
    () => (size ? [0, 1, 2, 3].map((i) => squiggle(size.w, size.h, 1000 + i * 97)) : []),
    [size],
  );
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: radius }]} onLayout={onLayout}>
      {size ? (
        <Svg width={size.w} height={size.h}>
          <Path d={paths[frame]} fill="none" stroke={color} strokeWidth={1.5} strokeLinejoin="round" />
        </Svg>
      ) : null}
    </View>
  );
}

// Blinking block cursor for the terminal handle line.
function Cursor({ color }: { color: string }) {
  const op = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(op, { toValue: 0, duration: 0, delay: 500, useNativeDriver: true }),
        Animated.timing(op, { toValue: 1, duration: 0, delay: 500, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [op]);
  return <Animated.Text style={{ color, opacity: op, fontWeight: "600" }}>█</Animated.Text>;
}

// ── row data ────────────────────────────────────────────────────────────────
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

// The verified seal as a tappable accessory (the Wi-Fi ⓘ pattern, matching the
// native view): the row opens the account, the seal opens the proof. A nested
// Pressable in RN captures its own tap, so the row's visit never fires for a
// seal tap; the wide padding + hitSlop give it a comfortable target and the
// press-dim is scoped to just the seal.
function SealButton({ onPress, children }: { onPress: () => void; children: React.ReactNode }) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={10}
      style={({ pressed }) => ({ paddingLeft: 16, paddingVertical: 10, opacity: pressed ? 0.45 : 1 })}
    >
      {children}
    </Pressable>
  );
}

export function ThemedProfileNative({
  result,
  tokens: t,
  immersive = false,
  onBack,
  hideHeader = false,
}: {
  result: ResolvedHandle;
  tokens: Tokens;
  // Full-screen themed page: hide the native header + tab bar and draw our own
  // back button, so the theme owns the whole screen. Only set where that's safe
  // (the Preview / a resolved view), never the owned management view.
  immersive?: boolean;
  // What the custom back button does. Defaults to popping the stack; the resolve
  // tab passes a handler that clears the result back to search instead.
  onBack?: () => void;
  // Hide the header avatar + name (space kept) while the resolve loader lands its
  // identical seal on top; cleared the instant it lands (no two avatars / names).
  hideHeader?: boolean;
}) {
  // Opacity for the header avatar + name across every theme family.
  const headerHide = hideHeader ? 0 : 1;
  const insets = useSafeAreaInsets();
  // Immersive: hide the native tab bar while this page is up, restore on leave.
  // Non-immersive: nudge the Liquid Glass to the theme's light/dark.
  useEffect(() => {
    if (immersive) {
      setTabBarHidden(true);
      return () => setTabBarHidden(false);
    }
    setTabBarStyle(t.dark ? "dark" : "light");
    return () => setTabBarStyle("unspecified");
  }, [immersive, t.dark]);
  const handle = result.handle;
  const local = handle.split("@")[0].replace(/^@/, "");
  const L = t.link;
  const font = fontFamilyOf(t.font.name);
  const accent = t.accent ?? t.text;
  const term = t.details === "terminal";
  const amber = t.details === "amber";
  const sovereign = result.zone.sovereignty === "sovereign";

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

  // The full pay sheet (PAY-BUTTON.md §5) — the Pay button opens it rather than
  // launching a wallet directly, so the payer can pick a coin / method.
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

  const [verify, setVerify] = useState<Record<string, ProofResult>>({});
  useEffect(() => {
    let active = true;
    setVerify({});
    for (const row of rows) {
      if (!row.provable) continue;
      verifyRecordClaim(row.recKey, row.values, handle)
        .then((res) => {
          if (!active) return;
          // Glide the row into "verified accounts" instead of snapping it there.
          LayoutAnimation.configureNext(VERIFY_ANIM);
          setVerify((prev) => ({ ...prev, [row.id]: res }));
        })
        .catch(() => {});
    }
    return () => {
      active = false;
    };
  }, [rows, handle]);

  // Render every "open" link plus copy-type records that aren't payments
  // (age/pgp/ssh/did, liquid, unknown keys). Payments live behind the Pay
  // button; a copy-type row (no openUrl) copies its value on tap.
  const links = rows.filter((r) => r.openUrl || !isPaymentKey(r.recKey));
  const verified = links.filter((r) => verify[r.id]?.status === "verified");
  const others = links.filter((r) => verify[r.id]?.status !== "verified");
  const open = (url: string | null) => url && Linking.openURL(url).catch(() => {});
  const openOrCopy = (r: Row) =>
    r.openUrl ? open(r.openUrl) : Clipboard.setStringAsync(r.primary).catch(() => {});

  const glowText = t.fx.glow ? { textShadowColor: t.fx.glow, textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 8 } : null;

  // The native-stack header, painted with the theme so it blends instead of
  // floating as light glass over a dark profile. Opaque (not transparent glass),
  // coloured with the theme's top colour, light/dark tint from the theme text.
  // Declared via <Stack.Screen> so it reliably updates the current route and
  // reverts to the app default when this themed view unmounts.
  const headerBg = t.background.radial ? "#221405" : t.background.gradient ? t.background.gradient.from : t.background.color;
  // The colour nearest the bottom of the page, where the native Liquid Glass tab
  // bar samples: the gradient's end, the radial's outer dark, else the flat bg.
  // Set it as the native scene's contentStyle so the area UNDER the tab bar is
  // the theme colour (not the app's light scene bg) — that's what the glass tints
  // from, so the bar finally adapts to the theme.
  const bottomColor = t.background.radial ? "#090501" : t.background.gradient ? t.background.gradient.to : t.background.color;
  // Immersive → no native header (we draw our own back button); otherwise an
  // opaque header painted with the theme so it blends.
  const screen = immersive ? (
    <Stack.Screen options={{ headerShown: false, contentStyle: { backgroundColor: bottomColor } }} />
  ) : (
    <Stack.Screen
      options={{
        headerTransparent: false,
        headerShadowVisible: false,
        headerStyle: { backgroundColor: headerBg },
        headerTintColor: t.text,
        headerTitleStyle: { color: t.text },
        contentStyle: { backgroundColor: bottomColor },
      }}
    />
  );
  // A floating back button for the immersive page — a themed chevron on a faint
  // scrim, tinted from the theme text so it reads on light or dark.
  const backButton = immersive ? (
    <Pressable
      onPress={() => (onBack ? onBack() : router.back())}
      hitSlop={10}
      style={({ pressed }) => [
        styles.backBtn,
        {
          top: insets.top + 6,
          backgroundColor: t.dark ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.06)",
          opacity: pressed ? 0.6 : 1,
        },
      ]}
    >
      <Svg width={22} height={22} viewBox="0 0 24 24">
        <Path d="M15 18l-6-6 6-6" fill="none" stroke={t.text} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </Pressable>
  ) : null;
  // Top padding: immersive clears the floating back button; otherwise the opaque
  // header already reserves its space.
  // +28 (ResolveStage LOWER): immersive drops the header below the nav bar's blur
  // band so the avatar isn't shadowed during the resolve-loader landing (matched).
  const topPad = immersive ? insets.top + 52 + 28 : 18;

  // The pay sheet, mounted once and shown by the Pay button in any family.
  const paySheetModal = paySheet ? (
    <PaySheetRN
      pay={paySheet}
      visible={payOpen}
      dark={t.dark}
      accent={accent}
      onClose={() => setPayOpen(false)}
      onOpenUrl={(url) => open(url)}
    />
  ) : null;

  // ── background ──────────────────────────────────────────────────────────
  const g = t.background.gradient;
  const background = t.background.radial ? (
    <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
      <Defs>
        <RadialGradient id="bgR" cx="50%" cy="36%" rx="110%" ry="80%">
          <Stop offset="0" stopColor="#221405" />
          <Stop offset="0.58" stopColor="#130A03" />
          <Stop offset="1" stopColor="#090501" />
        </RadialGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill="url(#bgR)" />
    </Svg>
  ) : g ? (
    <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
      <Defs>
        <LinearGradient id="bgL" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={g.from} />
          <Stop offset={g.toStop} stopColor={g.to} />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill="url(#bgL)" />
    </Svg>
  ) : null;

  // ══ TERMINAL ══════════════════════════════════════════════════════════════
  if (term) {
    const muted = rgba(accent, 0.62);
    const value = lighten(accent, 0.55);
    const row = (r: Row, isV: boolean) => (
      <Pressable key={r.id} onPress={() => openOrCopy(r)} style={({ pressed }) => [styles.termRow, { opacity: pressed ? 0.7 : 1 }]}>
        <WobbleBorder color={t.text} radius={10} />
        <Text style={{ fontSize: 14, color: t.text, fontFamily: font }}>{r.label.toLowerCase()}</Text>
        <Text numberOfLines={1} style={{ marginLeft: "auto", fontSize: 13, color: value, fontFamily: font, maxWidth: 150 }}>
          {shorten(r.primary)}
        </Text>
        {isV ? (
          <SealButton onPress={() => open(r.proofUrl ?? r.openUrl)}>
            <Seal size={20} fill={t.seal.fill} tick={t.seal.tick} outline={t.seal.outline} />
          </SealButton>
        ) : null}
      </Pressable>
    );
    const heading = (label: string) => (
      <Text style={{ marginTop: 24, marginBottom: 10, fontSize: 12, color: muted, fontFamily: font }}>## {label}</Text>
    );
    return (
      <View style={{ flex: 1, backgroundColor: t.background.color }}>
        {screen}
        {background}
        {t.fx.scanlines ? <Scanlines tone={t.fx.scanlines} /> : null}
        <ScrollView contentContainerStyle={[styles.termContent, { paddingTop: topPad, paddingBottom: insets.bottom + 48 }]}>
          <View style={[styles.termAvatar, { opacity: headerHide }]}>
            <WobbleBorder color={t.text} radius={10} />
            <SvgXml xml={keynameAvatarSvg(handle, 56, "knt" + handle.replace(/[^a-z0-9]/gi, ""))} width={56} height={56} />
          </View>
          <Text style={[{ marginTop: 18, fontSize: 19, fontWeight: "600", color: t.text, fontFamily: font, opacity: headerHide }, glowText]}>
            {"> "}
            {handle}
            <Cursor color={t.text} />
          </Text>
          <Text style={{ marginTop: 6, fontSize: 13, color: t.text, fontFamily: font }}>[ {sovereign ? "sovereign" : "registered"} ]</Text>
          {note ? <Text style={{ marginTop: 10, fontSize: 13, color: muted, fontFamily: font }}>// {note}</Text> : null}

          {paySheet ? (
            <Pressable onPress={() => setPayOpen(true)} style={({ pressed }) => [styles.termPay, { backgroundColor: t.pay.fill ?? "transparent", opacity: pressed ? 0.85 : 1 }]}>
              <Bolt color={t.pay.text} size={16} />
              <Text style={{ fontSize: 15, fontWeight: "600", color: t.pay.text, fontFamily: font }}>$ pay {local}</Text>
            </Pressable>
          ) : null}

          {verified.length ? (
            <View style={styles.stretch}>
              {heading("verified accounts")}
              <View style={{ gap: 10 }}>{verified.map((r) => row(r, true))}</View>
            </View>
          ) : null}
          {others.length ? (
            <View style={styles.stretch}>
              {heading(verified.length ? "other links" : "accounts")}
              <View style={{ gap: 10 }}>{others.map((r) => row(r, false))}</View>
            </View>
          ) : null}

          <Text style={{ marginTop: 26, fontSize: 12, color: muted, fontFamily: font }}>nacho.io/{handle}</Text>
        </ScrollView>
        {backButton}
        {paySheetModal}
      </View>
    );
  }

  // ══ AMBER ═══════════════════════════════════════════════════════════════
  if (amber) {
    const head = lighten(accent, 0.42);
    const rule = rgba(accent, 0.65);
    const frame = rgba(accent, 0.8);
    const Bracket = ({ bottom, caption }: { bottom?: boolean; caption?: string }) => (
      <View style={{ flexDirection: "row", alignItems: bottom ? "flex-end" : "flex-start" }}>
        <View style={{ width: 10, height: 9, borderLeftWidth: 1, borderColor: frame, [bottom ? "borderBottomWidth" : "borderTopWidth"]: 1 }} />
        <View style={{ flex: 1, height: 1, backgroundColor: frame }} />
        {caption ? <Text style={{ paddingHorizontal: 14, fontSize: 13, color: head, fontFamily: font }}>{caption}</Text> : null}
        {caption ? <View style={{ flex: 1, height: 1, backgroundColor: frame }} /> : null}
        <View style={{ width: 10, height: 9, borderRightWidth: 1, borderColor: frame, [bottom ? "borderBottomWidth" : "borderTopWidth"]: 1 }} />
      </View>
    );
    const heading = (label: string, count: number) => (
      <View style={{ marginTop: 32, marginBottom: 12, flexDirection: "row", alignItems: "center", gap: 12 }}>
        <Text style={{ fontSize: 13, color: head, fontFamily: font, textTransform: "uppercase", letterSpacing: 0.5 }}>{label}</Text>
        <View style={{ flex: 1, height: 1, backgroundColor: rule }} />
        <Text style={{ fontSize: 13, color: head, fontFamily: font }}>[{count}]</Text>
      </View>
    );
    const row = (r: Row, isV: boolean) => (
      <Pressable key={r.id} onPress={() => openOrCopy(r)} style={({ pressed }) => [styles.amberRow, { borderColor: frame, opacity: pressed ? 0.8 : 1 }]}>
        <View style={{ width: 34, height: 34, borderWidth: 1.5, borderColor: accent, borderRadius: 5, alignItems: "center", justifyContent: "center" }}>
          <r.def.Icon size={18} color={accent} />
        </View>
        <Text style={{ fontSize: 16, fontWeight: "600", color: head, fontFamily: font }}>{r.label}</Text>
        <Text numberOfLines={1} style={{ marginLeft: "auto", fontSize: 14, color: lighten(accent, 0.2), fontFamily: font, maxWidth: 140 }}>
          {shorten(r.primary)}
        </Text>
        {isV ? (
          <SealButton onPress={() => open(r.proofUrl ?? r.openUrl)}>
            <Seal size={22} fill={t.seal.fill} tick={t.seal.tick} outline={t.seal.outline} />
          </SealButton>
        ) : null}
      </Pressable>
    );
    return (
      <View style={{ flex: 1, backgroundColor: t.background.color }}>
        {screen}
        {background}
        {t.fx.scanlines ? <Scanlines tone={t.fx.scanlines} /> : null}
        <ScrollView contentContainerStyle={[styles.amberContent, { paddingTop: topPad, paddingBottom: insets.bottom + 40 }]}>
          <Bracket />
          <View style={{ flexDirection: "row", alignItems: "center", gap: 22, marginTop: 24 }}>
            <View style={{ opacity: headerHide }}>
              <ThemedAvatar handle={handle} size={92} radius="50%" ring={false} outline={accent} glow={accent} color={head} />
            </View>
            <View style={{ flex: 1, gap: 12 }}>
              <Text style={[{ fontSize: 26, fontWeight: "600", color: head, fontFamily: font, opacity: headerHide }, glowText]}>{handle}</Text>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: accent }} />
                <Text style={{ fontSize: 16, color: head, fontFamily: font }}>{sovereign ? "Sovereign" : "Registered"}</Text>
              </View>
            </View>
          </View>
          {note ? <Text style={{ marginTop: 24, fontSize: 16, color: head, fontFamily: font }}>{note}</Text> : null}

          {paySheet ? (
            <Pressable onPress={() => setPayOpen(true)} style={({ pressed }) => [styles.amberPay, { backgroundColor: t.pay.fill ?? "transparent", opacity: pressed ? 0.85 : 1 }]}>
              <Bolt color={t.pay.text} size={20} />
              <Text style={{ fontSize: 20, fontWeight: "600", color: t.pay.text, fontFamily: font }}>Pay {local}</Text>
            </Pressable>
          ) : null}

          {verified.length ? (
            <>
              {heading("verified accounts", verified.length)}
              <View style={{ gap: 6 }}>{verified.map((r) => row(r, true))}</View>
            </>
          ) : null}
          {others.length ? (
            <>
              {heading(verified.length ? "other links" : "accounts", others.length)}
              <View style={{ gap: 6 }}>{others.map((r) => row(r, false))}</View>
            </>
          ) : null}

          <View style={{ marginTop: 28 }}>
            <Bracket bottom caption={`nacho.io/${handle}`} />
          </View>
        </ScrollView>
        {backButton}
        {paySheetModal}
      </View>
    );
  }

  // ══ CARD (pop + custom nacho-based) ═══════════════════════════════════════
  const muted = t.dark ? "rgba(255,255,255,0.62)" : "#6F6860";
  const mutedOnLink = L.text ? rgba(L.text, 0.72) : muted;
  const labelCase = t.labels === "lower" ? "lowercase" : t.labels === "upper" ? "uppercase" : undefined;
  const radius = L.clipped ? 3 : L.radius;

  const row = (r: Row, isV: boolean) => {
    const icon =
      t.icons === "none" ? null : t.icons === "outline" ? (
        <View style={{ width: 36, height: 36, borderRadius: 9, borderWidth: 1.5, borderColor: L.text, alignItems: "center", justifyContent: "center" }}>
          <r.def.Icon size={19} color={L.text} />
        </View>
      ) : (
        <RecordGlyph def={r.def} size={36} color={r.def.color} />
      );
    return (
      <Pressable
        key={r.id}
        onPress={() => openOrCopy(r)}
        style={({ pressed }) => [
          styles.cardRow,
          {
            borderRadius: radius,
            backgroundColor: L.fill ?? "transparent",
            borderColor: L.borderColor ?? "transparent",
            borderWidth: L.borderColor ? L.borderWidth : 0,
            opacity: pressed ? 0.75 : 1,
          },
          shadowStyle(L.shadow, L.shadowColor),
        ]}
      >
        {icon}
        <Text numberOfLines={1} style={{ fontSize: 17, fontWeight: "500", color: L.text, fontFamily: font, textTransform: labelCase }}>
          {r.label}
        </Text>
        <Text numberOfLines={1} style={{ marginLeft: "auto", fontSize: 15, color: mutedOnLink, fontFamily: font, maxWidth: 160 }}>
          {shorten(r.primary)}
        </Text>
        {isV ? (
          <SealButton onPress={() => open(r.proofUrl ?? r.openUrl)}>
            <Seal size={20} fill={t.seal.fill} tick={t.seal.tick} outline={t.seal.outline} />
          </SealButton>
        ) : null}
      </Pressable>
    );
  };
  const heading = (label: string) => (
    <Text style={{ alignSelf: "stretch", marginTop: 22, marginBottom: 12, textAlign: "center", fontSize: 13, fontWeight: "600", color: muted, fontFamily: font, textTransform: labelCase }}>
      {label}
    </Text>
  );

  return (
    <View style={{ flex: 1, backgroundColor: t.background.color }}>
      {screen}
        {background}
      {t.fx.scanlines ? <Scanlines tone={t.fx.scanlines} /> : null}
      <ScrollView contentContainerStyle={[styles.cardContent, { paddingTop: topPad, paddingBottom: insets.bottom + 48 }]}>
        <View style={{ opacity: headerHide }}>
          <ThemedAvatar
            handle={handle}
            size={84}
            radius={t.picture.radius}
            ring={t.picture.ring}
            outline={t.picture.outline}
            glow={t.picture.glow}
            color={t.picture.plain ? accent : undefined}
          />
        </View>
        <Text style={[{ marginTop: 18, fontSize: 25, fontWeight: "700", color: t.text, fontFamily: font, textAlign: "center", opacity: headerHide }, glowText]}>{handle}</Text>
        <View style={{ marginTop: 8, flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Seal size={18} fill={t.sovereign.fill} outline={t.sovereign.outline} />
          <Text style={{ fontSize: 15, fontWeight: "500", color: t.text, fontFamily: font }}>{sovereign ? "Sovereign" : "Registered"}</Text>
        </View>
        {note ? <Text style={{ marginTop: 12, fontSize: 16, color: muted, fontFamily: font, textAlign: "center", maxWidth: 340 }}>{note}</Text> : null}

        {paySheet ? (
          <Pressable
            onPress={() => setPayOpen(true)}
            style={({ pressed }) => [
              styles.cardPay,
              {
                borderRadius: L.radius,
                backgroundColor: t.pay.fill ?? "transparent",
                borderColor: t.pay.borderColor ?? "transparent",
                borderWidth: t.pay.borderColor ? t.pay.borderWidth : 0,
                opacity: pressed ? 0.85 : 1,
              },
              shadowStyle(t.pay.shadow, t.pay.shadowColor),
            ]}
          >
            <Bolt color={t.pay.text} size={19} />
            <Text style={{ fontSize: 18, fontWeight: "600", color: t.pay.text, fontFamily: font }}>Pay {local}</Text>
          </Pressable>
        ) : null}

        {verified.length ? (
          <View style={[styles.stretch, { gap: L.gap }]}>
            {heading("Verified accounts")}
            {verified.map((r) => row(r, true))}
          </View>
        ) : null}
        {others.length ? (
          <View style={[styles.stretch, { gap: L.gap }]}>
            {heading(verified.length ? "Other links" : "Links")}
            {others.map((r) => row(r, false))}
          </View>
        ) : null}

        <Text style={{ marginTop: 30, fontSize: 13, color: muted, fontFamily: font }}>nacho.io/{handle}</Text>
      </ScrollView>
        {backButton}
        {paySheetModal}
    </View>
  );
}

const styles = StyleSheet.create({
  stretch: { alignSelf: "stretch" },
  backBtn: {
    position: "absolute",
    left: 14,
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
  },
  // card
  cardContent: { alignItems: "center", paddingHorizontal: 20 },
  cardRow: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: 66, paddingLeft: 16, paddingRight: 18 },
  cardPay: { alignSelf: "stretch", marginTop: 24, minHeight: 68, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10 },
  // terminal
  termContent: { alignItems: "flex-start", paddingHorizontal: 22 },
  termAvatar: { width: 64, height: 64, alignItems: "center", justifyContent: "center" },
  termRow: { position: "relative", flexDirection: "row", alignItems: "center", gap: 10, minHeight: 56, paddingLeft: 16, paddingRight: 12 },
  termPay: { alignSelf: "stretch", marginTop: 22, minHeight: 60, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, borderRadius: 10 },
  // amber
  amberContent: { paddingHorizontal: 20 },
  amberRow: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 64, paddingLeft: 10, paddingRight: 14, borderWidth: 1.5, borderRadius: 6 },
  amberPay: { marginTop: 28, minHeight: 66, flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 22, borderRadius: 6 },
});
