import type { IconName } from "./icons";
import { isPaymentKey } from "./payment";

// Record presentation mirroring the app's registry (src/recordRegistry.ts):
// same labels, colours, gradients and icons, so the web profile matches the app.
// Unknown keys fall back to a neutral "file" glyph with the raw key as label.

export type RecordMeta = {
  label: string;
  icon: IconName;
  color: string; // solid squircle colour (used when no gradient)
  gradient?: [string, string] | string[]; // squircle gradient (top-left → bottom-right)
  href?: (v: string) => string; // external profile / link
  pay?: (v: string) => string; // bitcoin: / lightning: URI
};

const AMBER = "#E08A2E";
const VIOLET = "#8B5CF6";
const BLUE = "#5B9BD5";
const GREEN = "#4BB77B";
const GREY = "#8A857E";

const strip = (v: string) => v.replace(/^@+/, "").trim();
const httpsify = (v: string) => (/^https?:\/\//i.test(v) ? v : `https://${v}`);
// user@server → https://server/@user
const masto = (v: string) => {
  const m = strip(v).match(/^([^@]+)@(.+)$/);
  return m ? `https://${m[2]}/@${m[1]}` : httpsify(v);
};

const MAP: Record<string, RecordMeta> = {
  "addr:btc": { label: "Bitcoin address", icon: "bitcoin", color: AMBER, pay: (v) => `bitcoin:${v}` },
  "addr:sp": { label: "Silent payment", icon: "eyeoff", color: AMBER, pay: (v) => `bitcoin:${v}` },
  "addr:ln": { label: "Lightning offer", icon: "zap", color: VIOLET, pay: (v) => `lightning:${v}` },
  "addr:liquid": { label: "Liquid", icon: "droplet", color: BLUE },
  "addr:ark": { label: "Ark", icon: "anchor", color: GREEN },
  "addr:arkade": { label: "Arkade", icon: "anchor", color: "#3AA675" },
  // EVM chains, other coins and stablecoins (app registry "payments"). Grouped as
  // payments by isPaymentKey (recordGroup), not by a pay: URI — most are copy-only.
  "addr:eth": { label: "Ethereum", icon: "hash", color: "#627EEA" },
  "addr:citrea": { label: "Citrea (cBTC)", icon: "hash", color: "#FF9500" },
  "addr:base": { label: "Base", icon: "hash", color: "#0052FF" },
  "addr:arb": { label: "Arbitrum", icon: "hash", color: "#12AAFF" },
  "addr:pol": { label: "Polygon", icon: "hash", color: "#8247E5" },
  "addr:xmr": { label: "Monero", icon: "eyeoff", color: "#FF6600" },
  "addr:ltc": { label: "Litecoin", icon: "bitcoin", color: "#345D9D" },
  "addr:bch": { label: "Bitcoin Cash", icon: "bitcoin", color: "#0AC18E" },
  "addr:trx": { label: "Tron", icon: "hash", color: "#EF0027" },
  "addr:sol": { label: "Solana", icon: "hash", color: "#9945FF" },
  "addr:xno": { label: "Nano", icon: "hash", color: "#4A90E2" },
  "addr:zec": { label: "Zcash", icon: "eyeoff", color: "#F4B728" },
  "addr:zano": { label: "Zano", icon: "hash", color: "#FF6B35" },
  "addr:usdt-trx": { label: "USDT on Tron", icon: "hash", color: "#26A17B" },
  "addr:usdt-eth": { label: "USDT on Ethereum", icon: "hash", color: "#26A17B" },
  "addr:usdt-sol": { label: "USDT on Solana", icon: "hash", color: "#26A17B" },
  "addr:ctusd": { label: "ctUSD on Citrea", icon: "hash", color: "#F7931A" },
  "addr:nostr": { label: "Nostr", icon: "nostr", color: "#8E30EB", gradient: ["#7A2FE0", "#B54DFF"], href: (v) => `https://njump.me/${v}` },
  "txt:nostr": { label: "Nostr", icon: "nostr", color: "#8E30EB", gradient: ["#7A2FE0", "#B54DFF"], href: (v) => `https://njump.me/${v}` },
  "addr:pgp": { label: "PGP fingerprint", icon: "key", color: GREY },
  "addr:ssh": { label: "SSH key", icon: "terminal", color: GREY },
  "addr:age": { label: "age key", icon: "lock", color: GREY },
  "addr:did": { label: "DID", icon: "key", color: GREY },
  "txt:x": { label: "X", icon: "x", color: "#000000", gradient: ["#000000", "#232427"], href: (v) => `https://x.com/${strip(v)}` },
  "txt:twitter": { label: "X", icon: "x", color: "#000000", gradient: ["#000000", "#232427"], href: (v) => `https://x.com/${strip(v)}` },
  "txt:bluesky": { label: "Bluesky", icon: "bluesky", color: "#0085FF", gradient: ["#0074E4", "#48B0FF"], href: (v) => `https://bsky.app/profile/${strip(v)}` },
  "txt:instagram": { label: "Instagram", icon: "instagram", color: "#D62976", gradient: ["#FEDA75", "#FA7E1E", "#D62976", "#962FBF", "#4F5BD5"], href: (v) => `https://instagram.com/${strip(v)}` },
  "txt:mastodon": { label: "Mastodon", icon: "mastodon", color: "#6364FF", gradient: ["#5A4BDA", "#8A8CFF"], href: masto },
  "txt:telegram": { label: "Telegram", icon: "telegram", color: "#229ED9", gradient: ["#1C93C4", "#2FB0F0"], href: (v) => `https://t.me/${strip(v)}` },
  "txt:discord": { label: "Discord", icon: "discord", color: "#5865F2", gradient: ["#4752C4", "#7983F6"] },
  "txt:github": { label: "GitHub", icon: "github", color: "#181717", gradient: ["#181717", "#464646"], href: (v) => `https://github.com/${strip(v)}` },
  "txt:hackernews": { label: "Hacker News", icon: "hackernews", color: "#FF6600", gradient: ["#FB651E", "#FF8A3D"], href: (v) => `https://news.ycombinator.com/user?id=${v.trim()}` },
  "txt:stackernews": { label: "Stacker News", icon: "zap", color: "#F5A623", gradient: ["#F5A623", "#F7C948"], href: (v) => `https://stacker.news/u/${strip(v)}` },
  "txt:email": { label: "Email", icon: "mail", color: BLUE, gradient: ["#4E86BE", "#7BB4E8"], href: (v) => `mailto:${v}` },
  "txt:website": { label: "Website", icon: "globe", color: BLUE, href: (v) => httpsify(v) },
  "txt:note": { label: "Note", icon: "file", color: GREY },
  "txt:notes": { label: "Notes", icon: "file", color: GREY },
  "addr:tor": { label: "Onion address", icon: "globe", color: GREY, href: (v) => `http://${v}` },
  "addr:hyper": { label: "HyperDHT key", icon: "hash", color: GREY },
  "addr:bep44": { label: "BEP 44 key", icon: "hash", color: GREY },
};

export function recordMeta(type: string, key: string): RecordMeta {
  return (
    MAP[`${type}:${key}`] ??
    MAP[`txt:${key}`] ??
    MAP[`addr:${key}`] ?? { label: key, icon: "file", color: GREY }
  );
}

// Human display form of a value: `buffrr.dev` not `https://buffrr.dev`,
// `@_buffrr` not `_buffrr`. The stored/canonical value is unchanged — this is
// only how it's shown (editor, preview, public page).
const AT_HANDLES = new Set(["x", "twitter", "instagram", "telegram"]);
export function displayValue(key: string, value: string): string {
  const v = value.trim();
  if (!v) return v;
  if (key === "website") return v.replace(/^https?:\/\//i, "").replace(/\/+$/, "");
  if (AT_HANDLES.has(key)) return v.startsWith("@") ? v : `@${v.replace(/^@+/, "")}`;
  return v;
}

// Category for grouping rows into sections / filter tabs.
export type RecordGroup = "pay" | "key" | "link" | "note";
const KEY_KEYS = new Set(["age", "pgp", "ssh", "did"]);
// Payment destinations: grouped by the shared payment registry (isPaymentKey),
// not by m.pay — many (stablecoins, EVM chains, liquid/ark) are copy-only with no
// bitcoin:/lightning: URI, so m.pay is false and they'd otherwise fall to "note"
// (which is why Citrea / USDT / etc. were showing as notes). This keeps the web
// in parity with the app's record registry.
export function recordGroup(key: string, m: RecordMeta): RecordGroup {
  if (m.pay || isPaymentKey(key)) return "pay";
  if (KEY_KEYS.has(key)) return "key";
  if (m.href) return "link";
  return "note";
}

// Neutral, factual one-liners (NOT verification claims — the web can't check
// signatures). Derived from the record type only.
const DESC: Record<string, string> = {
  ln: "BOLT12 offer",
  btc: "On-chain address",
  sp: "Silent payment address",
  liquid: "Liquid address",
  ark: "Ark address",
  age: "Public encryption key",
  pgp: "PGP key",
  ssh: "SSH public key",
  did: "Decentralised identifier",
  github: "Code & projects",
  hackernews: "Hacker News profile",
  stackernews: "Stacker News profile",
  telegram: "Direct message",
  x: "Formerly Twitter",
  twitter: "Formerly Twitter",
  bluesky: "on Bluesky",
  instagram: "Photos",
  mastodon: "on the Fediverse",
  discord: "Chat",
  email: "Email address",
  website: "Homepage",
  note: "Free-form note",
  notes: "Free-form note",
  nostr: "Nostr profile",
  tor: "Onion service",
  hyper: "HyperDHT key",
};
export function recordDesc(key: string): string | null {
  return DESC[key] ?? null;
}

// CSS background for a record squircle — the registry gradient, or a subtle
// derived one from the solid colour so every glyph reads as a filled tile.
// The record icon chip carries the account's own brand colour / gradient by
// default (that's the point — a glance tells you which service it is). A profile
// tint with "tint icons" on is the only thing that overrides it to a monochrome
// hue chip, and that path supplies its own colour rather than calling this.
export function glyphBackground(m: RecordMeta): string {
  if (m.gradient && m.gradient.length >= 2) {
    return m.gradient.length === 2
      ? `linear-gradient(135deg, ${m.gradient[0]}, ${m.gradient[1]})`
      : `linear-gradient(135deg, ${m.gradient.join(", ")})`;
  }
  return `linear-gradient(135deg, ${shade(m.color, -0.1)}, ${shade(m.color, 0.16)})`;
}

// Lighten (+) / darken (−) a #rrggbb hex by a fraction.
function shade(hex: string, amt: number): string {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
  const clamp = (x: number) => Math.max(0, Math.min(255, Math.round(x)));
  const r = clamp(((n >> 16) & 255) + 255 * amt);
  const g = clamp(((n >> 8) & 255) + 255 * amt);
  const b = clamp((n & 255) + 255 * amt);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, "0")}`;
}
