import React from "react";
import { View, Text, Pressable, StyleSheet } from "react-native";
import Svg, { Defs, LinearGradient, Stop, Rect, Circle, Path } from "react-native-svg";
import type { Colors } from "@/theme";
import { EDITOR, resolve, minimal, type ThemeRecord } from "@/profileTheme";

// iMessage-style appearance picker: a grid of big circular theme options, each
// showing the theme's look, with a ring + checkmark on the selected one (img_5).

const SIZE = 92;

function ThemeCircle({ record, colors }: { record: ThemeRecord; colors: Colors }) {
  const t = resolve(record);
  if (t.isDefault) {
    // The default (native) look — a neutral grouped-list hint, not a theme bg.
    return (
      <View style={{ width: SIZE, height: SIZE, borderRadius: SIZE / 2, overflow: "hidden", backgroundColor: colors.surfaceSunken, alignItems: "center", justifyContent: "center", gap: 6 }}>
        <View style={{ width: 40, height: 8, borderRadius: 4, backgroundColor: colors.card }} />
        <View style={{ width: 40, height: 8, borderRadius: 4, backgroundColor: colors.card }} />
        <View style={{ width: 40, height: 8, borderRadius: 4, backgroundColor: colors.card }} />
      </View>
    );
  }
  const g = t.background.gradient;
  const fill = t.link.fill ?? t.text;
  return (
    <Svg width={SIZE} height={SIZE}>
      <Defs>
        {g ? (
          <LinearGradient id={`tc${t.base}${t.background.color}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={g.from} />
            <Stop offset="1" stopColor={g.to} />
          </LinearGradient>
        ) : null}
      </Defs>
      <Circle cx={SIZE / 2} cy={SIZE / 2} r={SIZE / 2} fill={g ? `url(#tc${t.base}${t.background.color})` : t.background.color} />
      {/* A little card + pill, hinting the profile look in this theme. */}
      <Rect x={SIZE / 2 - 22} y={SIZE / 2 - 12} width={44} height={24} rx={7} fill={fill} opacity={0.95} />
    </Svg>
  );
}

function CheckBadge() {
  return (
    <View style={styles.badge}>
      <Svg width={16} height={16} viewBox="0 0 24 24">
        <Circle cx={12} cy={12} r={12} fill="#2D7FF9" />
        <Path d="M7 12.5l3 3 6.5-7" fill="none" stroke="#FFFFFF" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </View>
  );
}

export function ThemeGrid({
  record,
  onChange,
  colors,
}: {
  record: ThemeRecord;
  onChange: (next: ThemeRecord) => void;
  colors: Colors;
}) {
  const current = JSON.stringify(minimal(record));
  const matchesPreset = EDITOR.gallery.some((g) => JSON.stringify(minimal(g.record)) === current);
  // A customised theme matches no preset — show it as its own "Custom" tile (so it
  // reads as selected, and tapping re-opens the editor with it).
  const showCustom = !matchesPreset && !resolve(record).isDefault;
  const tiles: { name: string; record: ThemeRecord; custom?: boolean }[] = showCustom
    ? [{ name: "Custom", record, custom: true }, ...EDITOR.gallery]
    : EDITOR.gallery;
  return (
    <View style={styles.grid}>
      {tiles.map((g) => {
        const selected = g.custom ? true : current === JSON.stringify(minimal(g.record));
        const isDefault = resolve(g.record).isDefault;
        const label = g.custom ? "Custom" : isDefault ? "Default" : g.name;
        return (
          <Pressable key={g.custom ? "custom" : g.name} onPress={() => onChange(g.record)} style={styles.cell}>
            <View style={[styles.circleWrap, selected && { borderColor: "#2D7FF9" }]}>
              <ThemeCircle record={g.record} colors={colors} />
              {selected ? <CheckBadge /> : null}
            </View>
            <Text style={{ marginTop: 8, fontSize: 13, fontWeight: selected ? "700" : "500", color: colors.text }}>
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 22 },
  cell: { width: "31%", alignItems: "center" },
  circleWrap: {
    width: SIZE + 8,
    height: SIZE + 8,
    borderRadius: (SIZE + 8) / 2,
    borderWidth: 3,
    borderColor: "transparent",
    alignItems: "center",
    justifyContent: "center",
  },
  badge: { position: "absolute", right: 2, bottom: 2, borderRadius: 8, backgroundColor: "#FFFFFF", padding: 1 },
});
