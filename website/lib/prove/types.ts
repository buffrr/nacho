// Normalized prove-check result shared by the client UI and the server endpoint.
// Mirrors libveritas' web ClaimOutcome JSON shape (already clean on the web
// build), decoupled so the client never imports the WASM module.

export type ProofResult =
  | {
      status: "verified";
      platform: string;
      account: string;
      // bio | display_name | website | post | bot_confirmation | well_known | keyname_field
      source: string;
      via: "platform" | "notary";
      accountId?: string | null;
    }
  | {
      status: "failed";
      reason:
        | "no_proof"
        | "not_found"
        | "account_mismatch"
        | "keyname_not_found"
        | "bad_response"
        | "bad_notary_proof";
      message: string;
      found?: string;
    }
  | { status: "unavailable"; message: string };
