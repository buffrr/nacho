// Client helper for the Telegram bot-confirmation flow. Starts a challenge on
// the nacho server, which the owner confirms in the Nacho bot; polling returns
// the signed notary proof to attach to the record.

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
  const res = await fetch("/api/telegram/challenges", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ handle }),
  });
  if (!res.ok) {
    const e = (await res.json().catch(() => ({}))) as { message?: string };
    throw new Error(e.message ?? "Couldn't start Telegram verification.");
  }
  return res.json();
}

export async function pollTelegramChallenge(token: string): Promise<TgPoll> {
  const res = await fetch(`/api/telegram/challenges/${encodeURIComponent(token)}`, {
    cache: "no-store",
  });
  if (!res.ok) return { status: "expired" };
  return res.json();
}
