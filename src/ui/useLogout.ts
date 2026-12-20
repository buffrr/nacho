import { useCallback } from "react";
import { Alert } from "react-native";
import { useStore } from "@/Store";

// Shared "Log out" action for the app menu (Trust / Settings / Log out). Clears
// the seed + session from this device; the passkey (in iCloud / Google Password
// Manager) and the 12 words are untouched, so either one signs back in. Keeps
// the account label for the "create another?" warning.
export function useLogout(): () => void {
  const { wipeEverything } = useStore();
  return useCallback(() => {
    Alert.alert(
      "Log out?",
      "You'll need your passkey or your 12-word recovery phrase to sign back in.",
      [
        { text: "Log out", style: "destructive", onPress: () => void wipeEverything() },
        { text: "Cancel", style: "cancel" },
      ],
    );
  }, [wipeEverything]);
}
