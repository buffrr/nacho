// nacho profile themes: record format, base themes and the resolver.
// Pure TypeScript, no dependencies, no DOM. Use the same file in Next.js and React Native.
//
//   const record = validate(JSON.parse(raw));   // null when missing or unusable
//   const t = resolve(record);                  // always returns usable tokens
//
// Web: map the tokens to CSS variables or inline styles (see README.md and theme.css).
// React Native: map them to StyleSheet values. Sizes are plain numbers in px/dp.
//
// VENDORED from website/lib/theme/theme.ts — the web dir is blocked from Metro
// (its own node_modules + a different React), so the RN app keeps a copy. This
// file is pure and stable (the record format + resolver); keep the two in sync
// by hand when the format changes. See src/ui/ThemedProfileNative.tsx (consumer)
// and the [[nacho-themes]] memory.

export type BaseName = 'nacho' | 'pop' | 'terminal' | 'amber';
export type TextChoice = 'auto' | 'green' | 'amber';
export type FontName = 'inter' | 'lexend' | 'serif' | 'mono';
export type LabelCase = 'normal' | 'lower' | 'upper';
export type LinkShape = 'round' | 'soft' | 'square' | 'clipped';
export type LinkStyle = 'fill' | 'soft' | 'outline' | 'hard';
export type IconStyle = 'colour' | 'outline' | 'none';
export type PictureShape = 'circle' | 'rounded' | 'square';
export type Effect = 'wobble' | 'scanlines' | 'glow';
export type GradientName = 'peach' | 'sunset' | 'haze' | 'dusk';

/** What is stored with the handle's records. Every key except v is optional. */
export interface ThemeRecord {
  v: 1;
  base?: BaseName;
  bg?: string; // '#RRGGBB' or a GradientName
  text?: TextChoice;
  font?: FontName;
  labels?: LabelCase;
  links?: { fill?: string; shape?: LinkShape; style?: LinkStyle; icons?: IconStyle };
  pay?: string; // 'text' or '#RRGGBB'
  picture?: { shape?: PictureShape; ring?: boolean };
  fx?: Effect[];
  details?: boolean;
}

interface Full {
  bg: string; text: TextChoice; font: FontName; labels: LabelCase;
  fill: string; shape: LinkShape; style: LinkStyle; icons: IconStyle;
  pay: string; picture: PictureShape; ring: boolean; fx: Effect[]; details: boolean;
}

export const MAX_RECORD_BYTES = 512;
export const SEAL_ORANGE = '#E66C1A';
export const SOVEREIGN_GREEN = '#23995A';
/** Minimum contrast an accent needs against the bg to be used as text (outline).
 * 1.45 was too lenient (a dark blue on black near-passes); ~2.3 keeps text clearly
 * legible while still leaving several accent choices on both light and dark bgs. */
export const MIN_ACCENT_CONTRAST = 2.3;
export const INK = { dark: '#1C1917', light: '#FFFFFF', green: '#39FF14', amber: '#F2A93B' } as const;

export const GRADIENTS: Record<GradientName, { angle: number; from: string; to: string; toStop: number; mid: string }> = {
  peach: { angle: 180, from: '#FDF0E1', to: '#F6F2EC', toStop: 0.6, mid: '#F9F1E6' },
  sunset: { angle: 160, from: '#FFC38B', to: '#F2707A', toStop: 1, mid: '#F89A82' },
  haze: { angle: 180, from: '#CFE3FF', to: '#F3E7FF', toStop: 1, mid: '#E0E5FF' },
  dusk: { angle: 180, from: '#1B1D3A', to: '#3A1C4A', toStop: 1, mid: '#2A1C42' },
};

export const FONTS: Record<FontName, { family: string; css: string }> = {
  inter: { family: 'Inter', css: 'Inter, system-ui, sans-serif' },
  lexend: { family: 'Lexend', css: "'Lexend', Inter, sans-serif" },
  serif: { family: 'Cormorant Garamond', css: "'Cormorant Garamond', Georgia, serif" },
  mono: { family: 'IBM Plex Mono', css: "'IBM Plex Mono', ui-monospace, monospace" },
};

export const BASES: Record<BaseName, Full> = {
  nacho: { bg: 'peach', text: 'auto', font: 'inter', labels: 'normal', fill: '#FFFFFF', shape: 'soft', style: 'soft', icons: 'colour', pay: 'text', picture: 'circle', ring: false, fx: [], details: false },
  pop: { bg: '#FFD25A', text: 'auto', font: 'lexend', labels: 'normal', fill: '#FFFFFF', shape: 'round', style: 'hard', icons: 'colour', pay: '#EE5A5A', picture: 'circle', ring: true, fx: [], details: false },
  terminal: { bg: '#050805', text: 'green', font: 'mono', labels: 'lower', fill: '#FFFFFF', shape: 'soft', style: 'outline', icons: 'none', pay: 'text', picture: 'rounded', ring: false, fx: ['wobble', 'scanlines', 'glow'], details: true },
  amber: { bg: '#130A03', text: 'amber', font: 'mono', labels: 'normal', fill: '#FFFFFF', shape: 'clipped', style: 'outline', icons: 'outline', pay: 'text', picture: 'circle', ring: false, fx: ['scanlines', 'glow'], details: true },
};

/** Swatches the editor offers. Any '#RRGGBB' is valid in a record; these are only the shortcuts. */
export const EDITOR = {
  backgrounds: ['#F6F2EC', '#FFFFFF', '#FFD25A', '#F6D9CF', '#CFE8DC', '#CBD8FF', '#17181D', '#050805', '#130A03', 'peach', 'sunset', 'haze', 'dusk'],
  linkFills: ['#FFFFFF', '#1C1917', '#FFD25A', '#EE5A5A', '#2747D8', '#6D5DF6', '#BFE3D0', '#F6D9CF'],
  payColours: ['text', '#EE5A5A', '#2747D8', '#6D5DF6', '#FFD25A', '#FFFFFF'],
  /** Starting points shown in the gallery. The last four save as nacho plus overrides. */
  gallery: [
    { name: 'Nacho', record: { v: 1, base: 'nacho' } },
    { name: 'Pop', record: { v: 1, base: 'pop' } },
    { name: 'Terminal', record: { v: 1, base: 'terminal' } },
    { name: 'Amber', record: { v: 1, base: 'amber' } },
    { name: 'Night', record: { v: 1, base: 'nacho', bg: '#17181D', links: { fill: '#6D5DF6', style: 'fill' }, pay: '#FFFFFF' } },
    { name: 'Paper', record: { v: 1, base: 'nacho', bg: '#FFFFFF', font: 'serif', labels: 'upper', links: { shape: 'square', style: 'outline', icons: 'none' } } },
    { name: 'Dusk', record: { v: 1, base: 'nacho', bg: 'dusk', font: 'lexend', links: { shape: 'round', style: 'fill' }, pay: '#FFD25A', picture: { ring: true } } },
    { name: 'Mint', record: { v: 1, base: 'nacho', bg: '#CFE8DC', links: { style: 'hard', icons: 'outline' } } },
  ] as { name: string; record: ThemeRecord }[],
};

const HEX = /^#[0-9A-Fa-f]{6}$/;
const oneOf = <T extends string>(v: unknown, list: readonly T[]): T | undefined => (typeof v === 'string' && (list as readonly string[]).includes(v) ? (v as T) : undefined);
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

/** Returns a clean record, keeping only keys and values this version knows. Returns null when there is nothing usable. */
export function validate(input: unknown): ThemeRecord | null {
  if (!isObj(input) || input.v !== 1) return null;
  try { if (JSON.stringify(input).length > MAX_RECORD_BYTES) return null; } catch { return null; }
  const out: ThemeRecord = { v: 1 };
  const base = oneOf(input.base, ['nacho', 'pop', 'terminal', 'amber'] as const); if (base) out.base = base;
  if (typeof input.bg === 'string' && (HEX.test(input.bg) || input.bg in GRADIENTS)) out.bg = input.bg;
  const text = oneOf(input.text, ['auto', 'green', 'amber'] as const); if (text) out.text = text;
  const font = oneOf(input.font, ['inter', 'lexend', 'serif', 'mono'] as const); if (font) out.font = font;
  const labels = oneOf(input.labels, ['normal', 'lower', 'upper'] as const); if (labels) out.labels = labels;
  if (isObj(input.links)) {
    const l: NonNullable<ThemeRecord['links']> = {};
    if (typeof input.links.fill === 'string' && HEX.test(input.links.fill)) l.fill = input.links.fill;
    const shape = oneOf(input.links.shape, ['round', 'soft', 'square', 'clipped'] as const); if (shape) l.shape = shape;
    const style = oneOf(input.links.style, ['fill', 'soft', 'outline', 'hard'] as const); if (style) l.style = style;
    const icons = oneOf(input.links.icons, ['colour', 'outline', 'none'] as const); if (icons) l.icons = icons;
    if (Object.keys(l).length) out.links = l;
  }
  if (typeof input.pay === 'string' && (input.pay === 'text' || HEX.test(input.pay))) out.pay = input.pay;
  if (isObj(input.picture)) {
    const p: NonNullable<ThemeRecord['picture']> = {};
    const shape = oneOf(input.picture.shape, ['circle', 'rounded', 'square'] as const); if (shape) p.shape = shape;
    if (typeof input.picture.ring === 'boolean') p.ring = input.picture.ring;
    if (Object.keys(p).length) out.picture = p;
  }
  if (Array.isArray(input.fx)) out.fx = (['wobble', 'scanlines', 'glow'] as const).filter((k) => (input.fx as unknown[]).includes(k));
  if (typeof input.details === 'boolean') out.details = input.details;
  return out;
}

/** Relative luminance, 0 to 1, of '#RRGGBB'. */
export function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  return 0.2126 * ((n >> 16) / 255) + 0.7152 * (((n >> 8) & 255) / 255) + 0.0722 * ((n & 255) / 255);
}
export const readableOn = (hex: string): string => (luminance(hex) > 0.55 ? INK.dark : INK.light);
export function contrast(a: string, b: string): number {
  const x = luminance(a) + 0.05, y = luminance(b) + 0.05;
  return x > y ? x / y : y / x;
}

export interface Tokens {
  /** True when there is no record, or it only names base nacho. Apps may show their native look. */
  isDefault: boolean;
  base: BaseName;
  /** Theme-only extras to draw, or null. See README for what each one includes. */
  details: 'terminal' | 'amber' | null;
  background: { color: string; gradient: { angle: number; from: string; to: string; toStop: number } | null; radial: boolean };
  dark: boolean;
  text: string;
  /** Green or amber when in use, otherwise null. */
  accent: string | null;
  font: { name: FontName; family: string; css: string };
  labels: LabelCase;
  link: {
    fill: string | null; text: string;
    borderColor: string | null; borderWidth: number;
    shadow: 'none' | 'soft' | 'hard'; shadowColor: string | null;
    radius: number; clipped: boolean; clipSize: number; gap: number;
  };
  icons: IconStyle;
  pay: { fill: string | null; text: string; borderColor: string | null; borderWidth: number; shadow: 'none' | 'soft' | 'hard'; shadowColor: string | null; glow: string | null };
  picture: { shape: PictureShape; radius: number | '50%'; ring: boolean; outline: string | null; plain: boolean; glow: string | null };
  /** fill and tick are fixed unless Amber details apply. outline is white or null; never draw a plate behind the seal. */
  seal: { fill: string; tick: string; outline: string | null; glow: boolean };
  sovereign: { fill: string; outline: string | null };
  fx: { wobble: boolean; scanlines: 'onDark' | 'onLight' | null; glow: string | null };
}

const SOFT_GREY = 'rgba(128, 128, 128, 0.4)';
const RADIUS: Record<LinkShape, number> = { round: 999, soft: 14, square: 3, clipped: 0 };

/** Turns a record into everything a page needs to draw. Never throws; anything missing comes from the base theme. */
export function resolve(record: ThemeRecord | null | undefined): Tokens {
  const r = record ?? { v: 1 };
  const base: BaseName = r.base ?? 'nacho';
  const b = BASES[base];
  const s: Full = {
    bg: r.bg ?? b.bg, text: r.text ?? b.text, font: r.font ?? b.font, labels: r.labels ?? b.labels,
    fill: r.links?.fill ?? b.fill, shape: r.links?.shape ?? b.shape, style: r.links?.style ?? b.style, icons: r.links?.icons ?? b.icons,
    pay: r.pay ?? b.pay, picture: r.picture?.shape ?? b.picture, ring: r.picture?.ring ?? b.ring,
    fx: r.fx ?? b.fx, details: b.details && (r.details ?? true),
  };
  const grad = s.bg in GRADIENTS ? GRADIENTS[s.bg as GradientName] : null;
  const bgColor = grad ? grad.mid : s.bg;
  const dark = luminance(bgColor) < 0.25;
  const outline = s.style === 'outline';
  // On an outline style the chosen link colour has no fill to land on, so it
  // becomes the accent — tinting the border, labels and glow. A theme that set no
  // explicit fill keeps its built-in accent (e.g. Terminal's green).
  // On outline the chosen fill becomes the text/accent on the bg, so it must read.
  // A too-low-contrast choice is ignored here (not just hidden in the editor), so
  // the render stays legible however the record was produced.
  const outlineAccent =
    outline && r.links?.fill && contrast(r.links.fill, bgColor) >= MIN_ACCENT_CONTRAST ? r.links.fill : null;
  const accent = outlineAccent ?? (dark && s.text !== 'auto' ? INK[s.text] : null);
  const text = accent ?? readableOn(bgColor);
  const details = s.details ? (base as 'terminal' | 'amber') : null;
  const wobble = s.fx.includes('wobble');
  const clipped = s.shape === 'clipped' && !wobble;

  let borderColor: string | null = null, borderWidth = 0;
  let shadow: 'none' | 'soft' | 'hard' = 'none';
  if (outline) { borderColor = text; borderWidth = accent ? 1.5 : 2; }
  else if (s.style === 'hard') { borderColor = text; borderWidth = 2.5; shadow = 'hard'; }
  else {
    if (contrast(s.fill, bgColor) < 1.12) { borderColor = SOFT_GREY; borderWidth = 1; }
    if (s.style === 'soft') shadow = 'soft';
  }
  if (clipped) shadow = 'none'; // clipped corners cannot carry a shadow
  if (wobble) { borderColor = text; borderWidth = 1.5; } // the wobbling outline replaces the border

  const surface = outline ? bgColor : s.fill;
  const amberSeal = details === 'amber' && accent === INK.amber;
  const payFill = s.pay === 'text' ? text : s.pay;
  const hardPay = s.style === 'hard' && !clipped;

  return {
    isDefault: !record || (Object.keys(record).filter((k) => k !== 'v').length === 0) || (Object.keys(record).filter((k) => k !== 'v').join() === 'base' && base === 'nacho'),
    base, details,
    background: { color: bgColor, gradient: grad ? { angle: grad.angle, from: grad.from, to: grad.to, toStop: grad.toStop } : null, radial: details === 'amber' && s.bg === '#130A03' },
    dark, text, accent,
    font: { name: s.font, ...FONTS[s.font] },
    labels: s.labels,
    link: {
      fill: outline ? null : s.fill, text: outline ? text : readableOn(s.fill),
      borderColor, borderWidth, shadow, shadowColor: shadow === 'hard' ? text : null,
      radius: wobble && s.shape === 'clipped' ? 10 : RADIUS[s.shape], clipped, clipSize: 7, gap: s.style === 'hard' ? 14 : 8,
    },
    icons: s.icons,
    pay: {
      // The Pay button mirrors the link STYLE so fill/soft/outline/hard all show:
      // outline makes it transparent with an accent border + accent text, like the
      // link chips; otherwise it's the pay fill with the style's border/shadow.
      fill: outline ? null : payFill,
      text: outline ? text : accent && s.pay === 'text' ? bgColor : readableOn(payFill),
      borderColor: outline ? text : hardPay ? text : contrast(payFill, bgColor) < 1.12 ? SOFT_GREY : null,
      borderWidth: outline ? (accent ? 1.5 : 2) : hardPay ? 2.5 : contrast(payFill, bgColor) < 1.12 ? 1 : 0,
      shadow: hardPay ? 'hard' : s.style === 'soft' && !clipped ? 'soft' : 'none', shadowColor: hardPay ? text : null,
      glow: details === 'amber' && accent ? accent : null,
    },
    picture: {
      shape: s.picture, radius: s.picture === 'circle' ? '50%' : s.picture === 'rounded' ? 18 : 6, ring: s.ring,
      outline: !s.ring && accent ? accent : null, plain: !!accent, glow: details === 'amber' && accent ? accent : null,
    },
    seal: {
      fill: amberSeal ? INK.amber : SEAL_ORANGE, tick: amberSeal ? '#1A1004' : '#FFFFFF',
      outline: !amberSeal && contrast(surface, SEAL_ORANGE) < 1.7 ? '#FFFFFF' : null, glow: amberSeal,
    },
    sovereign: { fill: SOVEREIGN_GREEN, outline: contrast(bgColor, SOVEREIGN_GREEN) < 1.7 ? '#FFFFFF' : null },
    fx: {
      wobble,
      scanlines: s.fx.includes('scanlines') ? (dark ? 'onDark' : 'onLight') : null,
      glow: s.fx.includes('glow') && dark ? (accent ?? '#FFFFFF') : null,
    },
  };
}

/** What the editor should save: only the keys that differ from the base theme. */
export function minimal(record: ThemeRecord): ThemeRecord {
  const base = record.base ?? 'nacho', b = BASES[base];
  const out: ThemeRecord = { v: 1, base };
  if (record.bg && record.bg !== b.bg) out.bg = record.bg;
  if (record.text && record.text !== b.text) out.text = record.text;
  if (record.font && record.font !== b.font) out.font = record.font;
  if (record.labels && record.labels !== b.labels) out.labels = record.labels;
  const l: NonNullable<ThemeRecord['links']> = {};
  if (record.links?.fill && record.links.fill.toUpperCase() !== b.fill) l.fill = record.links.fill;
  if (record.links?.shape && record.links.shape !== b.shape) l.shape = record.links.shape;
  if (record.links?.style && record.links.style !== b.style) l.style = record.links.style;
  if (record.links?.icons && record.links.icons !== b.icons) l.icons = record.links.icons;
  if (Object.keys(l).length) out.links = l;
  if (record.pay && record.pay !== b.pay) out.pay = record.pay;
  const p: NonNullable<ThemeRecord['picture']> = {};
  if (record.picture?.shape && record.picture.shape !== b.picture) p.shape = record.picture.shape;
  if (record.picture?.ring !== undefined && record.picture.ring !== b.ring) p.ring = record.picture.ring;
  if (Object.keys(p).length) out.picture = p;
  if (record.fx && record.fx.slice().sort().join() !== b.fx.slice().sort().join()) out.fx = record.fx;
  if (b.details && record.details === false) out.details = false;
  return out;
}
