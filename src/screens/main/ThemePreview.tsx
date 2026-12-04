import React, { useState, useMemo, useRef } from "react";
import { View, Text, Pressable, StyleSheet, PanResponder, Animated, LayoutAnimation, Dimensions } from "react-native";
import Reanimated, { SlideInDown, SlideOutDown } from "react-native-reanimated";
import Svg, { Defs, LinearGradient, Stop, Rect } from "react-native-svg";
import { Stack, useLocalSearchParams, router } from "expo-router";
import type { NativeStackHeaderItem } from "@react-navigation/native-stack";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BlurView } from "expo-blur";
import { ResolvedProfileNative } from "@/ui/handleProfileNative";
import { headerLeftItemsOption, headerRightItemsOption } from "@/ui/androidHeaderItems";
import { useRecordsDraft } from "@/RecordsDraft";
import {
  resolve,
  validate,
  minimal,
  contrast,
  MIN_ACCENT_CONTRAST,
  EDITOR,
  BASES,
  GRADIENTS,
  type ThemeRecord,
  type LinkStyle,
  type GradientName,
} from "@/profileTheme";
import type { ResolvedHandle } from "@/fabricResolver";

// The iMessage-style theme editor (img_8): tapping a look in the Appearance tab
// opens this full-screen LIVE preview of the themed profile, with a floating X
// (cancel) and blue ✓ (accept) over the content, and a glass panel docked at the
// bottom to adjust the most necessary options — Background, Color, Style. Nothing
// is written to the handle until ✓ (X discards). We render the real
// ResolvedProfileNative (immersive, hideBack) so the preview matches the live
// resolve exactly, including Default's native look.

type Mode = "bg" | "color" | "style";
const isGradient = (bg: string): bg is GradientName => bg in GRADIENTS;

// A curated, fixed set so every mode's swatch grid is the same two rows and the
// sheet never resizes (no twitch) when switching modes.
const BGS = ["#FFFFFF", "#F6F2EC", "#FFD25A", "#F6D9CF", "#CFE8DC", "#CBD8FF", "#17181D", "#050805", "peach", "sunset", "dusk"];

const STYLE_OPTS: { label: string; value: LinkStyle }[] = [
  { label: "Fill", value: "fill" },
  { label: "Soft", value: "soft" },
  { label: "Outline", value: "outline" },
  { label: "Hard", value: "hard" },
];

export default function ThemePreview() {
  const { handle, theme } = useLocalSearchParams<{ handle: string; theme: string }>();
  const insets = useSafeAreaInsets();
  // This full-screen editor covers the tab bar, but the safe-area context still
  // reports the tab bar's inset (~49) on top of the home indicator (~34). Cap it
  // so the controls hug the bottom instead of floating a tab-bar's height up.
  const bottomSafe = Math.min(insets.bottom, 34);
  const draft = useRecordsDraft();

  const [cand, setCand] = useState<ThemeRecord>(() => {
    try {
      return validate(JSON.parse(theme ?? "")) ?? { v: 1, base: "nacho" };
    } catch {
      return { v: 1, base: "nacho" };
    }
  });
  // Apple-style controls: three circle buttons (Background · Color · Style) at the
  // bottom; tapping one opens that aspect's picker. `openMode` is which is open
  // (null = collapsed, just the circles + dots).
  const [openMode, setOpenMode] = useState<Mode | null>(null);

  // Carousel: a 3-slot pager (prev · current · next) rendered side by side so the
  // adjacent theme PEEKS in as you drag. `tx` is the row's translate; its rest
  // position is -screenW (current slot centred).
  const gallery = EDITOR.gallery;
  const screenW = Dimensions.get("window").width;
  const [idx, setIdx] = useState(() => {
    const key = JSON.stringify(minimal(cand));
    const i = gallery.findIndex((g) => JSON.stringify(minimal(g.record)) === key);
    return i >= 0 ? i : 0;
  });
  const idxRef = useRef(idx);
  idxRef.current = idx;
  // Absolute translate of the pager row: rest = -idx*screenW (slot idx centred).
  const tx = useRef(new Animated.Value(-idx * screenW)).current;

  const tokens = resolve(cand);
  const isDefault = tokens.isDefault;
  const base = cand.base ?? "nacho";
  const b = BASES[base];
  const effBg = cand.bg ?? b.bg;
  // The raw chosen fill — independent of style. resolve() nulls link.fill for
  // outline, so use this (not tokens.link.fill) for the style previews, or the
  // Fill/Soft sample pills go invisible once Outline is picked.
  const effFill = cand.links?.fill ?? b.fill;
  const effStyle = cand.links?.style ?? b.style;

  // The theme as it will be stored — keyed on this so switching the picker tab
  // (which doesn't change the theme) never rebuilds the native view (no flicker).
  const themeKey = isDefault ? "" : JSON.stringify(minimal(cand));

  // Build a resolved-handle for a theme record (same draft records, this theme).
  const makeResult = (rec: ThemeRecord): ResolvedHandle => {
    const records = (handle ? draft.getRecords(handle) : []).filter(
      (r) => !(r.type === "txt" && r.key === "theme"),
    );
    if (!resolve(rec).isDefault) records.push({ type: "txt", key: "theme", value: [JSON.stringify(minimal(rec))] });
    return {
      handle: handle ?? "",
      badge: "orange" as ResolvedHandle["badge"],
      zone: { handle: handle ?? "", sovereignty: "sovereign", records },
    };
  };
  // The window of slots to render (idx ±1), each positioned absolutely at its
  // gallery index and keyed by it — so when idx shifts, the slot you dragged to is
  // REUSED (not remounted) as it becomes current, which kills the settle flicker.
  const windowIdxs: number[] = [];
  for (let j = Math.max(0, idx - 1); j <= Math.min(gallery.length - 1, idx + 1); j++) windowIdxs.push(j);
  const previewFor = (j: number) => (
    <ResolvedProfileNative result={makeResult(j === idx ? cand : gallery[j].record)} immersive hideBack />
  );

  const restFor = (i: number) => -i * screenW;
  const snapBack = () => Animated.spring(tx, { toValue: restFor(idxRef.current), useNativeDriver: true, speed: 18, bounciness: 6 }).start();
  // Slide to the target slot (already mounted in the window), THEN update the index
  // — no remount, so no flash. The target slot keeps the same key/instance.
  const commitTo = (newIdx: number) => {
    Animated.timing(tx, { toValue: restFor(newIdx), duration: 190, useNativeDriver: true }).start(() => {
      LayoutAnimation.configureNext(LayoutAnimation.create(300, LayoutAnimation.Types.spring, LayoutAnimation.Properties.scaleXY));
      setIdx(newIdx);
      setCand(gallery[newIdx].record);
    });
  };
  const goToPreset = (i: number) => {
    if (i === idxRef.current) return;
    LayoutAnimation.configureNext(LayoutAnimation.create(260, LayoutAnimation.Types.spring, LayoutAnimation.Properties.scaleXY));
    setIdx(i);
    setCand(gallery[i].record);
    tx.setValue(restFor(i));
  };
  const swipe = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dx) > 14 && Math.abs(g.dx) > Math.abs(g.dy) * 1.4,
      onPanResponderMove: (_e, g) => {
        // Resist at the ends (no neighbour to reveal).
        const atEnd = (g.dx > 0 && idxRef.current === 0) || (g.dx < 0 && idxRef.current === gallery.length - 1);
        tx.setValue(restFor(idxRef.current) + (atEnd ? g.dx * 0.3 : g.dx));
      },
      onPanResponderRelease: (_e, g) => {
        const past = Math.abs(g.dx) > screenW * 0.25 || Math.abs(g.vx) > 0.4;
        const target = idxRef.current + (g.dx < 0 ? 1 : -1); // left swipe → next
        if (past && target >= 0 && target < gallery.length) commitTo(target);
        else snapBack();
      },
    }),
  ).current;

  const setBg = (bg: string) => setCand((c) => ({ ...c, bg }));
  // "Colour" is the single accent — drive both the links AND the Pay button fill,
  // so the whole theme recolours (like iMessage's one style colour).
  const setFill = (fill: string) => setCand((c) => ({ ...c, links: { ...c.links, fill }, pay: fill }));
  const setStyle = (style: LinkStyle) =>
    setCand((c) => {
      const links = { ...c.links, style };
      // Switching to outline makes the accent the text; drop it if it wouldn't read
      // on the bg, so the picker reflects the readable fallback resolve() will use.
      if (style === "outline" && links.fill && contrast(links.fill, bgColor) < MIN_ACCENT_CONTRAST) {
        delete links.fill;
      }
      return { ...c, links };
    });

  // ✓ — write the chosen theme into the draft (publish ships it), then dismiss.
  const accept = () => {
    if (!handle) return router.back();
    const recs = draft.getRecords(handle);
    const idx = recs.findIndex((r) => r.type === "txt" && r.key === "theme");
    if (isDefault) {
      if (idx >= 0) draft.deleteRecord(handle, idx);
    } else {
      draft.setRecord(handle, idx >= 0 ? idx : null, {
        type: "txt",
        key: "theme",
        value: [JSON.stringify(minimal(cand))],
      });
    }
    router.back();
  };

  const dark = tokens.dark;
  const bgColor = tokens.background.color;
  // Contrast guard — but only for OUTLINE, where the colour IS the text/accent on
  // the bg and must read. For fill/soft/hard the colour is the chip fill (text on
  // it is auto-readable, low-contrast fills just get a border), so all colours are
  // allowed. Uses the same contrast() the renderer uses, so web and native agree.
  const MIN_CONTRAST = MIN_ACCENT_CONTRAST;
  const strictContrast = effStyle === "outline";
  const colorChoices = strictContrast
    ? EDITOR.linkFills.filter((c) => contrast(c, bgColor) >= MIN_CONTRAST)
    : EDITOR.linkFills;
  // Backgrounds are always offered; on outline, a change re-checks the accent and
  // drops it if it would become unreadable against the new bg.
  const pickBg = (bg: string) => {
    const nextBgColor = bg in GRADIENTS ? GRADIENTS[bg as GradientName].mid : bg;
    setCand((c) => {
      const fill = c.links?.fill;
      if (strictContrast && fill && contrast(fill, nextBgColor) < MIN_CONTRAST) {
        const links = { ...c.links };
        delete links.fill;
        return { ...c, bg, links: Object.keys(links).length ? links : undefined };
      }
      return { ...c, bg };
    });
  };

  // A circle filled with a background value (gradient or solid).
  const renderBg = (bg: string, size: number) =>
    isGradient(bg) ? (
      <Svg width={size} height={size}>
        <Defs>
          <LinearGradient id={`c${bg}${size}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={GRADIENTS[bg].from} />
            <Stop offset="1" stopColor={GRADIENTS[bg].to} />
          </LinearGradient>
        </Defs>
        <Rect width={size} height={size} rx={size / 2} fill={`url(#c${bg}${size})`} />
      </Svg>
    ) : (
      <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg }} />
    );

  // The current value of an aspect, as a circle: bg swatch / accent swatch / a mini
  // pill in the current style.
  const aspectCircle = (m: Mode, size: number) => {
    if (m === "bg") return renderBg(effBg, size);
    if (m === "color")
      return (
        <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: effFill, borderWidth: StyleSheet.hairlineWidth, borderColor: "rgba(128,128,128,0.45)" }} />
      );
    return (
      <View style={{ width: size, height: size, borderRadius: size / 2, alignItems: "center", justifyContent: "center", backgroundColor: hexA(tokens.text, 0.1) }}>
        <View style={[{ width: size * 0.58, height: size * 0.34, borderRadius: 7 }, stylePillStyle(effStyle, effFill, tokens.text)]} />
      </View>
    );
  };

  // A tappable circle (shape only, no label) that opens that aspect's picker.
  const circleButton = (m: Mode) => (
    <Pressable key={m} onPress={() => setOpenMode(m)} style={styles.circleCell} hitSlop={10}>
      <View style={[styles.circleWrap, { borderColor: hexA(tokens.text, 0.28) }]}>{aspectCircle(m, 36)}</View>
    </Pressable>
  );

  // Native nav-bar buttons over the transparent header (iOS 26 liquid glass):
  // ✕ cancels, ✓ accepts. tintColor adapts to the theme so ✕ stays legible.
  const cancelItem: NativeStackHeaderItem = {
    type: "button",
    label: "Cancel",
    accessibilityLabel: "Cancel",
    icon: { type: "sfSymbol", name: "xmark" },
    tintColor: tokens.text,
    onPress: () => router.back(),
  };
  const doneItem: NativeStackHeaderItem = {
    type: "button",
    label: "Done",
    accessibilityLabel: "Accept theme",
    icon: { type: "sfSymbol", name: "checkmark" },
    tintColor: "#2D7FF9",
    onPress: accept,
  };

  return (
    <View style={{ flex: 1, backgroundColor: tokens.background.color }}>
      <Stack.Screen
        options={{
          headerShown: true,
          headerTransparent: true,
          headerTitle: "",
          headerStyle: { backgroundColor: "transparent" },
          ...headerLeftItemsOption([cancelItem], tokens.text),
          ...headerRightItemsOption([doneItem], "#2D7FF9"),
        }}
      />
      {/* Windowed pager: each slot is absolutely placed at its gallery index and
          keyed by it, so the adjacent theme peeks in as you drag and the slot you
          land on is reused (no remount flicker) when it becomes current. */}
      <View style={{ flex: 1, overflow: "hidden" }}>
        <Animated.View style={{ flex: 1, transform: [{ translateX: tx }] }}>
          {windowIdxs.map((j) => (
            <View key={j} style={{ position: "absolute", top: 0, bottom: 0, left: j * screenW, width: screenW }}>
              {previewFor(j)}
            </View>
          ))}
        </Animated.View>
      </View>

      {/* Transparent swipe layer over the preview (the panel is rendered after, so
          it sits on top and keeps its own touches). Only a clearly-horizontal drag
          is claimed, so taps pass through; dragging moves the pager and snaps. */}
      <View style={StyleSheet.absoluteFill} {...swipe.panHandlers} />

      {/* Tap outside the picker to dismiss it. */}
      {openMode ? (
        <Pressable style={StyleSheet.absoluteFill} onPress={() => setOpenMode(null)} />
      ) : null}

      {/* Expanded picker for the tapped aspect (img_21): a FLOATING glass card that
          slides up, with the aspect's circle top-left (tap to close) + its swatches. */}
      {openMode ? (
        <Reanimated.View
          entering={SlideInDown.springify().damping(20).stiffness(260).mass(0.6)}
          exiting={SlideOutDown.duration(160)}
          style={[styles.picker, { bottom: bottomSafe + 10, borderColor: hexA(tokens.text, 0.22) }]}
        >
          <BlurView intensity={80} tint={dark ? "dark" : "light"} style={StyleSheet.absoluteFill} />
          <View style={styles.pickerHead}>
            <Pressable onPress={() => setOpenMode(null)} hitSlop={10}>
              <View style={[styles.circleWrap, { borderColor: hexA(tokens.text, 0.22) }]}>{aspectCircle(openMode, 34)}</View>
            </Pressable>
            <Text style={{ fontSize: 16, fontWeight: "700", color: tokens.text }}>
              {openMode === "bg" ? "Background" : openMode === "color" ? "Color" : "Style"}
            </Text>
            <View style={{ width: 44 }} />
          </View>
          <View style={styles.controlArea}>
            {openMode === "bg" ? (
              <View style={styles.swatches}>
                {BGS.map((bg) => (
                  <Swatch key={bg} selected={effBg === bg} ringColor={tokens.text} onPress={() => pickBg(bg)}>
                    {renderBg(bg, 40)}
                  </Swatch>
                ))}
              </View>
            ) : openMode === "color" ? (
              <View style={styles.swatches}>
                {colorChoices.map((c) => (
                  <Swatch key={c} selected={effFill.toUpperCase() === c.toUpperCase()} ringColor={tokens.text} onPress={() => setFill(c)}>
                    <View style={[styles.solid, { backgroundColor: c }]} />
                  </Swatch>
                ))}
              </View>
            ) : (
              <View style={styles.styleRow}>
                {STYLE_OPTS.map((o) => {
                  const on = effStyle === o.value;
                  return (
                    <Pressable key={o.value} onPress={() => setStyle(o.value)} style={styles.styleCell} hitSlop={6}>
                      <View style={[styles.stylePillWrap, { borderColor: on ? tokens.text : "transparent" }]}>
                        <View style={[styles.stylePill, stylePillStyle(o.value, effFill, tokens.text)]} />
                      </View>
                      <Text style={{ marginTop: 8, fontSize: 13, fontWeight: on ? "700" : "500", color: on ? tokens.text : hexA(tokens.text, 0.6) }}>{o.label}</Text>
                    </Pressable>
                  );
                })}
              </View>
            )}
          </View>
        </Reanimated.View>
      ) : (
        /* Collapsed: the three aspect circles (img_20), near the very bottom. */
        <View style={[styles.circleBar, { bottom: bottomSafe + 36 }]} pointerEvents="box-none">
          {circleButton("bg")}
          {circleButton("color")}
          {circleButton("style")}
        </View>
      )}

      {/* Carousel dots — always at the very bottom; hidden behind the open picker. */}
      {!openMode ? (
        <View style={[styles.dotsBar, { bottom: bottomSafe + 8 }]} pointerEvents="box-none">
          <View style={styles.dots}>
            {gallery.map((g, i) => (
              <Pressable key={g.name} onPress={() => goToPreset(i)} hitSlop={8}>
                <View
                  style={[
                    styles.dot,
                    { backgroundColor: i === idx ? tokens.text : hexA(tokens.text, 0.28), width: i === idx ? 20 : 7 },
                  ]}
                />
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}
    </View>
  );
}

function Swatch({ selected, ringColor, onPress, children }: { selected: boolean; ringColor: string; onPress: () => void; children: React.ReactNode }) {
  return (
    <Pressable onPress={onPress} style={styles.swatchWrap} hitSlop={6}>
      <View style={[styles.ring, { borderColor: selected ? ringColor : "transparent" }]}>{children}</View>
    </Pressable>
  );
}

function hexA(hex: string, a: number): string {
  const n = parseInt(hex.replace("#", ""), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}

// A mini pill rendered in each link style, so the picker shows what it does.
function stylePillStyle(style: LinkStyle, fill: string, text: string): object {
  switch (style) {
    case "outline":
      return { backgroundColor: "transparent", borderWidth: 2, borderColor: text };
    case "soft":
      return { backgroundColor: fill, shadowColor: "#000000", shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.22, shadowRadius: 6 };
    case "hard":
      return { backgroundColor: fill, borderWidth: 2, borderColor: text, shadowColor: text, shadowOffset: { width: 2.5, height: 2.5 }, shadowOpacity: 1, shadowRadius: 0 };
    default: // fill
      return { backgroundColor: fill };
  }
}

const styles = StyleSheet.create({
  // The expanded picker — a FLOATING glass card (inset from the edges, fully
  // rounded) so it reads as a panel, not attached to the bottom.
  picker: {
    position: "absolute",
    left: 10,
    right: 10,
    paddingTop: 16,
    paddingBottom: 18,
    paddingHorizontal: 18,
    borderRadius: 28,
    overflow: "hidden",
    // Crisp glassy edge (colour set inline from the theme text).
    borderWidth: StyleSheet.hairlineWidth,
  },
  pickerHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 16 },
  // Collapsed row of the three aspect circles.
  circleBar: { position: "absolute", left: 0, right: 0, flexDirection: "row", justifyContent: "center", gap: 30 },
  circleCell: { alignItems: "center" },
  circleWrap: { padding: 3, borderRadius: 999, borderWidth: StyleSheet.hairlineWidth, overflow: "hidden" },
  dotsBar: { position: "absolute", left: 0, right: 0, alignItems: "center" },
  // Sizes to its content (it floats + slides up fresh per aspect, so no cap).
  controlArea: { justifyContent: "flex-start" },
  // Left-aligned with fixed gaps, so hidden/partial rows don't centre or spread.
  swatches: { flexDirection: "row", flexWrap: "wrap", justifyContent: "flex-start", columnGap: 16, rowGap: 14 },
  swatchWrap: { alignItems: "center" },
  ring: { width: 50, height: 50, borderRadius: 25, borderWidth: 3, alignItems: "center", justifyContent: "center" },
  solid: { width: 40, height: 40, borderRadius: 20, borderWidth: StyleSheet.hairlineWidth, borderColor: "rgba(128,128,128,0.4)" },
  styleRow: { flexDirection: "row", justifyContent: "space-around", paddingTop: 8 },
  styleCell: { alignItems: "center" },
  stylePillWrap: { padding: 7, borderRadius: 18, borderWidth: 2.5, borderColor: "transparent" },
  stylePill: { width: 58, height: 34, borderRadius: 11 },
  dots: { flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 7, paddingBottom: 4 },
  dot: { height: 7, borderRadius: 3.5 },
});
