// Client wrapper for the owner-side prove gate. Capture happens here (GitHub /
// Bluesky public APIs are CORS-open, so pinning the account id runs in the
// browser), then the authoritative libveritas check runs on the server
// (/api/prove-check) because it does CORS-blocked third-party fetches.

import { provePlatform, type Captured } from "./platforms";
import { parseTweetUrl, fetchGithubId, fetchBlueskyDid, wellKnownUrl } from "./capture";
import type { ProofResult } from "./types";

// Where a viewer can go to see the back-link for themselves ("View proof").
// Website → the /.well-known/spaces.txt file; X with a tweet → that status;
// everything else → the account's profile (where the handle appears in bio /
// display name / name field).
export function proofUrl(
  platformId: string,
  account: string,
  proof: string[] = [],
): string | null {
  const p = provePlatform(platformId);
  if (!p) return null;
  const a = account.trim();
  if (!a) return null;
  if (platformId === "website") return wellKnownUrl(a);
  if (platformId === "x") {
    const tweet = proof.find((v) => v.startsWith("tweet:"))?.slice(6);
    if (tweet) return `https://x.com/${a.replace(/^@/, "")}/status/${tweet}`;
  }
  try {
    return p.profileUrl(p.normalizeAccount(a));
  } catch {
    return null;
  }
}

export type CheckInput = {
  platformId: string;
  account: string; // raw user input (normalized here)
  handle: string;
  tweetUrl?: string; // for X
  notaryBlob?: string; // for Telegram: base64url proof (no "notary:" prefix)
};

// Returns the verification result plus the SIP-7 value array to store on the
// record — `[account, <proof>]` when verified (or just `[account]`).
export async function proveCheck(
  input: CheckInput,
): Promise<{ result: ProofResult; account: string; values: string[] }> {
  const p = provePlatform(input.platformId);
  if (!p) {
    return {
      result: { status: "unavailable", message: "This platform can't be verified." },
      account: input.account,
      values: [input.account],
    };
  }

  let account = p.normalizeAccount(input.account);
  const captured: Captured = {};

  // Telegram: the notary already signed the proof; just carry it into the value
  // array (the server re-verifies it against the pinned notary key).
  if (input.platformId === "telegram" && input.notaryBlob) {
    captured.notaryBlob = input.notaryBlob;
  }

  if (input.platformId === "x") {
    const parsed = input.tweetUrl ? parseTweetUrl(input.tweetUrl) : null;
    if (!parsed) {
      return {
        result: { status: "failed", reason: "no_proof", message: "Paste a link to one of your tweets." },
        account,
        values: account ? [account] : [],
      };
    }
    captured.tweetId = parsed.tweetId;
    captured.tweetAccount = parsed.account;
    if (!account) account = parsed.account;
  }

  if (!account) {
    return {
      result: { status: "failed", reason: "no_proof", message: "Enter your account first." },
      account,
      values: [],
    };
  }

  // Pin a stable id where the platform supports it (survives renames).
  try {
    if (input.platformId === "github") {
      captured.githubId = (await fetchGithubId(account)) ?? undefined;
    } else if (input.platformId === "bluesky") {
      captured.blueskyDid = (await fetchBlueskyDid(account)) ?? undefined;
    }
  } catch {
    // pinning is best-effort
  }

  let result: ProofResult;
  try {
    const res = await fetch("/api/prove-check", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ platformId: input.platformId, account, handle: input.handle, captured }),
    });
    const data = (await res.json()) as { outcome?: ProofResult };
    result = data.outcome ?? { status: "unavailable", message: "Verification failed." };
  } catch {
    result = { status: "unavailable", message: "Couldn't reach the verifier. Try again." };
  }

  return { result, account, values: p.buildValues(account, captured) };
}
