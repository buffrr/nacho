// Persisted web session. The signed-in session (seed/xprv + handles) is kept in
// localStorage so a refresh or reopened tab stays signed in — the convenience
// the web surface is explicitly optimized for.
//
// SECURITY: this stores the private key material in the browser. That's the
// accepted web blast-radius tradeoff (web is the low-friction surface; the app
// remains the high-security one). Any script on this origin can read it, so we
// keep it to this origin only, and "Sign out" wipes it. Wrapped in try/catch —
// private windows / blocked storage must degrade to in-memory, not throw.

import type { WebSession } from "./types";

const KEY = "nacho.session.v1";

export function loadSession(): WebSession | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as WebSession;
    // Minimal shape check — a seed session (xprv) or a key-import session
    // (source "key") with a handles array.
    if (s && Array.isArray(s.handles) && (typeof s.xprv === "string" || s.source === "key")) {
      return s;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveSession(session: WebSession): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(session));
  } catch {
    // storage unavailable (private window, quota) — stay in memory only
  }
}

export function clearSession(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // ignore
  }
}
