// Free-handle claim — the server-side gate. A verified qualifying social account
// earns a free @bitcoin handle. This route is the ONLY place the atbitcoin
// partner key is used, so the eligibility check MUST happen here (never trust the
// client): verify control + threshold, then issue a free code and redeem it to
// the user's key. Runs on nodejs (env secrets + outbound fetch).

import { NextRequest, NextResponse } from "next/server";
import { verifyClaim, CLAIM_PLATFORMS, type ClaimPlatform } from "@/lib/claim/verify";
import { issueFreeCode, redeemCode, freeClaimTlds } from "@/lib/claim/issue";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Free keynames are name@<tld> with a name of 5+ label chars (short names ≤4 are
// paid-only). Which TLDs allow free claims is gated per-TLD by the registrar
// (checked below against /api/namespaces).
const HANDLE_RE = /^([a-z0-9][a-z0-9-]{0,61})@([a-z0-9][a-z0-9-]*)$/;
const SCRIPT_RE = /^5120[0-9a-f]{64}$/;
const MIN_NAME_LEN = 5;

// Best-effort per-IP rate limit (per server instance; resets on restart). Not a
// durable control — atbitcoin enforces its own limits + the reservation — but it
// blunts scripted abuse of the verify/issue path.
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 8;
const hits = new Map<string, { n: number; reset: number }>();
function rateLimited(ip: string): boolean {
  const now = Date.now();
  const h = hits.get(ip);
  if (!h || now > h.reset) {
    hits.set(ip, { n: 1, reset: now + WINDOW_MS });
    return false;
  }
  h.n += 1;
  return h.n > MAX_PER_WINDOW;
}

function err(status: number, reason: string, extra: Record<string, unknown> = {}) {
  return NextResponse.json({ ok: false, reason, ...extra }, { status });
}

export async function POST(req: NextRequest) {
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
  if (rateLimited(ip)) return err(429, "rate_limited");

  let body: { handle?: unknown; platform?: unknown; account?: unknown; script_pubkey?: unknown; proof?: unknown };
  try {
    body = await req.json();
  } catch {
    return err(400, "invalid_request");
  }

  const handle = String(body.handle ?? "").trim().toLowerCase();
  const platform = String(body.platform ?? "") as ClaimPlatform;
  const account = String(body.account ?? "").trim();
  const scriptPubkey = String(body.script_pubkey ?? "").trim().toLowerCase();
  const proof = body.proof === undefined ? undefined : String(body.proof).trim(); // X: tweet URL

  const m = HANDLE_RE.exec(handle);
  if (!m) return err(400, "invalid_handle");
  if (m[1].length < MIN_NAME_LEN) return err(400, "short_name_paid"); // ≤4 chars → paid only
  if (!CLAIM_PLATFORMS.includes(platform)) return err(400, "invalid_platform");
  if (!account) return err(400, "missing_account");
  if (!SCRIPT_RE.test(scriptPubkey)) return err(400, "invalid_script_pubkey");

  // The TLD must allow partner free claims (gated per-TLD by the registrar). If
  // we can read the list and it's explicitly not enabled, refuse here; if we
  // can't read it, the partner endpoint is the authoritative gate.
  const freeTlds = await freeClaimTlds();
  if (freeTlds && !freeTlds.has(m[2])) return err(400, "tld_not_free");

  // 1. Eligibility: control (the proof line / tweet) + threshold. nacho owns this.
  const v = await verifyClaim(platform, account, handle, proof);
  if (!v.ok) {
    if (v.reason === "unavailable") return err(503, "unavailable", { detail: v.detail });
    if (v.reason === "account_not_found") return err(404, "account_not_found");
    if (v.reason === "below_threshold") return err(402, "below_threshold", { metric: v.metric });
    return err(400, "no_proof"); // proof line not found yet
  }

  // 2. Mint a free, handle-scoped code (partner-authed).
  const issued = await issueFreeCode(handle, {
    platform,
    account: account.replace(/^@/, ""),
    account_id: v.accountId,
    metric: v.metric,
  });
  if (!issued.ok) {
    if (issued.status === 409) return err(409, "handle_taken");
    if (issued.status === 402) return err(409, "handle_unavailable"); // preallocated/blacklisted
    if (issued.status === 503) return err(503, "unavailable", { detail: issued.error });
    return err(502, "issue_failed", { detail: issued.error });
  }

  // 3. Redeem the code to the user's key (binds the handle).
  const redeemed = await redeemCode(issued.code, scriptPubkey);
  if (!redeemed.ok) {
    if (redeemed.status === 409) return err(409, "handle_taken");
    return err(502, "redeem_failed", { detail: redeemed.error });
  }

  return NextResponse.json({ ok: true, handle: redeemed.handle, status: redeemed.status });
}
