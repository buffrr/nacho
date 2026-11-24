import { NextResponse, type NextRequest } from "next/server";
import * as lv from "@spacesprotocol/libveritas";
import { normalizeHandle } from "@/lib/peek";
import {
  provePlatform,
  canonicalHandle,
  type Captured,
} from "@/lib/prove/platforms";
import type { ProofResult } from "@/lib/prove/types";

// The owner-side "prove" gate, server-side. The browser can't run libveritas'
// verifyClaim itself — it does live third-party fetches (GitHub/X/website) that
// are CORS-blocked from a page — so the client collects the account + proof
// artifact and asks here. We build the SIP-7 value array, run the authoritative
// libveritas check (Node WASM, same as /api/verify), and return the outcome.
// Only a `verified` result should let the client attach the values + publish.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type LvClaim = { key: string; values: string[]; platform: string; account: string; profileUrl: string };

function context(): Record<string, unknown> | undefined {
  const ctx: Record<string, unknown> = {};
  if (process.env.GITHUB_TOKEN) ctx.githubToken = process.env.GITHUB_TOKEN;
  const notaries = (process.env.NACHO_NOTARY_KEYS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (notaries.length) ctx.trustedNotaries = notaries;
  return Object.keys(ctx).length ? ctx : undefined;
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  let body: { platformId?: string; account?: string; handle?: string; captured?: Captured };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid" }, { status: 400 });
  }
  const platformId = String(body.platformId ?? "");
  const account = String(body.account ?? "");
  const handle = normalizeHandle(body.handle ?? "");
  const captured = (body.captured ?? {}) as Captured;

  if (!handle || !account) {
    return NextResponse.json({ error: "invalid" }, { status: 400 });
  }
  const p = provePlatform(platformId);
  if (!p) {
    return NextResponse.json({ error: "unknown platform" }, { status: 400 });
  }

  // Notary platforms (Telegram) can't be checked without a pinned notary key.
  const ctx = context();
  const needsNotary = p.methods.some((m) => m.artifact === "telegramNotary");
  if (needsNotary && !(ctx && "trustedNotaries" in ctx)) {
    const out: ProofResult = {
      status: "unavailable",
      message: "Telegram verification isn't configured yet.",
    };
    return NextResponse.json({ outcome: out });
  }

  try {
    const values = p.buildValues(p.normalizeAccount(account), captured);
    const parseClaim = (lv as { parseClaim: (k: string, v: string[]) => LvClaim }).parseClaim;
    const verifyClaim = (lv as {
      verifyClaim: (c: LvClaim, h: string, o?: unknown) => Promise<ProofResult>;
    }).verifyClaim;
    const claim = parseClaim(p.recordKey, values);
    const outcome = await verifyClaim(claim, canonicalHandle(handle), {
      context: ctx,
      timeoutMs: 10000,
    });
    return NextResponse.json({ outcome });
  } catch (e) {
    const out: ProofResult = {
      status: "unavailable",
      message: e instanceof Error ? e.message : "Verification failed.",
    };
    return NextResponse.json({ outcome: out });
  }
}
