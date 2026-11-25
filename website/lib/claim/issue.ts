// Server-only atbitcoin partner calls for the free-handle flow. Reached ONLY
// after lib/claim/verify has passed — the partner key mints free handles, so the
// eligibility gate lives entirely on our server (see app/api/claim). Never import
// into client code.

import { ATBITCOIN_BASE } from "@/lib/atbitcoin";

// The TLDs that currently allow partner-minted free claims (gated per-TLD by the
// registrar). Returns null if we can't read the list — the partner endpoint is
// the authoritative gate, so the caller lets an unknown TLD through to it.
export async function freeClaimTlds(): Promise<Set<string> | null> {
  try {
    const r = await fetch(`${ATBITCOIN_BASE}/api/namespaces`, { cache: "no-store" });
    if (!r.ok) return null;
    const data = (await r.json()) as { namespaces?: { tld?: string; partner_free_claims_allowed?: boolean }[] };
    if (!Array.isArray(data.namespaces)) return null;
    const set = new Set<string>();
    for (const n of data.namespaces) if (typeof n.tld === "string" && n.partner_free_claims_allowed) set.add(n.tld);
    return set;
  } catch {
    return null;
  }
}

export type Eligibility = {
  platform: string;
  account: string;
  account_id: string;
  metric: Record<string, number>;
};

export type IssueResult =
  | { ok: true; code: string; short_code?: string; handle: string; reserved?: boolean }
  | { ok: false; status: number; error: string };

// POST /partner/free-claim-code → mint a free, handle-scoped claim code.
export async function issueFreeCode(
  handle: string,
  eligibility: Eligibility,
): Promise<IssueResult> {
  const key = process.env.ATBITCOIN_PARTNER_KEY;
  if (!key) return { ok: false, status: 503, error: "partner_key_not_configured" };
  try {
    const r = await fetch(`${ATBITCOIN_BASE}/partner/free-claim-code`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({ handle, eligibility }),
      cache: "no-store",
    });
    const body = (await r.json().catch(() => ({}))) as {
      code?: string;
      short_code?: string;
      handle?: string;
      reserved?: boolean;
      error?: string;
    };
    if (r.ok && typeof body.code === "string") {
      return {
        ok: true,
        code: body.code,
        short_code: body.short_code,
        handle: body.handle ?? handle,
        reserved: body.reserved,
      };
    }
    return { ok: false, status: r.status, error: body.error ?? `issue_failed_${r.status}` };
  } catch (e) {
    return { ok: false, status: 0, error: String((e as Error)?.message ?? e) };
  }
}

export type RedeemResult =
  | { ok: true; handle: string; status: string }
  | { ok: false; status: number; error: string };

// POST /api/claim-code → bind the freshly-issued code to the user's key. Same
// endpoint the paid flow uses; returns status "taken" once redeemed (the handle
// commits on-chain in the next subs batch, ~hours).
export async function redeemCode(code: string, scriptPubkey: string): Promise<RedeemResult> {
  try {
    const r = await fetch(`${ATBITCOIN_BASE}/api/claim-code`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ code, script_pubkey: scriptPubkey }),
      cache: "no-store",
    });
    const body = (await r.json().catch(() => ({}))) as {
      handle?: string;
      status?: string;
      error?: string;
    };
    if (r.ok && typeof body.handle === "string") {
      return { ok: true, handle: body.handle, status: body.status ?? "taken" };
    }
    return { ok: false, status: r.status, error: body.error ?? `redeem_failed_${r.status}` };
  } catch (e) {
    return { ok: false, status: 0, error: String((e as Error)?.message ?? e) };
  }
}
