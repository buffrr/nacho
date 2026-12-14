// Native (iOS/Android) cross-verify engine — backed by libveritas 0.5.0's
// `verifyClaim`. The web build resolves engine.web.ts instead.
//
// This is the verify-before-publish gate: we build the SIP-7 value array for a
// platform, let libveritas run the account→handle check (live third-party
// fetches via RN's global fetch/WebSocket), and map the outcome to ProofResult.
// Only a `verified` result should let the record be attached and published, so
// every published cross-verify record is already provable.

import {
  parseClaim,
  ClaimOutcome_Tags,
  ClaimFailure,
  ClaimVia_Tags,
  type ClaimOutcome,
} from "@spacesprotocol/react-native-libveritas";
// 0.5.0 stopped re-exporting the claims helpers (`verifyClaim`,
// `VerifyClaimOptions`) from the package root; they ship in the claims module.
import {
  verifyClaim,
  type VerifyClaimOptions,
} from "@spacesprotocol/react-native-libveritas/src/claims";
import {
  provePlatform,
  canonicalHandle,
  NACHO_TG_NOTARY_PUBKEY_HEX,
  type Captured,
} from "./platforms";
import type { ProofResult, ProofFailReason, CrossVerifyEngine } from "./engine.types";

function hexToBuffer(hex: string): ArrayBuffer {
  const clean = hex.trim();
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out.buffer;
}

// Context pinning the Nacho notary key, when configured. Needed for notary
// platforms (Telegram); omitted otherwise so the default context is used.
function notaryContext(): VerifyClaimOptions | undefined {
  const hex = NACHO_TG_NOTARY_PUBKEY_HEX;
  if (!/^[0-9a-fA-F]{64}$/.test(hex)) return undefined;
  return { context: { trustedNotaries: [hexToBuffer(hex)] } };
}

const FAIL_REASON: Record<ClaimFailure, ProofFailReason> = {
  [ClaimFailure.NoProof]: "no_proof",
  [ClaimFailure.NotFound]: "not_found",
  [ClaimFailure.AccountMismatch]: "account_mismatch",
  [ClaimFailure.KeynameNotFound]: "keyname_not_found",
  [ClaimFailure.BadResponse]: "bad_response",
  [ClaimFailure.BadNotaryProof]: "bad_notary",
};

function mapOutcome(o: ClaimOutcome): ProofResult {
  switch (o.tag) {
    case ClaimOutcome_Tags.Verified:
      return {
        status: "verified",
        source: o.inner.source,
        via: o.inner.via.tag === ClaimVia_Tags.Notary ? "notary" : "platform",
        accountId: o.inner.accountId,
      };
    case ClaimOutcome_Tags.Failed:
      return {
        status: "failed",
        reason: FAIL_REASON[o.inner.reason],
        message: o.inner.message,
        found: o.inner.found,
      };
    case ClaimOutcome_Tags.Unavailable:
      return { status: "unavailable", message: o.inner.message };
  }
}

export async function verifyProof(
  platformId: string,
  account: string,
  handle: string,
  captured: Captured,
): Promise<ProofResult> {
  const p = provePlatform(platformId);
  if (!p) throw new Error(`Unknown prove platform: ${platformId}`);

  const options = notaryContext();
  // Notary platforms can't be checked without a pinned notary key.
  const needsNotary = p.methods.some((m) => m.artifact === "telegramNotary");
  if (needsNotary && !options) {
    return {
      status: "unavailable",
      message: "Telegram verification isn't configured yet.",
    };
  }

  const values = p.buildValues(p.normalizeAccount(account), captured);
  const claim = parseClaim(p.recordKey, values);
  const outcome = await verifyClaim(claim, canonicalHandle(handle), options);
  return mapOutcome(outcome);
}

// Verifier-side check: verify an ALREADY-PUBLISHED record's claim (its stored
// `[account, proof…]` values) against the handle — no fresh capture. For showing
// cross-verify seals when resolving someone else's profile. Mirrors the web's
// /api/verify. Does live third-party network I/O.
export async function verifyRecordClaim(
  key: string,
  values: string[],
  handle: string,
): Promise<ProofResult> {
  const p = provePlatform(key);
  if (!p) return { status: "unavailable", message: "Not a verifiable account." };
  const options = notaryContext();
  const needsNotary = p.methods.some((m) => m.artifact === "telegramNotary");
  if (needsNotary && !options) {
    return { status: "unavailable", message: "Telegram verification isn't configured yet." };
  }
  const claim = parseClaim(key, values);
  const outcome = await verifyClaim(claim, canonicalHandle(handle), options);
  return mapOutcome(outcome);
}

export const engine: CrossVerifyEngine = { verifyProof };
