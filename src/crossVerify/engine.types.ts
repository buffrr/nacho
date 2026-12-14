// Normalized cross-verify result the UI renders, decoupled from libveritas's
// generated enum shapes (so screens never import the native module's types).

export type ProofFailReason =
  | "no_proof"
  | "not_found"
  | "account_mismatch"
  | "keyname_not_found"
  | "bad_response"
  | "bad_notary";

export type ProofResult =
  | {
      status: "verified";
      // Where the link was found: bio, display_name, website, post,
      // bot_confirmation, well_known, keyname_field.
      source: string;
      via: "platform" | "notary";
      accountId?: string;
    }
  | {
      status: "failed";
      reason: ProofFailReason;
      message: string;
      // On account_mismatch: the account the proof actually belongs to.
      found?: string;
    }
  | { status: "unavailable"; message: string };

export interface CrossVerifyEngine {
  // The verify-before-publish gate: build the claim from (platform, account,
  // captured proof), run it through libveritas against the handle, return a
  // normalized result. Does live third-party network I/O.
  verifyProof(
    platformId: string,
    account: string,
    handle: string,
    captured: import("./platforms").Captured,
  ): Promise<ProofResult>;
}
