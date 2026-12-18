import { randomBytes } from "@noble/hashes/utils.js";
import { Platform } from "react-native";
import { mnemonicFromEntropy, xprvFromMnemonic, xpubFromXprv } from "@/keys";
import type * as Passkeys from "react-native-passkeys";

// Load react-native-passkeys LAZILY. Its native module is resolved via
// `requireNativeModule` at import time, which throws if the module isn't linked
// into the running binary (e.g. a JS-only hot reload over an older build). A
// static `import` would therefore crash onboarding merely by importing this
// file. Requiring it inside a try/catch keeps every caller safe: a missing
// module simply reads as "passkeys unsupported", and the seed paths take over.
let passkeysModule: typeof Passkeys | null | undefined;
function getPasskeys(): typeof Passkeys | null {
  if (passkeysModule === undefined) {
    try {
      passkeysModule = require("react-native-passkeys") as typeof Passkeys;
    } catch {
      passkeysModule = null;
    }
  }
  return passkeysModule;
}

// Passkey-held seed source.
//
// The master seed is the single root of the whole BIP32 tree (m/35053/0/0/i).
// A 12-word mnemonic is one way to hold it; a passkey is another. A passkey
// never stores the seed — it DERIVES it, deterministically, via the WebAuthn
// PRF extension: the authenticator evaluates a fixed per-credential PRF at a
// fixed salt and returns 32 bytes. We map those bytes to a standard 12-word
// mnemonic (`mnemonicFromEntropy`), so a passkey-created keystore is an
// ORDINARY seed keystore — the 12 words are showable, paper-backup-able, and
// restore the same handles if the passkey is ever lost. Same salt + same
// credential ⇒ same 12 words ⇒ same handles, on any device the passkey syncs
// to (iCloud Keychain / Google Password Manager).
//
// This mirrors `navigator.credentials` on web, so the same module drives the
// app and the web client. The hard prerequisites are the webcredentials
// association (iOS `webcredentials:nacho.io` + AASA; Android assetlinks
// `get_login_creds`) and a native build — without them create()/get() throw.

const RP_ID = "nacho.io";
const RP_NAME = "nacho";

// Master switch for the passkey onboarding/restore paths. Kept OFF until the
// webcredentials association is live on nacho.io (AASA `webcredentials` +
// iOS `webcredentials:nacho.io` entitlement + Android assetlinks
// `get_login_creds`) AND verified on a passkey-capable device build — without
// the live association the platform create()/get() sheets error out. The seed
// paths are unaffected and remain the fallback. Flip to `true` once verified.
export const PASSKEYS_ENABLED = true;

// Fixed PRF salt → deterministic secret. Versioned so the derivation scheme can
// change later (new salt = new version) without silently remapping old seeds.
// base64url of the ASCII bytes "nacho/prf/seed/v1".
const PRF_SALT = toB64url(utf8("nacho/prf/seed/v1"));

// A passkey-held seed, as an ordinary 12-word keystore plus the credential id of
// the passkey that holds it (so the app can record a passkey exists).
export type PasskeySeed = {
  mnemonic: string;
  xprv: string;
  xpub: string;
  credentialId: string;
  // Human-readable passkey name (its user.name), or null for an old-format
  // passkey whose user.id carried no label.
  label: string | null;
};

// Is WebAuthn available at all on this platform/OS version? (iOS 15+, Android
// API 28+ for the module; PRF itself needs iOS 18+ / Android API 34+, which we
// can only detect at create/get time via the `prf.enabled` output.)
export function isPasskeySupported(): boolean {
  const passkeys = getPasskeys();
  if (!passkeys) return false;
  try {
    return passkeys.isSupported();
  } catch {
    return false;
  }
}

// Create a new passkey and derive the master seed it holds. Returns null (so the
// caller falls back to a 12-word seed) if the platform doesn't support passkeys
// or the selected authenticator doesn't support PRF.
export async function createSeedPasskey(): Promise<PasskeySeed | null> {
  const passkeys = getPasskeys();
  if (!passkeys || !isPasskeySupported()) return null;

  // A fresh random user.id (never constant, never derived) that also carries a
  // readable label so a fresh device can name the passkey after a get().
  const label = accountLabel();
  const userId = toB64url(userIdBytes(label));
  let created;
  try {
    created = await passkeys.create({
      rp: { id: RP_ID, name: RP_NAME },
      user: { id: userId, name: label, displayName: label },
      challenge: toB64url(randomBytes(32)),
      pubKeyCredParams: [
        { type: "public-key", alg: -7 }, // ES256
        { type: "public-key", alg: -257 }, // RS256
      ],
      authenticatorSelection: {
        residentKey: "required", // discoverable — restore on a fresh device
        userVerification: "required",
      },
      extensions: { prf: { eval: { first: PRF_SALT } } },
    });
  } catch {
    return null;
  }
  if (!created) return null;

  const credentialId = created.id;
  const prf = created.clientExtensionResults?.prf;
  // Authenticator doesn't support PRF → unusable as a seed holder. (A passkey
  // was still created; the caller should fall back to a seed, and may want to
  // offer deleting the orphan — but there's no delete API, so we just bail.)
  if (prf && prf.enabled === false) return null;

  // Most platforms don't return the PRF result at creation (only `enabled`), so
  // read it with a follow-up assertion. If creation DID return it, skip that.
  const secret = prf?.results?.first
    ? fromB64url(prf.results.first)
    : await evalPrf([credentialId]);
  if (!secret) return null;

  return seedFrom(secret, credentialId, label);
}

// Restore: let the user pick their existing nacho passkey (discoverable, so no
// stored credential id is needed) and derive the same master seed from it.
// Returns null if cancelled, unsupported, or PRF was not evaluated.
export async function getSeedFromPasskey(): Promise<PasskeySeed | null> {
  if (!isPasskeySupported()) return null;
  // Empty allowCredentials → the platform offers every discoverable nacho
  // passkey; evalByCredential isn't valid without an allow-list, so use `eval`.
  const secret = await evalPrf([]);
  if (!secret) return null;
  // We learn the chosen credential id from the assertion inside evalPrf.
  const credentialId = lastAssertionId;
  if (!credentialId) return null;
  return seedFrom(secret, credentialId, labelFromUserHandle(lastUserHandle));
}

// --- internals ---------------------------------------------------------------

// The credential id returned by the most recent get() — captured so the restore
// path can record which passkey was used without a second round-trip.
let lastAssertionId: string | null = null;
// The userHandle (user.id bytes, base64url) from the most recent get() — carries
// the passkey's label after its 16 random prefix bytes.
let lastUserHandle: string | null = null;

// Run an assertion that evaluates the PRF at the fixed salt and return the raw
// 32-byte secret, or null if PRF wasn't evaluated (authenticator lacks support,
// association missing, or the user cancelled).
async function evalPrf(allow: string[]): Promise<Uint8Array | null> {
  const passkeys = getPasskeys();
  if (!passkeys) return null;
  lastAssertionId = null;
  lastUserHandle = null;
  let res;
  try {
    res = await passkeys.get({
      rpId: RP_ID,
      challenge: toB64url(randomBytes(32)),
      userVerification: "required",
      allowCredentials: allow.map((id) => ({ type: "public-key", id })),
      extensions: { prf: { eval: { first: PRF_SALT } } },
    });
  } catch {
    return null;
  }
  if (!res) return null;
  lastAssertionId = res.id;
  lastUserHandle = res.response?.userHandle ?? null;
  const first = res.clientExtensionResults?.prf?.results?.first;
  return first ? fromB64url(first) : null;
}

function seedFrom(secret: Uint8Array, credentialId: string, label: string | null): PasskeySeed {
  // Map the PRF output to a standard 12-word mnemonic, then take the usual
  // mnemonic → seed → tree path. Identical keystore whether the user arrives by
  // passkey or by typing these 12 words.
  const mnemonic = mnemonicFromEntropy(secret);
  const xprv = xprvFromMnemonic(mnemonic);
  return { mnemonic, xprv, xpub: xpubFromXprv(xprv), credentialId, label };
}

// --- passkey label ------------------------------------------------------------

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const ACCOUNT_WORD = "Account";

// Coarse platform name for the passkey label (shared app + web).
function platformName(): string {
  if (Platform.OS === "ios") return Platform.isPad ? "iPad" : "iPhone";
  if (Platform.OS === "android") return "Android";
  if (Platform.OS === "web") {
    const ua = (typeof navigator !== "undefined" && navigator.userAgent) || "";
    if (/Macintosh|Mac OS X/i.test(ua)) return "Mac";
    if (/Windows/i.test(ua)) return "Windows";
    if (/Linux|X11|CrOS/i.test(ua)) return "Linux";
    return "Web";
  }
  return "";
}

// "Account · 22 Nov 2026 14:05 · iPhone" — device-local, NOT locale-formatted
// (DD Mon YYYY HH:MM, 24h) so day/month order is never ambiguous; the time
// disambiguates accidental duplicates made minutes apart. Platform omitted if
// unknown; kept well under ~40 chars.
export function accountLabel(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  const stamp = `${now.getDate()} ${MONTHS[now.getMonth()]} ${now.getFullYear()} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
  const plat = platformName();
  return plat ? `${ACCOUNT_WORD} · ${stamp} · ${plat}` : `${ACCOUNT_WORD} · ${stamp}`;
}

// user.id = 16 random bytes ++ UTF-8 label, capped at 64 bytes. The random
// prefix keeps every account's user.id unique — a repeated user.id would make
// the platform OVERWRITE the previous passkey and destroy its seed. The label
// suffix lets a fresh device recover a name for the passkey from a get().
function userIdBytes(label: string): Uint8Array {
  const rand = randomBytes(16);
  let labelBytes = utf8(label);
  if (labelBytes.length > 48) labelBytes = labelBytes.slice(0, 48);
  const out = new Uint8Array(16 + labelBytes.length);
  out.set(rand, 0);
  out.set(labelBytes, 16);
  return out;
}

// Read the label back from a get() assertion's userHandle. Old-format passkeys
// (user.id = 16 random bytes only) have nothing past byte 16 → no label.
function labelFromUserHandle(userHandle: string | null): string | null {
  if (!userHandle) return null;
  try {
    const bytes = fromB64url(userHandle);
    if (bytes.length <= 16) return null;
    const s = Buffer.from(bytes.slice(16)).toString("utf8");
    return s || null;
  } catch {
    return null;
  }
}

// --- base64url (no deps; RN + web) -------------------------------------------

function utf8(s: string): Uint8Array {
  return new Uint8Array(Buffer.from(s, "utf8"));
}

function toB64url(bytes: Uint8Array): string {
  return Buffer.from(bytes)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function fromB64url(b64url: string): Uint8Array {
  const b64 = b64url.replace(/-/g, "+").replace(/_/g, "/");
  return new Uint8Array(Buffer.from(b64, "base64"));
}
