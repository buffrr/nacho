# nacho v2 — keys, restore, sync, passkeys & web

Plan for fixing restore, introducing seedless onboarding (passkeys), and turning
the certrelay into a cross-device sync layer. Written after the cross-verify work.

## Why

1. **Seed but no backup file.** Many users wrote down their 12-word seed but never
   saved the `.sqlite` backup. Restore currently *requires* the backup file,
   because the seed alone couldn't tell you *which* handles you own — derivation is
   indexed (`m/35053/0/0/i`) and the name↔index map lived only in the backup.
2. **Seed phrases are hard** and make a safe web nacho hard (you don't want a raw
   master seed typed into a web page). Passkeys with WebAuthn **PRF** give a synced,
   phishing-resistant secret with no phrase to write down — and unlock the web.

## The key enabler: `fabric.discover()`

fabric-core **0.2.12** added:

```ts
discover(spks: string[]): Promise<DiscoverResult[]>
// DiscoverResult = { controlling_spk, handle, space, epoch_height,
//                    offchain_seq, delegate_offchain_seq, zone_hash }
// doc: "unverified hints — call Fabric.resolve on the returned handles to verify
//       before treating them as owned." Unions across the relay pool.
```

Hand it the script-pubkeys you derive from the seed, it returns the handle names.
No `num1`/bech32 derivation, no raw `/reverse` HTTP, no manual add-by-name.
(We're on `^0.2.9` → bump fabric-core / -react-native / -web to `^0.2.12`.)

## Key model — single seed for everything

**One master seed → indexed BIP32 tree (`m/35053/0/0/i`), x-only secp256k1.** This
is the *existing* model; keep it for everyone (full backward compatibility). The
only thing that changes is *how the seed is held*:

- **12 words** — existing.
- **Passkey (PRF) → master seed** — new. The passkey *holds* the seed: seedless
  onboarding, phishing-resistant, platform-synced, unlocks web. PRF output = the
  seed (fixed salt), feeds the same tree, interoperable with 12-word users; the
  12 words can be surfaced from a passkey for a paper backup.

We deliberately **did not** go per-handle keys: `discover()` gives auto-discovery
(the only thing per-handle bought us), while per-handle costs a fragmented model,
N backups, and per-handle auth. Single-seed is simpler and backward compatible.

Why sequential indices and not name/random-derived keys: **discoverability requires
enumerable keys.** Random/`HKDF(seed,name)` keys are collision-free but NOT
enumerable, so `discover()` couldn't restore them. We want discover-based sync, so
we commit to sequential indices (and accept that *creation* must coordinate — see
below).

### Web blast-radius: accepted

A single master seed means a compromised web page during signing could grab the
seed (= all handles), vs one handle for a per-handle model. **Accepted:** web is
the less-secure, easy-onboarding path (use the app for security). Mitigate with
per-operation PRF re-derivation (never persist the seed in JS), an explicit passkey
gesture per sign, and CSP/XSS hygiene. Escape hatch if ever needed: salt the PRF
per handle — but that breaks BIP32 interop, so only if required.

## Sync — the certrelay is the sync layer (no sync server)

A shared seed + `discover()` means every device **independently converges** on the
same state; there is no device-to-device channel:

- Add/claim a handle on web → published to the relay → the phone, on next
  `discover()` (foreground / pull-to-refresh), derives the same spks and finds it.
- Edit records on web → published → the phone re-`resolve`s (the `offchain_seq` /
  `zone_hash` in `DiscoverResult` signals "changed") and shows the edit.
- Enter the seed / sync the passkey on a new device → it discovers the same set.

Architectural shift: **the authoritative handle list becomes "what `discover()`
returns for your seed," and the local keystore is demoted to a cache** (offline +
holds the keys), refreshed on foreground. Restore and multi-device sync become the
*same* mechanism.

### `.sqlite` keeps a role — sovereign certs

certrelays are **convenience**; the `.sqlite` backup is the user's **sovereign copy
of the cert chains**, independent of any relay. So:

- Backup is **optional for handle recovery** (`discover` handles that) but still
  **encouraged for cert sovereignty** (never depend on a relay keeping your cert).
- Restore **prefers the local file when present** (sovereign, offline, trustless)
  and falls back to `discover()`+`resolve` when not.
- Reframe the Backup screen: "your seed recovers your handles from the network;
  this file is your sovereign copy of the certs, independent of any relay."

### Untrusted relays — verify forward, always

`discover()` returns **unverified hints**. Rule: never trust them — `resolve()`
each returned handle and confirm its `controlling_spk` is one of *your* derived
spks (and anchor-verify the zone). Defeats name-spoofing (a fake `spk→name` won't
forward-resolve to your key). A hostile relay can only *omit* handles → a liveness
issue (query more relays; `discover` already unions the pool), not a safety one.

### Multi-device creation — index coordination

Two devices picking `nextDerivedPath` from their *local* view can grab the same
index (binding two names to one key). Resolution:

- **Online:** `discover()` first → `nextIndex = maxNetworkIndex + 1`.
- **Offline / relays down:** fall back to local `max + 1`, publish later (creation
  must never hard-depend on relay reachability).
- **Accept rare collisions as benign:** a key can control multiple handles, so both
  still work. Only cost: those two handles share a `controlling_spk` and become
  publicly linkable — eroding per-handle unlinkability. Creation is rare and
  purchase-gated, so the race window is tiny; fine for v1. Heavier fixes
  (registrar-assigned index, re-keying on collision) deferred unless strict
  unlinkability becomes a requirement.

## Work

### Phase 1 — Restore + sync foundation + "show secret key" (app; ships now)

- **Bump fabric 0.2.9 → 0.2.12** (core / -react-native / -web); smoke-test
  `resolve`/`badge`/`export`/`publish`/trust after the bump.
- **Seed-only restore via `discover()`:** enter 12 words (or passkey later) →
  derive spks `m/35053/0/0/0..N` (gap-limit: scan ~20 past the last hit) →
  `discover(spks)` → for each hit map the spk back to its index, `resolve(handle)`
  to **verify forward** (controlling spk == derived spk) + pull the cert → add as
  `derived`. Prefer the local `.sqlite` when present.
  - Entry: extend `ImportKeystore.tsx` / `EnterMnemonic.tsx` with a "no backup
    file" path; today they require a pending keystore from the file.
  - Degrade gracefully: a handle discovered but whose cert isn't re-fetchable stays
    usable (you hold the key; re-publish/re-issue later).
  - Caveat surfaced: `source:"imported"` handles aren't derivable → not discovered
    (accepted tradeoff). Keep "show secret key" for them.
- **Discover-before-create** index assignment (max network index + 1, offline
  fallback) in the create-handle path (`Store.tsx` `nextDerivedPath`).
- **Keystore-as-cache:** refresh the handle list via `discover()` on foreground /
  pull-to-refresh; local keystore caches it + the keys.
- **"Show secret key" per handle:** reveal that handle's private key (derived scalar
  for derived handles) as a recovery phrase + QR + hex, behind device auth with a
  blunt warning. Near `Backup.tsx`. This is the export side of the universal bridge
  (imported-handle portability + app↔web without passkey sync).

### Phase 2 — Per-seed passkey key source (app first)

- New `source:"passkey"` seed holder: PRF (fixed salt) → master seed → same tree.
  Capability-detect PRF; auto-fall-back to 12-word manual. Signing: passkey gesture
  → PRF → seed → derive → schnorr-sign (untweaked BIP-340, as today).
- Default new onboarding to passkeys; keep 12-word available (manual mode).
- Can surface the 12 words from the passkey seed for a paper backup.
- **Prerequisite for cross-device passkeys:** share RP ID `nacho.io` — iOS
  `webcredentials:nacho.io`, Android Credential Manager via Digital Asset Links. We
  already ship `assetlinks.json` for deep links; add the **webcredentials**
  association. (Not needed for app-only passkeys.)

### Phase 3 — Minimal web nacho (nacho.io)

Scope to **managing existing handles** (defer new-handle purchase — needs a web
payment rail that isn't App Store/Play IAP; registrar-side).

- Sign in: passkey (PRF→seed) first; 12-word manual as the warned fallback; or
  import a per-handle key from the app ("show secret key"). No master seed should
  be the default web entry; passkey is.
- Restore/sync: `discover()` via **fabric-web 0.2.12**, same verify-forward flow.
- Edit records + verify: build the SIP-7 record set, run the owner-side prove flow
  (port the app's `src/crossVerify` prove UX), schnorr-sign via the libveritas WASM
  **web build** (client-side), **publish to certrelay** (check the publish
  endpoint's CORS from the browser). Resolve/verify already exist (`lib/peek`,
  `lib/crossVerify`, `/api/verify`).
- No DB: re-fetch certs from certrelay; nudge a cert/seed/key backup.

## Deferred / external dependencies

- **Web payment rail** (card/Lightning/crypto) + web redemption → claim a *new*
  handle on web. Registrar-side.
- **webcredentials association** on nacho.io + app → passkey cross-device sync.
- **Registrar-assisted index assignment / re-keying** — only if strict handle
  unlinkability is later required.

## Caveats carried forward

- PRF support is uneven (Chrome/Safari/Edge recent; iOS 18+/Android via providers;
  some keys lack it) → always keep the 12-word fallback.
- A passkey is only as durable as the user's provider account → still encourage a
  backup (export the seed words, keep the `.sqlite` certs).
- A seed-derived handle exported to web shows there as "imported" — bookkeeping
  differs, but it's the *same* signing key, so both sides stay consistent (no fork).
- Non-relay local state (trust anchors / Safety ID, UI prefs) doesn't sync via the
  relay; only handles + their published records/certs converge.
