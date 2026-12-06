import React, { useMemo, useState } from "react";
import {
  View,
  Text,
  Modal,
  ScrollView,
  Pressable,
  StyleSheet,
  Platform,
  ToastAndroid,
} from "react-native";
import Svg, { Rect, Path } from "react-native-svg";
import * as Clipboard from "expo-clipboard";
import { qrMatrix } from "@/qr";
import { coinGlyph } from "@/coinGlyphs";
import type { PaySheet, PaySheetRow, PayMethod } from "@/payment";

// The Android / fallback pay sheet (PAY-BUTTON.md §5.2), the RN counterpart to
// the iOS SwiftUI PaySheetView. Consumes the shared PaySheet model: one combined
// Bitcoin row (expandable into its methods), stablecoin rows (copy + QR only,
// with a network note), and the other coins (Open wallet where a link exists).
// Phone leads with Open wallet; QR is a per-row toggle.

type Palette = {
  bg: string;
  card: string;
  text: string;
  muted: string;
  accent: string;
  onAccent: string;
  hairline: string;
  fieldBg: string;
};
function palette(dark: boolean, accent: string): Palette {
  return dark
    ? { bg: "#1C1C1E", card: "#2C2C2E", text: "#FFFFFF", muted: "rgba(235,235,245,0.6)", accent, onAccent: "#FFFFFF", hairline: "rgba(255,255,255,0.12)", fieldBg: "rgba(255,255,255,0.08)" }
    : { bg: "#F2F2F7", card: "#FFFFFF", text: "#000000", muted: "rgba(60,60,67,0.6)", accent, onAccent: "#FFFFFF", hairline: "rgba(0,0,0,0.1)", fieldBg: "rgba(0,0,0,0.05)" };
}

// The coin's brand logo, white on its brand-coloured squircle. Coins with no
// brand mark (silent payments, liquid) get a neutral square.
function CoinGlyph({ iconKey, size = 30 }: { iconKey: string; size?: number }) {
  const g = coinGlyph(iconKey);
  const inner = Math.round(size * 0.66);
  return (
    <View style={{ width: size, height: size, borderRadius: 8, backgroundColor: g?.color ?? "#8A857E", alignItems: "center", justifyContent: "center" }}>
      {g ? (
        <Svg width={inner} height={inner} viewBox={`0 0 ${g.vb} ${g.vb}`}>
          {g.d.map((d, i) => <Path key={i} d={d} fill="#FFFFFF" fillRule="evenodd" />)}
        </Svg>
      ) : null}
    </View>
  );
}

function QRCode({ text, size = 220, dark }: { text: string; size?: number; dark: boolean }) {
  const matrix = useMemo(() => qrMatrix(text), [text]);
  const n = matrix.length;
  if (!n) return null;
  const quiet = 2;
  const total = n + quiet * 2;
  const cell = size / total;
  const fg = "#000000";
  return (
    <View style={{ backgroundColor: "#FFFFFF", padding: cell * quiet, borderRadius: 12 }}>
      <Svg width={size - cell * quiet * 2} height={size - cell * quiet * 2}>
        {matrix.flatMap((row, r) =>
          row.map((on, c) =>
            on ? <Rect key={`${r}-${c}`} x={c * cell} y={r * cell} width={cell + 0.5} height={cell + 0.5} fill={fg} /> : null,
          ),
        )}
      </Svg>
    </View>
  );
}

function ActionButton({
  label,
  filled,
  p,
  onPress,
}: {
  label: string;
  filled?: boolean;
  p: Palette;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.action,
        { backgroundColor: filled ? p.accent : p.fieldBg, opacity: pressed ? 0.7 : 1 },
      ]}
    >
      <Text style={{ fontSize: 15, fontWeight: "600", color: filled ? p.onAccent : p.text }}>{label}</Text>
    </Pressable>
  );
}

// Copy with feedback: the button swaps to "Copied" briefly, and on Android a
// toast names the network (PAY-BUTTON.md §8, "Tron address copied").
function CopyAction({ value, confirm, p }: { value: string; confirm: string; p: Palette }) {
  const [done, setDone] = useState(false);
  const onPress = () => {
    void Clipboard.setStringAsync(value);
    setDone(true);
    setTimeout(() => setDone(false), 1500);
    if (Platform.OS === "android") ToastAndroid.show(`${confirm} copied`, ToastAndroid.SHORT);
  };
  return <ActionButton label={done ? "Copied" : "Copy"} p={p} onPress={onPress} />;
}

function MethodView({ m, p, onOpenUrl }: { m: PayMethod; p: Palette; onOpenUrl: (u: string) => void }) {
  const [qr, setQr] = useState(false);
  return (
    <View style={{ gap: 10, paddingTop: 12 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <CoinGlyph iconKey={m.iconKey} size={24} />
        <Text style={{ fontSize: 15, fontWeight: "600", color: p.text }}>{m.label}</Text>
        <Text numberOfLines={1} style={{ marginLeft: "auto", maxWidth: 150, fontSize: 13, color: p.muted }}>{m.display}</Text>
      </View>
      <View style={styles.actionRow}>
        {m.link ? <ActionButton label="Open wallet" filled p={p} onPress={() => onOpenUrl(m.link!)} /> : null}
        <CopyAction value={m.value} confirm={m.label} p={p} />
        <ActionButton label={qr ? "Hide QR" : "QR"} p={p} onPress={() => setQr((v) => !v)} />
      </View>
      {qr ? <View style={{ alignItems: "center", paddingVertical: 8 }}><QRCode text={m.link ?? m.value} dark={false} /></View> : null}
    </View>
  );
}

function RowView({ row, p, onOpenUrl }: { row: PaySheetRow; p: Palette; onOpenUrl: (u: string) => void }) {
  const [qr, setQr] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const hasMethods = row.methods.length > 1;
  return (
    <View style={[styles.card, { backgroundColor: p.card }]}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <CoinGlyph iconKey={row.iconKey} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 16, fontWeight: "600", color: p.text }}>{row.title}</Text>
          {row.subtitle ? <Text style={{ fontSize: 13, color: p.muted, marginTop: 2 }}>{row.subtitle}</Text> : null}
        </View>
        <Text numberOfLines={1} style={{ maxWidth: 130, fontSize: 13, color: p.muted }}>{row.display}</Text>
      </View>

      <View style={[styles.actionRow, { marginTop: 12 }]}>
        {row.link ? <ActionButton label="Open wallet" filled p={p} onPress={() => onOpenUrl(row.link!)} /> : null}
        <CopyAction value={row.value} confirm={row.network ? `${row.network} address` : "Address"} p={p} />
        <ActionButton label={qr ? "Hide QR" : "QR"} p={p} onPress={() => setQr((v) => !v)} />
      </View>

      {qr ? <View style={{ alignItems: "center", paddingVertical: 12 }}><QRCode text={row.link ?? row.value} dark={false} /></View> : null}

      {row.note ? <Text style={{ fontSize: 13, color: p.muted, marginTop: 10 }}>{row.note}</Text> : null}

      {hasMethods ? (
        <Pressable onPress={() => setExpanded((v) => !v)} style={{ marginTop: 12 }}>
          <Text style={{ fontSize: 14, fontWeight: "600", color: p.accent }}>
            {expanded ? "Hide payment methods" : `All ${row.methods.length} ways to pay`}
          </Text>
        </Pressable>
      ) : null}
      {expanded ? (
        <View style={{ marginTop: 4, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: p.hairline }}>
          {row.methods.map((m) => <MethodView key={m.label + m.value} m={m} p={p} onOpenUrl={onOpenUrl} />)}
        </View>
      ) : null}
    </View>
  );
}

export function PaySheetRN({
  pay,
  visible,
  dark,
  accent,
  onClose,
  onOpenUrl,
}: {
  pay: PaySheet;
  visible: boolean;
  dark: boolean;
  accent: string;
  onClose: () => void;
  onOpenUrl: (url: string) => void;
}) {
  const p = palette(dark, accent);
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={[styles.sheet, { backgroundColor: p.bg }]}>
          <View style={styles.grabber} />
          <View style={styles.header}>
            <Text style={{ fontSize: 20, fontWeight: "700", color: p.text }}>{pay.title}</Text>
            <Pressable onPress={onClose} hitSlop={10} style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
              <Text style={{ fontSize: 16, fontWeight: "600", color: p.accent }}>Done</Text>
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 32 }}>
            {pay.rows.map((row) => <RowView key={row.id} row={row} p={p} onOpenUrl={onOpenUrl} />)}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.4)" },
  sheet: { maxHeight: "88%", borderTopLeftRadius: 20, borderTopRightRadius: 20, overflow: "hidden" },
  grabber: { alignSelf: "center", width: 36, height: 5, borderRadius: 3, backgroundColor: "rgba(128,128,128,0.4)", marginTop: 8 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingTop: 12, paddingBottom: 4 },
  card: { borderRadius: 14, padding: 16 },
  actionRow: { flexDirection: "row", gap: 8, flexWrap: "wrap" },
  action: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 10, minWidth: 64, alignItems: "center" },
});
