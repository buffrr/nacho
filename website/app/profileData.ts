// Tiny, dependency-free profile data types + avatar helpers. Split out of
// ProfileCard so lightweight consumers (the resolve shell / loader) can import
// them without pulling ProfileCard's heavy render tree (qrcode, pay/record
// panels) into their chunk.

export type Rec = { type: string; key: string; value: string[] };
export type Data = {
  handle: string;
  found: boolean;
  sovereign?: boolean;
  updatedAt?: number | null;
  anchor?: number | null;
  pubkey?: string | null;
  numId?: string | null;
  alias?: string | null;
  relayHost?: string;
  records?: Rec[];
};

// avatar hue: FNV-1a over the handle → the app's hue palette
const HUES = [251, 220, 195, 170, 145, 120, 280, 310, 340, 5];
export function hueFor(s: string) {
  let h = 0x811c9dc5 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return HUES[h % HUES.length];
}
export const initials = (h: string) =>
  h.split("@")[0].replace(/^@/, "").slice(0, 2) || "@";
