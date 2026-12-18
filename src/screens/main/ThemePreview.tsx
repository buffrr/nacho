import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  Pressable,
  TextInput,
  StyleSheet,
  PanResponder,
  Platform,
  Switch,
  Keyboard,
  type LayoutChangeEvent,
} from "react-native";
import Svg, { Defs, LinearGradient, Stop, Rect, Line, Circle } from "react-native-svg";
import { Stack, useLocalSearchParams, router } from "expo-router";
import type { NativeStackHeaderItem } from "@react-navigation/native-stack";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BlurView } from "expo-blur";
import { useColorScheme } from "react-native";
import { ResolvedProfileNative } from "@/ui/handleProfileNative";
import { setTabBarHidden } from "@/tabBarStyle";
import { headerLeftItemsOption, headerRightItemsOption } from "@/ui/androidHeaderItems";
import { useRecordsDraft } from "@/RecordsDraft";
import {
  resolveTint,
  validateTint,
  serializeTint,
  avatarHue,
  TINT_STRENGTH_MAX,
  type TintRecord,
} from "@/profileTint";
import type { ResolvedHandle } from "@/fabricResolver";

// The profile-tint editor: a full-screen LIVE preview of the tinted profile with a
// glass panel docked at the bottom — a hue strip, a strength slider (off →
// 0..1.0, no floor), a "Match avatar" button and an exact hue/hex entry. Nothing is written
// to the handle until ✓ (✕ discards). See $HOME/nacho-themes-redesigned.html.

const SNAP = 0.02; // strength slider: a tiny dead zone at the bottom to land on off

// A hue (0..360) from a typed value: a plain number, or a #RRGGBB hex (→ its hue).
function parseHue(raw: string): number | null {
  const s = raw.trim().replace(/^#/, "");
  if (/^[0-9a-f]{6}$/i.test(s)) {
    const n = parseInt(s, 16);
    const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    // Achromatic (black / white / grey) has no hue — reject rather than defaulting
    // to 0 (red). The tint is hue + strength; a neutral is "Default" (strength off).
    if (d === 0) return null;
    let h: number;
    if (mx === r) h = ((g - b) / d) % 6;
    else if (mx === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    return (h + 360) % 360;
  }
  const num = Number(s);
  return Number.isFinite(num) ? ((num % 360) + 360) % 360 : null;
}

function Slider({
  value, // 0..1 thumb position
  onDrag, // (fraction 0..1) => void
  onLayoutWidth,
  track,
  thumbColor,
}: {
  value: number;
  onDrag: (frac: number) => void;
  onLayoutWidth: (w: number) => void;
  track: React.ReactNode;
  thumbColor: string;
}) {
  const w = useRef(0);
  const set = (x: number) => onDrag(Math.max(0, Math.min(1, x / Math.max(1, w.current))));
  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (e) => set(e.nativeEvent.locationX),
      onPanResponderMove: (e) => set(e.nativeEvent.locationX),
    }),
  ).current;
  return (
    <View
      style={styles.sliderRow}
      onLayout={(e: LayoutChangeEvent) => {
        w.current = e.nativeEvent.layout.width;
        onLayoutWidth(e.nativeEvent.layout.width);
      }}
      {...pan.panHandlers}
    >
      {/* The track + thumb ignore touches, so the slider row is the only responder
          and locationX stays relative to IT — otherwise, once the finger is over
          the moving thumb, locationX flips to the thumb and the value oscillates. */}
      <View pointerEvents="none" style={styles.trackWrap}>{track}</View>
      <View pointerEvents="none" style={[styles.thumb, { left: `${Math.max(0, Math.min(1, value)) * 100}%`, borderColor: thumbColor }]} />
    </View>
  );
}

export default function ThemePreview() {
  const { handle, theme } = useLocalSearchParams<{ handle: string; theme: string }>();
  const insets = useSafeAreaInsets();
  const bottomSafe = Math.min(insets.bottom, 34);
  const draft = useRecordsDraft();
  const dark = useColorScheme() === "dark";

  const [cand, setCand] = useState<TintRecord>(() => {
    try {
      return validateTint(JSON.parse(theme ?? ""));
    } catch {
      return { v: 1, hue: "avatar", strength: TINT_STRENGTH_MAX, tintIcons: false };
    }
  });
  const [hexText, setHexText] = useState("");
  const [showHex, setShowHex] = useState(false);

  const name = handle ?? "";
  // The effective hue (match-avatar resolves to the avatar's hue1).
  const hue = cand.hue === "avatar" ? avatarHue(name) : cand.hue;
  const tokens = resolveTint(cand, name, dark);
  const uiText = tokens.isDefault ? (dark ? "#FFFFFF" : "#1C1917") : tokens.text;

  // The editor owns the whole screen — hide the tab bar so the sheet can dock at the
  // very bottom (otherwise it sits above the bar, floating too high).
  useEffect(() => {
    setTabBarHidden(true);
    return () => setTabBarHidden(false);
  }, []);

  // Glass: iOS renders BlurView well, so a low-opacity tint lets it frost; Android's
  // blur is weak, so the tint is near-opaque. Used by the sheet + the toggle circle.
  const glassy = Platform.OS === "ios";
  const blurIntensity = glassy ? 55 : 22;
  const sheetBg = glassy
    ? dark ? "rgba(22,22,24,0.42)" : "rgba(250,250,252,0.5)"
    : dark ? "rgba(26,26,28,0.95)" : "rgba(248,248,250,0.97)";
  const fabBg = glassy
    ? dark ? "rgba(22,22,24,0.55)" : "rgba(250,250,252,0.62)"
    : dark ? "rgba(26,26,28,0.92)" : "rgba(248,248,250,0.95)";

  const setHue = (h: number) => setCand((c) => ({ ...c, hue: ((h % 360) + 360) % 360 }));
  const matchAvatar = () => setCand((c) => ({ ...c, hue: "avatar" }));
  // Strength slider: off (0) → smooth all the way to MAX, no floor. A tiny dead
  // zone at the very bottom lets you land cleanly on off; otherwise it's linear,
  // so a barely-there wash is reachable (matches web).
  const setStrengthFrac = (f: number) =>
    setCand((c) => ({ ...c, strength: f < SNAP ? 0 : Math.min(TINT_STRENGTH_MAX, f * TINT_STRENGTH_MAX) }));
  const strengthFrac = cand.strength <= 0 ? 0 : Math.min(1, cand.strength / TINT_STRENGTH_MAX);

  // The live preview: a resolved handle carrying this tint (re-resolved by the
  // renderer, so the preview matches a real resolve exactly).
  const preview: ResolvedHandle = useMemo(() => {
    const records = (name ? draft.getRecords(name) : []).filter(
      (r) => !(r.type === "txt" && r.key === "theme"),
    );
    if (cand.strength > 0 || cand.tintIcons) records.push({ type: "txt", key: "theme", value: [serializeTint(cand)] });
    return {
      handle: name,
      badge: "orange" as ResolvedHandle["badge"],
      zone: { handle: name, sovereignty: "sovereign", records },
    };
  }, [name, cand, draft]);

  // ✓ — write the tint into the draft (off → remove the record), then dismiss.
  const accept = () => {
    if (!name) return router.back();
    const recs = draft.getRecords(name);
    const i = recs.findIndex((r) => r.type === "txt" && r.key === "theme");
    // Keep the record when there's a tint OR icon tinting (ink icons can ride on
    // the Default page); otherwise clear it back to Default.
    if (cand.strength > 0 || cand.tintIcons) {
      draft.setRecord(name, i >= 0 ? i : null, { type: "txt", key: "theme", value: [serializeTint(cand)] });
    } else if (i >= 0) {
      draft.deleteRecord(name, i);
    }
    router.back();
  };

  const cancelItem: NativeStackHeaderItem = {
    type: "button", label: "Cancel", accessibilityLabel: "Cancel",
    icon: { type: "sfSymbol", name: "xmark" }, tintColor: uiText, onPress: () => router.back(),
  };
  const doneItem: NativeStackHeaderItem = {
    type: "button", label: "Done", accessibilityLabel: "Accept theme",
    icon: { type: "sfSymbol", name: "checkmark" }, tintColor: "#2D7FF9", onPress: accept,
  };

  const submitHex = () => {
    const h = parseHue(hexText);
    if (h != null) {
      setHue(h);
      setHexText("");
      setShowHex(false);
      Keyboard.dismiss();
    }
  };

  // Collapsible sheet: a toggle circle shows/hides the glass controls so the full
  // themed profile is visible. Tap outside the sheet to hide it too.
  const [sheetOpen, setSheetOpen] = useState(true);
  const closeSheet = () => {
    Keyboard.dismiss();
    setShowHex(false);
    setSheetOpen(false);
  };
  const toggleSheet = () => {
    Keyboard.dismiss();
    setShowHex(false);
    setSheetOpen((v) => !v);
  };

  // Lift the sheet above the keyboard when the hex field is focused (it docks at the
  // bottom, where the keyboard would otherwise cover it with no way to dismiss).
  const [kb, setKb] = useState(0);
  useEffect(() => {
    const showEvt = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvt = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
    const s = Keyboard.addListener(showEvt, (e) => setKb(e.endCoordinates?.height ?? 0));
    const h = Keyboard.addListener(hideEvt, () => setKb(0));
    return () => {
      s.remove();
      h.remove();
    };
  }, []);

  return (
    <View style={{ flex: 1, backgroundColor: tokens.isDefault ? (dark ? "#000000" : "#FFFFFF") : tokens.page }}>
      <Stack.Screen
        options={{
          headerShown: true,
          headerTransparent: true,
          headerTitle: "",
          headerStyle: { backgroundColor: "transparent" },
          ...headerLeftItemsOption([cancelItem], uiText),
          ...headerRightItemsOption([doneItem], "#2D7FF9"),
        }}
      />

      {/* The preview stays interactive so the themed profile scrolls while editing. */}
      <View style={StyleSheet.absoluteFill}>
        <ResolvedProfileNative result={preview} immersive hideBack />
      </View>

      {/* Collapsed: just the toggle circle at the bottom. It doesn't move when the
          sheet opens — the sheet simply takes its place (no "flip to the top"). */}
      {sheetOpen ? null : (
        <View style={[styles.fabWrap, { bottom: bottomSafe + 12 }]} pointerEvents="box-none">
          <Pressable
            onPress={toggleSheet}
            accessibilityLabel="Show theme controls"
            style={[styles.fab, { borderColor: hexA(uiText, 0.3), backgroundColor: fabBg }]}
          >
            <BlurView intensity={blurIntensity} tint={dark ? "dark" : "light"} style={StyleSheet.absoluteFill} />
            <Svg width={22} height={22} viewBox="0 0 24 24">
              <Line x1="3.5" y1="8" x2="20.5" y2="8" stroke={uiText} strokeWidth={2} strokeLinecap="round" />
              <Line x1="3.5" y1="16" x2="20.5" y2="16" stroke={uiText} strokeWidth={2} strokeLinecap="round" />
              <Circle cx="9" cy="8" r="3.4" fill={uiText} />
              <Circle cx="15" cy="16" r="3.4" fill={uiText} />
            </Svg>
          </Pressable>
        </View>
      )}

      {/* Open: the glass sheet docked at the bottom. Non-modal — the preview scrolls
          behind it; the grabber at the top (or the Hide a11y action) collapses it.
          Lifts with the keyboard. */}
      {sheetOpen ? (
        <View style={[styles.sheet, { bottom: kb > 0 ? kb + 10 : bottomSafe + 12, borderColor: hexA(uiText, 0.28), backgroundColor: sheetBg }]}>
        <BlurView intensity={blurIntensity} tint={dark ? "dark" : "light"} style={StyleSheet.absoluteFill} />
        <Pressable onPress={closeSheet} hitSlop={12} accessibilityLabel="Hide theme controls" style={styles.grabberHit}>
          <View style={[styles.grabber, { backgroundColor: hexA(uiText, 0.35) }]} />
        </Pressable>

        {/* Hue strip */}
        <View style={styles.block}>
          <View style={styles.labelRow}>
            <Text style={[styles.label, { color: uiText }]}>Hue</Text>
            <Pressable onPress={matchAvatar} hitSlop={8} style={[styles.matchBtn, { borderColor: hexA(uiText, 0.3), backgroundColor: cand.hue === "avatar" ? hexA(uiText, 0.12) : "transparent" }]}>
              <Text style={{ fontSize: 13, fontWeight: "600", color: uiText }}>Match avatar</Text>
            </Pressable>
          </View>
          <View style={styles.hueRow}>
            <View style={{ flex: 1 }}>
              <Slider
                value={hue / 360}
                onDrag={(f) => setHue(f * 360)}
                onLayoutWidth={() => {}}
                thumbColor={uiText}
                track={
                  <Svg width="100%" height={22} style={{ borderRadius: 11 }}>
                    <Defs>
                      <LinearGradient id="hue" x1="0" y1="0" x2="1" y2="0">
                        <Stop offset="0" stopColor="#FF0000" />
                        <Stop offset="0.17" stopColor="#FFFF00" />
                        <Stop offset="0.33" stopColor="#00FF00" />
                        <Stop offset="0.5" stopColor="#00FFFF" />
                        <Stop offset="0.67" stopColor="#0000FF" />
                        <Stop offset="0.83" stopColor="#FF00FF" />
                        <Stop offset="1" stopColor="#FF0000" />
                      </LinearGradient>
                    </Defs>
                    <Rect width="100%" height="22" rx="11" fill="url(#hue)" />
                  </Svg>
                }
              />
            </View>
            {/* The current colour as a swatch; tap to type an exact hue / hex. */}
            <Pressable
              onPress={() => setShowHex((v) => !v)}
              hitSlop={8}
              accessibilityLabel="Enter an exact hue or hex colour"
              style={[styles.hexCircle, { backgroundColor: `hsl(${Math.round(hue)}, 85%, 55%)`, borderColor: showHex ? uiText : hexA(uiText, 0.35) }]}
            />
          </View>
          {showHex ? (
            <View style={styles.hexRow}>
              <TextInput
                value={hexText}
                onChangeText={setHexText}
                onSubmitEditing={submitHex}
                autoFocus
                placeholder="Hue 0–360 or #hex"
                placeholderTextColor={hexA(uiText, 0.4)}
                autoCapitalize="none"
                autoCorrect={false}
                style={[styles.hexInput, { color: uiText, borderColor: hexA(uiText, 0.25) }]}
              />
              <Pressable onPress={submitHex} hitSlop={8} style={[styles.setBtn, { backgroundColor: hexA(uiText, 0.12) }]}>
                <Text style={{ fontSize: 14, fontWeight: "600", color: uiText }}>Set</Text>
              </Pressable>
            </View>
          ) : null}
        </View>

        {/* Strength slider */}
        <View style={styles.block}>
          <View style={styles.labelRow}>
            <Text style={[styles.label, { color: uiText }]}>Strength</Text>
            <Text style={{ fontSize: 13, color: hexA(uiText, 0.6) }}>
              {cand.strength <= 0 ? "Off" : `${Math.round(cand.strength * 100)}%`}
            </Text>
          </View>
          <Slider
            value={strengthFrac}
            onDrag={setStrengthFrac}
            onLayoutWidth={() => {}}
            thumbColor={uiText}
            track={<View style={[styles.strengthTrack, { backgroundColor: hexA(uiText, 0.18) }]} />}
          />
        </View>

        {/* Recolour the link squircles to the theme hue instead of brand colours. */}
        <View style={styles.labelRow}>
          <Text style={[styles.label, { color: uiText }]}>Tint icons</Text>
          <Switch
            value={cand.tintIcons}
            onValueChange={(v) => setCand((c) => ({ ...c, tintIcons: v }))}
            trackColor={{ true: `hsl(${Math.round(hue)}, 60%, 50%)`, false: hexA(uiText, 0.22) }}
            thumbColor="#FFFFFF"
            ios_backgroundColor={hexA(uiText, 0.22)}
          />
        </View>

        {/* Android: the native header Done doesn't render over the native preview,
            so give an explicit Apply here. iOS keeps its native header checkmark. */}
        {Platform.OS === "android" ? (
          <Pressable
            onPress={accept}
            style={({ pressed }) => [styles.applyBtn, { backgroundColor: uiText, opacity: pressed ? 0.8 : 1 }]}
          >
            <Text style={{ fontSize: 15, fontWeight: "700", color: dark ? "#131316" : "#FFFFFF" }}>Apply</Text>
          </Pressable>
        ) : null}
        </View>
      ) : null}
    </View>
  );
}

function hexA(hex: string, a: number): string {
  const n = parseInt(hex.replace("#", ""), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}

const FAB_SIZE = 52;

const styles = StyleSheet.create({
  fabWrap: { position: "absolute", left: 0, right: 0, alignItems: "center" },
  sheet: {
    position: "absolute",
    left: 10,
    right: 10,
    paddingTop: 10,
    paddingBottom: 18,
    paddingHorizontal: 18,
    borderRadius: 28,
    overflow: "hidden",
    borderWidth: 1,
    gap: 14,
  },
  grabberHit: { alignSelf: "center", paddingVertical: 6 },
  grabber: { width: 40, height: 5, borderRadius: 3 },
  fab: {
    width: FAB_SIZE,
    height: FAB_SIZE,
    borderRadius: FAB_SIZE / 2,
    borderWidth: 1,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 8,
    elevation: 6,
  },
  block: { gap: 10 },
  labelRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  label: { fontSize: 15, fontWeight: "700" },
  matchBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, borderWidth: StyleSheet.hairlineWidth },
  hueRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  hexCircle: { width: 34, height: 34, borderRadius: 17, borderWidth: 2 },
  sliderRow: { height: 22, justifyContent: "center" },
  trackWrap: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0, justifyContent: "center" },
  strengthTrack: { height: 6, borderRadius: 3 },
  thumb: {
    position: "absolute",
    width: 22,
    height: 22,
    marginLeft: -11,
    borderRadius: 11,
    backgroundColor: "#FFFFFF",
    borderWidth: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.3,
    shadowRadius: 2,
    elevation: 3,
  },
  hexRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  hexInput: { flex: 1, height: 40, borderRadius: 12, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 14, fontSize: 15 },
  setBtn: { paddingHorizontal: 16, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  applyBtn: { height: 48, borderRadius: 14, alignItems: "center", justifyContent: "center" },
});
