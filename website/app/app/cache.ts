// Local cache for the web app — the browser counterpart of the app's single-file
// SQLite store. No SQLite on web; this is a thin typed layer over localStorage
// (the data is small: a handful of handles, each a few records + a verify map).
// Everything here is a CACHE: it makes reopening a handle instant and lets the
// UI revalidate in the background (stale-while-revalidate), but the network/
// fabric is always the source of truth. Per-origin, per-browser; wrapped in
// try/catch so private windows / blocked storage degrade to no-cache.
//
// Secrets are NEVER cached here — only public, re-fetchable data (records,
// verification outcomes). The session (keys) lives in sessionStore.

import type { EditableRecord } from "@/lib/fabric";

type RecordsEntry = { records: EditableRecord[]; seq: number; at: number };
type VerifyEntry = { outcomes: Record<string, { status?: string }>; at: number };

const RECORDS_PREFIX = "nacho.cache.records.";
const VERIFY_PREFIX = "nacho.cache.verify.";
const HANDLES_SYNCED_AT = "nacho.cache.handlesSyncedAt";

// When the owned-handle list was last discovered from the network. The list
// changes rarely (only when you register a new handle), so we revalidate it at
// most once per TTL on load instead of re-scanning the relays every time.
export const HANDLES_TTL_MS = 10 * 60 * 1000; // 10 min
export function getHandlesSyncedAt(): number {
  try {
    return Number(localStorage.getItem(HANDLES_SYNCED_AT)) || 0;
  } catch {
    return 0;
  }
}
export function markHandlesSynced(): void {
  write(HANDLES_SYNCED_AT, Date.now());
}

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}
function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // quota / unavailable — cache is best-effort
  }
}
function remove(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    /* ignore */
  }
}

export function getCachedRecords(handle: string): RecordsEntry | null {
  return read<RecordsEntry>(RECORDS_PREFIX + handle);
}
export function setCachedRecords(handle: string, records: EditableRecord[], seq: number): void {
  write(RECORDS_PREFIX + handle, { records, seq, at: Date.now() } satisfies RecordsEntry);
}

export function getCachedVerify(handle: string): VerifyEntry | null {
  return read<VerifyEntry>(VERIFY_PREFIX + handle);
}
export function setCachedVerify(handle: string, outcomes: Record<string, { status?: string }>): void {
  write(VERIFY_PREFIX + handle, { outcomes, at: Date.now() } satisfies VerifyEntry);
}

// A handle's certificate (base64 .spacecert), e.g. imported from a keystore
// backup so a restore is self-contained and doesn't have to re-fetch.
const CERT_PREFIX = "nacho.cache.cert.";
export function getCachedCert(handle: string): string | null {
  return read<string>(CERT_PREFIX + handle);
}
export function setCachedCert(handle: string, certB64: string): void {
  write(CERT_PREFIX + handle, certB64);
}

// Drop a handle's cached data (e.g. after a successful publish supersedes it, or
// on sign-out). Called with no args to clear everything nacho-cached.
export function clearCache(handle?: string): void {
  if (handle) {
    remove(RECORDS_PREFIX + handle);
    remove(VERIFY_PREFIX + handle);
    return;
  }
  try {
    for (const k of Object.keys(localStorage)) {
      if (k.startsWith("nacho.cache.")) localStorage.removeItem(k);
    }
  } catch {
    /* ignore */
  }
}
