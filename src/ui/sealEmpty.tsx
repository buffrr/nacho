import React from "react";
import { View, StyleSheet } from "react-native";
import { SvgXml } from "react-native-svg";
import { Text } from "@/ui/text";
import { keynameAvatarSvg } from "@/ui/keynameAvatar";
import { ActionFooter } from "@/ui/actionFooter";
import { useTheme } from "@/theme";

type Action = { label: string; onPress: () => void };

// The Handles empty state, in plain RN so it can show the keyname avatar SEAL —
// the app's identity glyph — rather than an SF symbol (which is all the native
// NativeEmpty can render). The seal is a neutral placeholder (a deterministic
// "yourname@bitcoin" seal): "your keyname's seal lands here". Mirrors
// NativeEmpty's layout — block in the upper third, actions pinned to the bottom.
export function SealEmpty({
  title,
  message,
  primary,
  secondary,
}: {
  title: string;
  message?: string;
  primary?: Action;
  secondary?: Action;
}) {
  const { colors } = useTheme();
  const seal = React.useMemo(() => keynameAvatarSvg("yourname@bitcoin", 96, "knempty"), []);
  return (
    <>
      <View style={styles.wrap}>
        <SvgXml xml={seal} width={96} height={96} />
        <View style={{ marginTop: 20 }}>
          <Text textStyle={{ fontSize: 22, fontWeight: "700", color: colors.text, textAlign: "center" }}>
            {title}
          </Text>
        </View>
        {message ? (
          <View style={{ marginTop: 8 }}>
            <Text textStyle={{ fontSize: 15, lineHeight: 20, color: colors.textSecondary, textAlign: "center" }}>
              {message}
            </Text>
          </View>
        ) : null}
      </View>
      {primary || secondary ? <ActionFooter primary={primary} secondary={secondary} /> : null}
    </>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, alignItems: "center", paddingTop: 96, paddingHorizontal: 40 },
});
