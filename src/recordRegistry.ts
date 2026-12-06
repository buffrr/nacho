// The record rendering registry — mocks2 §05, "one table, four consumers":
// the resolve view, the record editor, the approval-warning tiers, and the
// derived `bitcoin:` URI all read from here. Each entry gives a label, an icon,
// a consequence tier, a primary action (copy vs open), a browse group, and a
// value shape (how many values a key holds and what each is called).
//
// The tier is NEVER inferred from `rtype`: `addr:btc` is a payment destination,
// `addr:nostr` is an identity binding, `addr:tor` is a generic pointer. Anything
// unrecognised falls to a generic entry shown verbatim — a view that guessed a
// tier from the prefix would warn about inert records and stay silent on the one
// that moves money.

import {
  Bitcoin,
  Zap,
  EyeOff,
  Droplet,
  Anchor,
  Key,
  Lock,
  Terminal,
  Globe,
  FileText,
  HackerNewsY,
  Hash,
  Binary,
  XTwitter,
  Instagram,
  Mastodon,
  Telegram,
  Discord,
  Github,
  Mail,
  NostrN,
  Bluesky,
  IconProps,
} from "@/ui/icons";
import { RecordTier } from "@/recordTiers";
import { combinedBitcoinUri } from "@/payment";

export type { RecordTier };
export type RecordAction = "copy" | "open";
export type RecordGroup = "payments" | "identity" | "socials" | "general";

// One slot in a key's value list. SIP-7 stores an ordered, unlabelled string
// list per key; the registry names the slots so the editor can build the right
// form and the resolve view can label multi-value keys (nostr = npub + relays).
export type ValueSlot = {
  label: string;
  placeholder?: string;
  optional?: boolean;
  multi?: boolean; // this slot repeats (e.g. relay hints)
};

export type RecordDef = {
  rtype: "addr" | "txt";
  key: string;
  label: string;
  Icon: (p: IconProps) => React.JSX.Element;
  color: string;
  // Optional brand gradient for the icon squircle (bottom-left → top-right),
  // e.g. Instagram. Overrides the solid `color` when present.
  gradient?: string[];
  tier: RecordTier;
  action: RecordAction;
  group: RecordGroup;
  slots: ValueSlot[];
  note?: string; // small qualifier, e.g. "BOLT 12"
};

// Palette mirrors mocks2: payments amber, lightning/identity violet, web blue,
// ark green, everything unrecognised a neutral grey.
const AMBER = "#E08A2E";
const VIOLET = "#8B5CF6";
const BLUE = "#5B9BD5";
const GREEN = "#4BB77B";
const GREY = "#8A857E";

// Brand colours for socials, matched to each app's icon.
const X_BLACK = "#000000";
const GITHUB_DARK = "#181717";
// Instagram's icon is a diagonal gradient (warm bottom-left → cool top-right).
const IG_GRADIENT = ["#FEDA75", "#FA7E1E", "#D62976", "#962FBF", "#4F5BD5"];

// A single value slot is the common case.
const ONE = (label: string, placeholder?: string): ValueSlot[] => [
  { label, placeholder },
];

const REGISTRY: RecordDef[] = [
  // ── Payments — funds flow to these (see PAY-BUTTON.md §3) ──────────────────
  // Bitcoin family — composed into one combined `bitcoin:` link (payment.ts).
  { rtype: "addr", key: "btc", label: "Bitcoin", Icon: Bitcoin, color: AMBER, tier: "destination", action: "copy", group: "payments", slots: ONE("Address", "bc1…") },
  { rtype: "addr", key: "ln", label: "Lightning", Icon: Zap, color: VIOLET, tier: "destination", action: "copy", group: "payments", note: "BOLT 12", slots: ONE("Offer", "lno1…") },
  { rtype: "addr", key: "sp", label: "Silent Payments", Icon: EyeOff, color: AMBER, tier: "destination", action: "copy", group: "payments", slots: ONE("Silent payment code", "sp1…") },
  { rtype: "addr", key: "ark", label: "Ark", Icon: Anchor, color: GREEN, tier: "destination", action: "copy", group: "payments", slots: ONE("Address", "ark1…") },
  { rtype: "addr", key: "arkade", label: "Arkade", Icon: Anchor, color: "#3AA675", tier: "destination", action: "copy", group: "payments", slots: ONE("Address", "ark1…") },
  { rtype: "addr", key: "liquid", label: "Liquid", Icon: Droplet, color: BLUE, tier: "destination", action: "copy", group: "payments", slots: ONE("Address", "lq1…") },
  // Other networks — a plain `scheme:address` link where one exists; copy-only otherwise.
  { rtype: "addr", key: "eth", label: "Ethereum", Icon: Binary, color: "#627EEA", tier: "destination", action: "open", group: "payments", slots: ONE("Address", "0x…") },
  { rtype: "addr", key: "citrea", label: "Citrea (cBTC)", Icon: Binary, color: "#FF9500", tier: "destination", action: "open", group: "payments", slots: ONE("Address", "0x…") },
  { rtype: "addr", key: "base", label: "Base", Icon: Binary, color: "#0052FF", tier: "destination", action: "open", group: "payments", slots: ONE("Address", "0x…") },
  { rtype: "addr", key: "arb", label: "Arbitrum", Icon: Binary, color: "#12AAFF", tier: "destination", action: "open", group: "payments", slots: ONE("Address", "0x…") },
  { rtype: "addr", key: "pol", label: "Polygon", Icon: Binary, color: "#8247E5", tier: "destination", action: "open", group: "payments", slots: ONE("Address", "0x…") },
  { rtype: "addr", key: "xmr", label: "Monero", Icon: EyeOff, color: "#FF6600", tier: "destination", action: "open", group: "payments", slots: ONE("Address") },
  { rtype: "addr", key: "ltc", label: "Litecoin", Icon: Bitcoin, color: "#345D9D", tier: "destination", action: "open", group: "payments", slots: [{ label: "Address", placeholder: "ltc1…" }, { label: "MWEB address", placeholder: "ltcmweb1…", optional: true }] },
  { rtype: "addr", key: "bch", label: "Bitcoin Cash", Icon: Bitcoin, color: "#0AC18E", tier: "destination", action: "open", group: "payments", slots: ONE("Address") },
  { rtype: "addr", key: "trx", label: "Tron", Icon: Binary, color: "#EF0027", tier: "destination", action: "open", group: "payments", slots: ONE("Address", "T…") },
  { rtype: "addr", key: "sol", label: "Solana", Icon: Binary, color: "#9945FF", tier: "destination", action: "copy", group: "payments", slots: ONE("Address") },
  { rtype: "addr", key: "xno", label: "Nano", Icon: Binary, color: "#4A90E2", tier: "destination", action: "open", group: "payments", slots: ONE("Address", "nano_…") },
  { rtype: "addr", key: "zec", label: "Zcash", Icon: EyeOff, color: "#F4B728", tier: "destination", action: "open", group: "payments", slots: [{ label: "Address", placeholder: "u1… / zs1… / t1…" }] },
  { rtype: "addr", key: "zano", label: "Zano", Icon: Binary, color: "#FF6B35", tier: "destination", action: "open", group: "payments", slots: ONE("Address") },
  // Stablecoins — copy-only, network-scoped (a chain URI can't select the token).
  { rtype: "addr", key: "usdt-trx", label: "USDT on Tron", Icon: Binary, color: "#26A17B", tier: "destination", action: "copy", group: "payments", slots: ONE("Address", "T…") },
  { rtype: "addr", key: "usdt-eth", label: "USDT on Ethereum", Icon: Binary, color: "#26A17B", tier: "destination", action: "copy", group: "payments", slots: ONE("Address", "0x…") },
  { rtype: "addr", key: "usdt-sol", label: "USDT on Solana", Icon: Binary, color: "#26A17B", tier: "destination", action: "copy", group: "payments", slots: ONE("Address") },
  { rtype: "addr", key: "ctusd", label: "ctUSD on Citrea", Icon: Binary, color: "#F7931A", tier: "destination", action: "copy", group: "payments", slots: ONE("Address", "0x…") },

  // ── Identity — getting these wrong is impersonation, not lost funds ────────
  {
    rtype: "addr", key: "nostr", label: "Nostr", Icon: NostrN, color: "#8E30EB", gradient: ["#7A2FE0", "#B54DFF"], tier: "identity", action: "open", group: "socials",
    slots: [
      { label: "Public key", placeholder: "npub1…" },
      { label: "Relay hints", placeholder: "wss://…", optional: true, multi: true },
    ],
  },
  { rtype: "addr", key: "pgp", label: "PGP fingerprint", Icon: Key, color: GREY, tier: "identity", action: "copy", group: "identity", slots: ONE("Fingerprint") },
  { rtype: "addr", key: "ssh", label: "SSH key", Icon: Terminal, color: GREY, tier: "identity", action: "copy", group: "identity", slots: ONE("Public key") },
  { rtype: "addr", key: "age", label: "age key", Icon: Lock, color: GREY, tier: "identity", action: "copy", group: "identity", slots: ONE("Recipient", "age1…") },
  { rtype: "addr", key: "did", label: "DID", Icon: Key, color: GREY, tier: "identity", action: "copy", group: "identity", slots: ONE("DID", "did:…") },

  // ── Socials — profiles on other services (a wrong one is impersonation) ────
  { rtype: "txt", key: "x", label: "X", Icon: XTwitter, color: X_BLACK, gradient: ["#000000", "#232427"], tier: "identity", action: "open", group: "socials", slots: ONE("Username or URL", "@handle") },
  { rtype: "txt", key: "bluesky", label: "Bluesky", Icon: Bluesky, color: "#0085FF", gradient: ["#0074E4", "#48B0FF"], tier: "identity", action: "open", group: "socials", slots: ONE("Handle", "name.bsky.social") },
  { rtype: "txt", key: "instagram", label: "Instagram", Icon: Instagram, color: "#D62976", gradient: IG_GRADIENT, tier: "identity", action: "open", group: "socials", slots: ONE("Username", "@handle") },
  { rtype: "txt", key: "mastodon", label: "Mastodon", Icon: Mastodon, color: "#6364FF", gradient: ["#5A4BDA", "#8A8CFF"], tier: "identity", action: "open", group: "socials", slots: ONE("Address", "@user@server") },
  { rtype: "txt", key: "telegram", label: "Telegram", Icon: Telegram, color: "#229ED9", gradient: ["#1C93C4", "#2FB0F0"], tier: "identity", action: "open", group: "socials", slots: ONE("Username", "@handle") },
  { rtype: "txt", key: "discord", label: "Discord", Icon: Discord, color: "#5865F2", gradient: ["#4752C4", "#7983F6"], tier: "identity", action: "copy", group: "socials", slots: ONE("Username") },
  { rtype: "txt", key: "github", label: "GitHub", Icon: Github, color: GITHUB_DARK, gradient: ["#181717", "#464646"], tier: "identity", action: "open", group: "socials", slots: ONE("Username") },
  // Hacker News — no dedicated icon yet; reuse the text glyph with HN orange.
  { rtype: "txt", key: "hackernews", label: "Hacker News", Icon: HackerNewsY, color: "#FF6600", gradient: ["#FB651E", "#FF8A3D"], tier: "identity", action: "open", group: "socials", slots: ONE("Username") },
  { rtype: "txt", key: "stackernews", label: "Stacker News", Icon: Zap, color: "#F5A623", gradient: ["#F5A623", "#F7C948"], tier: "identity", action: "open", group: "socials", slots: ONE("Username") },
  { rtype: "txt", key: "email", label: "Email", Icon: Mail, color: BLUE, gradient: ["#4E86BE", "#7BB4E8"], tier: "identity", action: "copy", group: "socials", slots: ONE("Address", "you@example.com") },

  // ── General — pointers and free text ──────────────────────────────────────
  { rtype: "txt", key: "website", label: "Website", Icon: Globe, color: BLUE, tier: "generic", action: "open", group: "general", slots: ONE("URL", "https://…") },
  { rtype: "txt", key: "note", label: "Note", Icon: FileText, color: GREY, tier: "generic", action: "copy", group: "general", slots: [{ label: "Text", multi: true }] },
  { rtype: "addr", key: "tor", label: "Onion address", Icon: Globe, color: GREY, tier: "generic", action: "open", group: "general", slots: ONE("Address", ".onion") },
  { rtype: "addr", key: "hyper", label: "HyperDHT key", Icon: Hash, color: GREY, tier: "generic", action: "copy", group: "general", slots: ONE("Key") },
  { rtype: "addr", key: "bep44", label: "BEP 44 key", Icon: Hash, color: GREY, tier: "generic", action: "copy", group: "general", slots: ONE("Key") },
];

// Aliases → canonical key (so a resolved zone using `lightning`/`bitcoin`/etc.
// still lands on the right entry). Only for LOOKUP; we never rewrite the key.
const ALIASES: Record<string, string> = {
  bitcoin: "btc",
  onchain: "btc",
  lightning: "ln",
  bolt12: "ln",
  lnurl: "ln",
  silent: "sp",
  lq: "liquid",
  npub: "nostr",
  url: "website",
  web: "website",
  twitter: "x",
  ig: "instagram",
  tg: "telegram",
  gh: "github",
  sn: "stackernews",
  mail: "email",
  bsky: "bluesky",
};

const byKey = new Map<string, RecordDef>();
for (const def of REGISTRY) byKey.set(`${def.rtype}:${def.key}`, def);

// The generic fallback for an unrecognised key — shown verbatim, no tier.
function genericDef(rtype: string, key: string): RecordDef {
  return {
    rtype: rtype === "addr" ? "addr" : "txt",
    key,
    label: key, // shown verbatim in monospace by the row renderer
    Icon: FileText,
    color: GREY,
    tier: "generic",
    action: "copy",
    group: "general",
    slots: [{ label: "Value", multi: true }],
  };
}

// Look up the definition for a record. `known` is false when we fell back to the
// generic entry — the renderer shows the key verbatim for those.
export function lookupRecord(
  rtype: string,
  rawKey: string,
): { def: RecordDef; known: boolean } {
  const key = rawKey.toLowerCase();
  const canonical = ALIASES[key] ?? key;
  const hit =
    byKey.get(`${rtype}:${canonical}`) ??
    // some keys (e.g. tor/hyper) are addr in the spec but a caller may store txt
    byKey.get(`addr:${canonical}`) ??
    byKey.get(`txt:${canonical}`);
  if (hit) return { def: hit, known: true };
  return { def: genericDef(rtype, rawKey), known: false };
}

// The registry, grouped for the Add-record picker (payments / identity / general).
export function registryGroups(): Record<RecordGroup, RecordDef[]> {
  // Order here drives the Add-record picker: socials above identity.
  const out: Record<RecordGroup, RecordDef[]> = {
    payments: [],
    socials: [],
    identity: [],
    general: [],
  };
  for (const def of REGISTRY) out[def.group].push(def);
  return out;
}

export function allRecordDefs(): RecordDef[] {
  return REGISTRY;
}

// The openable URL for a record whose primary action is "open". Social handles
// are stored bare (e.g. `@alice`), so we build the profile URL per service;
// website/tor values are already URLs (we just ensure a scheme). Returns null
// when there's nothing sensible to open (e.g. a Nostr npub, a Discord username),
// in which case the caller falls back to copy.
export function recordLink(def: RecordDef, raw: string): string | null {
  const v = raw.trim();
  if (!v) return null;
  const isUrl = /^[a-z][a-z0-9+.-]*:\/\//i.test(v);
  const handle = v.replace(/^@+/, "");
  switch (def.key) {
    case "x":
      return isUrl ? v : `https://x.com/${handle}`;
    case "instagram":
      return isUrl ? v : `https://instagram.com/${handle}`;
    case "telegram":
      return isUrl ? v : `https://t.me/${handle}`;
    case "bluesky":
      return isUrl ? v : `https://bsky.app/profile/${handle}`;
    case "github":
      return isUrl ? v : `https://github.com/${handle}`;
    case "hackernews":
      // HN usernames are case-sensitive — keep the raw value (just drop a stray @).
      return isUrl ? v : `https://news.ycombinator.com/user?id=${handle}`;
    case "stackernews":
      return isUrl ? v : `https://stacker.news/u/${handle}`;
    case "mastodon": {
      // `@user@server` (or `user@server`) → https://server/@user
      if (isUrl) return v;
      const parts = v.replace(/^@/, "").split("@");
      return parts.length === 2 && parts[0] && parts[1]
        ? `https://${parts[1]}/@${parts[0]}`
        : null;
    }
    case "website":
    case "tor":
      return isUrl ? v : `https://${v}`;
    default:
      // Unknown "open" record: open it only if it's already a URL.
      return isUrl ? v : null;
  }
}

// ── Combined `bitcoin:` URI (PAY-BUTTON.md §4.1) ────────────────────────────
// One BIP-321 link from every Bitcoin-family record (btc path + lno/sp/ark). The
// canonical builder lives in payment.ts; here we just resolve aliases to canonical
// keys. Returns null when there's no Bitcoin-family record.
export function paymentUri(
  records: { rtype: string; key: string; value: string }[],
): string | null {
  const addrs = records
    .filter((r) => r.rtype === "addr" && r.value)
    .map((r) => ({ key: lookupRecord("addr", r.key).def.key, value: r.value }));
  return combinedBitcoinUri(addrs);
}