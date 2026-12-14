// Server-side cross-verification for the profile page.
//
// Runs libveritas' authoritative WASM `verifyClaims` in Node (no CORS, can use
// a GitHub token) and caches the result per handle + publish-version, so each
// account is verified at most once per TTL regardless of page views. This file
// is server-only — it is imported solely from the /api/verify route (nodejs
// runtime); the WASM Node build loads its .wasm via readFileSync (see the
// serverExternalPackages entry in next.config.js).

import * as lv from "@spacesprotocol/libveritas";
import { peek, displayRecords, seqUpdatedAt, type DisplayRecord } from "./peek";

export type Outcome =
  | {
      status: "verified";
      platform: string;
      account: string;
      source: string; // bio | display_name | website | post | well_known | keyname_field | bot_confirmation
      via: "platform" | "notary";
      accountId: string | null;
    }
  | { status: "failed"; reason: string; message: string; found?: string }
  | { status: "unavailable"; message: string };

type LvClaim = { key: string; values: string[]; platform: string; account: string; profileUrl: string };

// A stable id a record shares between the server (here) and the client view.
export function recordId(r: { type: string; key: string; value: string[] }): string {
  return `${r.type}:${r.key}:${r.value[0] ?? ""}`;
}

const TTL_MS = 12 * 60 * 60 * 1000; // 12h — verification outcomes are stable.
const MAX_ENTRIES = 1000;
const cache = new Map<string, { expires: number; outcomes: Record<string, Outcome> }>();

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

function normalize(o: unknown): Outcome {
  const r = o as Outcome;
  if (r && (r.status === "verified" || r.status === "failed" || r.status === "unavailable")) return r;
  return { status: "unavailable", message: "unknown outcome" };
}

// Verify every provable social record on a handle. Returns a map of recordId →
// outcome (records whose platform isn't cross-verifiable are simply absent).
export async function verifyHandle(handle: string): Promise<Record<string, Outcome>> {
  const zone = await peek(handle);
  if (!zone) return {};
  const version = seqUpdatedAt(zone) ?? 0;
  const key = `${handle}@${version}`;

  const hit = cache.get(key);
  if (hit && hit.expires > Date.now()) return hit.outcomes;

  const records = displayRecords(zone);
  const items: { id: string; claim: LvClaim }[] = [];
  for (const r of records) {
    try {
      const claim = (lv as { parseClaim: (k: string, v: string[]) => LvClaim }).parseClaim(r.key, r.value);
      items.push({ id: recordId(r as DisplayRecord), claim });
    } catch {
      // Not a cross-verifiable platform — skip.
    }
  }

  const outcomes: Record<string, Outcome> = {};
  if (items.length) {
    const verifyClaims = (lv as {
      verifyClaims: (claims: LvClaim[], handle: string, opts?: unknown) => Promise<unknown[]>;
    }).verifyClaims;
    const results = await verifyClaims(items.map((i) => i.claim), handle, {
      context: context(),
      timeoutMs: 8000,
    });
    results.forEach((o, i) => {
      outcomes[items[i].id] = normalize(o);
    });
  }

  if (cache.size >= MAX_ENTRIES) {
    const oldest = cache.keys().next().value;
    if (oldest) cache.delete(oldest);
  }
  cache.set(key, { expires: Date.now() + TTL_MS, outcomes });
  return outcomes;
}
