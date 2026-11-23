// Server-only verification for the FREE-handle claim flow. Unlike the published-
// handle cross-verify (lib/prove + libveritas), this runs BEFORE a handle exists:
// it proves, for a handle a user wants to claim, that they (a) control a social
// account — by posting a deliberate "Verifying myself: I am <handle>" line — and
// (b) that the account clears the free-tier threshold. nacho owns this gate; the
// atbitcoin partner key is only reached once this passes (see app/api/claim).
//
// Never import this into client code — it reads provider credentials from env.

import { POST_PREFIX, textMentions, postClaims } from "@/lib/prove/match";
import { parseTweetUrl } from "@/lib/prove/capture";

export type ClaimPlatform = "x" | "hackernews" | "stackernews";

export const CLAIM_PLATFORMS: ClaimPlatform[] = ["x", "hackernews", "stackernews"];

// Free-tier thresholds (see nacho-free-handle). Keep in sync with the UI copy.
export const THRESHOLDS = {
  x: { followers: 1000, accountAgeDays: 365 },
  hackernews: { karma: 250 },
  stackernews: { sats: 100_000 },
} as const;

export type VerifyResult =
  // control proven AND threshold met → ok to issue
  | { ok: true; accountId: string; metric: Record<string, number> }
  // the account exists but the proof line wasn't found
  | { ok: false; reason: "no_proof" }
  // control proven but the account is below the free-tier threshold
  | { ok: false; reason: "below_threshold"; metric: Record<string, number> }
  // the account couldn't be found on the platform
  | { ok: false; reason: "account_not_found" }
  // we couldn't check right now (provider down, or credentials not configured —
  // e.g. the X API key hasn't been plugged in yet)
  | { ok: false; reason: "unavailable"; detail?: string };

// A deliberate claim: the text contains "Verifying myself: I am <handle>" (intent
// phrase) AND the exact handle at a word boundary (reusing the tested matcher).
// Position-independent, so it works mid-bio, not only at the start of a field.
function hasClaimLine(text: string, handle: string): boolean {
  if (!text) return false;
  const low = text.toLowerCase();
  const intent = POST_PREFIX.trim().toLowerCase(); // "verifying myself: i am"
  return low.includes(intent) && textMentions(text, handle);
}

export async function verifyClaim(
  platform: ClaimPlatform,
  account: string,
  handle: string,
  proof?: string, // X: the URL of the verification/handle tweet
): Promise<VerifyResult> {
  switch (platform) {
    case "hackernews":
      return verifyHackerNews(account, handle);
    case "x":
      return verifyX(account, handle, proof);
    case "stackernews":
      return verifyStackerNews(account, handle);
    default:
      return { ok: false, reason: "unavailable", detail: "unknown platform" };
  }
}

// ── Hacker News ──────────────────────────────────────────────────────────────
// Public Firebase API, no key. Proof goes in the user's "about". Threshold = karma.
async function verifyHackerNews(account: string, handle: string): Promise<VerifyResult> {
  const id = account.replace(/^@/, "").trim();
  if (!id) return { ok: false, reason: "account_not_found" };
  type HnUser = { id?: string; karma?: number; about?: string };
  let data: HnUser | null = null;
  try {
    const r = await fetch(
      `https://hacker-news.firebaseio.com/v0/user/${encodeURIComponent(id)}.json`,
      { cache: "no-store" },
    );
    if (!r.ok) return { ok: false, reason: "unavailable", detail: `hn ${r.status}` };
    data = (await r.json()) as HnUser | null; // null if the user doesn't exist
  } catch (e) {
    return { ok: false, reason: "unavailable", detail: String((e as Error)?.message ?? e) };
  }
  if (!data || typeof data.id !== "string") return { ok: false, reason: "account_not_found" };

  // HN "about" is HTML-escaped; decode the handful of entities that matter for
  // matching (&#x2F; → /, &#64; → @, &amp; etc.) so links/handles compare right.
  const about = decodeEntities(data.about ?? "");
  if (!hasClaimLine(about, handle)) return { ok: false, reason: "no_proof" };

  const karma = typeof data.karma === "number" ? data.karma : 0;
  const metric = { karma };
  if (karma < THRESHOLDS.hackernews.karma) return { ok: false, reason: "below_threshold", metric };
  return { ok: true, accountId: data.id, metric };
}

// ── X ────────────────────────────────────────────────────────────────────────
// Control is proven by a TWEET (keyless oEmbed), not the bio — the same method
// the published-record cross-verify uses. Reading an X bio reliably needs the
// paid API and isn't dependable, so the claimant posts a verification tweet (or
// puts the handle in their display name) and pastes the tweet URL. The X API is
// then used ONLY for the follower-count + account-age thresholds (and the stable
// account id), which genuinely need it; without X_BEARER_TOKEN those can't be
// checked, so the claim degrades to "unavailable".
async function verifyX(account: string, handle: string, tweetUrl?: string): Promise<VerifyResult> {
  // 1. Control: the pasted tweet must either start with the verification line or
  //    come from an author whose display name carries the handle.
  const parsed = tweetUrl ? parseTweetUrl(tweetUrl) : null;
  if (!parsed) return { ok: false, reason: "no_proof" };
  const tw = await fetchTweetOEmbed(parsed.tweetId);
  if (!tw) return { ok: false, reason: "unavailable", detail: "x_oembed" };
  const controlOk = postClaims(tw.text, handle) || textMentions(tw.authorName, handle);
  if (!controlOk) return { ok: false, reason: "no_proof" };

  // Credit the tweet's actual author (authoritative), not the typed username.
  const username = (tw.authorHandle || account.replace(/^@/, "")).trim();
  if (!/^[A-Za-z0-9_]{1,15}$/.test(username)) return { ok: false, reason: "account_not_found" };

  // 2. Thresholds + stable id via the X API.
  const token = process.env.X_BEARER_TOKEN;
  if (!token) return { ok: false, reason: "unavailable", detail: "x_api_not_configured" };
  let data: { id?: string; created_at?: string; public_metrics?: { followers_count?: number } } | undefined;
  try {
    const r = await fetch(
      `https://api.twitter.com/2/users/by/username/${encodeURIComponent(username)}` +
        `?user.fields=public_metrics,created_at`,
      { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" },
    );
    if (r.status === 401 || r.status === 403)
      return { ok: false, reason: "unavailable", detail: "x_api_auth" };
    if (r.status === 429) return { ok: false, reason: "unavailable", detail: "x_api_rate_limited" };
    const body = (await r.json()) as { data?: typeof data; errors?: unknown };
    if (!r.ok) return { ok: false, reason: "unavailable", detail: `x ${r.status}` };
    data = body.data;
  } catch (e) {
    return { ok: false, reason: "unavailable", detail: String((e as Error)?.message ?? e) };
  }
  if (!data || typeof data.id !== "string") return { ok: false, reason: "account_not_found" };

  const followers = data.public_metrics?.followers_count ?? 0;
  const accountAgeDays = data.created_at
    ? Math.floor((Date.now() - Date.parse(data.created_at)) / 86_400_000)
    : 0;
  const metric = { followers, account_age_days: accountAgeDays };
  const t = THRESHOLDS.x;
  if (followers < t.followers || accountAgeDays < t.accountAgeDays)
    return { ok: false, reason: "below_threshold", metric };
  return { ok: true, accountId: data.id, metric };
}

// Fetch a tweet's text + author via the keyless oEmbed endpoint (the same source
// libveritas uses). Returns the plain tweet text (first <p>), the author display
// name, and the author's @handle.
async function fetchTweetOEmbed(
  tweetId: string,
): Promise<{ text: string; authorName: string; authorHandle: string } | null> {
  try {
    const url =
      "https://publish.x.com/oembed?omit_script=1&dnt=true&url=" +
      encodeURIComponent(`https://x.com/i/status/${tweetId}`);
    const r = await fetch(url, { cache: "no-store" });
    if (!r.ok) return null;
    const j = (await r.json()) as { html?: string; author_name?: string; author_url?: string };
    const html = j.html ?? "";
    const pm = html.match(/<p[^>]*>([\s\S]*?)<\/p>/i);
    const inner = pm ? pm[1] : html;
    const text = decodeEntities(inner.replace(/<br\s*\/?\s*>/gi, " ").replace(/<[^>]+>/g, ""))
      .replace(/\s+/g, " ")
      .trim();
    const authorHandle = (j.author_url ?? "").match(/(?:twitter|x)\.com\/([A-Za-z0-9_]{1,15})/i)?.[1]?.toLowerCase() ?? "";
    return { text, authorName: j.author_name ?? "", authorHandle };
  } catch {
    return null;
  }
}

// ── Stacker News ───────────────────────────────────────────────────────────────
// SN has a public GraphQL API (https://stacker.news/api/graphql). Proof goes in
// the bio; threshold = sats stacked. NOTE: SN's schema field names for stacked
// sats / bio text should be confirmed against the live API — this parses a few
// likely shapes and treats anything unexpected as "unavailable" rather than
// risking a wrong verdict.
async function verifyStackerNews(account: string, handle: string): Promise<VerifyResult> {
  const name = account.replace(/^@/, "").trim();
  if (!name) return { ok: false, reason: "account_not_found" };
  const query = `query User($name: String!) {
    user(name: $name) {
      id
      name
      bio { text }
      optional { stacked }
    }
  }`;
  let user:
    | { id?: string | number; name?: string; bio?: { text?: string } | null; optional?: { stacked?: number } | null }
    | null
    | undefined;
  try {
    const r = await fetch("https://stacker.news/api/graphql", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ query, variables: { name } }),
      cache: "no-store",
    });
    if (!r.ok) return { ok: false, reason: "unavailable", detail: `sn ${r.status}` };
    const body = (await r.json()) as { data?: { user?: typeof user }; errors?: unknown };
    user = body?.data?.user;
  } catch (e) {
    return { ok: false, reason: "unavailable", detail: String((e as Error)?.message ?? e) };
  }
  if (!user || (typeof user.id !== "string" && typeof user.id !== "number"))
    return { ok: false, reason: "account_not_found" };

  const bio = user.bio?.text ?? "";
  if (!hasClaimLine(bio, handle)) return { ok: false, reason: "no_proof" };

  const stacked = user.optional?.stacked;
  if (typeof stacked !== "number")
    return { ok: false, reason: "unavailable", detail: "sn_stacked_unavailable" };
  const metric = { sats: stacked };
  if (stacked < THRESHOLDS.stackernews.sats) return { ok: false, reason: "below_threshold", metric };
  return { ok: true, accountId: String(user.id), metric };
}

// Minimal HTML-entity decode for the few that appear in HN "about" text.
function decodeEntities(s: string): string {
  return s
    .replace(/&#x2[fF];/g, "/")
    .replace(/&#x3[aA];/g, ":")
    .replace(/&#64;|&#x40;/g, "@")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'");
}
