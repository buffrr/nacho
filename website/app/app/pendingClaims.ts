// Pending claim codes from a web purchase. The checkout response returns the
// per-handle codes BEFORE the user leaves to pay, so we stash them here (keyed
// to this browser). When the buyer returns to /app — even if they first landed
// on atbitcoin's own success page — we redeem each code against the next derived
// key, binding the handle into this keystore. Codes are gated on their payment
// settling (402 until then), so unredeemed ones stay pending and retry.

import { claimCode } from "@/lib/atbitcoinClient";
import { nextScriptPubkey, nextDerivedPath } from "@/lib/keys";
import type { WebSession, HandleEntry } from "./types";

export type PendingCode = { token: string; handle: string; short_code: string };

const KEY = "nacho.pendingClaims";

export function getPending(): PendingCode[] {
  try {
    const raw = localStorage.getItem(KEY);
    const arr = raw ? (JSON.parse(raw) as PendingCode[]) : [];
    return Array.isArray(arr) ? arr.filter((c) => c && typeof c.token === "string") : [];
  } catch {
    return [];
  }
}

export function setPending(codes: PendingCode[]): void {
  try {
    if (codes.length) localStorage.setItem(KEY, JSON.stringify(codes));
    else localStorage.removeItem(KEY);
  } catch {
    /* storage unavailable */
  }
}

export function addPending(codes: PendingCode[]): void {
  const have = new Set(getPending().map((c) => c.token));
  setPending([...getPending(), ...codes.filter((c) => !have.has(c.token))]);
}

export type RedeemResult = {
  handles: HandleEntry[];
  claimed: string[];
  stillPending: PendingCode[];
};

// Redeem every pending code sequentially, each against the NEXT derived key (so
// multiple handles from one cart get distinct keys). Returns the updated handle
// list + which handles were claimed + the codes still awaiting payment.
export async function redeemPending(
  session: WebSession,
  pending: PendingCode[],
): Promise<RedeemResult> {
  if (!session.xpub || pending.length === 0) {
    return { handles: session.handles, claimed: [], stillPending: pending };
  }
  let handles = [...session.handles];
  const claimed: string[] = [];
  const stillPending: PendingCode[] = [];

  for (const code of pending) {
    // Already own it (claimed on another device / tab) → drop the code.
    if (handles.some((h) => h.handle === code.handle)) continue;

    const path = nextDerivedPath(handles);
    const script = nextScriptPubkey(session.xpub, handles);
    const res = await claimCode(code.token, script);

    if (res.ok) {
      handles = [...handles, { handle: res.handle, path }];
      claimed.push(res.handle);
    } else if (res.status === 409) {
      // already redeemed — drop it
    } else {
      // 402 (payment not settled) or transient — keep for a later retry
      stillPending.push(code);
    }
  }
  return { handles, claimed, stillPending };
}
