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
  // Human-readable passkey name (its user.name), or null for an old-format
  // passkey whose user.id carried no label. Byte-identical scheme to the app.
  label: string | null;
};

const rand = (n: number) => crypto.getRandomValues(new Uint8Array(n));
const hex = (buf: ArrayBuffer | Uint8Array) =>
  [...new Uint8Array(buf as ArrayBuffer)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

// --- passkey label (byte-identical scheme to the app's src/passkey.ts) --------

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const ACCOUNT_WORD = "Account";
const te = new TextEncoder();
const td = new TextDecoder();

function platformName(): string {
  const ua = (typeof navigator !== "undefined" && navigator.userAgent) || "";
  if (/iPhone/i.test(ua)) return "iPhone";
  if (/iPad/i.test(ua)) return "iPad";
  if (/Android/i.test(ua)) return "Android";
  if (/Macintosh|Mac OS X/i.test(ua)) return "Mac";
  if (/Windows/i.test(ua)) return "Windows";
  if (/Linux|X11|CrOS/i.test(ua)) return "Linux";
  return "Web";
}

// "Account · 22 Nov 2026 14:05 · Mac" — device-local, NOT locale-formatted
// (DD Mon YYYY HH:MM, 24h) so day/month order is never ambiguous.
function accountLabel(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  const stamp = `${now.getDate()} ${MONTHS[now.getMonth()]} ${now.getFullYear()} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
  const plat = platformName();
  return plat ? `${ACCOUNT_WORD} · ${stamp} · ${plat}` : `${ACCOUNT_WORD} · ${stamp}`;
}

// user.id = 16 random bytes ++ UTF-8 label (≤64 bytes). The random prefix keeps
// it unique (a repeated user.id would make the platform OVERWRITE the previous
// passkey and destroy its seed); the label suffix is read back on a fresh device
// from the assertion's userHandle.
function userIdBytes(label: string): Uint8Array {
  const r = rand(16);
  let lb = te.encode(label);
  if (lb.length > 48) lb = lb.slice(0, 48);
  const out = new Uint8Array(16 + lb.length);
  out.set(r, 0);
  out.set(lb, 16);
  return out;
}

function labelFromUserHandle(userHandle: ArrayBuffer | null): string | null {
  if (!userHandle) return null;
  const bytes = new Uint8Array(userHandle);
  if (bytes.length <= 16) return null;
  try {
    return td.decode(bytes.slice(16)) || null;
  } catch {
    return null;
  }
}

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
export async function createSeedPasskey(): Promise<PasskeySeed | null> {
  if (!isPasskeySupported()) return null;
  const label = accountLabel();
  let cred: PublicKeyCredential | null;
  try {
    cred = (await navigator.credentials.create({
      publicKey: {
        rp: { id: location.hostname, name: "nacho" },
        user: { id: userIdBytes(label) as BufferSource, name: label, displayName: label },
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

  return seedFrom(secret, hex(cred.rawId), label);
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
  const userHandle = (assertion.response as AuthenticatorAssertionResponse).userHandle;
  if (prf) return seedFrom(new Uint8Array(prf), hex(assertion.rawId), labelFromUserHandle(userHandle));
  // A passkey WAS used, but it carries no PRF seed material (an authenticator
  // without PRF). It's useless — surface a clear error. We deliberately do NOT
  // call the Signal API to remove it: an open iOS 26 bug makes signal calls
  // delete UNRELATED passkeys, so we never touch other credentials.
  console.warn("[nacho-passkey] passkey used but no PRF seed material");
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

function seedFrom(secret: Uint8Array, credentialId: string, label: string | null): PasskeySeed {
  const mnemonic = mnemonicFromEntropy(secret);
  const xprv = xprvFromMnemonic(mnemonic);
  return { mnemonic, xprv, xpub: xpubFromXprv(xprv), credentialId, label };
}
