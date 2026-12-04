import React, { useState } from "react";
import { View, Text as RNText, Pressable, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Host, Row, Column, Spacer, RNHostView } from "@expo/ui";
import { FieldGroup } from "@/ui/fieldGroup";
import { ListItem } from "@/ui/listItem";
import { Text } from "@/ui/text";
import { Icon } from "@/ui/icon";
import { Avatar } from "@/ui/Avatar";
import { RecordGlyph } from "@/ui/handleProfileNative";
import { lookupRecord } from "@/recordRegistry";
import { listRowBackground, listRowSeparator } from "@/ui/rowModifiers";

// EXPERIMENT: theme the NATIVE @expo/ui FieldGroup to look as polished as the
// default profile but in a theme's colours. Uses the REAL record glyphs
// (RecordGlyph), themed row fills (listRowBackground), themed text, and
// scrollContentBackground("hidden") to drop the Form's grey so the theme bg
// shows. Reachable from Appearance → "Theme lab".

type Variant = {
  dark: boolean;
  bg: string;
  fill: string;
  text: string;
  sub: string;
  accent: string;
  font?: string;
};

const VARIANTS: Record<string, Variant> = {
  Night: { dark: true, bg: "#17181D", fill: "#23242C", text: "#FFFFFF", sub: "#9AA0AB", accent: "#6D5DF6" },
  Pop: { dark: false, bg: "#FFD25A", fill: "#FFFFFF", text: "#1C1917", sub: "#6B6B75", accent: "#EE5A5A" },
  Paper: { dark: false, bg: "#FFFFFF", fill: "#F4F1EC", text: "#1C1917", sub: "#6B6B75", accent: "#1C1917" },
  Terminal: { dark: true, bg: "#050805", fill: "#0C170C", text: "#39FF14", sub: "#2C9A2C", accent: "#39FF14", font: "Menlo" },
};

const ROWS: { key: string; rtype: "txt" | "addr"; value: string; verified: boolean }[] = [
  { key: "website", rtype: "txt", value: "buffrr.dev", verified: true },
  { key: "x", rtype: "txt", value: "_buffrr", verified: true },
  { key: "github", rtype: "txt", value: "buffrr", verified: true },
  { key: "nostr", rtype: "addr", value: "npub1kh4m…", verified: false },
];

export default function ThemeLab() {
  const insets = useSafeAreaInsets();
  const [name, setName] = useState<keyof typeof VARIANTS>("Terminal");
  const v = VARIANTS[name];
  const SEAL = "#E66C1A";
  const btc = lookupRecord("addr", "btc").def;

  const rowMods = [listRowSeparator("hidden"), listRowBackground(v.fill)];

  return (
    <View style={{ flex: 1, backgroundColor: v.bg }}>
      {/* Variant switcher — below the transparent header so it takes taps. */}
      <View style={[styles.switcher, { marginTop: insets.top + 50, backgroundColor: v.dark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)" }]}>
        {Object.keys(VARIANTS).map((k) => {
          const on = k === name;
          return (
            <Pressable key={k} onPress={() => setName(k as keyof typeof VARIANTS)} style={[styles.seg, on && { backgroundColor: v.dark ? "#000" : "#FFF" }]}>
              <RNText style={{ fontSize: 13, fontWeight: on ? "700" : "500", color: v.text }}>{k}</RNText>
            </Pressable>
          );
        })}
      </View>

      <Host style={{ flex: 1, backgroundColor: v.bg }} colorScheme={v.dark ? "dark" : "light"} matchContents={false}>
        <FieldGroup style={{ backgroundColor: v.bg }}>
          <FieldGroup.Section>
            <FieldGroup.SectionHeader>
              <Row alignment="center">
                <Spacer flexible />
                <Column alignment="center" spacing={10} style={{ paddingTop: 12, paddingBottom: 14 }}>
                  <RNHostView matchContents style={{ width: 84, height: 84 }}>
                    <Avatar handle="buffrr@bitcoin" size={84} />
                  </RNHostView>
                  <Text textStyle={{ fontSize: 24, fontWeight: "700", color: v.text, fontFamily: v.font }}>buffrr@bitcoin</Text>
                  <Row alignment="center" spacing={6}>
                    <Icon name="checkmark.seal.fill" size={15} color={v.accent} />
                    <Text textStyle={{ fontSize: 14, color: v.sub, fontFamily: v.font }}>Sovereign</Text>
                  </Row>
                </Column>
                <Spacer flexible />
              </Row>
            </FieldGroup.SectionHeader>
            <ListItem
              modifiers={rowMods}
              leading={<RecordGlyph def={btc} size={30} />}
              trailing={<Icon name="arrow.up.right" size={16} color={v.sub} />}
              onPress={() => {}}
            >
              <Text textStyle={{ fontSize: 17, fontWeight: "600", color: v.text, fontFamily: v.font }}>Pay with Bitcoin</Text>
            </ListItem>
          </FieldGroup.Section>

          <FieldGroup.Section>
            <FieldGroup.SectionHeader>
              <Text textStyle={{ fontSize: 13, fontWeight: "600", color: v.sub, fontFamily: v.font }}>
                {v.font ? "## verified accounts" : "Verified accounts"}
              </Text>
            </FieldGroup.SectionHeader>
            {ROWS.map((r) => (
              <ListItem
                key={r.key}
                modifiers={rowMods}
                leading={<RecordGlyph def={lookupRecord(r.rtype, r.key).def} size={30} />}
                trailing={
                  <Row alignment="center" spacing={6}>
                    <Text textStyle={{ color: v.sub, fontFamily: v.font }}>{r.value}</Text>
                    {r.verified ? <Icon name="checkmark.seal.fill" size={16} color={SEAL} /> : null}
                  </Row>
                }
                onPress={() => {}}
              >
                <Text textStyle={{ fontSize: 16, fontWeight: "500", color: v.text, fontFamily: v.font }}>
                  {v.font ? lookupRecord(r.rtype, r.key).def.label.toLowerCase() : lookupRecord(r.rtype, r.key).def.label}
                </Text>
              </ListItem>
            ))}
          </FieldGroup.Section>
        </FieldGroup>
      </Host>
    </View>
  );
}

const styles = StyleSheet.create({
  switcher: { flexDirection: "row", marginHorizontal: 12, borderRadius: 10, padding: 3, gap: 3 },
  seg: { flex: 1, paddingVertical: 8, borderRadius: 8, alignItems: "center" },
});
