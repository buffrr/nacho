// Build / apply the unified keystore manifest (see lib/keystore-format.ts).
// No secrets leave the browser — only the public keystore + certificates.

import { pubFromPrv } from "@/lib/keys";
import { exportCert } from "@/lib/fabric";
import {
  bytesToBase64,
  parseManifest,
  MANIFEST_FORMAT,
  MANIFEST_VERSION,
  type KeystoreManifest,
  type ManifestHandle,
} from "@/lib/keystore-format";
import { setCachedCert } from "./cache";
import type { WebSession, HandleEntry } from "./types";

// Assemble a manifest from the live session: the public keystore plus each
// handle's certificate (best-effort — a handle with no cert is just omitted).
export async function buildManifest(session: WebSession): Promise<KeystoreManifest> {
  const handles: Record<string, ManifestHandle> = {};
  for (const e of session.handles) {
    if (e.path) handles[e.handle] = { source: "derived", path: e.path };
    else if (e.privkey) handles[e.handle] = { source: "imported", pubkey: pubFromPrv(e.privkey) };
    else if (e.pubkey) handles[e.handle] = { source: "imported", pubkey: e.pubkey };
  }

  const certs: Record<string, string> = {};
  await Promise.all(
    session.handles.map(async (e) => {
      try {
        const bytes = await exportCert(e.handle);
        if (bytes && bytes.length) certs[e.handle] = bytesToBase64(bytes);
      } catch {
        // no cert yet / unreachable — omit it
      }
    }),
  );

  return {
    format: MANIFEST_FORMAT,
    version: MANIFEST_VERSION,
    xpub: session.xpub,
    handles,
    certs: Object.keys(certs).length ? certs : undefined,
    exportedAt: Date.now(),
  };
}

// Download the manifest as a .nacho file (JSON inside). Use a generic binary
// type so the browser keeps our .nacho extension instead of forcing .json.
export function downloadManifest(manifest: KeystoreManifest): void {
  const blob = new Blob([JSON.stringify(manifest, null, 2)], { type: "application/octet-stream" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `nacho-keystore-${new Date().toISOString().slice(0, 10)}.nacho`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Apply an imported manifest to the current session: cache the certs, and merge
// in handles we don't already have. Derived handles need the session's seed to
// be usable (skipped otherwise, or if the manifest is for a different account);
// imported handles come in view-only (pubkey, no key) until their key is
// imported. Returns the new session + how many handles were added.
export function applyManifest(
  text: string,
  session: WebSession,
): { session: WebSession; added: number } | { error: string } {
  const m = parseManifest(text);
  if (!m) return { error: "That isn't a valid nacho keystore file." };

  if (m.certs) {
    for (const [handle, certB64] of Object.entries(m.certs)) setCachedCert(handle, certB64);
  }

  const existing = new Set(session.handles.map((h) => h.handle));
  const added: HandleEntry[] = [];
  for (const [name, h] of Object.entries(m.handles)) {
    if (existing.has(name)) continue;
    if (h.source === "derived") {
      // Usable only with the matching seed in this session.
      if (!session.xprv) continue;
      if (session.xpub && m.xpub && session.xpub !== m.xpub) continue;
      added.push({ handle: name, path: h.path });
    } else {
      added.push({ handle: name, pubkey: h.pubkey }); // view-only until key imported
    }
  }

  return { session: { ...session, handles: [...session.handles, ...added] }, added: added.length };
}
