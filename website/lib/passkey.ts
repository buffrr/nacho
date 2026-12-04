// Web passkey → seed, the browser counterpart of the app's src/passkey.ts.
//
// A passkey derives the master seed via the WebAuthn PRF extension: evaluate a
// fixed PRF salt on the credential, take the 32-byte output, map its first 16
// bytes to a standard 12-word mnemonic (same as the app). Same passkey ⇒ same
// seed ⇒ same handles, whether the user is on the app or here.
//
// On the web the RP ID is simply the page's domain (nacho.io in production,
// localhost in dev) — no AASA/assetlinks association is needed (that's only for
// the native app to share the domain). So this works on nacho.io out of the box.

import {
  mnemonicFromEntropy,
  entropyFromMnemonic,
  xprvFromMnemonic,
  xpubFromXprv,
} from "./keys";

// Fixed PRF salt — byte-identical to the app (utf8 "nacho/prf/seed/v1"), so a
// passkey created in the app yields the same seed here and vice-versa.
const PRF_SALT = new TextEncoder().encode("nacho/prf/seed/v1");

export type PasskeySeed = {
  mnemonic: string;
  xprv: string;
  xpub: string;
  credentialId: string; // hex
};

const rand = (n: number) => crypto.getRandomValues(new Uint8Array(n));
const hex = (buf: ArrayBuffer | Uint8Array) =>
  [...new Uint8Array(buf as ArrayBuffer)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

// Is WebAuthn available in this browser at all? (PRF support specifically can
// only be confirmed at create/get time via the `prf.enabled` output.)
export function isPasskeySupported(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.PublicKeyCredential !== "undefined" &&
    typeof navigator !== "undefined" &&
    !!navigator.credentials
  );
}

// Register a new passkey and derive the seed it holds. Returns null if the
// platform doesn't support passkeys/PRF or the user cancels (caller falls back
// to a 12-word seed).
export async function createSeedPasskey(
  label = "nacho",
): Promise<PasskeySeed | null> {
  if (!isPasskeySupported()) return null;
  let cred: PublicKeyCredential | null;
  try {
    cred = (await navigator.credentials.create({
      publicKey: {
        rp: { id: location.hostname, name: "nacho" },
        user: { id: rand(16), name: label, displayName: label },
        challenge: rand(32),
        pubKeyCredParams: [
          { type: "public-key", alg: -7 }, // ES256
          { type: "public-key", alg: -257 }, // RS256
        ],
        authenticatorSelection: {
          residentKey: "required", // discoverable — sign in on a fresh device
          userVerification: "required",
        },
        extensions: { prf: { eval: { first: PRF_SALT } } } as object,
      },
    })) as PublicKeyCredential | null;
  } catch {
    return null;
  }
  if (!cred) return null;

  const ext = cred.getClientExtensionResults() as PrfExtResults;
  if (ext.prf && ext.prf.enabled === false) return null; // no PRF support here

  // Most platforms don't return the PRF result at creation (only `enabled`), so
  // read it with a follow-up assertion scoped to the new credential.
  const secret = ext.prf?.results?.first
    ? new Uint8Array(ext.prf.results.first)
    : await evalPrf([cred.rawId]);
  if (!secret) return null;

  return seedFrom(secret, hex(cred.rawId));
}

// Sign in: let the user pick their nacho passkey (discoverable) and recover the
// same seed. One assertion handles BOTH passkey kinds — a PRF passkey (seed
// derived from the PRF output) and a largeBlob passkey (seed stored verbatim in
// the blob, e.g. a migrated seed-phrase user). Returns null on cancel /
// unsupported / no seed material.
export async function getSeedFromPasskey(): Promise<PasskeySeed | null> {
  if (!isPasskeySupported()) return null;
  let assertion: PublicKeyCredential | null;
  try {
    assertion = (await navigator.credentials.get({
      publicKey: {
        rpId: location.hostname,
        challenge: rand(32),
        userVerification: "required",
        allowCredentials: [],
        extensions: {
          prf: { eval: { first: PRF_SALT } },
          largeBlob: { read: true },
        } as object,
      },
    })) as PublicKeyCredential | null;
  } catch (e) {
    console.error("[nacho-passkey] sign-in get failed:", (e as { name?: string })?.name, e);
    return null;
  }
  if (!assertion) return null;
  const ext = assertion.getClientExtensionResults() as PrfExtResults & LargeBlobExtResults;
  const prf = ext.prf?.results?.first;
  if (prf) return seedFrom(new Uint8Array(prf), hex(assertion.rawId));
  const blob = ext.largeBlob?.blob;
  if (blob) return seedFrom(new Uint8Array(blob), hex(assertion.rawId));
  // A passkey WAS used, but it carries neither a PRF result nor a stored blob —
  // e.g. a migration where the blob write never persisted. It's useless, so ask
  // the provider to remove it, then surface a clear error (not "no passkey
  // used").
  console.warn("[nacho-passkey] passkey used but no seed material (prf & largeBlob both empty)");
  await forgetPasskey(assertion.rawId);
  throw new EmptyPasskeyError();
}

// Thrown by getSeedFromPasskey when an assertion succeeds but the credential
// holds no seed (no PRF output, no largeBlob) — a passkey that was created but
// never got its seed written.
export class EmptyPasskeyError extends Error {
  constructor() {
    super("passkey-empty");
    this.name = "EmptyPasskeyError";
  }
}

// Best-effort pre-check for whether to OFFER largeBlob migration: there must be
// a user-verifying platform authenticator. True largeBlob support can only be
// confirmed at create time (below), but this keeps us from offering on devices
// with no platform authenticator at all.
export async function isPlatformAuthenticatorAvailable(): Promise<boolean> {
  if (!isPasskeySupported()) return false;
  try {
    return await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

export type MigrateResult =
  | { ok: true; seed: PasskeySeed }
  // "unsupported" = this authenticator can't store a largeBlob (stop offering);
  // "cancelled" = user dismissed the OS prompt; "no-write" = the passkey was
  // created but writing the blob didn't persist (platform largeBlob limitation
  // — the passkey exists but is empty and should be removed); "error" = other.
  // `detail` carries the underlying error name for display/debugging. `cleaned`
  // is true when we successfully asked the provider to remove the dead passkey
  // via the Signal API (so the UI can skip the "remove it yourself" nudge).
  | { ok: false; reason: "unsupported" | "cancelled" | "no-write" | "error"; detail?: string; cleaned?: boolean };

const b64url = (buf: ArrayBuffer) => {
  let s = "";
  for (const b of new Uint8Array(buf)) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

// There is NO WebAuthn API to delete a passkey. The closest is the Signal API:
// signalUnknownCredential tells the credential provider that a credential id is
// not recognised by this site, which capable providers (Chrome / Google
// Password Manager) act on by removing or hiding it. Best-effort: feature-
// detected, never throws. Used to clean up a passkey we just created but can't
// use (its authenticator can't hold our seed).
export async function forgetPasskey(rawId: ArrayBuffer): Promise<boolean> {
  try {
    const PK = window.PublicKeyCredential as unknown as {
      signalUnknownCredential?: (o: { rpId: string; credentialId: string }) => Promise<void>;
    };
    if (typeof PK?.signalUnknownCredential !== "function") return false;
    await PK.signalUnknownCredential({ rpId: location.hostname, credentialId: b64url(rawId) });
    console.log("[nacho-passkey] signalUnknownCredential: asked provider to remove dead credential");
    return true;
  } catch (e) {
    console.warn("[nacho-passkey] signalUnknownCredential failed:", e);
    return false;
  }
}

// Migrate an EXISTING 12-word seed into a NEW passkey using the WebAuthn
// largeBlob extension: create a resident credential (support:"required" means an
// authenticator without largeBlob throws at create time, leaving NO orphan
// credential), then write the 16-byte entropy into its blob with a follow-up
// assertion. Afterwards the same passkey signs in via getSeedFromPasskey().
export async function migrateSeedToPasskey(
  mnemonic: string,
  label = "nacho",
): Promise<MigrateResult> {
  if (!isPasskeySupported()) return { ok: false, reason: "unsupported" };
  const entropy = entropyFromMnemonic(mnemonic); // 16 bytes

  let cred: PublicKeyCredential | null;
  try {
    cred = (await navigator.credentials.create({
      publicKey: {
        rp: { id: location.hostname, name: "nacho" },
        user: { id: rand(16), name: label, displayName: label },
        challenge: rand(32),
        pubKeyCredParams: [
          { type: "public-key", alg: -7 },
          { type: "public-key", alg: -257 },
        ],
        authenticatorSelection: {
          residentKey: "required",
          userVerification: "required",
        },
        // "preferred", NOT "required": with "required" Chrome filters to only
        // largeBlob-capable authenticators and rejects the whole ceremony with a
        // generic NotAllowedError when it isn't sure one qualifies (so creation
        // never even starts). "preferred" lets the passkey be created, then the
        // `supported` flag below tells us whether it can actually hold the blob.
        extensions: { largeBlob: { support: "preferred" } } as object,
      },
    })) as PublicKeyCredential | null;
  } catch (e) {
    const name = (e as { name?: string })?.name ?? "Error";
    const message = (e as { message?: string })?.message ?? "";
    console.error("[nacho-passkey] create failed:", name, message, e);
    // NotSupportedError / ConstraintError → no largeBlob on this authenticator.
    if (name === "NotSupportedError" || name === "ConstraintError")
      return { ok: false, reason: "unsupported", detail: name };
    // NotAllowedError is BOTH user-cancel and various failures; we can't tell
    // them apart, so report it plainly rather than guessing "cancelled".
    if (name === "NotAllowedError")
      return { ok: false, reason: "cancelled", detail: name };
    return { ok: false, reason: "error", detail: `${name}: ${message}`.trim() };
  }
  if (!cred) return { ok: false, reason: "cancelled" };
  const createExt = cred.getClientExtensionResults() as LargeBlobExtResults;
  console.log("[nacho-passkey] created; largeBlob.supported =", createExt.largeBlob?.supported);
  // A passkey now EXISTS. If its authenticator can't hold a largeBlob, that
  // credential is useless for us — ask the provider to remove it, and tell the
  // caller (so it can advise manual removal if the Signal API isn't available).
  if (createExt.largeBlob?.supported !== true) {
    const cleaned = await forgetPasskey(cred.rawId);
    return { ok: false, reason: "no-write", detail: "largeBlob not supported by this authenticator", cleaned };
  }

  // Second ceremony: write the entropy into the new credential's blob. This is
  // the step that fails on platform authenticators with incomplete largeBlob
  // support — the credential exists but can't hold a blob.
  let written = false;
  let writeErr = "";
  try {
    const assertion = (await navigator.credentials.get({
      publicKey: {
        rpId: location.hostname,
        challenge: rand(32),
        userVerification: "required",
        allowCredentials: [{ type: "public-key", id: cred.rawId }],
        extensions: { largeBlob: { write: entropy } } as object,
      },
    })) as PublicKeyCredential | null;
    written = !!(assertion?.getClientExtensionResults() as LargeBlobExtResults)
      ?.largeBlob?.written;
    console.log("[nacho-passkey] blob write; written =", written);
  } catch (e) {
    writeErr = (e as { name?: string })?.name ?? "Error";
    console.error("[nacho-passkey] blob write failed:", writeErr, e);
  }
  // The credential now exists but holds no seed — it's unusable for sign-in.
  // Ask the provider to remove it before reporting the failure.
  if (!written) {
    const cleaned = await forgetPasskey(cred.rawId);
    return { ok: false, reason: "no-write", detail: writeErr || "written=false", cleaned };
  }

  return { ok: true, seed: seedFrom(entropy, hex(cred.rawId)) };
}

// --- internals ---------------------------------------------------------------

type PrfExtResults = {
  prf?: { enabled?: boolean; results?: { first?: ArrayBuffer } };
};

type LargeBlobExtResults = {
  largeBlob?: { supported?: boolean; blob?: ArrayBuffer; written?: boolean };
};

async function evalPrfWithId(
  allow: BufferSource[],
): Promise<{ secret: Uint8Array; credentialId: string } | null> {
  let assertion: PublicKeyCredential | null;
  try {
    assertion = (await navigator.credentials.get({
      publicKey: {
        rpId: location.hostname,
        challenge: rand(32),
        userVerification: "required",
        allowCredentials: allow.map((id) => ({
          type: "public-key" as const,
          id,
        })),
        extensions: { prf: { eval: { first: PRF_SALT } } } as object,
      },
    })) as PublicKeyCredential | null;
  } catch {
    return null;
  }
  if (!assertion) return null;
  const first = (assertion.getClientExtensionResults() as PrfExtResults).prf
    ?.results?.first;
  if (!first) return null;
  return { secret: new Uint8Array(first), credentialId: hex(assertion.rawId) };
}

async function evalPrf(allow: BufferSource[]): Promise<Uint8Array | null> {
  const r = await evalPrfWithId(allow);
  return r ? r.secret : null;
}

function seedFrom(secret: Uint8Array, credentialId: string): PasskeySeed {
  const mnemonic = mnemonicFromEntropy(secret);
  const xprv = xprvFromMnemonic(mnemonic);
  return { mnemonic, xprv, xpub: xpubFromXprv(xprv), credentialId };
}
