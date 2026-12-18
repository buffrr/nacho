import type { Colors } from "@/theme";
import type { TintTokens } from "@/profileTint";

// The app's Default look expressed as TintTokens, so the profile renderer has ONE
// path: neutral tokens = Default, tinted tokens = a tint. In Default the wash
// equals the page colour, so no header gradient shows. Primary text + the Pay
// button are the fixed colours the tint never changes (spec).
export function appDefaultTokens(colors: Colors, dark: boolean, tintIcons = false): TintTokens {
  return {
    isDefault: true,
    dark,
    tintIcons,
    page: colors.background,
    wash: colors.background, // flat — no wash in Default
    row: colors.card,
    line: dark ? "rgba(255,255,255,0.09)" : "rgba(0,0,0,0.06)",
    secondary: colors.textSecondary,
    button: colors.card,
    text: colors.text,
    payBg: dark ? "#FFFFFF" : "#1C1917",
    payText: dark ? "#131316" : "#FFFFFF",
    // Hue-based; filled in by resolveTint and merged over these when tintIcons is on.
    iconChip: "",
    iconFg: "",
  };
}
