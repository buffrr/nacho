import React from "react";
import { View, Text, StyleSheet } from "react-native";
import Svg, { Defs, LinearGradient, Stop, Circle, Rect, Path } from "react-native-svg";
import { AtSign, AlertCircle } from "@/ui/icons";
import type { Tokens } from "@/profileTheme";
import type { Pill } from "@/handleTile";

// The shared profile header on the owned handle page — avatar / name / status
// pill — rendered in RN and coloured from `tokens`. This is the OWNER's view, so
// the status row mirrors the owner handle view exactly: the real resolution
// status (its `pill`, e.g. "Sovereign"), or an "Unverified" warning when the last
// resolution couldn't be verified. It is NOT the visitor-facing "verified with
// your trust anchor" line — that belongs to the resolved profile page.

function Seal({ fill, size = 16 }: { fill: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Rect x="4.5" y="4.5" width="15" height="15" rx="4" fill={fill} />
      <Rect x="4.5" y="4.5" width="15" height="15" rx="4" fill={fill} transform="rotate(45 12 12)" />
      <Path d="M8.4 12.3l2.5 2.5 4.7-5.1" fill="none" stroke="#FFFFFF" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function SharedProfileHeader({
  handle,
  pill,
  sovereign,
  unverified,
  tokens,
}: {
  handle: string;
  pill: Pill;
  sovereign: boolean;
  // The last resolution couldn't be verified by a configured anchor.
  unverified?: boolean;
  tokens: Tokens;
}) {
  const text = tokens.text;
  const [avTop, avBottom] = tokens.dark ? ["#555265", "#2D283F"] : ["#A6BFDE", "#7580BA"];
  const statusColor = unverified ? "#D9534F" : pill.fg;
  const showStatus = unverified || sovereign;

  return (
    <View style={styles.wrap}>
      <View style={{ width: 76, height: 76 }}>
        <Svg width={76} height={76}>
          <Defs>
            <LinearGradient id="shAv" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={avTop} />
              <Stop offset="1" stopColor={avBottom} />
            </LinearGradient>
          </Defs>
          <Circle cx={38} cy={38} r={38} fill="url(#shAv)" />
        </Svg>
        <View style={[StyleSheet.absoluteFill, styles.center]}>
          <AtSign size={38} color="#FFFFFF" />
        </View>
      </View>

      <Text style={{ marginTop: 8, fontSize: 22, fontWeight: "700", color: text }}>{handle}</Text>

      {showStatus ? (
        <View style={styles.row}>
          {unverified ? <AlertCircle size={14} color={statusColor} /> : <Seal fill={statusColor} />}
          <Text style={{ fontSize: 13, color: statusColor }}>{unverified ? "Unverified" : pill.label}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: "center", paddingTop: 10, paddingBottom: 12 },
  center: { alignItems: "center", justifyContent: "center" },
  row: { marginTop: 6, flexDirection: "row", alignItems: "center", gap: 6 },
});
