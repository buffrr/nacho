// keynameAvatar.ts
// Core for web and React Native. See SPEC.md.
// noble-hashes 2.x path shown; on 1.x use '@noble/hashes/sha256'.
import { sha256 } from '@noble/hashes/sha2.js';

export const AVATAR_VERSION = 'avatar-v1';
export const RING_RADIUS = 41.5;
export const RING_WIDTH = 1.6;
const RING_PAD = ((RING_WIDTH / 2 + 0.9) / RING_RADIUS) * (180 / Math.PI);

export interface AvatarParams {
  hue1: number;      // degrees
  hue2: number;      // degrees
  angle: number;     // gradient angle, degrees clockwise
  petals: number;    // 3..8
  kind: 0 | 1 | 2;   // ellipse, circle, rounded rectangle
  d: number;
  l: number;
  w: number;
  skew: number;      // degrees
  rot: number;       // degrees
  ring: boolean[];   // 32 slots
  sealCount: number; // 9..16
  sealPhase: number; // radians
}

export function canonicalName(name: string): string {
  return name.trim().normalize('NFC').toLowerCase();
}

export function avatarDigest(name: string): Uint8Array {
  return sha256(new TextEncoder().encode(`${AVATAR_VERSION}:${canonicalName(name)}`));
}

export function avatarParams(b: Uint8Array): AvatarParams {
  const hue1 = (((b[0] << 8) | b[1]) / 65536) * 360;
  const hue2 = hue1 + [35, 60, -35, -60, 90, -90][b[2] % 6];
  const petals = 3 + (b[4] % 6);
  const kind = (b[5] % 3) as 0 | 1 | 2;
  const d = 13 + (b[6] % 9);
  const l = Math.min(38 - d, 14 + (b[7] % 9));
  const w = kind === 1 ? l : 6 + (b[8] % 8);
  const ring: boolean[] = [];
  for (let i = 0; i < 32; i++) ring.push(((b[12 + (i >> 3)] >> (i & 7)) & 1) === 1);
  return {
    hue1,
    hue2,
    angle: (b[3] % 8) * 45,
    petals,
    kind,
    d,
    l,
    w,
    skew: [0, 0, 24, -24, 40, -40][b[9] % 6],
    rot: (b[10] % 8) * (360 / petals / 8),
    ring,
    sealCount: 9 + (b[17] % 8),
    sealPhase: (b[18] % 8) * (Math.PI / 4),
  };
}

/** Ring arcs as [startDeg, endDeg], clockwise from 12 o'clock. */
export function ringArcs(ring: boolean[]): Array<[number, number]> {
  const n = ring.length;
  const on = (i: number) => ring[((i % n) + n) % n];
  let s = 0;
  while (s < n && !(on(s) && !on(s - 1))) s++;
  if (s === n) return []; // all on or all off: no ring
  const step = 360 / n;
  const arcs: Array<[number, number]> = [];
  for (let i = 0; i < n; ) {
    if (!on(s + i)) {
      i++;
      continue;
    }
    let len = 1;
    while (i + len < n && on(s + i + len)) len++;
    arcs.push([(s + i) * step + RING_PAD, (s + i + len) * step - RING_PAD]);
    i += len;
  }
  return arcs;
}

/** OKLCH to gamma-encoded sRGB, each channel 0..1, clipped to gamut. */
export function oklchToRgb(L: number, C: number, hDeg: number): [number, number, number] {
  const h = (hDeg * Math.PI) / 180;
  const a = C * Math.cos(h);
  const b = C * Math.sin(h);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const enc = (x: number) => {
    const c = Math.min(1, Math.max(0, x));
    return c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055;
  };
  return [
    enc(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    enc(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    enc(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ];
}

export function sealPoints(count: number, phase: number): Array<[number, number]> {
  const pts: Array<[number, number]> = [];
  const n = count * 12;
  for (let i = 0; i < n; i++) {
    const t = (i / n) * 2 * Math.PI;
    const r = 47 + 2.2 * Math.cos(count * t + phase);
    pts.push([50 + r * Math.sin(t), 50 - r * Math.cos(t)]);
  }
  return pts;
}

/**
 * Returns a standalone SVG document. `size` is in logical pixels and selects
 * the level of detail. Pass a unique `idPrefix` if you inline several into one DOM.
 */
export function keynameAvatarSvg(name: string, size = 64, idPrefix = 'kn'): string {
  const p = avatarParams(avatarDigest(name));
  const full = size >= 48;
  const f = (x: number) => x.toFixed(2);
  const hex = (c: [number, number, number]) =>
    '#' + c.map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('');
  const id = (s: string) => `${idPrefix}-${s}`;

  const top = hex(oklchToRgb(0.78, 0.15, p.hue1));
  const bottom = hex(oklchToRgb(0.60, 0.19, p.hue2));
  const a = (p.angle * Math.PI) / 180;
  const sx = 50 * Math.sin(a);
  const sy = 50 * Math.cos(a);
  const seal =
    sealPoints(p.sealCount, p.sealPhase)
      .map(([x, y], i) => `${i ? 'L' : 'M'}${f(x)} ${f(y)}`)
      .join('') + 'Z';

  const opacity = f(0.2 + 0.6 / p.petals);
  let petals = '';
  for (let i = 0; i < p.petals; i++) {
    const t =
      `transform="rotate(${f(p.rot + (i * 360) / p.petals)} 50 50) rotate(${p.skew} 50 ${50 - p.d})" ` +
      `fill="#fff" fill-opacity="${opacity}" stroke="#fff" stroke-opacity="0.4" stroke-width="0.6"`;
    petals +=
      p.kind === 2
        ? `<rect x="${50 - p.w}" y="${50 - p.d - p.l}" width="${2 * p.w}" height="${2 * p.l}" rx="${f(Math.min(p.w, p.l) * 0.55)}" ${t}/>`
        : `<ellipse cx="50" cy="${50 - p.d}" rx="${p.w}" ry="${p.l}" ${t}/>`;
  }

  let ring = '';
  if (full) {
    petals = `<g transform="translate(50 50) scale(0.84) translate(-50 -50)">${petals}</g>`;
    const R = RING_RADIUS;
    for (const [a0, a1] of ringArcs(p.ring)) {
      const r0 = (a0 * Math.PI) / 180;
      const r1 = (a1 * Math.PI) / 180;
      ring +=
        `<path d="M${f(50 + R * Math.sin(r0))} ${f(50 - R * Math.cos(r0))}` +
        `A${R} ${R} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${f(50 + R * Math.sin(r1))} ${f(50 - R * Math.cos(r1))}" ` +
        `fill="none" stroke="#fff" stroke-opacity="0.8" stroke-width="${RING_WIDTH}" stroke-linecap="round"/>`;
    }
  }

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100"><defs>` +
    `<linearGradient id="${id('bg')}" gradientUnits="userSpaceOnUse" x1="${f(50 + sx)}" y1="${f(50 - sy)}" x2="${f(50 - sx)}" y2="${f(50 + sy)}">` +
    `<stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient>` +
    `<radialGradient id="${id('sheen')}" gradientUnits="userSpaceOnUse" cx="30" cy="22" r="80">` +
    `<stop offset="0" stop-color="#fff" stop-opacity="0.34"/><stop offset="0.55" stop-color="#fff" stop-opacity="0"/></radialGradient>` +
    `<radialGradient id="${id('glow')}" gradientUnits="userSpaceOnUse" cx="50" cy="50" r="15">` +
    `<stop offset="0" stop-color="#fff" stop-opacity="0.95"/><stop offset="0.4" stop-color="#fff" stop-opacity="0.7"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>` +
    `<radialGradient id="${id('vig')}" gradientUnits="userSpaceOnUse" cx="50" cy="50" r="50">` +
    `<stop offset="0.68" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.12"/></radialGradient>` +
    `</defs>` +
    `<path d="${seal}" fill="url(#${id('bg')})"/>` +
    `<path d="${seal}" fill="url(#${id('sheen')})"/>` +
    petals +
    ring +
    `<circle cx="50" cy="50" r="15" fill="url(#${id('glow')})"/>` +
    `<path d="${seal}" fill="url(#${id('vig')})"/>` +
    `<path d="${seal}" fill="none" stroke="#fff" stroke-opacity="0.2" stroke-width="0.8"/>` +
    `</svg>`
  );
}

/** For <img src>. Keeps gradient ids isolated from the page. */
export function keynameAvatarDataUri(name: string, size = 64): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(keynameAvatarSvg(name, size))}`;
}
