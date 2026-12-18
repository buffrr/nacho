// The challenge store behind the Telegram notary. Two backends, one interface:
//
//   • MemoryStore — the in-process Flow. Used in local dev, where one persistent
//     `next dev` process runs both the bot's long-poll loop and the API routes,
//     so a plain Map is shared between them.
//   • DynamoStore — DynamoDB. Used in production on Amplify, where the API routes
//     and the Telegram WEBHOOK run in separate, ephemeral Lambda instances that
//     share nothing in memory. The challenge lives in one DynamoDB item keyed by
//     token, with the same pending → opened → linked/declined state machine the
//     Flow implements, made atomic with conditional writes (first opener wins).
//
// getStore() picks DynamoDB when NACHO_DDB_TABLE is set, else in-memory. The
// instance is memoised on globalThis so dev HMR keeps one store (and we build one
// DynamoDB client, not one per request).

import "server-only";
import {
  Flow,
  type TgUser,
  type OpenOutcome,
  type DecideOutcome,
  type ChallengeState,
} from "./flow";
import type { SignedAttestation } from "./proof";

export type SignFn = (handle: string, user: TgUser) => SignedAttestation;

export interface ChallengeStore {
  ttlSecs(): number;
  create(handle: string): Promise<{ token: string; expiresAt: number } | null>;
  open(token: string, user: TgUser): Promise<OpenOutcome>;
  decide(token: string, userId: bigint, confirm: boolean, sign: SignFn): Promise<DecideOutcome>;
  status(token: string): Promise<ChallengeState | null>;
}

// A valid Telegram /start parameter: 22 chars of [A-Za-z0-9_-].
function newToken(): string {
  return Buffer.from(crypto.getRandomValues(new Uint8Array(16))).toString("base64url");
}

// --- in-memory (local dev) ---------------------------------------------------
class MemoryStore implements ChallengeStore {
  private readonly flow: Flow;
  constructor(ttlSecs: number) {
    this.flow = new Flow(ttlSecs * 1000, 1000);
  }
  ttlSecs() { return this.flow.ttlSecs(); }
  async create(handle: string) { return this.flow.create(handle); }
  async open(token: string, user: TgUser) { return this.flow.open(token, user); }
  async decide(token: string, userId: bigint, confirm: boolean, sign: SignFn) {
    return this.flow.decide(token, userId, confirm, sign);
  }
  async status(token: string) { return this.flow.status(token); }
}

// --- DynamoDB (production) ---------------------------------------------------
type Item = {
  token: string;
  handle: string;
  state: "pending" | "opened" | "linked" | "declined";
  userId?: string; // bigint as string (opened/linked)
  username?: string; // opened/linked
  attestation?: SignedAttestation; // linked
  ttl?: number; // unix seconds — DynamoDB TTL + our own lazy expiry check
};

function isConditionFailed(e: unknown): boolean {
  return (e as { name?: string })?.name === "ConditionalCheckFailedException";
}

class DynamoStore implements ChallengeStore {
  private readonly ttl: number;
  private readonly table: string;
  // The SDK is imported lazily so a build/runtime that never touches DynamoDB
  // (the whole dev path) doesn't pull it in. Memoised per instance.
  private docPromise: Promise<import("@aws-sdk/lib-dynamodb").DynamoDBDocumentClient> | null = null;

  constructor(table: string, ttlSecs: number) {
    this.table = table;
    this.ttl = ttlSecs;
  }
  ttlSecs() { return this.ttl; }

  private doc() {
    if (!this.docPromise) {
      this.docPromise = (async () => {
        const [{ DynamoDBClient }, { DynamoDBDocumentClient }] = await Promise.all([
          import("@aws-sdk/client-dynamodb"),
          import("@aws-sdk/lib-dynamodb"),
        ]);
        const region = process.env.NACHO_DDB_REGION || process.env.AWS_REGION || "us-east-1";
        // No explicit credentials: on Amplify the SSR Lambda's compute role
        // provides them via the default provider chain.
        return DynamoDBDocumentClient.from(new DynamoDBClient({ region }), {
          marshallOptions: { removeUndefinedValues: true },
        });
      })();
    }
    return this.docPromise;
  }

  private nowSecs() { return Math.floor(Date.now() / 1000); }

  private async get(token: string): Promise<Item | null> {
    const { GetCommand } = await import("@aws-sdk/lib-dynamodb");
    const doc = await this.doc();
    const r = await doc.send(new GetCommand({ TableName: this.table, Key: { token } }));
    const it = r.Item as Item | undefined;
    if (!it) return null;
    // DynamoDB deletes TTL-expired items lazily (minutes late), so enforce it here
    // too — an expired challenge must read as notFound.
    if (typeof it.ttl === "number" && it.ttl < this.nowSecs()) return null;
    return it;
  }

  async create(handle: string): Promise<{ token: string; expiresAt: number }> {
    const { PutCommand } = await import("@aws-sdk/lib-dynamodb");
    const doc = await this.doc();
    const token = newToken();
    const expiresAt = this.nowSecs() + this.ttl;
    await doc.send(new PutCommand({
      TableName: this.table,
      Item: { token, handle, state: "pending", ttl: expiresAt } satisfies Item,
    }));
    return { token, expiresAt };
  }

  async open(token: string, user: TgUser): Promise<OpenOutcome> {
    const it = await this.get(token);
    if (!it) return { tag: "notFound" };
    const uid = user.id.toString();
    if (it.state === "opened") {
      return it.userId === uid ? { tag: "prompt", handle: it.handle } : { tag: "claimedByOther" };
    }
    if (it.state !== "pending") return { tag: "finished" };
    // pending → opened, atomically: only the first opener wins.
    const { UpdateCommand } = await import("@aws-sdk/lib-dynamodb");
    const doc = await this.doc();
    try {
      await doc.send(new UpdateCommand({
        TableName: this.table,
        Key: { token },
        UpdateExpression: "SET #s = :opened, userId = :uid, username = :un, #ttl = :ttl",
        ConditionExpression: "#s = :pending",
        ExpressionAttributeNames: { "#s": "state", "#ttl": "ttl" },
        ExpressionAttributeValues: {
          ":opened": "opened", ":pending": "pending",
          ":uid": uid, ":un": user.username, ":ttl": this.nowSecs() + this.ttl,
        },
      }));
      return { tag: "prompt", handle: it.handle };
    } catch (e) {
      if (!isConditionFailed(e)) throw e;
      // Someone transitioned it first — re-read and classify.
      const cur = await this.get(token);
      if (!cur) return { tag: "notFound" };
      if (cur.state === "opened") return cur.userId === uid ? { tag: "prompt", handle: cur.handle } : { tag: "claimedByOther" };
      return { tag: "finished" };
    }
  }

  async decide(token: string, userId: bigint, confirm: boolean, sign: SignFn): Promise<DecideOutcome> {
    const it = await this.get(token);
    if (!it) return { tag: "notFound" };
    if (it.state !== "opened") return it.state === "pending" ? { tag: "notYours" } : { tag: "finished" };
    const uid = userId.toString();
    if (it.userId !== uid) return { tag: "notYours" };

    const { UpdateCommand } = await import("@aws-sdk/lib-dynamodb");
    const doc = await this.doc();
    const names = { "#s": "state", "#ttl": "ttl" };
    const guard = { ConditionExpression: "#s = :opened AND userId = :uid" };

    if (!confirm) {
      try {
        await doc.send(new UpdateCommand({
          TableName: this.table, Key: { token }, ...guard,
          UpdateExpression: "SET #s = :declined, #ttl = :ttl",
          ExpressionAttributeNames: names,
          ExpressionAttributeValues: { ":declined": "declined", ":opened": "opened", ":uid": uid, ":ttl": this.nowSecs() + this.ttl },
        }));
        return { tag: "declined", handle: it.handle };
      } catch (e) { if (isConditionFailed(e)) return { tag: "finished" }; throw e; }
    }

    // `sign` may throw — leave it opened so the user can retry the confirm tap.
    let attestation: SignedAttestation;
    try {
      attestation = sign(it.handle, { id: userId, username: it.username ?? "" });
    } catch {
      return { tag: "error" };
    }
    try {
      await doc.send(new UpdateCommand({
        TableName: this.table, Key: { token }, ...guard,
        UpdateExpression: "SET #s = :linked, attestation = :att, #ttl = :ttl",
        ExpressionAttributeNames: names,
        ExpressionAttributeValues: { ":linked": "linked", ":opened": "opened", ":uid": uid, ":att": attestation, ":ttl": this.nowSecs() + this.ttl },
      }));
      return { tag: "linked", handle: it.handle };
    } catch (e) { if (isConditionFailed(e)) return { tag: "finished" }; throw e; }
  }

  async status(token: string): Promise<ChallengeState | null> {
    const it = await this.get(token);
    if (!it) return null;
    switch (it.state) {
      case "pending": return { tag: "pending" };
      case "opened": return { tag: "opened", user: { id: BigInt(it.userId ?? "0"), username: it.username ?? "" } };
      case "declined": return { tag: "declined" };
      case "linked": return it.attestation ? { tag: "linked", attestation: it.attestation } : null;
      default: return null;
    }
  }
}

// --- factory -----------------------------------------------------------------
const g = globalThis as unknown as { __nachoStore?: ChallengeStore };
export function getStore(): ChallengeStore {
  if (!g.__nachoStore) {
    const ttl = Number(process.env.TELEGRAM_CHALLENGE_TTL_SECS ?? 600) || 600;
    const table = (process.env.NACHO_DDB_TABLE ?? "").trim();
    g.__nachoStore = table ? new DynamoStore(table, ttl) : new MemoryStore(ttl);
  }
  return g.__nachoStore;
}
