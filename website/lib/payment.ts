// Payment deep links + payment-record metadata (see PAY-BUTTON.md).
//
// Shared by the web app, the profile page and the mobile apps. Two kinds of link:
//   • ONE combined BIP-321 `bitcoin:` link from every Bitcoin-family record (§4.1)
//   • a plain `scheme:address` link per other coin that has one (§4.2)
// Stablecoins and a few others are COPY-ONLY by design — a chain's own URI scheme
// can't select a token, so opening a wallet that way risks sending the wrong
// asset. The key→label/link/network mapping lives here, never in the record.

import { bech32m } from "@scure/base";
import type { CoinGlyph } from "./coinGlyphs";

export type AddrValue = { key: string; value: string };

// ── The Bitcoin family → one combined bitcoin: link (§4.1) ───────────────────
// bitcoin:<btc>?lno=<ln>&sp=<sp>&ark=<ark>&ark=<arkade>  (fixed order lno,sp,ark;
// each ark value repeats the param; omit any missing part; no amount/label).
export const BITCOIN_FAMILY = ["btc", "ln", "sp", "ark", "arkade"] as const;

export function combinedBitcoinUri(records: AddrValue[]): string | null {
  const first = (k: string) => records.find((r) => r.key === k && r.value)?.value;
  const all = (k: string) => records.filter((r) => r.key === k && r.value).map((r) => r.value);
  const btc = first("btc");
  const ln = first("ln");
  const sp = first("sp");
  const arks = [...all("ark"), ...all("arkade")];
  const params: string[] = [];
  if (ln) params.push(`lno=${encodeURIComponent(ln)}`);
  if (sp) params.push(`sp=${encodeURIComponent(sp)}`);
  for (const a of arks) params.push(`ark=${encodeURIComponent(a)}`);
  if (!btc && !params.length) return null;
  // Empty path is allowed by BIP-321 when the query carries an instruction;
  // strict parsers reject it, so each method also gets its own copy row.
  return `bitcoin:${btc ?? ""}${params.length ? `?${params.join("&")}` : ""}`;
}

// Which Bitcoin-family methods a keyname actually has, for the "Lightning · On-chain · Ark" subtitle.
export function bitcoinFamilyLabels(records: AddrValue[]): string[] {
  const has = (k: string) => records.some((r) => r.key === k && r.value);
  const out: string[] = [];
  if (has("ln")) out.push("Lightning");
  if (has("btc")) out.push("On-chain");
  if (has("sp")) out.push("Silent Payments");
  if (has("ark") || has("arkade")) out.push("Ark");
  return out;
}

// ── Other coins → scheme:address (§4.2). null = copy-only. ───────────────────
// EVM chains use ERC-681 with an explicit chain id (`@<id>`); never omit it.
const EVM_CHAIN_ID: Record<string, number> = { eth: 1, citrea: 4114, base: 8453, arb: 42161 };

export function coinLink(key: string, raw: string): string | null {
  const v = raw.trim();
  if (!v) return null;
  if (key in EVM_CHAIN_ID) return `ethereum:${v}@${EVM_CHAIN_ID[key]}`;
  switch (key) {
    case "xmr":
      return `monero:${v}`;
    case "ltc":
      return `litecoin:${v}`; // standard address, not MWEB (caller passes the standard value)
    case "bch":
      return v.startsWith("bitcoincash:") ? v : `bitcoincash:${v}`;
    case "pol":
      return `polygon:${v}`;
    case "trx":
      return `tron:${v}`;
    case "xno":
      return `nano:${v}`;
    case "zec":
      return `zcash:${v}`;
    case "zano":
      return `zano:${v}`;
    // sol + every stablecoin → copy-only (no scheme can select the asset).
    default:
      return null;
  }
}

// ── Stablecoins (copy-only, network-scoped) ──────────────────────────────────
const STABLECOINS: Record<string, { asset: string; network: string }> = {
  "usdt-trx": { asset: "USDT", network: "Tron" },
  "usdt-eth": { asset: "USDT", network: "Ethereum" },
  "usdt-sol": { asset: "USDT", network: "Solana" },
  ctusd: { asset: "ctUSD", network: "Citrea" },
};
export const isStablecoin = (key: string): boolean => key in STABLECOINS;
export const stablecoinInfo = (key: string) => STABLECOINS[key] ?? null;

// The network name shown next to every address and in the copy confirmation.
const NETWORK: Record<string, string> = {
  btc: "Bitcoin", ln: "Lightning", sp: "Bitcoin", ark: "Ark", arkade: "Arkade", liquid: "Liquid",
  eth: "Ethereum", citrea: "Citrea", base: "Base", arb: "Arbitrum", pol: "Polygon",
  xmr: "Monero", ltc: "Litecoin", bch: "Bitcoin Cash", trx: "Tron", sol: "Solana",
  xno: "Nano", zec: "Zcash", zano: "Zano",
  "usdt-trx": "Tron", "usdt-eth": "Ethereum", "usdt-sol": "Solana", ctusd: "Citrea",
};
export const networkLabel = (key: string): string | null => NETWORK[key] ?? null;

// Every payment key this module knows (for "is this a payment record?").
export const PAYMENT_KEYS = new Set<string>(Object.keys(NETWORK));
export const isPaymentKey = (key: string): boolean => PAYMENT_KEYS.has(key);

// Records that share an address format with another network can borrow its
// value (§5.3). Maps a key to the key it can reuse: all EVM chains + USDT-on-ETH
// borrow Ethereum, ctUSD borrows Citrea, USDT-on-Tron borrows Tron, and so on.
const BORROWS_FROM: Record<string, string> = {
  citrea: "eth", base: "eth", arb: "eth", pol: "eth", "usdt-eth": "eth",
  ctusd: "citrea", "usdt-trx": "trx", "usdt-sol": "sol",
};
// The source key a record can copy its address from, with the "Use my <name>
// address" label, or null when it borrows from nothing. `has` reports whether
// that source address is actually present among the owner's records.
export function addressSourceFor(
  key: string,
): { sourceKey: string; label: string } | null {
  const sourceKey = BORROWS_FROM[key];
  if (!sourceKey) return null;
  const name = NETWORK[sourceKey] ?? sourceKey;
  return { sourceKey, label: `Use my ${name} address` };
}

// ── Validation (§6) ──────────────────────────────────────────────────────────
export type AddrCheck = { ok: boolean; error?: string; warning?: string };

// Ark and Arkade share the `ark1` prefix and differ only by the version inside
// the bech32m address (seen in one library: 0 = Arkade, non-0 = Ark). Unconfirmed
// convention — kept in ONE function so it can change in one place.
export function arkVersion(address: string): number | null {
  try {
    const { words } = bech32m.decode(address.trim().toLowerCase() as `${string}1${string}`, 512);
    return words.length ? words[0] : null; // first word = version, like segwit
  } catch {
    return null;
  }
}

// ── Pay-sheet model (PAY-BUTTON.md §5) ───────────────────────────────────────
// A platform-agnostic description of the pay sheet; the native/RN/web sheets just
// render it. One combined "Bitcoin" row (expandable into its methods), then the
// other coins and stablecoins in the spec's order.
export type PayMethod = { label: string; value: string; display: string; link: string | null; iconKey: string; icon?: CoinGlyph | null };
export type PaySheetRow = {
  id: string;
  iconKey: string; // coin key for the brand glyph (btc, eth, usdt-trx → usdt…)
  // The resolved brand glyph, attached for renderers that can't look it up (the
  // iOS native sheet reads the serialized model). Web/RN look it up by iconKey.
  icon?: CoinGlyph | null;
  title: string; // "Bitcoin", "Ethereum", "USDT on Tron"
  subtitle: string | null; // "Lightning · On-chain · Ark"
  network: string | null; // shown next to the address + in the copy toast
  value: string; // the primary address copied
  display: string; // middle-truncated for display
  link: string | null; // Open-wallet link; null = copy-only
  note: string | null; // e.g. "Send USDT on the Tron network only."
  methods: PayMethod[]; // the Bitcoin family's individual methods (else empty)
};
export type PaySheet = { title: string; rows: PaySheetRow[] };

const shortMid = (v: string) => (v.length > 24 ? `${v.slice(0, 10)}…${v.slice(-8)}` : v);

// Record key → brand-glyph key: the three USDT records share Tether's mark; ctUSD
// borrows Citrea's; everything else uses its own key.
const glyphKeyFor = (k: string): string =>
  k === "usdt-trx" || k === "usdt-eth" || k === "usdt-sol" ? "usdt" : k;

// The order other coins appear in the sheet after Bitcoin + the stablecoins.
const COIN_ORDER = ["eth", "citrea", "base", "arb", "pol", "xmr", "ltc", "bch", "trx", "sol", "xno", "zec", "zano"];
const STABLE_ORDER = ["usdt-trx", "usdt-eth", "usdt-sol", "ctusd"];

const LABEL: Record<string, string> = {
  btc: "Bitcoin", ln: "Lightning", sp: "Silent Payments", ark: "Ark", arkade: "Arkade",
  eth: "Ethereum", citrea: "Citrea (cBTC)", base: "Base", arb: "Arbitrum", pol: "Polygon",
  xmr: "Monero", ltc: "Litecoin", bch: "Bitcoin Cash", trx: "Tron", sol: "Solana",
  xno: "Nano", zec: "Zcash", zano: "Zano",
  "usdt-trx": "USDT on Tron", "usdt-eth": "USDT on Ethereum", "usdt-sol": "USDT on Solana", ctusd: "ctUSD on Citrea",
};

// Build the pay sheet for a keyname's payment records. Returns null when there's
// nothing payable (so the Pay button can hide).
export function buildPaySheet(name: string, records: AddrValue[]): PaySheet | null {
  const present = (k: string) => records.filter((r) => r.key === k && r.value.trim());
  const rows: PaySheetRow[] = [];

  // Bitcoin family → one combined row.
  const btcLink = combinedBitcoinUri(records);
  const famLabels = bitcoinFamilyLabels(records);
  if (famLabels.length) {
    const methods: PayMethod[] = [];
    for (const k of BITCOIN_FAMILY) {
      for (const r of present(k)) {
        methods.push({ label: LABEL[k], value: r.value, display: shortMid(r.value), link: k === "btc" ? `bitcoin:${r.value}` : combinedBitcoinUri([r]), iconKey: k });
      }
    }
    const first = present("btc")[0]?.value ?? methods[0]?.value ?? "";
    rows.push({ id: "bitcoin", iconKey: "btc", title: "Bitcoin", subtitle: famLabels.join(" · "), network: "Bitcoin", value: first, display: shortMid(first), link: btcLink, note: null, methods });
  }

  // Stablecoins (copy-only, with a network warning), then the other coins.
  const coinRow = (k: string, r: AddrValue): PaySheetRow => {
    const sc = stablecoinInfo(k);
    return {
      id: `${k}:${r.value.slice(0, 6)}`,
      iconKey: glyphKeyFor(k),
      title: LABEL[k] ?? k,
      subtitle: null,
      network: networkLabel(k),
      value: r.value,
      display: shortMid(r.value),
      link: sc ? null : coinLink(k, r.value),
      note: sc ? `Send ${sc.asset} on the ${sc.network} network only.` : null,
      methods: [],
    };
  };
  for (const k of STABLE_ORDER) for (const r of present(k)) rows.push(coinRow(k, r));
  for (const k of COIN_ORDER) for (const r of present(k)) rows.push(coinRow(k, r));

  if (!rows.length) return null;
  return { title: `Pay ${name}`, rows };
}

const HEX40 = /^0x[0-9a-fA-F]{40}$/;

// The three REQUIRED checks block saving; format hints only warn.
export function validatePaymentAddress(key: string, value: string): AddrCheck {
  const v = value.trim();
  if (!v) return { ok: false, error: "Enter an address." };

  // Required (§6.1)
  if (key === "ln") {
    if (/@/.test(v)) return { ok: false, error: "Lightning records take a BOLT 12 offer." };
    if (/^lnbc/i.test(v)) return { ok: false, error: "Lightning records take a BOLT 12 offer." };
    if (!/^lno1/i.test(v)) return { ok: false, error: "Lightning records take a BOLT 12 offer." };
    return { ok: true };
  }
  if (key === "ark" || key === "arkade") {
    const ver = arkVersion(v);
    if (ver === 0 && key === "ark") return { ok: false, error: "That is an Arkade address. Add it as Arkade instead." };
    if (ver != null && ver !== 0 && key === "arkade") return { ok: false, error: "That is not an Arkade address. Add it as Ark instead." };
    return { ok: true };
  }

  // Optional format hints (§6.2) — warn, don't block.
  const hint = (cond: boolean, warning: string): AddrCheck => (cond ? { ok: true } : { ok: true, warning });
  switch (key) {
    case "eth": case "citrea": case "base": case "arb": case "usdt-eth": case "ctusd":
      return hint(HEX40.test(v), "That doesn’t look like a 0x… address.");
    case "trx": case "usdt-trx":
      return hint(/^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(v), "That looks like a Tron address? Tron addresses start with T.");
    case "sol": case "usdt-sol":
      return hint(/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(v), "That doesn’t look like a Solana address.");
    case "btc":
      return hint(/^(bc1[qp]|[13])/.test(v), /^(tb1|bcrt1)/.test(v) ? "That looks like a testnet address." : "That doesn’t look like a Bitcoin address.");
    case "sp":
      return hint(/^sp1/i.test(v), /^tsp1/i.test(v) ? "That looks like a testnet silent-payment code." : "That doesn’t look like a silent-payment code.");
    case "ltc":
      return hint(/^(ltc1|[LM]|ltcmweb1)/.test(v), /^tltc1/.test(v) ? "That looks like a testnet address." : "That doesn’t look like a Litecoin address.");
    case "xmr":
      return hint(/^[48]/.test(v), "Monero addresses start with 4 or 8.");
    case "xno":
      return hint(/^nano_/.test(v), "Nano addresses start with nano_.");
    case "zec":
      return hint(/^(u1|zs1|t1|t3)/.test(v), "That doesn’t look like a Zcash address.");
    default:
      return { ok: true };
  }
}
