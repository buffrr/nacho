// Browser fabric client for web nacho. Everything the signed-in client needs
// from the network goes through fabric-web (WASM) IN THE BROWSER — discover,
// resolve, and publish — directly against the relay pool. No nacho server sits
// in the middle: the relays send permissive CORS, and fabric does its own anchor
// verification, so the browser is a first-class Spaces client.
//
// fabric-web and libveritas are ESM + WASM and touch browser APIs, so they're
// loaded via lazy dynamic import() — they never evaluate during Next's server
// render, only in the browser on first use.

import {
  discoverOwnedHandles,
  type DiscoverClient,
  type DiscoverOptions,
  type DiscoveredHandle,
} from "./restore";
import { editableFromZone, type EditableRecord } from "./recordEdit";
import type { CertResolved, ZoneJson } from "./cert";
import type { Zone } from "./peek";

// Structural view of fabric-web's Fabric — the methods we use.
interface FabricClient extends DiscoverClient {
  resolve(handle: string): Promise<{ toJson(): unknown } | null>;
  // Stale-while-revalidate resolve (fabric 0.2.14): `fast` is the first verified
  // zone (maybe stale, always safe to paint), `fresh` the freshness-confirmed one.
  resolveLive(handle: string): {
    readonly fast: Promise<{ toJson(): unknown } | null>;
    readonly fresh: Promise<{ toJson(): unknown } | null>;
    cancel(): void;
  };
  // One round trip for the handle's zone + its parent chain (each carries its
  // own commitment/sovereignty via toJson()). Null if the handle doesn't resolve.
  resolveWithCerts(handle: string): Promise<{
    zone: { toJson(): unknown };
    parents: { toJson(): unknown }[];
  } | null>;
  export(handle: string): Promise<Uint8Array>;
  publish(opts: {
    cert: Uint8Array;
    records: { toBytes(): Uint8Array } | Uint8Array;
    secretKey: string | Uint8Array;
    primary?: boolean;
  }): Promise<void>;
}

let clientPromise: Promise<FabricClient> | null = null;

const dev = process.env.NODE_ENV !== "production";

async function getClient(): Promise<FabricClient> {
  if (!clientPromise) {
    clientPromise = (async () => {
      const t0 = dev ? performance.now() : 0;
      const [{ Fabric, init }] = await Promise.all([
        import("@spacesprotocol/fabric-web"),
        // Side-effect import: auto-registers the BIP-340 Schnorr signer so
        // publish() works. Must load before the first publish.
        import("@spacesprotocol/fabric-web/signing"),
      ]);
      await init(); // ensure WASM is ready before the first network call
      if (dev) console.log(`[nacho] fabric WASM ready in ${Math.round(performance.now() - t0)}ms`);
      // No seeds → fabric uses its built-in DEFAULT_SEEDS (the same relay pool
      // the app defaults to).
      return new Fabric() as unknown as FabricClient;
    })();
  }
  return clientPromise;
}

// Kick off the WASM import + init without resolving anything, so it overlaps
// React hydration / first paint instead of starting only when the first
// resolve is awaited. Safe to call repeatedly (the client promise is memoised).
export function warmFabric(): void {
  void getClient().catch(() => {});
}

// libveritas Record/RecordSet (web build), loaded once for packing record sets.
let libPromise: Promise<{
  Record: { seq(v: bigint): unknown; txt(k: string, v: unknown): unknown; addr(k: string, v: unknown): unknown };
  RecordSet: { pack(records: unknown[]): { toBytes(): Uint8Array } };
}> | null = null;

async function getLib() {
  if (!libPromise) {
    libPromise = import("@spacesprotocol/libveritas").then((m) => ({
      Record: m.Record as never,
      RecordSet: m.RecordSet as never,
    }));
  }
  return libPromise;
}

// --- public API --------------------------------------------------------------

// Discover the derived handles controlled by this seed's xpub, forward-verified,
// entirely in the browser.
export async function discoverOwned(
  xpub: string,
  opts?: DiscoverOptions,
): Promise<DiscoveredHandle[]> {
  return discoverOwnedHandles(await getClient(), xpub, opts);
}

// Fetch a handle's certificate chain (.spacecert bytes) from the certrelay.
// Used both before publishing and to bundle certs into a keystore export.
export async function exportCert(handle: string): Promise<Uint8Array> {
  return (await getClient()).export(handle);
}

// Resolve a handle's on-network controlling script-pubkey (anchor-verified by
// fabric), or null. Used to confirm an imported per-handle key really controls
// the handle before accepting it.
export async function resolveScript(handle: string): Promise<string | null> {
  const zone = await (await getClient()).resolve(handle);
  if (!zone) return null;
  const spk = (zone.toJson() as { script_pubkey?: unknown }).script_pubkey;
  return typeof spk === "string" ? spk.trim().toLowerCase() : null;
}

// Resolve a handle (anchor-verified by fabric) into its editable records + the
// current sequence number. null if it doesn't resolve.
export async function resolveEditable(
  handle: string,
): Promise<{ records: EditableRecord[]; seq: number } | null> {
  const zone = await (await getClient()).resolve(handle);
  if (!zone) return null;
  return editableFromZone(zone.toJson() as Parameters<typeof editableFromZone>[0]);
}

// Live, stale-while-revalidate resolve for the PUBLIC profile page — verified in
// the browser (fabric 0.2.14). The WASM is dynamic-imported inside getClient(),
// so calling this from a client effect keeps the 3MB bundle off the first paint.
// Returns the zone as the same plain shape peek produced, so the page's token +
// Data builders are unchanged.
export type LiveZone = {
  fast: Promise<Zone | null>;
  fresh: Promise<Zone | null>;
  cancel(): void;
};

export async function resolveHandleLive(handle: string): Promise<LiveZone> {
  const t0 = dev ? performance.now() : 0;
  const client = await getClient();
  const live = client.resolveLive(handle);
  const map = (z: { toJson(): unknown } | null): Zone | null => (z ? (z.toJson() as Zone) : null);
  return {
    fast: live.fast.then((z) => {
      if (dev) console.log(`[nacho] fast zone in ${Math.round(performance.now() - t0)}ms (incl. WASM)`);
      return map(z);
    }),
    fresh: live.fresh.then((z) => {
      if (dev) console.log(`[nacho] fresh zone in ${Math.round(performance.now() - t0)}ms`);
      return map(z);
    }),
    cancel: () => live.cancel(),
  };
}

// Resolve a handle's certificate chain — its zone plus the parent zones up to
// the root, each with its commitment/sovereignty — for the certificate view.
// Anchor-verified by fabric. null if it doesn't resolve.
export async function resolveCerts(handle: string): Promise<CertResolved | null> {
  const res = await (await getClient()).resolveWithCerts(handle);
  if (!res) return null;
  return {
    handle,
    zone: res.zone.toJson() as ZoneJson,
    parents: res.parents.map((p) => p.toJson() as ZoneJson),
  };
}

// Sign the records with the handle's key and broadcast them to certrelay — all
// in the browser. Fetches the handle's current certificate from fabric, packs
// the record set (with the new seq), and publishes.
export async function publishRecords(
  handle: string,
  records: EditableRecord[],
  seq: number,
  secretKey: string,
  // A locally-imported certificate (Replace certificate), used only when the
  // relay doesn't have the handle's cert yet — e.g. a freshly claimed keyname.
  fallbackCert?: Uint8Array,
): Promise<void> {
  const [client, { Record, RecordSet }] = await Promise.all([getClient(), getLib()]);
  let cert: Uint8Array;
  try {
    cert = await client.export(handle);
    if (!cert || cert.length === 0) throw new Error("empty certificate");
  } catch (e) {
    if (fallbackCert && fallbackCert.length) cert = fallbackCert;
    else throw e;
  }
  const rs = RecordSet.pack([
    Record.seq(BigInt(seq)),
    ...records.map((r) =>
      r.type === "txt" ? Record.txt(r.key, r.value) : Record.addr(r.key, r.value),
    ),
  ]);
  await client.publish({ cert, records: rs, secretKey, primary: true });
}

export type { DiscoveredHandle, DiscoverOptions };
export type { EditableRecord } from "./recordEdit";
