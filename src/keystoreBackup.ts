// The unified nacho keystore manifest — a plaintext JSON that moves a keystore
// between the app and web. Identical schema to the website's
// lib/keystore-format.ts, so a file exported from either side imports into the
// other. NO SECRETS: it carries the public keystore (xpub + how each handle is
// keyed) plus their certificates, so a restore is self-contained and offline.
// The seed / per-handle keys travel separately (recovery phrase, or "show secret
// key"). Mirrors the app's .sqlite backup (keystore + certs; secrets stay in
// SecureStore), just in a portable, web-readable form.

import { certGet, certSet } from "@/db";
import type { HandlesMap, HandleData } from "@/Store";

export type ManifestHandle =
  | { source: "derived"; path: string }
  | { source: "imported"; pubkey: string };

export type KeystoreManifest = {
  format: "nacho-keystore";
  version: 1;
  xpub?: string;
  handles: Record<string, ManifestHandle>;
  certs?: Record<string, string>; // handle → base64 .spacecert bytes
  exportedAt: number;
};

export const MANIFEST_FORMAT = "nacho-keystore";
export const MANIFEST_VERSION = 1;

const toB64 = (bytes: Uint8Array) => Buffer.from(bytes).toString("base64");
const fromB64 = (b64: string) => new Uint8Array(Buffer.from(b64, "base64"));

// Build a manifest from the current keystore: the public handle map plus each
// handle's certificate (best-effort — a handle with no cert is omitted).
export async function buildManifest(
  xpub: string | null,
  handles: HandlesMap,
): Promise<KeystoreManifest> {
  const outHandles: Record<string, ManifestHandle> = {};
  const certs: Record<string, string> = {};
  for (const [name, h] of Object.entries(handles)) {
    outHandles[name] =
      h.source === "imported"
        ? { source: "imported", pubkey: h.pubkey }
        : { source: "derived", path: h.path };
    try {
      const bytes = await certGet(name);
      if (bytes && bytes.length) certs[name] = toB64(bytes);
    } catch {
      // no cert / unreadable — omit
    }
  }
  return {
    format: MANIFEST_FORMAT,
    version: MANIFEST_VERSION,
    xpub: xpub ?? undefined,
    handles: outHandles,
    certs: Object.keys(certs).length ? certs : undefined,
    exportedAt: Date.now(),
  };
}

function isManifestHandle(v: unknown): v is ManifestHandle {
  if (!v || typeof v !== "object") return false;
  const h = v as Record<string, unknown>;
  if (h.source === "derived") return typeof h.path === "string";
  if (h.source === "imported") return typeof h.pubkey === "string";
  return false;
}

export function parseManifest(data: unknown): KeystoreManifest | null {
  if (!data || typeof data !== "object") return null;
  const m = data as Record<string, unknown>;
  if (m.format !== MANIFEST_FORMAT) return null;
  if (!m.handles || typeof m.handles !== "object") return null;

  const handles: Record<string, ManifestHandle> = {};
  for (const [name, h] of Object.entries(m.handles as Record<string, unknown>)) {
    if (isManifestHandle(h)) handles[name] = h;
  }
  const certs: Record<string, string> = {};
  if (m.certs && typeof m.certs === "object") {
    for (const [name, c] of Object.entries(m.certs as Record<string, unknown>)) {
      if (typeof c === "string") certs[name] = c;
    }
  }
  return {
    format: MANIFEST_FORMAT,
    version: MANIFEST_VERSION,
    xpub: typeof m.xpub === "string" ? m.xpub : undefined,
    handles,
    certs: Object.keys(certs).length ? certs : undefined,
    exportedAt: typeof m.exportedAt === "number" ? m.exportedAt : Date.now(),
  };
}

// Merge a parsed manifest into the current keystore: add handles we don't have
// and import their certs. Derived handles require the matching xpub (same seed);
// imported handles come in as-is (their key must already be present to sign).
// Returns the merged map + how many handles were added.
export async function applyManifest(
  manifest: KeystoreManifest,
  currentHandles: HandlesMap,
  currentXpub: string | null,
): Promise<{ handles: HandlesMap; added: number }> {
  const merged: HandlesMap = { ...currentHandles };
  let added = 0;
  for (const [name, h] of Object.entries(manifest.handles)) {
    if (name in merged) continue;
    if (h.source === "derived") {
      // Only meaningful with the matching seed.
      if (currentXpub && manifest.xpub && currentXpub !== manifest.xpub) continue;
      merged[name] = { source: "derived", path: h.path } as HandleData;
    } else {
      merged[name] = { source: "imported", pubkey: h.pubkey } as HandleData;
    }
    added++;
  }
  // Import certs (for added AND existing handles — refreshes a missing cert).
  if (manifest.certs) {
    for (const [name, b64] of Object.entries(manifest.certs)) {
      if (!(name in merged)) continue;
      try {
        await certSet(name, fromB64(b64));
      } catch {
        // skip a bad cert entry
      }
    }
  }
  return { handles: merged, added };
}
