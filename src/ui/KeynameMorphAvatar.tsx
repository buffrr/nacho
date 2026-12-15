import React, { useMemo } from "react";
import { View, type ViewStyle } from "react-native";
import { SvgXml } from "react-native-svg";
import { keynameAvatarSvg } from "@/ui/keynameAvatar";

// Default fallback (Android / web until the native Android morph lands): the
// static avatar-v1 seal via react-native-svg — no morph, just the current name's
// avatar. iOS uses the native morphing view (KeynameMorphAvatar.ios.tsx).
export function KeynameMorphAvatar({
  name,
  size = 80,
  style,
}: {
  name: string;
  phase?: "idle" | "resolving" | "landing";
  size?: number;
  style?: ViewStyle;
}) {
  const prefix = "mk" + name.replace(/[^a-z0-9]/gi, "");
  const xml = useMemo(() => keynameAvatarSvg(name, size, prefix), [name, size, prefix]);
  return (
    <View style={[{ width: size, height: size }, style]}>
      <SvgXml xml={xml} width={size} height={size} />
    </View>
  );
}
