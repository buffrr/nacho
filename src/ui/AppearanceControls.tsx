import React, { useMemo } from "react";
import { View, Text, ScrollView, Pressable, StyleSheet } from "react-native";
import Svg, { Defs, LinearGradient, Stop, Rect } from "react-native-svg";
import type { Colors } from "@/theme";
import {
  BASES,
  EDITOR,
  GRADIENTS,
  resolve,
  minimal,
  type ThemeRecord,
  type FontName,
  type LabelCase,
  type LinkShape,
  type LinkStyle,
  type IconStyle,
  type PictureShape,
  type GradientName,
} from "@/profileTheme";

// The profile-theme picker controls (gallery + swatches + segmented options).
// Controlled: takes the current ThemeRecord and emits the next one on each edit.
// Shared by the Appearance screen and the Appearance tab on the handle page, so
// the handle page's header can recolour live as you pick.

const isGradient = (bg: string): bg is GradientName => bg in GRADIENTS;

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

function ColorSwatch({ color, selected, colors, onPress }: { color: string; selected: boolean; colors: Colors; onPress: () => void }) {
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

export function AppearanceControls({
  record,
  onChange,
  colors,
}: {
  record: ThemeRecord;
  onChange: (next: ThemeRecord) => void;
  colors: Colors;
}) {
  const base = record.base ?? "nacho";
  const b = BASES[base];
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

  const patch = (p: Partial<ThemeRecord>) => onChange({ ...record, ...p });
  const patchLinks = (p: Partial<NonNullable<ThemeRecord["links"]>>) => onChange({ ...record, links: { ...record.links, ...p } });
  const patchPicture = (p: Partial<NonNullable<ThemeRecord["picture"]>>) => onChange({ ...record, picture: { ...record.picture, ...p } });

  const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
    <View style={styles.section}>
      <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>{title}</Text>
      {children}
    </View>
  );
  const Segmented = <T extends string>({ options, value, onPick }: { options: { label: string; value: T }[]; value: T; onPick: (v: T) => void }) => (
    <View style={[styles.segment, { backgroundColor: colors.surfaceSunken }]}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable key={o.value} onPress={() => onPick(o.value)} style={[styles.segmentItem, on && { backgroundColor: colors.card }]}>
            <Text style={{ fontSize: 13, fontWeight: on ? "600" : "500", color: on ? colors.text : colors.textSecondary }}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );

  return (
    <View>
      <Section title="Theme">
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingVertical: 2 }}>
          {EDITOR.gallery.map((g) => {
            const gt = resolve(g.record);
            const isDefaultCard = gt.isDefault;
            const on = JSON.stringify(minimal(record)) === JSON.stringify(minimal(g.record));
            return (
              <Pressable key={g.name} onPress={() => onChange(g.record)} style={[styles.galleryCard, on && { borderColor: colors.text, borderWidth: 2 }]}>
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
                <Text style={{ marginTop: 6, fontSize: 12, fontWeight: "500", color: colors.text, textAlign: "center" }}>{isDefaultCard ? "Default" : g.name}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
        <Text style={{ marginTop: 10, fontSize: 12, color: colors.textSecondary, lineHeight: 16 }}>
          Default keeps the standard native look. Any change below turns it into a custom theme.
        </Text>
      </Section>

      <Section title="Background">
        <View style={styles.swatchRow}>
          {EDITOR.backgrounds.map((bg) => (
            <BgSwatch key={bg} bg={bg} selected={eff.bg === bg} onPress={() => patch({ bg })} />
          ))}
        </View>
      </Section>

      <Section title="Font">
        <Segmented<FontName> value={eff.font} onPick={(font) => patch({ font })} options={[{ label: "Inter", value: "inter" }, { label: "Lexend", value: "lexend" }, { label: "Serif", value: "serif" }, { label: "Mono", value: "mono" }]} />
      </Section>

      <Section title="Labels">
        <Segmented<LabelCase> value={eff.labels} onPick={(labels) => patch({ labels })} options={[{ label: "Normal", value: "normal" }, { label: "lower", value: "lower" }, { label: "UPPER", value: "upper" }]} />
      </Section>

      <Section title="Link colour">
        <View style={styles.swatchRow}>
          {EDITOR.linkFills.map((fill) => (
            <ColorSwatch key={fill} color={fill} colors={colors} selected={eff.fill.toUpperCase() === fill.toUpperCase()} onPress={() => patchLinks({ fill })} />
          ))}
        </View>
      </Section>

      <Section title="Link shape">
        <Segmented<LinkShape> value={eff.shape} onPick={(shape) => patchLinks({ shape })} options={[{ label: "Round", value: "round" }, { label: "Soft", value: "soft" }, { label: "Square", value: "square" }, { label: "Clip", value: "clipped" }]} />
      </Section>

      <Section title="Link style">
        <Segmented<LinkStyle> value={eff.style} onPick={(style) => patchLinks({ style })} options={[{ label: "Fill", value: "fill" }, { label: "Soft", value: "soft" }, { label: "Outline", value: "outline" }, { label: "Hard", value: "hard" }]} />
      </Section>

      <Section title="Icons">
        <Segmented<IconStyle> value={eff.icons} onPick={(icons) => patchLinks({ icons })} options={[{ label: "Colour", value: "colour" }, { label: "Outline", value: "outline" }, { label: "None", value: "none" }]} />
      </Section>

      <Section title="Pay button">
        <View style={styles.swatchRow}>
          {EDITOR.payColours.map((c) => (
            <ColorSwatch key={c} color={c} colors={colors} selected={eff.pay.toUpperCase() === c.toUpperCase()} onPress={() => patch({ pay: c })} />
          ))}
        </View>
      </Section>

      <Section title="Picture">
        <Segmented<PictureShape> value={eff.picture} onPick={(shape) => patchPicture({ shape })} options={[{ label: "Circle", value: "circle" }, { label: "Rounded", value: "rounded" }, { label: "Square", value: "square" }]} />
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
});
