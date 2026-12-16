// The owner-side "prove" registry: for each supported platform, how to tell the
// user to create the back-link, where to send them, what proof artifact to
// capture, and how to turn it into the SIP-7 record value array `[account,
// <method>:<data>]`. The UI renders a guided sheet from this; the actual
// pass/fail is decided by libveritas `verifyClaim` (see engine.ts), run as a
// gate before we attach the values and publish.
//
// v1 set: github, x, bluesky, mastodon, hackernews, website, telegram.
// Deferred: nostr (no client exposes kind-0 fields), instagram (needs an IG
// notary; the Telegram bot can't attest it).

import { claimPostText } from "./match";

export type ProvePlatformId =
  | "github"
  | "x"
  | "bluesky"
  | "mastodon"
  | "hackernews"
  | "website"
  | "telegram";

// What the user must bring back for us to finish the proof.
export type ProveArtifact = "none" | "tweetUrl" | "telegramNotary";

export type ProveCtx = { handle: string; account: string };

// One guided step, drawn as a numbered row. `action` draws the method's Copy or
// Open control on that row (using copyText / openUrl below).
export type ProveStep = {
  text: string;
  sub?: string;
  action?: "copy" | "open";
};

export type ProveMethod = {
  id: "bio" | "displayName" | "post" | "wellKnown" | "notary";
  title: string;
  // Guided steps shown as numbered rows, in order.
  steps: (ctx: ProveCtx) => ProveStep[];
  // The exact text to copy (back-link, tweet body, or file content); null if
  // the method has nothing to copy. Drawn on the step whose action is "copy".
  copyText: ((ctx: ProveCtx) => string) | null;
  copyLabel?: string;
  // Deep link / settings URL to open; null if none. Drawn on the "open" step.
  openUrl: ((ctx: ProveCtx) => string) | null;
  openLabel?: string;
  // A short caption shown under the steps card.
  hint?: string;
  artifact: ProveArtifact;
};

// Proof data captured during the flow, merged into the record values.
export type Captured = {
  githubId?: string;
  blueskyDid?: string; // full "did:plc:…"
  tweetId?: string;
  tweetAccount?: string; // author parsed from the pasted tweet URL
  notaryBlob?: string; // base64url, without the "notary:" prefix
  websiteUrl?: string;
};

export type ProvePlatform = {
  id: ProvePlatformId;
  recordKey: string; // SIP-7 record key
  label: string;
  accountLabel: string;
  accountPlaceholder: string;
  normalizeAccount: (raw: string) => string;
  profileUrl: (account: string) => string;
  methods: ProveMethod[];
  buildValues: (account: string, c: Captured) => string[];
};

// Canonical handle form the verifier expects (lowercase, trimmed).
export function canonicalHandle(raw: string): string {
  return raw.trim().toLowerCase();
}

// The recommended back-link: a clickable path to the nacho profile. Passes the
// verifier's boundary rules and doubles as a link to the resolve page.
export function suggestedLink(handle: string): string {
  return `nacho.io/${handle}`;
}

const stripAt = (s: string) => s.trim().replace(/^@+/, "");
const stripAtLower = (s: string) => stripAt(s).toLowerCase();

// The Nacho Telegram notary bot + its x-only pubkey (hex) we pin in
// `trusted_notaries`. The notary runs in this web server (see lib/notary/*); the
// pubkey below is derived from NOTARY_SECRET_KEY and must match it. The server
// verify path reads the same key from NACHO_NOTARY_KEYS.
export const NACHO_TG_BOT = "NachoVerifyBot";
export const NACHO_TG_NOTARY_PUBKEY_HEX =
  "b0fbde5591632d57971d423748c659eb5459a42ee8faa42751073463ee043423";

const PLATFORMS: Record<ProvePlatformId, ProvePlatform> = {
  github: {
    id: "github",
    recordKey: "github",
    label: "GitHub",
    accountLabel: "Username",
    accountPlaceholder: "username",
    normalizeAccount: stripAtLower,
    profileUrl: (a) => `https://github.com/${a}`,
    methods: [
      {
        id: "bio",
        title: "Link it from your profile",
        steps: ({ handle }) => [
          { text: "Copy your profile link", sub: suggestedLink(handle), action: "copy" },
          { text: "Add it to your GitHub Website field, bio or name", sub: "Then save.", action: "open" },
          { text: "Come back here and tap Check" },
        ],
        hint: "A link anywhere on your public profile works.",
        copyText: ({ handle }) => suggestedLink(handle),
        copyLabel: "Copy link",
        openUrl: () => `https://github.com/settings/profile`,
        openLabel: "Open GitHub settings",
        artifact: "none",
      },
    ],
    buildValues: (a, c) => (c.githubId ? [a, `id:${c.githubId}`] : [a]),
  },

  x: {
    id: "x",
    recordKey: "x",
    label: "X",
    accountLabel: "Username",
    accountPlaceholder: "username",
    normalizeAccount: stripAtLower,
    profileUrl: (a) => `https://x.com/${a}`,
    methods: [
      {
        id: "displayName",
        title: "Display name",
        steps: ({ handle }) => [
          { text: "Copy your keyname", sub: handle, action: "copy" },
          { text: "Add it anywhere in your X display name", sub: "Then save your profile.", action: "open" },
          { text: "Paste a link to any of your posts below" },
        ],
        hint: "The easiest way: nothing to post.",
        copyText: ({ handle }) => handle,
        copyLabel: "Copy keyname",
        openUrl: () => `https://x.com/settings/profile`,
        openLabel: "Open X",
        artifact: "tweetUrl",
      },
      {
        id: "post",
        title: "Verification post",
        steps: ({ handle }) => [
          { text: "Copy this post", sub: `${claimPostText(handle)} https://${suggestedLink(handle)}`, action: "copy" },
          { text: "Post it from your account", action: "open" },
          { text: "Paste the link to that post below" },
        ],
        hint: "You can delete the post once you're verified.",
        copyText: ({ handle }) =>
          `${claimPostText(handle)} https://${suggestedLink(handle)}`,
        copyLabel: "Copy post",
        openUrl: ({ handle }) =>
          `https://x.com/intent/post?text=${encodeURIComponent(
            `${claimPostText(handle)} https://${suggestedLink(handle)}`,
          )}`,
        openLabel: "Open X",
        artifact: "tweetUrl",
      },
    ],
    buildValues: (a, c) => (c.tweetId ? [a, `tweet:${c.tweetId}`] : [a]),
  },

  bluesky: {
    id: "bluesky",
    recordKey: "bluesky",
    label: "Bluesky",
    accountLabel: "Handle",
    accountPlaceholder: "name.bsky.social",
    normalizeAccount: stripAtLower,
    profileUrl: (a) => `https://bsky.app/profile/${a}`,
    methods: [
      {
        id: "bio",
        title: "Add it to your bio",
        steps: ({ handle }) => [
          { text: "Copy your keyname", sub: handle, action: "copy" },
          { text: "Add it to your Bluesky bio or display name", sub: "Then save.", action: "open" },
          { text: "Come back here and tap Check" },
        ],
        copyText: ({ handle }) => handle,
        copyLabel: "Copy keyname",
        openUrl: (c) => `https://bsky.app/profile/${c.account}`,
        openLabel: "Open Bluesky",
        artifact: "none",
      },
    ],
    buildValues: (a, c) => (c.blueskyDid ? [a, `did:${c.blueskyDid}`] : [a]),
  },

  mastodon: {
    id: "mastodon",
    recordKey: "mastodon",
    label: "Mastodon",
    accountLabel: "Address",
    accountPlaceholder: "@user@server",
    // Keep @user@server shape, lowercase the server, drop a leading @.
    normalizeAccount: (raw) => {
      const v = raw.trim().replace(/^@/, "");
      const at = v.lastIndexOf("@");
      if (at < 0) return v.toLowerCase();
      return `${v.slice(0, at)}@${v.slice(at + 1).toLowerCase()}`;
    },
    profileUrl: (a) => {
      const at = a.lastIndexOf("@");
      return at < 0 ? `https://mastodon.social/@${a}` : `https://${a.slice(at + 1)}/@${a.slice(0, at)}`;
    },
    methods: [
      {
        id: "bio",
        title: "Add it to your bio or a profile field",
        steps: ({ handle }) => [
          { text: "Copy your profile link", sub: suggestedLink(handle), action: "copy" },
          { text: "Add it to your bio or a profile metadata field", sub: "Then save.", action: "open" },
          { text: "Come back here and tap Check" },
        ],
        copyText: ({ handle }) => suggestedLink(handle),
        copyLabel: "Copy link",
        openUrl: (c) => {
          const at = c.account.lastIndexOf("@");
          const server = at < 0 ? "mastodon.social" : c.account.slice(at + 1);
          return `https://${server}/settings/profile`;
        },
        openLabel: "Open Mastodon settings",
        artifact: "none",
      },
    ],
    buildValues: (a) => [a],
  },

  hackernews: {
    id: "hackernews",
    recordKey: "hackernews",
    label: "Hacker News",
    accountLabel: "Username",
    accountPlaceholder: "username",
    normalizeAccount: (raw) => raw.trim(), // HN usernames are case-sensitive
    profileUrl: (a) => `https://news.ycombinator.com/user?id=${a}`,
    methods: [
      {
        id: "bio",
        title: "Add it to your about",
        steps: ({ handle }) => [
          { text: "Copy your keyname", sub: handle, action: "copy" },
          { text: "Add it to your HN “about” field", sub: "Then update your profile.", action: "open" },
          { text: "Come back here and tap Check" },
        ],
        copyText: ({ handle }) => handle,
        copyLabel: "Copy keyname",
        openUrl: (c) => `https://news.ycombinator.com/user?id=${c.account}`,
        openLabel: "Open HN",
        artifact: "none",
      },
    ],
    buildValues: (a) => [a],
  },

  website: {
    id: "website",
    recordKey: "website",
    label: "Website",
    accountLabel: "URL",
    accountPlaceholder: "https://example.com",
    normalizeAccount: (raw) => {
      const v = raw.trim();
      return /^https?:\/\//i.test(v) ? v : `https://${v}`;
    },
    profileUrl: (a) => a,
    methods: [
      {
        id: "wellKnown",
        title: "Host a file on your site",
        steps: ({ handle }) => [
          { text: "Copy your keyname", sub: handle, action: "copy" },
          { text: "Save it as /.well-known/spaces.txt", sub: "Serve it over HTTPS." },
          { text: "Come back here and tap Check" },
        ],
        copyText: ({ handle }) => handle,
        copyLabel: "Copy file contents",
        openUrl: null,
        artifact: "none",
      },
    ],
    buildValues: (a) => [a],
  },

  telegram: {
    id: "telegram",
    recordKey: "telegram",
    label: "Telegram",
    accountLabel: "Username",
    accountPlaceholder: "username",
    normalizeAccount: stripAtLower,
    profileUrl: (a) => `https://t.me/${a}`,
    methods: [
      {
        id: "notary",
        title: "Verify with the Nacho bot",
        steps: () => [
          { text: "Open the nacho bot in Telegram" },
          { text: "Press Start — it confirms your account and signs a proof" },
          { text: "Come back here — this page checks by itself" },
        ],
        copyText: null,
        // The challenge flow opens t.me/<bot>?start=<token> itself (see
        // ProveSheet's verifyTelegram); no static link here.
        openUrl: null,
        artifact: "telegramNotary",
      },
    ],
    buildValues: (a, c) =>
      c.notaryBlob ? [a, `notary:${c.notaryBlob}`] : [a],
  },
};

export const PROVE_PLATFORMS = PLATFORMS;
export const PROVE_PLATFORM_IDS = Object.keys(PLATFORMS) as ProvePlatformId[];

export function provePlatform(id: string): ProvePlatform | null {
  return (PLATFORMS as Record<string, ProvePlatform | undefined>)[id] ?? null;
}

// Whether a SIP-7 record key can be cross-verified / proven in v1.
export function isProvableKey(key: string): boolean {
  return key in PLATFORMS;
}
