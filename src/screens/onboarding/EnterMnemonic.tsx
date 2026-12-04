import React, { useState, useRef, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
} from "react-native";
import { Redirect, Stack, useLocalSearchParams } from "expo-router";
import { useStore, type HandlesMap } from "@/Store";
import { validateMnemonic, xprvFromMnemonic, xpubFromXprv } from "@/keys";
import { discoverOwned } from "@/fabric";
import {
  PASSKEYS_ENABLED,
  getSeedFromPasskey,
  isPasskeySupported,
} from "@/passkey";
import { usePendingKeystore } from "@/PendingKeystore";
import { Button } from "@/ui/Button";
import { ScreenSubtitle } from "@/ui/ScreenSubtitle";
import { Layout } from "@/ui/Layout";
import { Message } from "@/ui/Message";
import { Colors, useTheme } from "@/theme";

export default function () {
  const { pending } = usePendingKeystore();
  const xpub = pending?.xpub ?? "";
  const handles = pending?.handles;
  const isNew = handles === undefined;
  type ValidationError = "invalid" | "mismatch" | null;

  const { setupKeystore, markSeedBackedUp, recordPasskey } = useStore();
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [inputWords, setInputWords] = useState<string[]>(Array(12).fill(""));
  const [error, setError] = useState<ValidationError>(null);
  const inputRefs = useRef<(TextInput | null)[]>(Array(12).fill(null));

  // Seed-only restore: no backup file to verify against — derive the keys and
  // discover the owned handles from the network instead. `restore=1` marks the
  // intentional seed-only entry (so a stray no-pending visit still bounces).
  const { restore } = useLocalSearchParams<{ restore?: string }>();
  const seedOnly = !pending && restore === "1";
  const [discovering, setDiscovering] = useState(false);

  const handleWordChange = (index: number, value: string) => {
    const newWords = [...inputWords];
    newWords[index] = value.toLowerCase().trim();
    setInputWords(newWords);

    if (error) {
      setError(null);
    }
  };

  const handleContinue = async () => {
    setError(null);

    const mnemonic = inputWords.join(" ");
    if (!validateMnemonic(mnemonic)) {
      setError("invalid");
      return;
    }
    const xprv = xprvFromMnemonic(mnemonic);

    if (!seedOnly) {
      // Backup-file flow: the seed must match the keystore it's confirming.
      if (xpub !== xpubFromXprv(xprv)) {
        setError("mismatch");
        return;
      }
      setupKeystore(xprv, handles || {}, mnemonic);
      void markSeedBackedUp();
      return;
    }

    // Seed-only restore: discover + forward-verify the handles this seed owns,
    // then set up the keystore. Relays unreachable → restore anyway (handles
    // reappear once online via the keystore refresh).
    setDiscovering(true);
    await restoreFromSeed(xprv, mnemonic);
  };

  // Shared seed-restore tail: discover the handles this seed owns and set up the
  // keystore. `credentialId` is set when the seed came from a passkey (so we
  // remember a passkey backs it). Caller flips `discovering` first.
  const restoreFromSeed = async (
    xprv: string,
    mnemonic: string,
    credentialId?: string,
  ) => {
    let handlesMap: HandlesMap = {};
    try {
      const found = await discoverOwned(xpubFromXprv(xprv));
      handlesMap = Object.fromEntries(
        found.map((f) => [
          f.handle,
          { source: "derived" as const, path: f.path, onboarded: true },
        ]),
      );
    } catch {
      // keep handlesMap empty; the seed is still valid and gets restored
    }
    await setupKeystore(xprv, handlesMap, mnemonic);
    if (credentialId) void recordPasskey(credentialId);
    void markSeedBackedUp();
  };

  // Restore by selecting the user's nacho passkey — it re-derives the same seed
  // via PRF, so no 12 words to type. Cancel / unsupported → no-op (the seed
  // fields stay available).
  const canPasskeyRestore =
    seedOnly && PASSKEYS_ENABLED && isPasskeySupported();
  const restoreWithPasskey = async () => {
    setError(null);
    setDiscovering(true);
    try {
      const pk = await getSeedFromPasskey();
      if (!pk) {
        setDiscovering(false);
        return;
      }
      await restoreFromSeed(pk.xprv, pk.mnemonic, pk.credentialId);
    } catch {
      setDiscovering(false);
    }
  };

  const getMessage = (error: ValidationError): string => {
    switch (error) {
      case "invalid":
        return "The entered seed phrase is not valid. Please check your words.";
      case "mismatch":
        if (isNew) {
          return "The entered seed phrase doesn't match. Please try again.";
        } else {
          return "The entered seed phrase doesn't correspond to the keystore. Please try again.";
        }
      default:
        return "";
    }
  };

  const isComplete = inputWords.every((word) => word.length > 0);

  // No pending keystore AND not an intentional seed-only restore (e.g. a stray
  // deep-link / web reload) → nothing to do; bounce back to onboarding.
  if (!pending && !seedOnly) return <Redirect href="/(onboarding)" />;

  return (
    <Layout
      underHeader
      footer={
        <>
          <Button
            text={
              discovering ? "Restoring…" : seedOnly ? "Restore" : "Verify seed phrase"
            }
            onPress={handleContinue}
            type="main"
            disabled={!isComplete || discovering}
          />
          {canPasskeyRestore && (
            <Button
              text="Use a passkey instead"
              onPress={restoreWithPasskey}
              type="secondary"
              disabled={discovering}
            />
          )}
        </>
      }
    >
      <Stack.Screen
        options={{ title: seedOnly ? "Restore from seed" : isNew ? "Confirm seed phrase" : "Enter seed phrase" }}
      />
      <ScreenSubtitle>
        {seedOnly
          ? "Enter your 12-word seed phrase."
          : isNew
            ? "Enter your 12-word seed phrase to confirm you've saved it correctly."
            : "Enter your 12-word seed phrase to confirm you have the private key associated with the keystore."}
      </ScreenSubtitle>

      <View style={styles.inputContainer}>
        {inputWords.map((word, index) => (
          <TouchableOpacity
            key={index}
            style={styles.wordInputContainer}
            onPress={() => inputRefs.current[index]?.focus()}
          >
            <Text style={styles.wordInputNumber}>{index + 1}.</Text>
            <TextInput
              ref={(ref) => {
                inputRefs.current[index] = ref;
              }}
              style={styles.wordInput}
              value={word}
              onChangeText={(value) => handleWordChange(index, value)}
              placeholder=""
              placeholderTextColor={colors.placeholder}
              selectionColor={colors.text}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="off"
            />
          </TouchableOpacity>
        ))}
      </View>

      {error && <Message message={getMessage(error)} type="error" />}
    </Layout>
  );
}

const makeStyles = (c: Colors) =>
  StyleSheet.create({
    inputContainer: {
      flexDirection: "row",
      flexWrap: "wrap",
      justifyContent: "space-between",
      marginTop: 4,
      marginBottom: 30,
    },
    wordInputContainer: {
      width: "48%",
      backgroundColor: c.field,
      borderRadius: 10,
      paddingVertical: 13,
      paddingHorizontal: 14,
      marginBottom: 10,
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      minWidth: 0,
    },
    wordInputNumber: {
      fontSize: 14,
      color: c.textMuted,
      fontWeight: "500",
      minWidth: 18,
    },
    wordInput: {
      flex: 1,
      fontSize: 14,
      fontWeight: "400",
      color: c.text,
      padding: 0,
      margin: 0,
      textAlign: "left",
      minWidth: 0,
      // @ts-ignore - web-only style to remove focus outline
      outlineStyle: "none",
    } as any,
  });
