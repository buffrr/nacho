// The unified nacho keystore manifest — a plaintext JSON that moves a keystore
// between the app and web. NO SECRETS: it carries the public keystore (xpub +
// which handles you control and how they're keyed) plus their certificates, so
// a restore is self-contained and offline. The seed / per-handle keys travel
// separately (the recovery phrase, or the app's "show secret key"); without
// them a restored imported handle is view-only. This mirrors the app's .sqlite
// backup (keystore + certs; secrets stay in SecureStore).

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

// --- base64 (binary-safe, no deps) -------------------------------------------

export function bytesToBase64(bytes: Uint8Array): string {
  let bin = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

export function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

// --- parse / validate --------------------------------------------------------

function isManifestHandle(v: unknown): v is ManifestHandle {
  if (!v || typeof v !== "object") return false;
  const h = v as Record<string, unknown>;
  if (h.source === "derived") return typeof h.path === "string";
  if (h.source === "imported") return typeof h.pubkey === "string";
  return false;
}

// Parse + validate a manifest from JSON text. Returns null if it isn't one —
// callers treat that as "not a nacho keystore file".
export function parseManifest(text: string): KeystoreManifest | null {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  if (!data || typeof data !== "object") return null;
  const m = data as Record<string, unknown>;
  if (m.format !== MANIFEST_FORMAT) return null;
  if (typeof m.handles !== "object" || !m.handles) return null;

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
