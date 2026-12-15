import React from "react";
import { type ViewProps, type ViewStyle } from "react-native";
import { requireNativeView } from "expo";
import { useTheme } from "@/theme";

// Android: the native vacuum loader (modules/ocr KeynameVacuumLoaderView.kt,
// classic View + onDraw, built to keyname-loader-spec). The grid fills the view, so
// full-bleed on the app's surface — no caption; the animation is the loader.
type NativeProps = ViewProps & {
  phase: "resolving" | "resolved" | "failed";
  foreground: string;
  surface: string;
  onFinished?: (e: { nativeEvent: Record<string, never> }) => void;
};
const Native = requireNativeView<NativeProps>("KeynameVacuumLoader");

export function KeynameVacuumLoader({
  phase = "resolving",
  onFinished,
  style,
}: {
  phase?: "resolving" | "resolved" | "failed";
  onFinished?: () => void;
  style?: ViewStyle;
}) {
  const { colors } = useTheme();
  return (
    <Native
      phase={phase}
      foreground={colors.text}
      surface={colors.background}
      onFinished={onFinished ? () => onFinished() : undefined}
      style={[{ flex: 1, backgroundColor: colors.background }, style]}
    />
  );
}
