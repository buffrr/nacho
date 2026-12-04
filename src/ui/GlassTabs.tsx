import React from "react";
import { View, Text, Pressable, StyleSheet } from "react-native";
import { BlurView } from "expo-blur";

// iMessage-style glassy segmented control. A blurred pill track with a sliding
// selected chip. `tint` follows the page (dark themes → dark glass). Used on the
// owned handle page for Info | Appearance | Certificate.
export type GlassTab<T extends string> = { key: T; label: string };

export function GlassTabs<T extends string>({
  tabs,
  value,
  onChange,
  dark,
  textColor,
}: {
  tabs: GlassTab<T>[];
  value: T;
  onChange: (key: T) => void;
  dark: boolean;
  textColor: string;
}) {
  return (
    <BlurView intensity={40} tint={dark ? "dark" : "light"} style={styles.track}>
      {tabs.map((t) => {
        const on = t.key === value;
        return (
          <Pressable
            key={t.key}
            onPress={() => onChange(t.key)}
            style={[styles.seg, on && { backgroundColor: dark ? "rgba(255,255,255,0.16)" : "rgba(255,255,255,0.72)" }]}
          >
            <Text
              numberOfLines={1}
              style={{ fontSize: 14, fontWeight: on ? "700" : "500", color: on ? (dark ? "#FFFFFF" : "#111111") : textColor }}
            >
              {t.label}
            </Text>
          </Pressable>
        );
      })}
    </BlurView>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: "row",
    alignSelf: "center",
    borderRadius: 999,
    padding: 4,
    gap: 4,
    overflow: "hidden",
  },
  seg: { paddingHorizontal: 16, paddingVertical: 7, borderRadius: 999, alignItems: "center", justifyContent: "center" },
});
