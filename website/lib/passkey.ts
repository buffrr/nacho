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
// same seed from its PRF output. Returns null on cancel / unsupported / no seed.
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
        extensions: { prf: { eval: { first: PRF_SALT } } } as object,
      },
    })) as PublicKeyCredential | null;
  } catch (e) {
    console.error("[nacho-passkey] sign-in get failed:", (e as { name?: string })?.name, e);
    return null;
  }
  if (!assertion) return null;
  const ext = assertion.getClientExtensionResults() as PrfExtResults;
  const prf = ext.prf?.results?.first;
  if (prf) return seedFrom(new Uint8Array(prf), hex(assertion.rawId));
  // A passkey WAS used, but it carries no PRF seed material — e.g. created on an
  // authenticator without PRF support. It's useless, so ask the provider to
  // remove it, then surface a clear error (not "no passkey used").
  console.warn("[nacho-passkey] passkey used but no PRF seed material");
  await forgetPasskey(assertion.rawId);
  throw new EmptyPasskeyError();
}

// Thrown by getSeedFromPasskey when an assertion succeeds but the credential
// holds no seed (no PRF output) — a passkey that was created but
// never got its seed written.
export class EmptyPasskeyError extends Error {
  constructor() {
    super("passkey-empty");
    this.name = "EmptyPasskeyError";
  }
}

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
    if (process.env.NODE_ENV !== "production") console.log("[nacho-passkey] signalUnknownCredential: asked provider to remove dead credential");
    return true;
  } catch (e) {
    console.warn("[nacho-passkey] signalUnknownCredential failed:", e);
    return false;
  }
}

// --- internals ---------------------------------------------------------------

type PrfExtResults = {
  prf?: { enabled?: boolean; results?: { first?: ArrayBuffer } };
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
