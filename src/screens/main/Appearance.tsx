import React, { useMemo, useState } from "react";
import { View, Text, ScrollView, Pressable, StyleSheet } from "react-native";
import Svg, { Defs, LinearGradient, Stop, Rect } from "react-native-svg";
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { NAV_BAR } from "@/ui/Layout";
import { useTheme } from "@/theme";
import { useRecordsDraft } from "@/RecordsDraft";
import {
  BASES,
  EDITOR,
  GRADIENTS,
  validate,
  resolve,
  minimal,
  type ThemeRecord,
  type BaseName,
  type FontName,
  type LabelCase,
  type LinkShape,
  type LinkStyle,
  type IconStyle,
  type PictureShape,
  type GradientName,
} from "@/profileTheme";

// The in-app profile-theme editor (the counterpart to the web Appearance tab).
// Edits the handle's sparse ThemeRecord; Preview renders the real
// ThemedProfileNative against the unsaved draft; Save writes minimal() as the
// `txt:theme` record into the records draft (or removes it when the theme is
// back to default), and ShowHandle's publish ships it. No live preview panel —
// a Preview button, like the responsive mobile web.

const isGradient = (bg: string): bg is GradientName => bg in GRADIENTS;

// A background swatch — solid colour or a gradient chip.
function BgSwatch({ bg, selected, onPress }: { bg: string; selected: boolean; onPress: () => void }) {
  const grad = isGradient(bg) ? GRADIENTS[bg] : null;
  return (
    <Pressable onPress={onPress} style={[styles.swatch, selected && styles.swatchSel]}>
      {grad ? (
        <Svg width={36} height={36} style={styles.swatchFill}>
          <Defs>
            <LinearGradient id={`g${bg}`} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={grad.from} />
              <Stop offset="1" stopColor={grad.to} />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="36" height="36" rx="9" fill={`url(#g${bg})`} />
        </Svg>
      ) : (
        <View style={[styles.swatchFill, { backgroundColor: bg, borderRadius: 9 }]} />
      )}
    </Pressable>
  );
}

function ColorSwatch({ color, selected, onPress }: { color: string; selected: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  const isText = color === "text";
  return (
    <Pressable onPress={onPress} style={[styles.swatch, selected && styles.swatchSel]}>
      {isText ? (
        <View style={[styles.swatchFill, { borderRadius: 9, alignItems: "center", justifyContent: "center" }]}>
          <Text style={{ fontSize: 15, fontWeight: "700", color: colors.text }}>Aa</Text>
        </View>
      ) : (
        <View style={[styles.swatchFill, { backgroundColor: color, borderRadius: 9, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border }]} />
      )}
    </Pressable>
  );
}

export default function Appearance() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const headerHeight = insets.top + NAV_BAR; // transparent header inset (see ThemedProfileNative)
  const { handle } = useLocalSearchParams<{ handle: string }>();
  const draft = useRecordsDraft();

  // Seed from the handle's current txt:theme record (if any).
  const [record, setRecord] = useState<ThemeRecord>(() => {
    const recs = handle ? draft.getRecords(handle) : [];
    const themeRec = recs.find((r) => r.type === "txt" && r.key === "theme");
    const parsed = themeRec ? (() => { try { return JSON.parse(themeRec.value[0] ?? ""); } catch { return null; } })() : null;
    return validate(parsed) ?? { v: 1, base: "nacho" };
  });

  const tokens = useMemo(() => resolve(record), [record]);
  const base = record.base ?? "nacho";
  const b = BASES[base];
  // Effective (resolved) choices to show which control is active.
  const eff = useMemo(
    () => ({
      bg: record.bg ?? b.bg,
      font: record.font ?? b.font,
      labels: record.labels ?? b.labels,
      fill: record.links?.fill ?? b.fill,
      shape: record.links?.shape ?? b.shape,
      style: record.links?.style ?? b.style,
      icons: record.links?.icons ?? b.icons,
      pay: record.pay ?? b.pay,
      picture: record.picture?.shape ?? b.picture,
      ring: record.picture?.ring ?? b.ring,
      details: b.details ? record.details ?? true : false,
    }),
    [record, b],
  );

  const patch = (p: Partial<ThemeRecord>) => setRecord((r) => ({ ...r, ...p }));
  const patchLinks = (p: Partial<NonNullable<ThemeRecord["links"]>>) =>
    setRecord((r) => ({ ...r, links: { ...r.links, ...p } }));
  const patchPicture = (p: Partial<NonNullable<ThemeRecord["picture"]>>) =>
    setRecord((r) => ({ ...r, picture: { ...r.picture, ...p } }));

  const preview = () => {
    router.push({
      pathname: "/(main)/(tabs)/handles/theme-preview",
      params: { handle: handle ?? "", theme: JSON.stringify(minimal(record)) },
    });
  };

  const save = () => {
    if (!handle) return;
    const recs = draft.getRecords(handle);
    const idx = recs.findIndex((r) => r.type === "txt" && r.key === "theme");
    if (tokens.isDefault) {
      if (idx >= 0) draft.deleteRecord(handle, idx);
    } else {
      const value = [JSON.stringify(minimal(record))];
      draft.setRecord(handle, idx >= 0 ? idx : null, { type: "txt", key: "theme", value });
    }
    router.back();
  };

  // ── control building blocks ───────────────────────────────────────────────
  const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
    <View style={styles.section}>
      <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>{title}</Text>
      {children}
    </View>
  );
  const Segmented = <T extends string>({
    options,
    value,
    onChange,
  }: {
    options: { label: string; value: T }[];
    value: T;
    onChange: (v: T) => void;
  }) => (
    <View style={[styles.segment, { backgroundColor: colors.surfaceSunken }]}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            style={[styles.segmentItem, on && { backgroundColor: colors.card }]}
          >
            <Text style={{ fontSize: 13, fontWeight: on ? "600" : "500", color: on ? colors.text : colors.textSecondary }}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={{ paddingTop: headerHeight + 8, paddingBottom: insets.bottom + 110, paddingHorizontal: 18 }}>
        {/* Gallery of starting points. The base-nacho entry is the native look
            (no custom theme) — shown first, labelled "Default", with a grouped-
            list preview rather than a themed background. */}
        <Section title="Theme">
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingVertical: 2 }}>
            {EDITOR.gallery.map((g) => {
              const gt = resolve(g.record);
              const isDefaultCard = gt.isDefault;
              const on = JSON.stringify(minimal(record)) === JSON.stringify(minimal(g.record));
              return (
                <Pressable key={g.name} onPress={() => setRecord(g.record)} style={[styles.galleryCard, on && { borderColor: colors.text, borderWidth: 2 }]}>
                  {isDefaultCard ? (
                    <View style={{ flex: 1, borderRadius: 10, overflow: "hidden", backgroundColor: colors.surfaceSunken, alignItems: "center", justifyContent: "center", gap: 5 }}>
                      <View style={{ width: 36, height: 7, borderRadius: 3.5, backgroundColor: colors.card }} />
                      <View style={{ width: 36, height: 7, borderRadius: 3.5, backgroundColor: colors.card }} />
                      <View style={{ width: 36, height: 7, borderRadius: 3.5, backgroundColor: colors.card }} />
                    </View>
                  ) : (
                    <View style={{ flex: 1, borderRadius: 10, overflow: "hidden", backgroundColor: gt.background.color, alignItems: "center", justifyContent: "center" }}>
                      <View style={{ width: 26, height: 26, borderRadius: gt.picture.radius === "50%" ? 13 : 6, backgroundColor: gt.link.fill ?? gt.text }} />
                    </View>
                  )}
                  <Text style={{ marginTop: 6, fontSize: 12, fontWeight: "500", color: colors.text, textAlign: "center" }}>
                    {isDefaultCard ? "Default" : g.name}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
          <Text style={{ marginTop: 10, fontSize: 12, color: colors.textSecondary, lineHeight: 16 }}>
            Default keeps the standard native look. Any change below turns it into a custom theme.
          </Text>
          <Pressable
            onPress={() => router.push("/(main)/(tabs)/handles/theme-lab")}
            style={{ marginTop: 10, alignSelf: "flex-start" }}
          >
            <Text style={{ fontSize: 13, fontWeight: "600", color: colors.textSecondary, textDecorationLine: "underline" }}>
              🧪 Theme lab (native-styled test)
            </Text>
          </Pressable>
        </Section>

        <Section title="Background">
          <View style={styles.swatchRow}>
            {EDITOR.backgrounds.map((bg) => (
              <BgSwatch key={bg} bg={bg} selected={eff.bg === bg} onPress={() => patch({ bg })} />
            ))}
          </View>
        </Section>

        <Section title="Font">
          <Segmented<FontName>
            value={eff.font}
            onChange={(font) => patch({ font })}
            options={[
              { label: "Inter", value: "inter" },
              { label: "Lexend", value: "lexend" },
              { label: "Serif", value: "serif" },
              { label: "Mono", value: "mono" },
            ]}
          />
        </Section>

        <Section title="Labels">
          <Segmented<LabelCase>
            value={eff.labels}
            onChange={(labels) => patch({ labels })}
            options={[
              { label: "Normal", value: "normal" },
              { label: "lower", value: "lower" },
              { label: "UPPER", value: "upper" },
            ]}
          />
        </Section>

        <Section title="Link colour">
          <View style={styles.swatchRow}>
            {EDITOR.linkFills.map((fill) => (
              <ColorSwatch key={fill} color={fill} selected={eff.fill.toUpperCase() === fill.toUpperCase()} onPress={() => patchLinks({ fill })} />
            ))}
          </View>
        </Section>

        <Section title="Link shape">
          <Segmented<LinkShape>
            value={eff.shape}
            onChange={(shape) => patchLinks({ shape })}
            options={[
              { label: "Round", value: "round" },
              { label: "Soft", value: "soft" },
              { label: "Square", value: "square" },
              { label: "Clip", value: "clipped" },
            ]}
          />
        </Section>

        <Section title="Link style">
          <Segmented<LinkStyle>
            value={eff.style}
            onChange={(style) => patchLinks({ style })}
            options={[
              { label: "Fill", value: "fill" },
              { label: "Soft", value: "soft" },
              { label: "Outline", value: "outline" },
              { label: "Hard", value: "hard" },
            ]}
          />
        </Section>

        <Section title="Icons">
          <Segmented<IconStyle>
            value={eff.icons}
            onChange={(icons) => patchLinks({ icons })}
            options={[
              { label: "Colour", value: "colour" },
              { label: "Outline", value: "outline" },
              { label: "None", value: "none" },
            ]}
          />
        </Section>

        <Section title="Pay button">
          <View style={styles.swatchRow}>
            {EDITOR.payColours.map((c) => (
              <ColorSwatch key={c} color={c} selected={eff.pay.toUpperCase() === c.toUpperCase()} onPress={() => patch({ pay: c })} />
            ))}
          </View>
        </Section>

        <Section title="Picture">
          <Segmented<PictureShape>
            value={eff.picture}
            onChange={(shape) => patchPicture({ shape })}
            options={[
              { label: "Circle", value: "circle" },
              { label: "Rounded", value: "rounded" },
              { label: "Square", value: "square" },
            ]}
          />
          <Pressable onPress={() => patchPicture({ ring: !eff.ring })} style={[styles.toggleRow, { borderColor: colors.border }]}>
            <Text style={{ fontSize: 15, color: colors.text }}>White ring</Text>
            <View style={[styles.toggle, { backgroundColor: eff.ring ? colors.accent : colors.surfaceSunken }]}>
              <View style={[styles.toggleKnob, { alignSelf: eff.ring ? "flex-end" : "flex-start" }]} />
            </View>
          </Pressable>
        </Section>

        {b.details ? (
          <Section title="Details">
            <Pressable onPress={() => patch({ details: !eff.details })} style={[styles.toggleRow, { borderColor: colors.border }]}>
              <Text style={{ fontSize: 15, color: colors.text }}>{base === "terminal" ? "Terminal chrome" : "Phosphor frame"}</Text>
              <View style={[styles.toggle, { backgroundColor: eff.details ? colors.accent : colors.surfaceSunken }]}>
                <View style={[styles.toggleKnob, { alignSelf: eff.details ? "flex-end" : "flex-start" }]} />
              </View>
            </Pressable>
          </Section>
        ) : null}
      </ScrollView>

      {/* Sticky action bar: Preview + Save */}
      <View style={[styles.bar, { paddingBottom: insets.bottom + 10, backgroundColor: colors.background, borderColor: colors.border }]}>
        <Pressable onPress={preview} style={[styles.btn, styles.btnGhost, { borderColor: colors.border }]}>
          <Text style={{ fontSize: 16, fontWeight: "600", color: colors.text }}>Preview</Text>
        </Pressable>
        <Pressable onPress={save} style={[styles.btn, { backgroundColor: colors.text }]}>
          <Text style={{ fontSize: 16, fontWeight: "600", color: colors.background }}>Save</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: 22 },
  sectionTitle: { fontSize: 13, fontWeight: "600", marginBottom: 10, textTransform: "uppercase", letterSpacing: 0.3 },
  swatchRow: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  swatch: { width: 40, height: 40, borderRadius: 11, padding: 2, borderWidth: 2, borderColor: "transparent", alignItems: "center", justifyContent: "center" },
  swatchSel: { borderColor: "#888" },
  swatchFill: { width: 34, height: 34 },
  galleryCard: { width: 76, height: 100, borderRadius: 12, padding: 6, borderWidth: StyleSheet.hairlineWidth, borderColor: "#8884" },
  segment: { flexDirection: "row", borderRadius: 10, padding: 3, gap: 3 },
  segmentItem: { flex: 1, paddingVertical: 8, borderRadius: 8, alignItems: "center" },
  toggleRow: { marginTop: 12, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 12, paddingHorizontal: 14, borderRadius: 12, borderWidth: StyleSheet.hairlineWidth },
  toggle: { width: 46, height: 28, borderRadius: 14, padding: 3, justifyContent: "center" },
  toggleKnob: { width: 22, height: 22, borderRadius: 11, backgroundColor: "#FFFFFF" },
  bar: { position: "absolute", left: 0, right: 0, bottom: 0, flexDirection: "row", gap: 12, paddingHorizontal: 18, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth },
  btn: { flex: 1, height: 50, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  btnGhost: { borderWidth: 1.5 },
});
