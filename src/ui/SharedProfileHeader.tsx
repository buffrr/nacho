import React from "react";
import { View, Text, StyleSheet } from "react-native";
import Svg, { Rect, Path, SvgXml } from "react-native-svg";
import { AlertCircle } from "@/ui/icons";
import { keynameAvatarSvg } from "@/ui/keynameAvatar";
import type { TintTokens } from "@/profileTint";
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
  tokens: TintTokens;
}) {
  const text = tokens.text;
  const statusColor = unverified ? "#D9534F" : pill.fg;
  const showStatus = unverified || sovereign;

  return (
    <View style={styles.wrap}>
      <View style={{ width: 76, height: 76 }}>
        <SvgXml xml={keynameAvatarSvg(handle, 76, "knsh" + handle.replace(/[^a-z0-9]/gi, ""))} width={76} height={76} />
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
  row: { marginTop: 6, flexDirection: "row", alignItems: "center", gap: 6 },
});
