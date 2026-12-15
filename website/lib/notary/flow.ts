// Telegram link challenges, without any I/O — a port of the Rust notary's
// `flow.rs`. Telegram has no public profile the notary could read, so the
// account owner proves control by talking to the bot:
//
//  1. The app/web creates a challenge for a handle and gets a deep link
//     t.me/<bot>?start=<token>.
//  2. The user opens it; Telegram sends the bot `/start <token>` from their
//     authenticated account. The FIRST account to open a token claims it.
//  3. The bot asks "Link @alice to alice@bitcoin?". Only the claiming account
//     can confirm. That explicit prompt is what stops someone tricking a victim
//     into tapping a link that ties the victim's Telegram to the attacker's
//     handle.
//  4. On confirm the notary signs an attestation; the client polls for it.
//
// Anyone can create a challenge for any handle. That's harmless: the attestation
// only counts once the handle owner puts it in their own signed record set.

import type { SignedAttestation } from "./proof";

export type TgUser = { id: bigint; username: string };

export type ChallengeState =
  | { tag: "pending" }
  | { tag: "opened"; user: TgUser }
  | { tag: "linked"; attestation: SignedAttestation }
  | { tag: "declined" };

type Challenge = {
  handle: string;
  touchedMs: number; // reset on each state change so a fresh result stays pollable
  state: ChallengeState;
};

export type OpenOutcome =
  | { tag: "prompt"; handle: string }
  | { tag: "notFound" }
  | { tag: "claimedByOther" }
  | { tag: "finished" };

export type DecideOutcome =
  | { tag: "linked"; handle: string }
  | { tag: "declined"; handle: string }
  | { tag: "notFound" }
  | { tag: "notYours" }
  | { tag: "finished" }
  | { tag: "error" };

// 22 chars of [A-Za-z0-9_-] — a valid Telegram start parameter.
function newToken(): string {
  const b = crypto.getRandomValues(new Uint8Array(16));
  return Buffer.from(b).toString("base64url");
}

export class Flow {
  private readonly map = new Map<string, Challenge>();
  constructor(
    private readonly ttlMs: number,
    private readonly maxPending: number,
  ) {}

  ttlSecs(): number {
    return Math.floor(this.ttlMs / 1000);
  }

  // Drop an expired challenge lazily, so one that timed out reads as notFound.
  private live(token: string): Challenge | null {
    const c = this.map.get(token);
    if (!c) return null;
    if (Date.now() - c.touchedMs > this.ttlMs) {
      this.map.delete(token);
      return null;
    }
    return c;
  }

  // Returns { token, expiresAt } (unix seconds), or null if too many pending.
  create(handle: string): { token: string; expiresAt: number } | null {
    if (this.map.size >= this.maxPending) {
      this.sweep();
      if (this.map.size >= this.maxPending) return null;
    }
    const token = newToken();
    this.map.set(token, { handle, touchedMs: Date.now(), state: { tag: "pending" } });
    return { token, expiresAt: Math.floor(Date.now() / 1000) + this.ttlSecs() };
  }

  open(token: string, user: TgUser): OpenOutcome {
    const c = this.live(token);
    if (!c) return { tag: "notFound" };
    switch (c.state.tag) {
      case "pending":
        c.state = { tag: "opened", user };
        c.touchedMs = Date.now();
        return { tag: "prompt", handle: c.handle };
      case "opened":
        if (c.state.user.id === user.id) return { tag: "prompt", handle: c.handle };
        return { tag: "claimedByOther" };
      default:
        return { tag: "finished" };
    }
  }

  // `sign` builds+signs the attestation for the confirmed (handle, user). It may
  // throw; the caller gets a `error` outcome and nothing is linked.
  decide(
    token: string,
    userId: bigint,
    confirm: boolean,
    sign: (handle: string, user: TgUser) => SignedAttestation,
  ): DecideOutcome {
    const c = this.live(token);
    if (!c) return { tag: "notFound" };
    if (c.state.tag !== "opened") {
      if (c.state.tag === "pending") return { tag: "notYours" };
      return { tag: "finished" };
    }
    if (c.state.user.id !== userId) return { tag: "notYours" };
    const user = c.state.user;
    c.touchedMs = Date.now();
    if (!confirm) {
      c.state = { tag: "declined" };
      return { tag: "declined", handle: c.handle };
    }
    try {
      const attestation = sign(c.handle, user);
      c.state = { tag: "linked", attestation };
      return { tag: "linked", handle: c.handle };
    } catch {
      // Leave it opened so the user can retry the confirm tap.
      return { tag: "error" };
    }
  }

  status(token: string): ChallengeState | null {
    const c = this.live(token);
    return c ? c.state : null;
  }

  sweep() {
    const now = Date.now();
    for (const [token, c] of this.map) {
      if (now - c.touchedMs > this.ttlMs) this.map.delete(token);
    }
  }
}
