import type { Colors } from "@/theme";
import { SEAL_ORANGE, SOVEREIGN_GREEN, type Tokens } from "@/profileTheme";

// The "default theme" for the native profile renderer: the standard iOS look,
// expressed as theme Tokens in the app's own colours. So the default and every
// custom theme go through ONE native implementation (ThemedProfileView) — same
// layout, spacing and polish, only the colours differ.
export function appDefaultTokens(colors: Colors, dark: boolean): Tokens {
  return {
    isDefault: true,
    base: "nacho",
    details: null,
    background: { color: colors.background, gradient: null, radial: false },
    dark,
    text: colors.text,
    accent: null,
    font: { name: "inter", family: "Inter", css: "Inter, system-ui, sans-serif" },
    labels: "normal",
    link: {
      fill: colors.card,
      text: colors.text,
      borderColor: null,
      borderWidth: 0,
      shadow: "none",
      shadowColor: null,
      radius: 14,
      clipped: false,
      clipSize: 7,
      gap: 8,
    },
    icons: "colour",
    pay: { fill: colors.card, text: colors.text, borderColor: null, borderWidth: 0, shadow: "none", shadowColor: null, glow: null },
    picture: { shape: "circle", radius: "50%", ring: false, outline: null, plain: false, glow: null },
    seal: { fill: SEAL_ORANGE, tick: "#FFFFFF", outline: null, glow: false },
    sovereign: { fill: SOVEREIGN_GREEN, outline: null },
    fx: { wobble: false, scanlines: null, glow: null },
  };
}
