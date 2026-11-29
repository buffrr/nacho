// Web cross-verify engine — the native build resolves engine.ts instead.
//
// The owner-side "prove" flow is a mobile feature (it leans on app deep links
// and the Telegram bot round-trip). On web we don't offer it yet, so the gate
// reports unavailable rather than pulling in the WASM crossverify bindings.
// Viewer-side seals on the web profile are a separate, later task.

import type { Captured } from "./platforms";
import type { ProofResult, CrossVerifyEngine } from "./engine.types";

export async function verifyProof(
  _platformId: string,
  _account: string,
  _handle: string,
  _captured: Captured,
): Promise<ProofResult> {
  return {
    status: "unavailable",
    message: "Verifying links is available in the nacho app.",
  };
}

// Viewer-side seals on the web profile are a separate, later task (see header).
export async function verifyRecordClaim(
  _key: string,
  _values: string[],
  _handle: string,
): Promise<ProofResult> {
  return {
    status: "unavailable",
    message: "Verifying links is available in the nacho app.",
  };
}

export const engine: CrossVerifyEngine = { verifyProof };
