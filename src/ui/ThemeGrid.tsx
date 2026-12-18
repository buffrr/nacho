import React from "react";
import { View, Text, Pressable, StyleSheet, useColorScheme } from "react-native";
import Svg, { Defs, RadialGradient, Stop, Circle, Rect, Path, ClipPath } from "react-native-svg";
import type { Colors } from "@/theme";
import { resolveTint, type TintRecord } from "@/profileTint";

// The appearance picker: a row of big circular options previewing this keyname's
// profile. Default (no tint) and Tinted (the avatar's hue) are always offered;
// a Custom tile appears once the saved tint diverges from the plain Tinted preset.
// Default applies straight away; Tinted / Custom open the tint editor. The gallery
// is the extensible surface — future themes slot in as more tiles.

const SIZE = 92;

const DEFAULT_REC: TintRecord = { v: 1, hue: "avatar", strength: 0, tintIcons: false };
const TINTED_REC: TintRecord = { v: 1, hue: "avatar", strength: 1, tintIcons: false };
const isPlainTinted = (r: TintRecord) => r.hue === "avatar" && r.strength === 1 && !r.tintIcons;
// Anything with a saved record that isn't the plain Tinted preset is a Custom look —
// a diverging hue/strength, or icon tinting (which can even ride on the Default page).
const isCustom = (r: TintRecord) => (r.strength > 0 || r.tintIcons) && !isPlainTinted(r);

function TintTile({ record, keyname, dark, colors }: { record: TintRecord; keyname: string; dark: boolean; colors: Colors }) {
  const t = resolveTint(record, keyname, dark);
  if (t.isDefault) {
    // The Default (native) look — a neutral grouped-list hint, not a tint.
    return (
      <View style={{ width: SIZE, height: SIZE, borderRadius: SIZE / 2, overflow: "hidden", backgroundColor: colors.surfaceSunken, alignItems: "center", justifyContent: "center", gap: 6 }}>
        <View style={{ width: 40, height: 8, borderRadius: 4, backgroundColor: colors.card }} />
        <View style={{ width: 40, height: 8, borderRadius: 4, backgroundColor: colors.card }} />
        <View style={{ width: 40, height: 8, borderRadius: 4, backgroundColor: colors.card }} />
      </View>
    );
  }
  const id = `${Math.round(record.hue === "avatar" ? 0 : record.hue)}-${Math.round(record.strength * 100)}-${dark ? "d" : "l"}`;
  return (
    <Svg width={SIZE} height={SIZE}>
      <Defs>
        <ClipPath id={`clip${id}`}>
          <Circle cx={SIZE / 2} cy={SIZE / 2} r={SIZE / 2} />
        </ClipPath>
        <RadialGradient id={`wash${id}`} cx="50%" cy="8%" rx="80%" ry="70%">
          <Stop offset="0" stopColor={t.wash} />
          <Stop offset="1" stopColor={t.page} />
        </RadialGradient>
      </Defs>
      <Circle cx={SIZE / 2} cy={SIZE / 2} r={SIZE / 2} fill={t.page} />
      <Rect width={SIZE} height={SIZE} fill={`url(#wash${id})`} clipPath={`url(#clip${id})`} />
      {/* a row card hint */}
      <Rect x={SIZE / 2 - 24} y={SIZE / 2 - 2} width={48} height={18} rx={6} fill={t.row} stroke={t.line} strokeWidth={1} />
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

function Tile({
  label, record, keyname, dark, colors, selected, onPress,
}: {
  label: string; record: TintRecord; keyname: string; dark: boolean; colors: Colors; selected: boolean; onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={styles.cell} hitSlop={6}>
      <View style={[styles.ring, { borderColor: selected ? colors.accent : "transparent" }]}>
        <TintTile record={record} keyname={keyname} dark={dark} colors={colors} />
        {selected ? <CheckBadge /> : null}
      </View>
      <Text style={[styles.name, { color: selected ? colors.text : colors.textSecondary }]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

export function ThemeGrid({
  record,
  keyname,
  colors,
  onApply,
  onEdit,
}: {
  record: TintRecord;
  keyname: string;
  colors: Colors;
  // Default is applied straight to the draft; Tinted / Custom open the editor.
  onApply: (next: TintRecord) => void;
  onEdit: (next: TintRecord) => void;
}) {
  const dark = useColorScheme() === "dark";
  const custom = isCustom(record);
  return (
    <View style={styles.grid}>
      <Tile label="Default" record={DEFAULT_REC} keyname={keyname} dark={dark} colors={colors} selected={record.strength <= 0} onPress={() => onApply(DEFAULT_REC)} />
      <Tile label="Tinted" record={TINTED_REC} keyname={keyname} dark={dark} colors={colors} selected={isPlainTinted(record)} onPress={() => onEdit(TINTED_REC)} />
      {custom ? (
        <Tile label="Custom" record={record} keyname={keyname} dark={dark} colors={colors} selected onPress={() => onEdit(record)} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 18, paddingTop: 8 },
  cell: { alignItems: "center", gap: 8, width: SIZE + 16 },
  ring: { padding: 4, borderRadius: (SIZE + 8) / 2, borderWidth: 3 },
  name: { fontSize: 14, fontWeight: "600" },
  badge: { position: "absolute", right: 0, bottom: 0, width: 22, height: 22, borderRadius: 11, backgroundColor: "#FFFFFF", alignItems: "center", justifyContent: "center" },
});
