import React from "react";
import { type ViewProps, type ViewStyle } from "react-native";
import { requireNativeView } from "expo";

// Android: the native morph avatar (modules/ocr KeynameMorphAvatarView.kt). Pass
// canonical keyname (local@space); it morphs the avatar-v1 seal on every change.
type NativeProps = ViewProps & { name: string; phase: "idle" | "resolving" | "landing" };
const Native = requireNativeView<NativeProps>("KeynameMorphView");

export function KeynameMorphAvatar({
  name,
  phase = "idle",
  size = 80,
  style,
}: {
  name: string;
  phase?: "idle" | "resolving" | "landing";
  size?: number;
  style?: ViewStyle;
}) {
  return <Native name={name} phase={phase} style={[{ width: size, height: size }, style]} />;
}
