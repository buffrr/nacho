// Seed-only restore via fabric's discover() — recover a user's handles from just
// the master seed, no backup file. See update-v2.md.
//
// Flow: derive the P2TR script-pubkeys for a window of derivation indices, ask
// fabric.discover() which ones control a handle (it unions the relay pool), then
// FORWARD-VERIFY every hint (discover results are untrusted) by resolving the
// handle and confirming its controlling script-pubkey is the one WE derived.
// Only verified hits are returned — a hostile relay can omit handles (liveness)
// but can't spoof a name onto our key (safety).
//
// Imported handles (source:"imported") are NOT derived from the seed, so they
// can't be discovered this way — that's an accepted tradeoff (keep a per-handle
// key backup for those).

import { pubFromPath, p2trScriptFromPub } from "./keys";

const DERIVATION_PREFIX = "m/35053/0/0/";

// Minimal structural view of the fabric client (native or web).
export interface DiscoverClient {
  discover(spks: string[]): Promise<{ controlling_spk: string; keyname: string }[]>;
  resolve(handle: string): Promise<{ keyname: string; toJson(): unknown } | null>;
}

export type DiscoveredHandle = { handle: string; path: string };

export type DiscoverOptions = {
  chunk?: number; // indices queried per discover() call
  gap?: number; // stop after this many consecutive empty indices (BIP44-style gap limit)
  max?: number; // hard cap on indices scanned
};

const normSpk = (s: unknown) => (typeof s === "string" ? s.trim().toLowerCase() : "");

// Discover the derived handles controlled by this seed's xpub, forward-verified.
export async function discoverOwnedHandles(
  client: DiscoverClient,
  xpub: string,
  opts: DiscoverOptions = {},
): Promise<DiscoveredHandle[]> {
  const chunk = opts.chunk ?? 20;
  const gap = opts.gap ?? 20;
  const max = opts.max ?? 200;

  const found: DiscoveredHandle[] = [];
  const seen = new Set<string>();
  let index = 0;
  let consecutiveEmpty = 0;

  while (index < max && consecutiveEmpty < gap) {
    const spkToPath = new Map<string, string>();
    const spks: string[] = [];
    for (let j = 0; j < chunk && index < max; j++, index++) {
      const path = `${DERIVATION_PREFIX}${index}`;
      const spk = normSpk(p2trScriptFromPub(pubFromPath(xpub, path)));
      spks.push(spk);
      spkToPath.set(spk, path);
    }

    const hints = await client.discover(spks);
    if (hints.length === 0) {
      consecutiveEmpty += spks.length;
      continue;
    }
    consecutiveEmpty = 0;

    for (const hint of hints) {
      const path = spkToPath.get(normSpk(hint.controlling_spk));
      if (!path || seen.has(hint.keyname)) continue;
      // Forward-verify: resolve the hinted keyname and confirm its on-network
      // controlling spk matches the one we derived (anti-spoof).
      try {
        const zone = await client.resolve(hint.keyname);
        const json = zone?.toJson() as { script_pubkey?: unknown } | undefined;
        if (zone && normSpk(json?.script_pubkey) === normSpk(hint.controlling_spk)) {
          found.push({ handle: hint.keyname, path });
          seen.add(hint.keyname);
        }
      } catch {
        // Resolve/verify failed (network, or the zone no longer verifies) — skip;
        // the handle can still be recovered by key/backup later.
      }
    }
  }

  return found;
}
