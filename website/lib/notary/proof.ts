// Telegram notary proof signing — the server counterpart of the libveritas
// verifier (crossverify/notary/v1). Produces the `notary:<base64url>` value a
// Telegram claim record carries. This is wire-compatible with the original Rust
// notary: identical signed-message layout, BIP-340 tag, CompactSize encoding and
// username/handle normalization, so a proof signed here verifies under the same
// pinned x-only key the clients already trust. Server-only (holds the key).
//
// Stored bytes (base64url, no padding, after `notary:`):
//   version u8 | source u8 | issued_at CompactSize | account_id CompactSize | sig[64]
//
// Signed message, hashed with the BIP-340 tag SIGHASH_TAG:
//   version u8 | platform u8 | source u8 | issued_at u64 BE | account_id u64 BE
//   | handle_len u8 | handle | username_len u8 | username

import * as secp from "@noble/secp256k1";
import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex, hexToBytes } from "@noble/hashes/utils.js";

// noble v3 needs sha256 wired in for schnorr's tagged challenge hash.
secp.hashes.sha256 ??= sha256;

export const VERSION = 1;
export const PLATFORM_TELEGRAM = 3; // Platform::Telegram
export const SOURCE_BOT_CONFIRMATION = 5; // Source::BotConfirmation
export const PROOF_PREFIX = "notary:";

// A dedicated BIP-340 tag so a notary signature can never also be a valid Spaces
// signed message (which uses "\x17Spaces Signed Message:\n") or anything else.
const SIGHASH_TAG = new TextEncoder().encode("crossverify/notary/v1");

// ---- byte writer -----------------------------------------------------------

class Writer {
  private parts: number[] = [];
  u8(v: number) {
    this.parts.push(v & 0xff);
  }
  bytes(b: Uint8Array) {
    for (const x of b) this.parts.push(x);
  }
  u64be(v: bigint) {
    for (let i = 7; i >= 0; i--) this.parts.push(Number((v >> BigInt(i * 8)) & 0xffn));
  }
  // Bitcoin CompactSize, minimal (little-endian), as in SIP-7.
  compact(v: bigint) {
    if (v <= 0xfcn) {
      this.u8(Number(v));
    } else if (v <= 0xffffn) {
      this.u8(0xfd);
      this.leBytes(v, 2);
    } else if (v <= 0xffff_ffffn) {
      this.u8(0xfe);
      this.leBytes(v, 4);
    } else {
      this.u8(0xff);
      this.leBytes(v, 8);
    }
  }
  private leBytes(v: bigint, n: number) {
    for (let i = 0; i < n; i++) this.parts.push(Number((v >> BigInt(i * 8)) & 0xffn));
  }
  out(): Uint8Array {
    return Uint8Array.from(this.parts);
  }
}

// BIP-340 tagged hash: sha256(sha256(tag) || sha256(tag) || msg).
function taggedHash(tag: Uint8Array, msg: Uint8Array): Uint8Array {
  const th = sha256(tag);
  const buf = new Uint8Array(th.length * 2 + msg.length);
  buf.set(th, 0);
  buf.set(th, th.length);
  buf.set(msg, th.length * 2);
  return sha256(buf);
}

function b64urlNoPad(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString("base64url");
}

// ---- normalization (ports of crossverify Platform/Handle) ------------------

// Telegram username, canonical. Accepts `alice`, `@Alice`, `t.me/Alice`,
// `https://telegram.me/alice`; returns `alice`. null if not a valid username.
export function normalizeTelegramUsername(raw: string): string | null {
  const s = raw.trim();
  let u: string;
  if (s.includes("/")) {
    u = telegramUrlSegment(s); // "" when the host isn't Telegram → fails below
  } else {
    u = s.startsWith("@") ? s.slice(1) : s;
  }
  // 5–32 normally; collectible usernames can be 4. ASCII alphanumerics + "_".
  if (u.length < 4 || u.length > 32) return null;
  if (!/^[A-Za-z0-9_]+$/.test(u)) return null;
  return u.toLowerCase();
}

function telegramUrlSegment(s: string): string {
  const rest = s
    .replace(/^https?:\/\//i, "")
    .replace(/^(www\.|mobile\.)/i, "");
  const slash = rest.indexOf("/");
  const host = (slash === -1 ? rest : rest.slice(0, slash)).toLowerCase();
  const path = slash === -1 ? "" : rest.slice(slash + 1);
  if (host !== "t.me" && host !== "telegram.me") return "";
  const seg = path.split(/[/?#]/)[0] ?? "";
  return seg.startsWith("@") ? seg.slice(1) : seg;
}

// Canonical handle (label@space, lowercase), validated like the Rust
// Handle::parse so we never sign a handle the verifier would reject. null if
// invalid.
export function canonicalHandle(raw: string): string | null {
  const h = raw.trim().toLowerCase();
  if (!h || h.length > 255) return null;
  const at = h.indexOf("@");
  if (at < 0) return null;
  const sub = h.slice(0, at);
  const space = h.slice(at + 1);
  if (!space || space.includes("@") || space.includes(".")) return null;
  if (!validLabel(space)) return null;
  if (sub && !sub.split(".").every(validLabel)) return null;
  return h;
}

function validLabel(label: string): boolean {
  if (label.length < 1 || label.length > 62) return false;
  const body = label.startsWith("xn--") && label.length > 4 ? label.slice(4) : label;
  if (body.startsWith("-") || body.endsWith("-") || body.includes("--")) return false;
  return /^[a-z0-9-]+$/.test(body);
}

// ---- signing ---------------------------------------------------------------

export type SignedAttestation = {
  /** The full record value, `notary:<base64url>`. */
  proofValue: string;
  /** The base64url payload WITHOUT the `notary:` prefix (Captured.notaryBlob). */
  blob: string;
  handle: string;
  username: string;
  /** String, because the id can exceed JS's safe-integer range. */
  accountId: string;
  issuedAt: number;
  source: "bot_confirmation";
};

// Sign a Telegram bot-confirmation attestation with the notary secret key
// (32-byte hex). Throws if the handle or username isn't valid.
export function signTelegramAttestation(
  params: { handle: string; username: string; accountId: bigint; issuedAt?: bigint },
  secretKeyHex: string,
): SignedAttestation {
  const handle = canonicalHandle(params.handle);
  if (!handle) throw new Error(`invalid handle: ${params.handle}`);
  const username = normalizeTelegramUsername(params.username);
  if (!username) throw new Error(`invalid telegram username: ${params.username}`);
  const issuedAt = params.issuedAt ?? BigInt(Math.floor(Date.now() / 1000));
  const accountId = params.accountId;

  // Signed message.
  const handleBytes = new TextEncoder().encode(handle);
  const userBytes = new TextEncoder().encode(username);
  const m = new Writer();
  m.u8(VERSION);
  m.u8(PLATFORM_TELEGRAM);
  m.u8(SOURCE_BOT_CONFIRMATION);
  m.u64be(issuedAt);
  m.u64be(accountId);
  m.u8(handleBytes.length);
  m.bytes(handleBytes);
  m.u8(userBytes.length);
  m.bytes(userBytes);

  const sighash = taggedHash(SIGHASH_TAG, m.out());
  const aux = crypto.getRandomValues(new Uint8Array(32));
  const sig = secp.schnorr.sign(sighash, hexToBytes(secretKeyHex), aux); // 64 bytes

  // Stored proof.
  const p = new Writer();
  p.u8(VERSION);
  p.u8(SOURCE_BOT_CONFIRMATION);
  p.compact(issuedAt);
  p.compact(accountId);
  p.bytes(sig);
  const blob = b64urlNoPad(p.out());

  return {
    proofValue: `${PROOF_PREFIX}${blob}`,
    blob,
    handle,
    username,
    accountId: accountId.toString(),
    issuedAt: Number(issuedAt),
    source: "bot_confirmation",
  };
}

// The notary's x-only public key (hex) for the given secret — what clients pin
// as a trusted notary.
export function notaryPublicKeyHex(secretKeyHex: string): string {
  return bytesToHex(secp.schnorr.getPublicKey(hexToBytes(secretKeyHex)));
}
