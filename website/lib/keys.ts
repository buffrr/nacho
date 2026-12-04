// Crypto core for web nacho — the browser counterpart of the app's src/keys.ts.
// Same derivation (m/35053/0/0/i, x-only secp256k1, P2TR script = "5120"+xonly),
// so a seed produces the identical handles on web and in the app. Browser-safe:
// uses @noble/hashes byte helpers, never Node's Buffer.

import * as bip39 from "@scure/bip39";
import { HDKey } from "@scure/bip32";
import { wordlist } from "@scure/bip39/wordlists/english";
import { bytesToHex, hexToBytes } from "@noble/hashes/utils.js";
import * as secp256k1 from "@noble/secp256k1";

export const DERIVATION_PREFIX = "m/35053/0/0/";

export function generateMnemonic(): string {
  return bip39.generateMnemonic(wordlist, 128); // 12 words
}

export function validateMnemonic(mnemonic: string): boolean {
  return bip39.validateMnemonic(mnemonic.trim().toLowerCase(), wordlist);
}

// Map raw bytes (e.g. a passkey's PRF output) to a standard 12-word mnemonic,
// using the first 16 bytes = 128 bits of entropy. Mirrors the app so a passkey
// yields the same seed on web and in the app.
export function mnemonicFromEntropy(bytes: Uint8Array): string {
  if (bytes.length < 16) throw new Error("Need at least 16 bytes of entropy");
  return bip39.entropyToMnemonic(bytes.slice(0, 16), wordlist);
}

// Inverse of mnemonicFromEntropy: the 16-byte (128-bit) entropy behind a valid
// 12-word mnemonic. Used to stash a seed in a passkey's largeBlob.
export function entropyFromMnemonic(mnemonic: string): Uint8Array {
  return bip39.mnemonicToEntropy(mnemonic.trim().toLowerCase(), wordlist);
}

export function xprvFromMnemonic(mnemonic: string): string {
  const seed = bip39.mnemonicToSeedSync(mnemonic.trim().toLowerCase(), "");
  return HDKey.fromMasterSeed(seed).privateExtendedKey;
}

export function xpubFromXprv(xprv: string): string {
  return HDKey.fromExtendedKey(xprv).publicExtendedKey;
}

export function xpubFromMnemonic(mnemonic: string): string {
  return xpubFromXprv(xprvFromMnemonic(mnemonic));
}

// X-only public key (64 hex) at a derivation path, from an xpub.
export function pubFromPath(xpub: string, path: string): string {
  const derived = HDKey.fromExtendedKey(xpub).derive(path);
  if (!derived.publicKey) throw new Error("Unable to derive public key");
  return bytesToHex(derived.publicKey).slice(2, 66);
}

// Private key hex at a derivation path, from an xprv.
export function prvFromPath(xprv: string, path: string): string {
  const derived = HDKey.fromExtendedKey(xprv).derive(path);
  if (!derived.privateKey) throw new Error("Unable to derive private key");
  return bytesToHex(derived.privateKey);
}

export function p2trScriptFromPub(pub: string): string {
  return "5120" + pub;
}

// The next unused derivation path for a keystore — one past the highest derived
// index in use (contiguous, like the app's nextDerivedPath). Imported handles
// (no path) are ignored.
export function nextDerivedPath(handles: { path?: string }[]): string {
  let max = -1;
  for (const h of handles) {
    if (h.path && h.path.startsWith(DERIVATION_PREFIX)) {
      const i = Number(h.path.slice(DERIVATION_PREFIX.length));
      if (Number.isInteger(i) && i > max) max = i;
    }
  }
  return DERIVATION_PREFIX + (max + 1);
}

// The P2TR script for the next handle we'd derive — used to bind a freshly
// purchased handle to our key when redeeming its claim code.
export function nextScriptPubkey(xpub: string, handles: { path?: string }[]): string {
  return p2trScriptFromPub(pubFromPath(xpub, nextDerivedPath(handles)));
}

// X-only public key (64 hex) from a raw private key hex.
export function pubFromPrv(prvHex: string): string {
  const pub = secp256k1.getPublicKey(hexToBytes(prvHex), true);
  return bytesToHex(pub).slice(2, 66);
}

export function isValidPrivkeyHex(value: string): boolean {
  if (!/^[0-9a-fA-F]{64}$/.test(value)) return false;
  try {
    secp256k1.getPublicKey(hexToBytes(value), true);
    return true;
  } catch {
    return false;
  }
}
