import { Platform } from "react-native";
import { requireNativeModule } from "expo";

// Thin wrapper over the native TabBarStyle module (modules/ocr). Forces the iOS
// 26 Liquid Glass tab bar to a given interface style so a dark themed profile
// gets a dark bar; "unspecified" hands it back to the system. iOS-only — a no-op
// everywhere else (and if the native module isn't linked yet, e.g. a stale dev
// build before a rebuild).
type Native = {
  set: (style: "dark" | "light" | "unspecified") => void;
  setHidden: (hidden: boolean) => void;
};

let native: Native | null = null;
if (Platform.OS === "ios") {
  try {
    native = requireNativeModule("TabBarStyle");
  } catch {
    native = null;
  }
}

export function setTabBarStyle(style: "dark" | "light" | "unspecified") {
  try {
    native?.set(style);
  } catch {
    // never let a cosmetic call crash a render
  }
}

export function setTabBarHidden(hidden: boolean) {
  try {
    native?.setHidden(hidden);
  } catch {
    // never let a cosmetic call crash a render
  }
}
