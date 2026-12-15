import React from "react";
import { View, ActivityIndicator, type ViewStyle } from "react-native";
import { useTheme } from "@/theme";

// Default fallback (web / non-mobile). The app ships iOS (KeynameVacuumLoader.ios.tsx)
// and Android (KeynameVacuumLoader.android.tsx) native vacuum loaders; this stub only
// stands in on platforms without the native view, and keeps the type resolvable.
export function KeynameVacuumLoader({
  style,
}: {
  phase?: "resolving" | "resolved" | "failed";
  onFinished?: () => void;
  style?: ViewStyle;
}) {
  const { colors } = useTheme();
  return (
    <View style={[{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.background }, style]}>
      <ActivityIndicator color={colors.text} />
    </View>
  );
}
