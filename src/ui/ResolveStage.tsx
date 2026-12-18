import React, { useEffect, useMemo, useRef, useState } from "react";
import { Platform, StyleSheet, useWindowDimensions, type ViewStyle } from "react-native";
import Animated, {
  Easing,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { KeynameMorphAvatar } from "@/ui/KeynameMorphAvatar";

// The resolve loader (keyname-avatar-resolve-loader-spec): the keyname's own
// avatar IS the loader. It sits by the name while typing (preview), grows to the
// middle of the screen and turns faster while resolving, then drops to the
// profile's avatar spot as the profile comes up around it — one continuous avatar.
//
//  - "preview"   : small, by the typed name (the morph typing preview).
//  - "resolving" : grown to the loader pose, fast turn, "Resolving…".
//  - "landing"   : drops to the profile-avatar pose; the host fades the profile in
//                  underneath and this fades out once it lands (same seal, no cut).

export type ResolveStageKind = "preview" | "resolving" | "landing";
const AText = Animated.Text;

export function ResolveStage({
  name,
  stage,
  topInset,
  textColor,
  onDropStart,
  onLanded,
}: {
  name: string;
  stage: ResolveStageKind;
  topInset: number;
  textColor: string;
  // Fires the instant the avatar begins dropping into the profile (tA) — the host
  // starts revealing the profile content here, so it comes up around the drop.
  onDropStart?: () => void;
  onLanded?: () => void;
}) {
  const { width: W, height: H } = useWindowDimensions();

  // Poses (spec). SL is the loader size; ly its centre y.
  const SL = Math.min(220, 0.46 * W, 0.32 * H);
  const ly = Math.max(SL / 2 + 96, 0.38 * H);
  const PREVIEW = 84;
  // The PROFILE pose must match the native header exactly so the hand-off doesn't
  // shift — and the two platforms' headers differ: iOS = 76 avatar at topInset+64,
  // 22pt name 8pt below it (SwiftUI VStack spacing 8); Android = 84 avatar at
  // topInset+94 (immersive topPad 52 + half of 84), 25pt name 18pt below it.
  const android = Platform.OS === "android";
  const PROFILE = android ? 84 : 76; // profile avatar size
  const PROFILE_NAME = android ? 25 : 22; // profile name font size
  const PROFILE_GAP = android ? 18 : 8; // name's gap below the avatar's bottom
  // The avatar is dropped this much lower than a hairline-tight header so its top
  // edge clears the native nav bar's blur band (which paints a shadow on it during
  // the landing). Kept in lock-step with the profile/card top padding (ThemedProfile*
  // and NotRegisteredCard) so the hand-off stays pixel-matched. Tune here + there.
  const LOWER = 28;
  const profileCY = topInset + (android ? 94 : 64) + LOWER; // profile header avatar centre

  // s: 0 preview · 1 loader · 2 landed. Animated between them, and drives the
  // native turn `phase`.
  const s = useSharedValue(stage === "preview" ? 0 : 1);
  // A small settle bounce (size only) once the avatar lands, matching the web
  // loader. It swells then returns to exactly 1, so the hand-off to the profile's
  // static seal stays pixel-exact (onLanded fires only after it's back to 1).
  const bounce = useSharedValue(1);
  const target = stage === "preview" ? 0 : stage === "resolving" ? 1 : 2;
  const avatarPhase: "idle" | "resolving" | "landing" =
    stage === "resolving" ? "resolving" : stage === "landing" ? "landing" : "idle";

  // Callbacks via refs so the timed drop below doesn't restart on every render.
  const dropCb = useRef(onDropStart);
  dropCb.current = onDropStart;
  const landedCb = useRef(onLanded);
  landedCb.current = onLanded;

  // When the lookup started (first "resolving"); cleared back in "preview"/idle.
  // The drop may not begin until the avatar has reached the loader pose, so a fast
  // answer still shows the grown avatar before it drops (spec's tA floor, trimmed
  // to just the 0.5 s growth — no extra beat — so resolution isn't held back).
  const GROW_MS = 500;
  const startedAt = useRef<number | null>(null);
  useEffect(() => {
    if (stage === "resolving") {
      if (startedAt.current == null) startedAt.current = Date.now();
    } else if (stage === "preview") {
      startedAt.current = null;
    }
  }, [stage]);

  useEffect(() => {
    if (target !== 2) {
      // preview / loader pose: grow (or shrink back) straight to the target.
      s.value = withTiming(target, {
        duration: target === 1 ? GROW_MS : 450,
        easing: Easing.out(Easing.cubic),
      });
      return;
    }
    // Landing. Hold at the loader pose until the growth has finished, then drop.
    const elapsed = startedAt.current ? Date.now() - startedAt.current : GROW_MS;
    const wait = Math.max(0, GROW_MS - elapsed);
    if (s.value < 1) {
      s.value = withTiming(1, { duration: GROW_MS, easing: Easing.out(Easing.cubic) });
    }
    const id = setTimeout(() => {
      dropCb.current?.();
      s.value = withTiming(2, { duration: 750, easing: Easing.inOut(Easing.cubic) }, (fin) => {
        if (!fin) return;
        // Landed: a quick settle bounce, then hand off (back to exactly 1).
        bounce.value = withSequence(
          withTiming(1.055, { duration: 150, easing: Easing.out(Easing.cubic) }),
          withTiming(1, { duration: 190, easing: Easing.inOut(Easing.cubic) }, (f2) => {
            if (f2 && landedCb.current) runOnJS(landedCb.current)();
          }),
        );
      });
    }, wait);
    return () => clearTimeout(id);
  }, [target, s, bounce]);

  // "Resolving" + 0–3 dots, 3×/s, visible only in the loader pose.
  const [dots, setDots] = useState(0);
  useEffect(() => {
    if (stage === "preview") return;
    const id = setInterval(() => setDots((d) => (d + 1) % 4), 333);
    return () => clearInterval(id);
  }, [stage]);

  // Avatar: fixed SL, scaled/translated between the three poses, centred at (W/2, ly).
  // It stays fully opaque right up to the hand-off — the host reveals the profile's
  // own (identical) header the moment this lands, so there is never a cross-fade or
  // two avatars; the loader simply becomes the profile's avatar.
  const avatarStyle = useAnimatedStyle(() => {
    const scale = interpolate(s.value, [0, 1, 2], [PREVIEW / SL, 1, PROFILE / SL]) * bounce.value;
    const cy = interpolate(s.value, [0, 1, 2], [ly - 70, ly, profileCY]);
    return { transform: [{ translateY: cy - ly }, { scale }] };
  });

  const nameStyle = useAnimatedStyle(() => {
    // The name does NOT ride down with the avatar (matching web): it holds under
    // the loader avatar and fades out as the drop starts, while the profile's own
    // name reveals in place underneath.
    const ny = interpolate(s.value, [0, 1], [ly - 70 + PREVIEW / 2 + 22, ly + SL / 2 + 46], "clamp");
    const fs = interpolate(s.value, [0, 1], [19, 30], "clamp");
    const opacity = interpolate(s.value, [1, 1.15], [1, 0], "clamp");
    return { top: ny, fontSize: fs, opacity };
  });

  const statusStyle = useAnimatedStyle(() => {
    // Fade in as the loader pose is reached (s→1), out as the drop starts (s>1).
    const appear = interpolate(s.value, [0.6, 1], [0, 1], "clamp");
    const leave = interpolate(s.value, [1, 1.12], [1, 0], "clamp");
    return { top: ly + SL / 2 + 46 + 34, opacity: 0.55 * appear * leave };
  });

  const centerX = useMemo<ViewStyle>(() => ({ left: W / 2 - SL / 2, top: ly - SL / 2 }), [W, SL, ly]);

  return (
    <Animated.View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Animated.View style={[{ position: "absolute", width: SL, height: SL }, centerX, avatarStyle]}>
        <KeynameMorphAvatar name={name} phase={avatarPhase} size={SL} />
      </Animated.View>
      <AText style={[styles.name, { color: textColor }, nameStyle]} numberOfLines={1}>
        {name}
      </AText>
      <AText style={[styles.status, { color: textColor }, statusStyle]}>
        {"Resolving" + ".".repeat(dots)}
      </AText>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  name: {
    position: "absolute",
    left: 0,
    right: 0,
    textAlign: "center",
    // Match the native profile header name exactly (.system(22).weight(.bold)),
    // so the hand-off at landing doesn't shift weight/tracking.
    fontWeight: "700",
    letterSpacing: 0,
  },
  status: {
    position: "absolute",
    left: 0,
    right: 0,
    textAlign: "center",
    fontSize: 15.75,
    fontWeight: "600",
  },
});
