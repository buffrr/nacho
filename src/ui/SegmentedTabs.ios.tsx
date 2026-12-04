import React from "react";
import { StyleSheet, type ViewProps } from "react-native";
import { requireNativeView } from "expo";
import type { GlassTab } from "@/ui/GlassTabs";

// iOS: a native Liquid-Glass segmented control (modules/ocr GlassSegmentedView) —
// centred labels, no track, and the selected label wears a glass capsule that
// morphs between tabs (iMessage style). Android/web fall back to GlassTabs
// (SegmentedTabs.tsx).
type NativeProps = ViewProps & {
  items: string; // JSON [{ key, label }]
  selected: string;
  tint: string;
  onSelect: (e: { nativeEvent: { key: string } }) => void;
};
const NativeGlassSegmented = requireNativeView<NativeProps>("GlassSegmentedView");

export function SegmentedTabs<T extends string>({
  tabs,
  value,
  onChange,
  textColor = "#111111",
}: {
  tabs: GlassTab<T>[];
  value: T;
  onChange: (key: T) => void;
  dark?: boolean;
  textColor?: string;
}) {
  return (
    <NativeGlassSegmented
      style={styles.control}
      items={JSON.stringify(tabs.map((t) => ({ key: t.key, label: t.label })))}
      selected={value}
      tint={textColor}
      onSelect={({ nativeEvent }) => onChange(nativeEvent.key as T)}
    />
  );
}

const styles = StyleSheet.create({
  control: { height: 38, alignSelf: "stretch" },
});
