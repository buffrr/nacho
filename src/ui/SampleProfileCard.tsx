import React from "react";
import { View, Text, StyleSheet } from "react-native";
import Svg, { Rect, Path } from "react-native-svg";
import { Avatar } from "@/ui/Avatar";
import { Bitcoin, ExternalLink, XTwitter, Instagram, Globe } from "@/ui/icons";
import { Colors, useTheme } from "@/theme";

// A fixed sample profile shown as a self-contained figure on onboarding screen 2
// ("Look up anyone"). It's one white card: avatar + keyname, a "Pay" affordance,
// and a Verified-accounts list (X / Instagram / Website), each row carrying the
// orange verified seal — the one claim no link page can make.
const SAMPLE_HANDLE = "alice@bitcoin";

// The verified seal — two rounded squares (one rotated 45°) + a white check, in
// the brand orange. Matches the record "verified" seal across the app.
function Seal({ size = 18 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="3 3 18 18">
      <Rect x={4.5} y={4.5} width={15} height={15} rx={4} fill="#E66C1A" />
      <Rect x={4.5} y={4.5} width={15} height={15} rx={4} fill="#E66C1A" transform="rotate(45 12 12)" />
      <Path d="M8.4 12.3l2.5 2.5 4.7-5.1" fill="none" stroke="#FFFFFF" strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function SampleProfileCard() {
  const { colors } = useTheme();
  const styles = React.useMemo(() => makeStyles(colors), [colors]);

  // Ink tile icons invert with the theme: tile = primary ink, glyph = screen bg.
  const glyph = colors.background;
  const rows: { icon: React.ReactNode; label: string; value: string }[] = [
    { icon: <XTwitter size={14} color={glyph} />, label: "X", value: "@yourhandle" },
    { icon: <Instagram size={16} color={glyph} />, label: "Instagram", value: "@yourhandle" },
    { icon: <Globe size={16} color={glyph} />, label: "Website", value: "example.com" },
  ];

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Avatar handle={SAMPLE_HANDLE} size={72} />
        <Text style={styles.handle}>{SAMPLE_HANDLE}</Text>
      </View>

      {/* Pay — the real bitcoin: URI handoff, proof this isn't a link page. */}
      <View style={styles.payRow}>
        <View style={styles.inkTile}>
          <Bitcoin size={17} color={glyph} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.payTitle}>Pay alice</Text>
          <Text style={styles.paySub}>Opens your Bitcoin app</Text>
        </View>
        <ExternalLink size={16} color={colors.textMuted} />
      </View>

      <View>
        <Text style={styles.sectionLabel}>Verified accounts</Text>
        {rows.map((r, i) => (
          <View key={r.label}>
            <View style={styles.row}>
              <View style={styles.inkTile}>{r.icon}</View>
              <Text style={styles.rowLabel}>{r.label}</Text>
              <Text style={styles.rowValue} numberOfLines={1}>
                {r.value}
              </Text>
              <Seal size={18} />
            </View>
            {i < rows.length - 1 ? <View style={styles.sep} /> : null}
          </View>
        ))}
      </View>
    </View>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    card: {
      backgroundColor: c.card,
      borderRadius: 16,
      padding: 16,
      paddingTop: 24,
      paddingBottom: 12,
      gap: 16,
    },
    header: { alignItems: "center" },
    handle: {
      marginTop: 12,
      fontSize: 22,
      lineHeight: 28,
      fontWeight: "700",
      letterSpacing: -0.44,
      color: c.text,
    },
    inkTile: {
      width: 32,
      height: 32,
      borderRadius: 8,
      backgroundColor: c.text,
      alignItems: "center",
      justifyContent: "center",
    },
    payRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      minHeight: 56,
      paddingVertical: 8,
      paddingHorizontal: 12,
      borderRadius: 12,
      backgroundColor: c.field,
    },
    payTitle: { fontSize: 15, lineHeight: 22, fontWeight: "600", color: c.text },
    paySub: { fontSize: 13, lineHeight: 18, color: c.textMuted },
    sectionLabel: {
      marginBottom: 2,
      fontSize: 13,
      lineHeight: 18,
      fontWeight: "600",
      color: c.textMuted,
    },
    row: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 46 },
    rowLabel: { fontSize: 15, lineHeight: 22, fontWeight: "500", color: c.text },
    rowValue: {
      flex: 1,
      textAlign: "right",
      fontSize: 15,
      lineHeight: 22,
      color: c.textMuted,
    },
    sep: { height: StyleSheet.hairlineWidth, marginLeft: 44, backgroundColor: c.border },
  });
