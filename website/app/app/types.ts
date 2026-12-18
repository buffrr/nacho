// A handle in the session. Either seed-DERIVED (a BIP32 path under the session
// xprv) or an IMPORTED per-handle key (the raw private key hex, from the app's
// "show secret key"). Exactly one of `path` / `privkey` is set.
export type HandleEntry = {
  handle: string;
  path?: string;
  privkey?: string;
  // Set when an imported handle arrived WITHOUT its key (e.g. from a no-secrets
  // keystore manifest): it's view-only until the key is imported. A handle is
  // editable when it has `privkey`, or a `path` under the session's seed.
  pubkey?: string;
};

// A compact record shape the editor hands to the live page-preview column.
export type PreviewRec = { type: string; key: string; value: string; verified: boolean };

// A signed-in web session. Held in memory + persisted to localStorage so a
// refresh stays signed in (the accepted web blast-radius tradeoff). Phase 3
// scope is managing EXISTING handles, so there's no new-handle purchase.
//
// - "passkey"/"seed": a full keystore — xprv + mnemonic present, handles derived.
// - "key": one or more imported per-handle keys — no seed, no discovery.
export type WebSession = {
  xprv?: string;
  xpub?: string;
  // The 12-word recovery phrase, when this session has a seed. Held in memory
  // only, for the "reveal recovery phrase" backup. Absent for key-import.
  mnemonic?: string;
  handles: HandleEntry[];
  source: "passkey" | "seed" | "key";
  credentialId?: string;
  // Human-readable passkey name (its user.name), for display. Null/absent for a
  // seed-only session or an old-format passkey.
  label?: string | null;
};
