// Client for the Telegram bot-confirmation flow. The notary runs in the nacho
// web server (website/lib/notary/*); here we start a challenge, let the user
// confirm in the Nacho bot, and poll for the signed proof. The proof is then
// verified ON-DEVICE by libveritas against the pinned notary key (see engine.ts),
// so the network only carries the challenge round-trip, not trust.

import { activeNotaryUrl } from "@/config";

export type TgChallenge = { token: string; link: string; expires_at: number };

export type TgAttestation = {
  proof: string;
  blob: string; // base64url, no "notary:" prefix
  handle: string;
  username: string;
  account_id: string;
};

export type TgPoll =
  | { status: "pending" | "opened" | "declined" | "expired" }
  | { status: "linked"; attestation: TgAttestation };

export async function createTelegramChallenge(handle: string): Promise<TgChallenge> {
  const res = await fetch(`${activeNotaryUrl()}/api/telegram/challenges`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ handle }),
  });
  if (!res.ok) {
    const e = (await res.json().catch(() => ({}))) as { message?: string };
    throw new Error(e.message ?? "Couldn’t start Telegram verification.");
  }
  return res.json();
}

export async function pollTelegramChallenge(token: string): Promise<TgPoll> {
  const res = await fetch(
    `${activeNotaryUrl()}/api/telegram/challenges/${encodeURIComponent(token)}`,
  );
  if (!res.ok) return { status: "expired" };
  return res.json();
}
