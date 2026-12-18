import React, { useMemo, useState } from "react";
import { View, Text, StyleSheet } from "react-native";
import { Stack } from "expo-router";
import { useStore } from "@/Store";
import { generateMnemonic, xprvFromMnemonic } from "@/keys";
import { Button } from "@/ui/Button";
import { ScreenSubtitle } from "@/ui/ScreenSubtitle";
import { Layout } from "@/ui/Layout";
import { Colors, useTheme } from "@/theme";

// Create a new account WITHOUT a passkey: generate a 12-word seed, show it for
// the user to save, then set up the keystore. The explicit, subtle fallback for
// anyone who doesn't want a passkey (reached from the recovery-phrase screen, or
// as the only create path where passkeys aren't available). The seed is the sole
// key here, so it's shown before the account exists — never generated silently.
export default function CreateSeed() {
  const { setupKeystore, markSeedBackedUp } = useStore();
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  // Generate ONCE so the words shown are exactly the seed we save.
  const [mnemonic] = useState(() => generateMnemonic());
  const words = useMemo(() => mnemonic.split(" "), [mnemonic]);
  const [saving, setSaving] = useState(false);

  const finish = async () => {
    setSaving(true);
    await new Promise((r) => setTimeout(r, 5));
    await setupKeystore(xprvFromMnemonic(mnemonic), {}, mnemonic);
    void markSeedBackedUp(); // they just affirmed they saved the words
  };

  return (
    <Layout
      underHeader
      footer={
        <Button
          text={saving ? "Setting up…" : "I’ve saved these words"}
          onPress={finish}
          type="main"
          disabled={saving}
        />
      }
    >
      <Stack.Screen options={{ title: "Your recovery phrase" }} />
      <ScreenSubtitle>
        Write these 12 words down and keep them somewhere safe. They’re the only
        way to recover this account — nobody, including nacho, can reset them.
      </ScreenSubtitle>
      <View style={styles.grid}>
        {words.map((w, i) => (
          <View key={i} style={styles.word}>
            <Text style={styles.num}>{i + 1}.</Text>
            <Text style={styles.wtext}>{w}</Text>
          </View>
        ))}
      </View>
    </Layout>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    grid: {
      flexDirection: "row",
      flexWrap: "wrap",
      justifyContent: "space-between",
      marginTop: 4,
    },
    word: {
      width: "48%",
      backgroundColor: c.field,
      borderRadius: 10,
      paddingVertical: 13,
      paddingHorizontal: 14,
      marginBottom: 10,
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    },
    num: { fontSize: 14, color: c.textMuted, fontWeight: "500", minWidth: 18 },
    wtext: { fontSize: 14, color: c.text, fontWeight: "500" },
  });
