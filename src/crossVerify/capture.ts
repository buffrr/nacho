// Capturing the proof artifacts the SIP-7 record needs.
//
// Each cross-verify record stores `[account, <method>:<data>]`. The account
// comes from the user; the proof data we capture here:
//   - X:      a tweet id (parsed from a pasted tweet URL)
//   - GitHub: the numeric account id (pins the account across renames)
//   - Bluesky: the DID (pins the account across handle changes)
// GitHub/Bluesky lookups are unauthenticated public endpoints (the GitHub
// token is "servers only, never in an app"), so they're rate-limited; treat a
// null result as "couldn't pin" (the record still verifies via the handle in
// the profile, just not pinned), never as a hard failure.

// Parse a pasted X/Twitter status URL into { account, tweetId }.
// Accepts x.com / twitter.com / mobile./www., with or without query/fragment.
export function parseTweetUrl(
  input: string,
): { account: string; tweetId: string } | null {
  const raw = input.trim();
  const m = raw.match(
    /^(?:https?:\/\/)?(?:www\.|mobile\.)?(?:x|twitter)\.com\/([A-Za-z0-9_]{1,15})\/status(?:es)?\/(\d{1,25})/i,
  );
  if (!m) return null;
  const account = m[1].toLowerCase();
  // "i" and "intent" aren't real handles; the oEmbed check re-derives the real
  // author anyway, but reject the obvious non-accounts up front.
  if (account === "i" || account === "intent") return null;
  return { account, tweetId: m[2] };
}

// GitHub numeric id for a username, or null if not found / rate-limited.
export async function fetchGithubId(username: string): Promise<string | null> {
  try {
    const r = await fetch(
      `https://api.github.com/users/${encodeURIComponent(username)}`,
      { headers: { Accept: "application/vnd.github+json" } },
    );
    if (!r.ok) return null;
    const j = (await r.json()) as { id?: number };
    return typeof j.id === "number" ? String(j.id) : null;
  } catch {
    return null;
  }
}

// Bluesky DID (e.g. "did:plc:…") for an actor handle, or null.
export async function fetchBlueskyDid(actor: string): Promise<string | null> {
  try {
    const r = await fetch(
      `https://public.api.bsky.app/xrpc/app.bsky.actor.getProfile?actor=${encodeURIComponent(actor)}`,
    );
    if (!r.ok) return null;
    const j = (await r.json()) as { did?: string };
    return typeof j.did === "string" && j.did.startsWith("did:") ? j.did : null;
  } catch {
    return null;
  }
}

// The file a user hosts at /.well-known/spaces.txt to prove a website. The
// verifier scans it for the handle at a word boundary, so one line is enough.
export const WELL_KNOWN_PATH = "/.well-known/spaces.txt";
export function wellKnownContent(handle: string): string {
  return `${handle}\n`;
}

// Where the proof lives, for the "View proof" link. `site` is the record value
// (the user's website URL / origin).
export function wellKnownUrl(site: string): string {
  const base = /^https?:\/\//i.test(site) ? site : `https://${site}`;
  return new URL(WELL_KNOWN_PATH, base).toString();
}
