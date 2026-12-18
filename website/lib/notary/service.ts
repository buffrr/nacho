// Nacho's Telegram notary, running IN this web server (no separate notary
// process). Holds the signing key, the challenge Flow, and the bot's identity.
// Enabled only when NOTARY_SECRET_KEY + TELEGRAM_BOT_TOKEN + TELEGRAM_BOT_USERNAME
// are set (website/.env.local). Server-only — never import from client code.
//
// The Flow is kept on globalThis so the single long-running `next start` process
// (and `next dev` across HMR) shares one challenge map between the bot poller and
// the /api/telegram routes.

import "server-only";
import type { TgUser } from "./flow";
import { getStore, type ChallengeStore } from "./store";
import { signTelegramAttestation, notaryPublicKeyHex, type SignedAttestation } from "./proof";

const SECRET = (process.env.NOTARY_SECRET_KEY ?? "").trim();
const BOT_TOKEN = (process.env.TELEGRAM_BOT_TOKEN ?? "").trim();
const BOT_USERNAME = (process.env.TELEGRAM_BOT_USERNAME ?? "").trim().replace(/^@/, "");
const API_BASE = (process.env.TELEGRAM_API_BASE ?? "https://api.telegram.org").replace(/\/+$/, "");
const WEBHOOK_SECRET = (process.env.TELEGRAM_WEBHOOK_SECRET ?? "").trim();

export function notaryConfigured(): boolean {
  return Boolean(/^[0-9a-fA-F]{64}$/.test(SECRET) && BOT_TOKEN && BOT_USERNAME);
}

// The challenge store — DynamoDB in production, in-memory in local dev (store.ts).
export function store(): ChallengeStore {
  return getStore();
}

// The Telegram bot runs as a serverless WEBHOOK in production (Amplify) and as a
// long-poll loop in local dev. Webhook mode is on exactly when a webhook secret
// is configured, which the webhook route uses to authenticate Telegram's calls.
export function webhookMode(): boolean {
  return WEBHOOK_SECRET.length > 0;
}
export function webhookSecret(): string {
  return WEBHOOK_SECRET;
}

export function botConfig(): { token: string; username: string; apiBase: string } {
  return { token: BOT_TOKEN, username: BOT_USERNAME, apiBase: API_BASE };
}

// Sign a bot-confirmation attestation for a confirmed (handle, Telegram user).
export function sign(handle: string, user: TgUser): SignedAttestation {
  return signTelegramAttestation(
    { handle, username: user.username, accountId: user.id },
    SECRET,
  );
}

// The deep link that starts the bot flow for a freshly created token.
export function botLink(token: string): string {
  return `https://t.me/${BOT_USERNAME}?start=${token}`;
}

// The notary's x-only pubkey — what clients pin (NACHO_NOTARY_KEYS /
// NACHO_TG_NOTARY_PUBKEY_HEX). Exposed for an ops sanity check.
export function pubkeyHex(): string | null {
  return notaryConfigured() ? notaryPublicKeyHex(SECRET) : null;
}

// ---- poll-response shapes (what GET /challenges/[token] returns) ------------

export type AttestationView = {
  proof: string;
  blob: string;
  platform: "telegram";
  source: "bot_confirmation";
  handle: string;
  username: string;
  account_id: string;
  issued_at: number;
  notary: string;
  profile_url: string;
};

export function attestationView(a: SignedAttestation): AttestationView {
  return {
    proof: a.proofValue,
    blob: a.blob,
    platform: "telegram",
    source: a.source,
    handle: a.handle,
    username: a.username,
    account_id: a.accountId,
    issued_at: a.issuedAt,
    notary: pubkeyHex() ?? "",
    profile_url: `https://t.me/${a.username}`,
  };
}
