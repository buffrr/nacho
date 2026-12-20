import { useCallback } from "react";
import { Alert } from "react-native";
import { useStore } from "@/Store";

// Shared "Log out" action for the app menu (Trust / Settings / Log out). Clears
// the seed + session from this device; the passkey (in iCloud / Google Password
// Manager) and the 12 words are untouched, so either one signs back in. Keeps
// the account label for the "create another?" warning.
export function useLogout(): () => void {
  const { wipeEverything, passkeyId } = useStore();
  return useCallback(() => {
    // A passkey already backs the seed (synced in iCloud / Google) — signing back
    // in is trivial, so keep it light. A seed-only account has no safety net
    // beyond the 12 words, so remind them to have saved those.
    const message = passkeyId
      ? "You can sign back in anytime with your passkey."
      : "Make sure you've saved your 12-word recovery phrase — it's the only way back into this account.";
    Alert.alert("Log out?", message, [
      { text: "Log out", style: "destructive", onPress: () => void wipeEverything() },
      { text: "Cancel", style: "cancel" },
    ]);
  }, [wipeEverything, passkeyId]);
}
