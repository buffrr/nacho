// Certificate state + chain shaping — ported from the app's src/certState.ts.
// Pure logic over a resolved zone + its parents (fabric's resolveWithCerts),
// no network and no React: given a resolution it answers "provisional /
// confirming / final" and lays out the anchoring chain. See the app's
// CertificateView / CertificateChain for the UI this feeds.

export type CertState = "provisional" | "confirming" | "final";

// A zone as fabric's FabricZone.toJson() returns it — only the fields we read.
// The on-chain commitment lives under `commitment` (see onchainOf).
export type ZoneJson = {
  handle?: string;
  canonical?: string;
  sovereignty?: string; // "sovereign" | "pending" | "dependent" | …
  anchor?: number; // tip height the proof was verified at → confirmations
  num_id?: string;
  [k: string]: unknown;
};

export type CertResolved = {
  handle: string;
  zone: ZoneJson;
  parents: ZoneJson[]; // [parent, grandparent, …, root]
};

type Onchain = { state_root?: string; block_height?: number };

// commitment is a tagged union:
//   { status: "unknown" }                                    // no commitment
//   { status: "exists", value: { onchain: { state_root, block_height, … } } }
// So on-chain fields live at commitment.value.onchain, only when status
// "exists". (Older shapes tolerated as a fallback.)
const onchainOf = (zone: ZoneJson): Onchain | undefined => {
  const c = (
    zone as {
      commitment?: { status?: string; value?: { onchain?: Onchain }; onchain?: Onchain } & Onchain;
    }
  ).commitment;
  if (!c) return undefined;
  if (c.status && c.status !== "exists") return undefined;
  return c.value?.onchain ?? c.onchain ?? (typeof c.block_height === "number" ? c : undefined);
};

const anchorOf = (zone: ZoneJson): number | null =>
  typeof zone.anchor === "number" ? zone.anchor : null;

// Coarse state from just the sovereignty flag — a fallback that keeps a
// failed/offline chain fetch from wrongly dropping to Provisional.
export function certStateFromSovereignty(s: string | null | undefined): CertState {
  if (s === "sovereign") return "final";
  if (s === "pending") return "confirming";
  return "provisional";
}

export function certStateOf(zone: ZoneJson): CertState {
  const byS = certStateFromSovereignty(zone.sovereignty);
  // Any non-sovereign zone with an on-chain commitment is still Confirming.
  if (byS === "provisional") return onchainOf(zone) ? "confirming" : "provisional";
  return byS;
}

export function blockHeightOf(zone: ZoneJson): number | null {
  const h = onchainOf(zone)?.block_height;
  return typeof h === "number" ? h : null;
}

// Approx commitment time from chain depth (~10 min/block). Null if unknown.
export function committedAtFromHeight(
  height: number | null,
  tip: number | null,
  now: number,
): number | null {
  if (height == null || tip == null) return null;
  return now - Math.max(0, tip - height) * 10 * 60 * 1000;
}

export type Commitment = {
  blockHeight: number;
  root: string | null;
  confirmations: number | null;
};

export function commitmentOf(zone: ZoneJson): Commitment | null {
  const o = onchainOf(zone);
  if (!o || typeof o.block_height !== "number") return null;
  const anchor = anchorOf(zone);
  return {
    blockHeight: o.block_height,
    root: typeof o.state_root === "string" ? o.state_root : null,
    confirmations: anchor != null ? Math.max(0, anchor - o.block_height) : null,
  };
}

export function nameOfZone(zone: ZoneJson): string {
  return (typeof zone.canonical === "string" ? zone.canonical : "") || zone.handle || "";
}

// A leaf keyname has no commitment of its own — it's anchored by its parent
// zone's commitment. Return the commitment that actually anchors this keyname:
// its own if present, else the nearest parent's.
export function anchoringCommitment(
  r: CertResolved,
): { commitment: Commitment; zoneName: string } | null {
  const own = commitmentOf(r.zone);
  if (own) return { commitment: own, zoneName: r.handle };
  for (const p of r.parents) {
    const c = commitmentOf(p);
    if (c) return { commitment: c, zoneName: nameOfZone(p) };
  }
  return null;
}

// The chain is two alternating row kinds: a ZONE row (name + role + state) and,
// between each pair, a COMMITMENT EDGE carrying the PARENT's commitment (a zone
// publishes no root of its own — it's *included in* its parent's). N zones ⇒
// N−1 edges.
export type ChainRow =
  | { kind: "zone"; name: string; state: CertState; role: "leaf" | "parent" | "root" }
  | { kind: "edge"; commitment: Commitment | null; parentName: string; included: boolean };

// A child is included in its parent's commitment only when its own sovereignty
// says so; "dependent" = signed but provably not yet included (exclusion proof).
function isIncludedSovereignty(s: string | undefined): boolean {
  return s === "sovereign" || s === "pending";
}

export function chainRows(r: CertResolved): ChainRow[] {
  const zones = [r.zone, ...r.parents];
  const names = [r.handle, ...r.parents.map(nameOfZone)];
  const rows: ChainRow[] = [];
  const last = zones.length - 1;
  for (let i = 0; i < zones.length; i++) {
    rows.push({
      kind: "zone",
      name: names[i],
      state: certStateOf(zones[i]),
      role: i === 0 ? "leaf" : i === last ? "root" : "parent",
    });
    if (i < last) {
      rows.push({
        kind: "edge",
        commitment: commitmentOf(zones[i + 1]),
        parentName: names[i + 1],
        included: isIncludedSovereignty(zones[i].sovereignty),
      });
    }
  }
  return rows;
}

// In-memory cache of the last resolved chain per keyname, so re-opening the
// Certificate tab doesn't repeat the expensive multi-zone query. A final chain
// is immutable, so once final we never re-fetch.
const chainCache = new Map<string, CertResolved>();
export const getCachedChain = (handle: string): CertResolved | null =>
  chainCache.get(handle) ?? null;
export const setCachedChain = (handle: string, r: CertResolved): void => {
  chainCache.set(handle, r);
};
export const isFinalCached = (handle: string): boolean => {
  const c = chainCache.get(handle);
  return !!c && certStateOf(c.zone) === "final";
};

// Finality is 144 confirmations (final on the 145th block), ~10 min/block.
export const FINALITY_BLOCKS = 144;
export function etaText(confirmations: number): string {
  const mins = Math.max(0, FINALITY_BLOCKS - confirmations) * 10;
  if (mins <= 0) return "shortly";
  if (mins < 60) return `~${mins} minutes`;
  if (mins < 60 * 24) return `~${Math.round(mins / 60)} hours`;
  return `~${Math.round(mins / 60 / 24)} days`;
}
