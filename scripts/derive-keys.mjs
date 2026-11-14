#!/usr/bin/env node
// Derive the first N public keys from a BIP39 seed phrase, using the exact
// scheme nacho uses (see src/keys.ts + src/Store.tsx):
//
//   seed   = BIP39 mnemonicToSeed(mnemonic, passphrase="")
//   master = BIP32 HDKey.fromMasterSeed(seed)          // secp256k1
//   node   = master.derive("m/35053/0/0/<i>")          // all NON-hardened
//   xonly  = hex(node.publicKey).slice(2, 66)          // drop parity byte -> 32-byte X
//   p2tr   = "5120" + xonly                            // Taproot scriptPubKey (untweaked)
//
// Usage:
//   node scripts/derive-keys.mjs "word1 word2 ... word12"   # mnemonic as arg
//   echo "word1 ... word12" | node scripts/derive-keys.mjs  # or via stdin (safer)
//   node scripts/derive-keys.mjs --count 20 --script "<mnemonic>"
//
// Flags:
//   --count <n>   how many keys to print (default 100)
//   --script      also print the P2TR scriptPubKey (5120 + xonly)

import * as bip39 from "@scure/bip39";
import { HDKey } from "@scure/bip32";
import { wordlist } from "@scure/bip39/wordlists/english";

const DERIVATION_PREFIX = "m/35053/0/0/"; // matches src/Store.tsx

function parseArgs(argv) {
  let count = 100;
  let showScript = false;
  const rest = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--count" || a === "-n") count = parseInt(argv[++i], 10);
    else if (a === "--script" || a === "-s") showScript = true;
    else rest.push(a);
  }
  return { count, showScript, mnemonic: rest.join(" ").trim() };
}

async function readStdin() {
  if (process.stdin.isTTY) return "";
  const chunks = [];
  for await (const c of process.stdin) chunks.push(c);
  return Buffer.concat(chunks).toString("utf8").trim();
}

function xonlyFromNode(node) {
  if (!node.publicKey) throw new Error("Unable to derive public key");
  // 33-byte compressed pubkey -> drop the 1-byte parity prefix, keep 32-byte X
  return Buffer.from(node.publicKey).toString("hex").slice(2, 66);
}

async function main() {
  const { count, showScript } = parseArgs(process.argv.slice(2));
  let { mnemonic } = parseArgs(process.argv.slice(2));

  if (!mnemonic) mnemonic = await readStdin();
  if (!mnemonic) {
    console.error(
      'Provide a seed phrase, e.g.:\n  node scripts/derive-keys.mjs "word1 word2 ... word12"\n  echo "word1 ... word12" | node scripts/derive-keys.mjs',
    );
    process.exit(1);
  }

  // normalize whitespace, lowercase (BIP39 words are lowercase)
  mnemonic = mnemonic.replace(/\s+/g, " ").toLowerCase();

  if (!bip39.validateMnemonic(mnemonic, wordlist)) {
    console.error("Error: not a valid BIP39 English mnemonic (checksum/words).");
    process.exit(1);
  }
  if (!Number.isInteger(count) || count < 1) {
    console.error("Error: --count must be a positive integer.");
    process.exit(1);
  }

  const seed = bip39.mnemonicToSeedSync(mnemonic, ""); // empty passphrase, like the app
  const master = HDKey.fromMasterSeed(seed);

  console.error(`# nacho key derivation  path: ${DERIVATION_PREFIX}<i>  (x-only, 32-byte)`);
  console.error(`# master xpub: ${master.publicExtendedKey}`);
  console.error(showScript ? "# index  path              pubkey (x-only hex)                                              p2tr_spk" : "# index  path              pubkey (x-only hex)");

  for (let i = 0; i < count; i++) {
    const path = DERIVATION_PREFIX + i;
    const xonly = xonlyFromNode(master.derive(path));
    const idx = String(i).padStart(5, " ");
    if (showScript) console.log(`${idx}  ${path.padEnd(16)}  ${xonly}  5120${xonly}`);
    else console.log(`${idx}  ${path.padEnd(16)}  ${xonly}`);
  }
}

main().catch((e) => {
  console.error(e?.message ?? e);
  process.exit(1);
});
