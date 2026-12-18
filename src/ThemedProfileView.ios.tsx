import React, { useEffect } from "react";
import { View, Pressable, StyleSheet, Linking, type ViewProps } from "react-native";
import * as Clipboard from "expo-clipboard";
import Svg, { Path } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BlurView } from "expo-blur";
import { Stack, router } from "expo-router";
import { requireNativeView } from "expo";
import { useThemedProfileData, applyIconTint } from "@/useThemedProfileData";
import { setTabBarHidden } from "@/tabBarStyle";
import type { ThemedProfileViewProps } from "@/ThemedProfileView";

// iOS: the native SwiftUI renderer (modules/ocr ThemedProfileView). Data + logic
// stay here; the native view is a pure renderer. See THEMED_PROFILE_SPEC.md.
type NativeProps = ViewProps & {
  theme: string;
  profile: string;
  immersive: boolean;
  hideHeader: boolean;
  topInset: number;
  bottomInset: number;
  onAction: (e: { nativeEvent: { type: string; id?: string } }) => void;
};
const NativeThemedProfile = requireNativeView<NativeProps>("ThemedProfileView");

// Nav-bar (~44) + tab-bar (~56) heights — the native List can't read the RN
// screen's safe area, so we pass the content insets explicitly.
const NAV_BAR = 44;
const TAB_BAR = 56;

export function ThemedProfileView({ result, tokens, immersive = false, onBack, hideBack = false, hideHeader = false }: ThemedProfileViewProps) {
  const insets = useSafeAreaInsets();
  const { profile: rawProfile, openUrlFor, proofUrlFor, copyValueFor, payUri } = useThemedProfileData(result);
  const profile = applyIconTint(rawProfile, tokens);

  useEffect(() => {
    if (!immersive) return;
    setTabBarHidden(true);
    return () => setTabBarHidden(false);
  }, [immersive]);

  const open = (url: string | null) => url && Linking.openURL(url).catch(() => {});
  const onAction = ({ nativeEvent }: { nativeEvent: { type: string; id?: string } }) => {
    const { type, id } = nativeEvent;
    if (type === "open") {
      const url = id ? openUrlFor(id) : null;
      // A link row opens; a key/copy-type row (no URL) copies its value instead.
      if (url) open(url);
      else if (id) {
        const v = copyValueFor(id);
        if (v) Clipboard.setStringAsync(v).catch(() => {});
      }
    }
    else if (type === "openurl") open(id ?? null); // pay-sheet row: open the link directly
    else if (type === "proof") open(id ? proofUrlFor(id) : null);
    else if (type === "pay") open(payUri);
    else if (type === "back") (onBack ?? (() => router.back()))();
  };

  // Immersive on a PUSHED screen (Preview / view-handle, no custom onBack): keep
  // a fully transparent native header so iOS shows its own glass back button
  // (better than any custom one), with the content full-bleed under it and the
  // tab bar hidden. The resolve tab (onBack provided) isn't a push — there's no
  // native back to pop — so it keeps the custom glass back button that clears
  // the result back to search.
  // hideBack: the caller draws its own chrome over the top (theme editor), so we
  // show no header and no back button at all.
  const nativeBack = immersive && !onBack && !hideBack;

  return (
    <View style={{ flex: 1, backgroundColor: tokens.page }}>
      {immersive && !hideBack ? (
        <Stack.Screen
          options={
            nativeBack
              ? {
                  headerShown: true,
                  headerTransparent: true,
                  headerTitle: "",
                  headerShadowVisible: false,
                  headerStyle: { backgroundColor: "transparent" },
                  headerTintColor: tokens.text,
                }
              : { headerShown: false }
          }
        />
      ) : null}
      <NativeThemedProfile
        style={StyleSheet.absoluteFill}
        theme={JSON.stringify(tokens)}
        profile={JSON.stringify(profile)}
        immersive={immersive}
        hideHeader={hideHeader}
        // +28 (ResolveStage LOWER): drop the whole header below the nav bar's blur
        // band so the avatar's top isn't shadowed; keeps the resolve-loader landing
        // pixel-matched to this header.
        topInset={insets.top + 8 + 28}
        // Immersive hides the tab bar, but the safe-area context can still report
        // its inset; cap to the home indicator so content isn't left floating a
        // tab-bar's height above the bottom.
        bottomInset={immersive ? Math.min(insets.bottom, 34) + 8 : insets.bottom + TAB_BAR}
        onAction={onAction}
      />
      {immersive && !nativeBack && !hideBack ? (
        <Pressable
          onPress={() => (onBack ?? (() => router.back()))()}
          hitSlop={10}
          style={({ pressed }) => [styles.backBtn, { top: insets.top + 6, opacity: pressed ? 0.6 : 1 }]}
        >
          <BlurView intensity={40} tint={tokens.dark ? "dark" : "light"} style={styles.backBlur}>
            <Svg width={22} height={22} viewBox="0 0 24 24">
              <Path d="M15 18l-6-6 6-6" fill="none" stroke={tokens.text} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
            </Svg>
          </BlurView>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  backBtn: { position: "absolute", left: 14, width: 38, height: 38, borderRadius: 19, overflow: "hidden" },
  backBlur: { flex: 1, alignItems: "center", justifyContent: "center" },
});
