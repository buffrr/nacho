import React, { useState } from "react";
import { Alert } from "react-native";
import * as Clipboard from "expo-clipboard";
import { Stack, useLocalSearchParams } from "expo-router";
import { Host } from "@expo/ui";
import { FieldGroup } from "@/ui/fieldGroup";
import { Text } from "@/ui/text";
import { ListItem } from "@/ui/listItem";
import { Icon } from "@/ui/icon";
import { useTheme, boundedHost } from "@/theme";
import { useStore } from "@/Store";
import { authenticate } from "@/auth";

// Export one handle's private key. This is the per-handle key only (for a
// derived handle, the scalar at its path) — never the master seed, so it exposes
// just this handle. It's the universal bridge: import it into the web UI or
// another device. Gated behind device auth, with a blunt warning.
export default function ShowSecretKey() {
  const { scheme, colors } = useTheme();
  const { handle } = useLocalSearchParams<{ handle: string }>();
  const { getSigningKey } = useStore();
  const [key, setKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const reveal = async () => {
    if (!(await authenticate(`Reveal the secret key for ${handle}`))) return;
    const k = await getSigningKey(handle);
    if (!k) {
      Alert.alert("No key", "This keyname's key isn't available on this device.");
      return;
    }
    setKey(k);
  };

  const copy = async () => {
    if (!key) return;
    await Clipboard.setStringAsync(key);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <>
      <Stack.Screen options={{ title: "Secret key" }} />
      <Host style={boundedHost} colorScheme={scheme}>
        <FieldGroup>
          <FieldGroup.Section>
            <ListItem
              leading={<Icon name="exclamationmark.triangle.fill" size={20} color={colors.statusAmberFg} />}
            >
              <Text textStyle={{ color: colors.textSecondary }}>
                {`This is the private key for ${handle}. Anyone who has it can sign as this keyname. It controls this keyname only — not your other keynames. Keep it secret; paste it only into nacho on a device you trust.`}
              </Text>
            </ListItem>
          </FieldGroup.Section>

          {key ? (
            <FieldGroup.Section title="Private key">
              <ListItem
                trailing={
                  <Icon
                    name={copied ? "checkmark.circle.fill" : "doc.on.doc"}
                    size={20}
                    color={copied ? colors.statusGreenFg : colors.accent}
                  />
                }
                supportingText={copied ? "Copied" : "Tap to copy"}
                onPress={copy}
              >
                <Text textStyle={{ fontFamily: "monospace", fontSize: 13 }}>{key}</Text>
              </ListItem>
            </FieldGroup.Section>
          ) : (
            <FieldGroup.Section>
              <ListItem
                leading={<Icon name="key" size={22} color={colors.accent} />}
                trailing={<Icon name="chevron.forward" size={14} color={colors.chevron} />}
                onPress={reveal}
              >
                <Text textStyle={{ color: colors.accent, fontWeight: "600" }}>Reveal secret key</Text>
              </ListItem>
              <FieldGroup.SectionFooter>
                <Text textStyle={{ fontSize: 12, color: colors.textSecondary }}>
                  Make sure no one is watching your screen.
                </Text>
              </FieldGroup.SectionFooter>
            </FieldGroup.Section>
          )}
        </FieldGroup>
      </Host>
    </>
  );
}
