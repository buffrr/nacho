// nacho profile tint — a profile's theme is ONE tint: a hue + a strength.
// Replaces the old six themes entirely. Light/dark is NOT part of the theme; it
// follows the viewer's system setting. Lightness is fixed per mode, so every hue
// keeps the same contrast in both modes.
//
// Ported verbatim from the mobile app (src/profileTint.ts) so the web and the app
// resolve a tint identically — the only difference is the keynameAvatar import.

import { avatarDigest, avatarParams, oklchToRgb } from "@/lib/keynameAvatar";

export const TINT_STRENGTH_MIN = 0.2; // a sensible default when turning a tint on (slider still goes lower)
export const TINT_STRENGTH_MAX = 1.0; // the mock / the lowest-contrast case still ≥ 4.5:1

// Fixed badge colours a tint never changes: the verified seal + the Sovereign mark.
export const SEAL_ORANGE = "#E66C1A";
export const SOVEREIGN_GREEN = "#23995A";

// Stored with the profile. `hue` is "avatar" (match the keyname's avatar) or a
// number 0..360; store "avatar" as its own value so the tint keeps following the
// avatar. `strength` is 0 (off = Default) or any value up to TINT_STRENGTH_MAX.
export interface TintRecord {
  v: 1;
  hue: number | "avatar";
  strength: number;
  // Render the social/link squircles as monochrome ink chips (chip = primary ink,
  // logo = page colour) instead of their brand colours. Independent of strength.
  tintIcons: boolean;
}

// The resolved colours for one profile in one mode. When `isDefault` (strength
// off) the colour fields are empty — render the app's Default look unchanged.
export interface TintTokens {
  isDefault: boolean;
  dark: boolean;
  tintIcons: boolean; // monochrome ink treatment for the link squircles
  page: string; // page background
  wash: string; // header wash colour (centre of the gradient)
  row: string; // row background
  line: string; // row hairline
  secondary: string; // secondary text (values, section labels, note)
  button: string; // round top buttons (close / confirm)
  text: string; // primary text — fixed per mode
  payBg: string; // Pay button background — fixed per mode
  payText: string; // Pay button text — fixed per mode
  iconChip: string; // link-squircle fill when tintIcons (a vivid take on the hue); "" off
  iconFg: string; // logo colour inside that chip when tintIcons; "" off
}

// Fixed colours, never tinted (spec).
const PRIMARY = { light: "#1C1917", dark: "#FFFFFF" } as const;
const PAY = {
  light: { bg: "#1C1917", text: "#FFFFFF" },
  dark: { bg: "#FFFFFF", text: "#131316" },
} as const;

// [L, C-at-full-strength] per mode; chroma is scaled by the strength, L is fixed.
// `row` in light mode is always #FFFFFF (unchanged).
const TABLE = {
  page: { light: [0.965, 0.022], dark: [0.165, 0.03] },
  wash: { light: [0.89, 0.075], dark: [0.31, 0.085] },
  row: { light: null, dark: [0.215, 0.032] },
  line: { light: [0.905, 0.028], dark: [0.285, 0.038] },
  secondary: { light: [0.48, 0.035], dark: [0.74, 0.04] },
  button: { light: [0.925, 0.032], dark: [0.25, 0.035] },
} as const;

// Icon chip when tintIcons is on: a vivid, deep take on the SAME hue (not the faint
// page chroma), with a white logo — so the squircles read as "my colour" in both
// modes. Independent of strength (the toggle is deliberate).
const ICON = {
  light: [0.52, 0.15],
  dark: [0.58, 0.15],
} as const;
const ICON_FG = "#FFFFFF";

// The header wash: one elliptical gradient behind the top of the profile, strongest
// above the avatar, gone by the time the rows start. In CSS:
//   radial-gradient(120% 375px at 50% -50px, wash, page)
export const WASH = { radiusXPct: 120, radiusYPt: 375, cxPct: 50, cyPt: -50 } as const;

function hx(L: number, C: number, h: number): string {
  const [r, g, b] = oklchToRgb(L, C, h);
  return "#" + [r, g, b].map((v) => Math.round(v * 255).toString(16).padStart(2, "0")).join("");
}

/** The hue of the keyname's avatar (avatar-v1 hue1) — the "match avatar" value. */
export function avatarHue(keyname: string): number {
  return avatarParams(avatarDigest(keyname)).hue1;
}

// 0 is off (Default); any positive value is a real tint, right down to a barely
// there wash — no floor, so the slider shows a difference wherever you leave it.
const clampStrength = (s: number): number =>
  s <= 0 ? 0 : Math.min(TINT_STRENGTH_MAX, s);

export const tintDefault = (): TintRecord => ({ v: 1, hue: "avatar", strength: 0, tintIcons: false });

/**
 * Reads a stored theme record. New {hue, strength} records pass through (hue
 * normalised, strength clamped/snapped). Old six-theme records (base/font/…) carry
 * no hue+strength, so they resolve to Default (strength off) — exactly the spec's
 * "a profile saved with an old theme shows as Default". Never throws.
 */
export function validateTint(input: unknown): TintRecord {
  if (!input || typeof input !== "object") return tintDefault();
  const o = input as Record<string, unknown>;
  const hue: number | "avatar" =
    o.hue === "avatar"
      ? "avatar"
      : typeof o.hue === "number" && Number.isFinite(o.hue)
        ? (((o.hue % 360) + 360) % 360)
        : "avatar";
  const strength =
    typeof o.strength === "number" && Number.isFinite(o.strength) ? clampStrength(o.strength) : 0;
  const tintIcons = o.icons === true || o.icons === 1 || o.tintIcons === true;
  return { v: 1, hue, strength, tintIcons };
}

/** The JSON stored in the `txt:theme` record. Omits defaults to stay tiny. */
export function serializeTint(r: TintRecord): string {
  const out: Record<string, unknown> = { v: 1 };
  if (r.hue !== "avatar") out.hue = r.hue;
  if (r.strength > 0) out.strength = r.strength;
  if (r.tintIcons) out.icons = 1;
  return JSON.stringify(out);
}

/** Parse a stored txt:theme value (a JSON string) into a TintRecord. */
export function parseThemeValue(value: string | undefined | null): TintRecord {
  if (!value) return tintDefault();
  try {
    return validateTint(JSON.parse(value));
  } catch {
    return tintDefault();
  }
}

/**
 * The six tinted colours + the wash colour for one profile in one mode. With the
 * strength off, returns isDefault — the caller renders the app's Default look.
 */
export function resolveTint(record: TintRecord | null, keyname: string, dark: boolean): TintTokens {
  const mode = dark ? "dark" : "light";
  const text = PRIMARY[mode];
  const pay = PAY[mode];
  const tintIcons = record ? record.tintIcons : false;
  // The hue is needed whenever icons are tinted, even with the page tint off.
  const h = !record || record.hue === "avatar" ? avatarHue(keyname) : record.hue;
  const iconChip = tintIcons ? hx(ICON[mode][0], ICON[mode][1], h) : "";
  const iconFg = tintIcons ? ICON_FG : "";
  const s = record ? record.strength : 0;
  if (!s) {
    return {
      isDefault: true, dark, tintIcons,
      page: "", wash: "", row: "", line: "", secondary: "", button: "",
      text, payBg: pay.bg, payText: pay.text, iconChip, iconFg,
    };
  }
  const col = (name: keyof typeof TABLE): string => {
    const lc = TABLE[name][mode];
    return lc ? hx(lc[0], lc[1] * s, h) : "#FFFFFF";
  };
  return {
    isDefault: false, dark, tintIcons,
    page: col("page"), wash: col("wash"), row: col("row"),
    line: col("line"), secondary: col("secondary"), button: col("button"),
    text, payBg: pay.bg, payText: pay.text, iconChip, iconFg,
  };
}
