// Lazy font loading for themes: a profile loads ONLY the font its theme uses,
// never all four. Inter is already loaded globally (layout.tsx); the other three
// get a single Google Fonts stylesheet <link> injected per-page based on the
// resolved theme. (The editor swaps these as you preview.)
import type { FontName } from "./theme";

export const FONT_HREF: Record<FontName, string | null> = {
  inter: null, // global
  lexend: "https://fonts.googleapis.com/css2?family=Lexend:wght@400;500;600;700&display=swap",
  serif: "https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;500;600;700&display=swap",
  mono: "https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600;700&display=swap",
};
