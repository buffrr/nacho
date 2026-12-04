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

**Status — built, flag-gated OFF (`PASSKEYS_ENABLED` in `src/passkey.ts`).**

- Design refinement: PRF output (32 bytes) → **first 16 bytes = BIP39 entropy →
  standard 12-word mnemonic** (`mnemonicFromEntropy` in `keys.ts`), not a raw
  seedless master seed. So a passkey keystore is an *ordinary* seed keystore —
  the 12 words show, back up, and seed-restore identically, and every existing
  flow (backup nudge, reveal seed, Phase-1 restore/sync) works unchanged. The
  passkey is a *seed source at creation only*; it cannot later adopt an existing
  seed (PRF is fixed by the authenticator — a "protect my existing seed with a
  passkey" feature would need largeBlob, out of scope).
- `src/passkey.ts`: `createSeedPasskey` (create + follow-up PRF assertion → seed),
  `getSeedFromPasskey` (discoverable get → seed, for restore), `isPasskeySupported`,
  `PASSKEYS_ENABLED`. Native module is **lazily `require`d inside try/catch** —
  `requireNativeModule` throws at import if the binary lacks it (JS hot-reload over
  an old build), so a static import would crash onboarding; lazy load reads a
  missing module as "unsupported".
- Wired (behind the flag): onboarding "Get started" tries passkey → seed fallback
  (`screens/onboarding/Home.tsx`); seed-restore screen gains "Use a passkey
  instead" (`screens/onboarding/EnterMnemonic.tsx`). Store records which passkey
  backs a keystore (`passkeyId` / `recordPasskey`, cleared on wipe).
- Association configured: `app.json` iOS `webcredentials:nacho.io`; website AASA
  `webcredentials.apps`; `assetlinks.json` adds `get_login_creds`.
- **To ship (flip flag → true):** deploy the website association to nacho.io,
  native rebuild (iOS entitlement needs the dev-agreement/signing unblock noted
  below), and verify create/get on iOS 18+ / Android 14+ with a PRF-capable
  authenticator. Cannot be exercised on the current builds (iOS signing blocked;
  association not yet live).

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

**Status — Phase 3a done (sign-in + dashboard); 3b next (edit/prove/sign/publish).**

Phase 3a (built, in `website/`):
- Crypto core `lib/keys.ts` (port of app `src/keys.ts`, browser-safe — noble byte
  helpers, no Node Buffer). Deps added: `@scure/bip39/bip32`, `@noble/secp256k1`,
  `@noble/hashes`. Node-verified: derived spks match what the relay knows.
- `lib/passkey.ts` — browser WebAuthn PRF→12-word seed via `navigator.credentials`
  (RP ID = page host; **web needs no AASA** — that's only for the native app). Same
  PRF salt + 16-byte→mnemonic mapping as the app, so a passkey yields the same seed
  on web and in-app.
- Discovery: **fabric-web (WASM) in the browser** — `lib/fabric.ts` lazily
  `import()`s `@spacesprotocol/fabric-web`, `new Fabric()` (DEFAULT_SEEDS pool),
  and `lib/restore.ts` (verbatim port of the app's `restore.ts`) runs the gap-scan
  + forward-verify against `fabric.discover()`/`fabric.resolve()`. **No nacho server
  in the path** — relays send `access-control-allow-origin: *`, so the browser is a
  first-class Spaces client and fabric does its own anchor verification. (An earlier
  `/api/discover` server proxy was removed — it only hit one relay, not the pool.)
  - Next build gotcha: fabric-web reads `libveritas.__wbg_init` as a namespace
    member, but the web build exports it only as `default` → webpack "not exported".
    Fixed with a client-only alias (`next.config.js`) to `lib/libveritas-web.js`,
    which re-exports the web build adding `__wbg_init` as a named export. The
    `libveritas_bg.wasm` emits to `_next/static/media` and serves as
    `application/wasm`.
- UI `app/manage/` — client-only: `SignIn` (passkey-first, 12-word fallback;
  import-key deferred to 3b), in-memory `WebSession` (**seed never persisted**;
  refresh signs out), `Dashboard` (handle list → public profiles, recovery-phrase
  backup nudge, sign out). Cream/Inter palette scoped under `.lp-manage`, noindex.
- Verified: `next build` green; `/api/resolve` returns scriptPubkey; `/api/discover`
  returns forward-verifiable hints for the test seed; `/manage` serves.

**Phase 3b-1 done — record editor + publish (browser).** No `/api/publish` proxy
needed: publish goes through `fabric.publish()` in the browser, same as the app's
`fabric.web.ts`.
- `lib/recordEdit.ts` — `EditableRecord` + `editableFromZone` (port of the app's
  `fabricResolver`) + `nextSeq` (unix-seconds, > current seq).
- `lib/fabric.ts` — added `resolveEditable` (zone → records+seq) and
  `publishRecords(handle, records, seq, secretKey)`: dynamic-imports
  `fabric-web/signing` (auto-registers the BIP-340 Schnorr signer), fetches the
  cert via `fabric.export(handle)`, packs with libveritas web `Record.seq/txt/addr`
  + `RecordSet.pack`, and `fabric.publish({cert, records, secretKey, primary:true})`.
  Signing key = `prvFromPath(xprv, handle.path)` — derived in the browser.
- UI: `HandleEditor.tsx` (resolve current records → editable rows, add/edit/delete,
  publish), wired into `page.tsx` (handle selection) + `Dashboard` rows. Multi-value
  records flatten to one row per value on load, group back by (type,key) on publish.
- Build green; fabric-web/libveritas stay lazy chunks. Publish is a live network
  write (unverified end-to-end here — test on a spare handle), but 3a already proved
  fabric-web's WASM + network calls work in the browser.

**Cleanup pass (before 3b-2), per user review:**
- Moved the app from `/manage` → **`/app`** (section distinct from the landing;
  same Next project, shared code). `/manage` 307-redirects to `/app`.
- **PWA**: `public/manifest.webmanifest` (start_url/scope `/app`, standalone, cream
  theme) + `public/sw.js` (same-origin-only app-shell cache; never touches the
  cross-origin relay/WASM calls) registered from `page.tsx`; `app/app/layout.tsx`
  advertises the manifest + apple-touch meta only on `/app`. Icons generated from
  the real nacho mark (rsvg-convert) — `icon-192/512`, maskable, apple-touch.
- **Session persistence** (`sessionStore.ts`): the signed-in session (xprv +
  mnemonic + handles) persists to localStorage so a refresh stays signed in —
  the accepted web blast-radius tradeoff; "Sign out" wipes it. Dashboard gains a
  Refresh (re-discover + persist).
- **Rich record editor** (`HandleEditor.tsx`): records shown with their registry
  glyph + label + description, grouped (Accounts & links / Payments / Keys / Notes
  & other) so **nothing is hidden**; "Add record" opens a curated type picker
  (social/pay/keys) + Custom. Still signs + publishes via fabric in the browser.
- Open question flagged to user: the public `[handle]` profile renders `txt:note`
  in the hero (verified in data) but buries unknown-key records in the collapsed
  "Technical details" — left the faithful redesign untouched pending their call on
  which surface the "swallowing" referred to.

**Phase 3b-2 done — prove-your-accounts (web).**
- Registry/matcher/capture ported verbatim from `src/crossVerify` →
  `website/lib/prove/{platforms,match,capture}.ts` (framework-agnostic). Shared
  `types.ts` = `ProofResult`.
- Verify gate runs **server-side** (`/api/prove-check`, nodejs) — the browser
  can't run `verifyClaim` (CORS-blocked third-party fetches). Builds the SIP-7
  values, `parseClaim` + `verifyClaim` via the libveritas Node WASM (same setup
  as `/api/verify`, reuses GITHUB_TOKEN / NACHO_NOTARY_KEYS context). Verified
  live: `buffrr.dev → buffrr@bitcoin` ✓ (well_known); X without a tweet → no_proof.
- Client: `lib/prove/check.ts` captures the account id (GitHub/Bluesky public
  APIs are CORS-open → browser) + parses the tweet URL, then calls the endpoint.
- UI: `ProveSheet.tsx` (web port of `ProveRecord.tsx`) — account + method picker +
  guided steps (copy text / open link) + tweet-URL capture + Check → seal.
  Wired into `HandleEditor`: provable rows get a **Verify** chip; proof values
  stay attached to the record ([account, tweet:/id:/notary:]) and publish with it,
  so the published record is already provable.
- Telegram notary is gated off until `NACHO_NOTARY_KEYS` + the bot are configured
  (returns "unavailable"), same as the app.

**Import-a-handle-key sign-in done.** Third sign-in method: paste a handle +
its per-handle secret key (from the app's "show secret key") to manage just that
handle without the seed.
- Session model generalized: `HandleEntry = {handle, path?|privkey?}`; `WebSession`
  xprv/xpub/mnemonic now optional, `source: "passkey"|"seed"|"key"`.
- Verify on import: `pubFromPrv(key)` → P2TR script must equal the handle's
  on-network `resolveScript(handle)` (anchor-verified via fabric). Math confirmed:
  idx0 key → `512050982288…` == buffrr's real on-chain script.
- Publishing uses `entry.privkey ?? prvFromPath(xprv, entry.path)`. Key sessions
  skip discovery/refresh (no xpub), recovery section hidden, account page notes the
  single-handle scope. Persists across refresh like the others.

**Hacker News + design pass.**
- Hacker News now a first-class provable social on BOTH: app (`HackerNewsY` "Y"
  icon replacing the FileText placeholder in `src/ui/icons.tsx` + `recordRegistry`)
  and web (`lib/icons` Hackernews icon, `lib/records` MAP + desc, editor catalog).
  Already in the prove registry, so the verify flow lights up for it.
- Web `/app` restyled to the profile redesign's design language (`manage.css`):
  white floating cards with soft shadows (no hard borders), hairline-separated rows
  (handle list + record groups are single cards), larger radii, softer section
  headers, nacho-mark brand, pill method tabs. Add-record picker now flags
  **verifiable** platforms with a seal; provable editor rows show a Verify chip.

**Proof-state + View-proof pass.**
- Fixed: editor's verified state was inferred from attached proof data, but some
  platforms (website/mastodon/HN) store just `[account]` with no proof suffix, so
  it read unverified after reload. Now the editor **re-verifies on load** via
  `/api/verify` (same authoritative check as the profile) and flags provable rows
  by recordId `type:key:value[0]` — only rows whose value still matches, so edits
  aren't clobbered. (Confirmed buffrr: website/x/hackernews verify.)
- Verified badges are now **"View proof ↗"** links. Editor: `proofUrl()` in
  `lib/prove/check.ts` (website → `/.well-known/spaces.txt`, X → the tweet, else
  the profile). Public profile: proof CTA renamed "View proof" and the website
  case now points at the `/.well-known` file instead of the homepage.

**Local cache + unified keystore format.**
- **Cache** (`app/app/cache.ts`, localStorage — no SQLite on web): per-handle
  records + verify outcomes + certs, stale-while-revalidate. Editor paints from
  cache instantly (no spinner on reopen), revalidates in background, never
  clobbers an in-progress edit (`dirtyRef`), updates cache on publish. Handle-list
  re-discovery is TTL-gated (10 min via `markHandlesSynced`/`getHandlesSyncedAt`)
  instead of every load. `clearCache()` on sign-out.
- **Unified keystore manifest** (`lib/keystore-format.ts`): plaintext JSON, **no
  secrets**, carries xpub + handles (derived path | imported pubkey) + **certs**
  (base64) — mirrors the app's `.sqlite` backup. `app/app/backup.ts`:
  `buildManifest` (fetches certs via `fabric.export`), `downloadManifest`,
  `applyManifest` (merges handles, caches certs). Account page gets Export/Import.
  Imported-without-key handles come in **view-only** (`HandleEntry.pubkey`);
  `HandleEditor` gates on `canEdit = privkey || (xprv && path)` → read-only banner,
  no publish. **TODO: add matching export/import to the app** (shared TS/data, no
  iOS-native change) so app↔web round-trips.

**App-side keystore export/import + custom `.nacho` type (unified with web).**
- `src/keystoreBackup.ts` mirrors `website/lib/keystore-format.ts` exactly
  (`nacho-keystore` v1, no secrets, xpub + handles + base64 certs). Store methods
  `exportKeystore`/`importKeystore`; Preferences → Keystore gains Export/Import.
  `src/file.ts`: `save(…, uti?)` + `openKeystore()` (permissive picker). Android
  icon `arrow.down.doc`→`file_open` mapping added.
- **Custom document type `.nacho`** (JSON inside): app.json declares the iOS UTI
  (`com.impervious.nacho.keystore` conforming to `public.json`,
  `UTExportedTypeDeclarations` + `CFBundleDocumentTypes` +
  `LSSupportsOpeningDocumentsInPlace`) and an Android `.nacho` VIEW intent filter.
  Export writes `.nacho` + shares with the UTI; `src/useKeystoreFileImport.ts`
  (wired in `app/_layout.tsx` RootLayoutNav) imports a `.nacho` opened from outside
  (AirDrop/Files) — guarded to `file://`/`content://` only, never touches routing.
  Web exports `.nacho` too and its import accepts it.
  **⚠️ Needs a native rebuild to take effect + on-device test (iOS build blocked on
  signing); the config is additive/declarative so it can't regress existing iOS.**

Remaining for web nacho: on-device test of the `.nacho` open flow (post iOS-build
unblock); the public `[handle]` profile "swallowing" question (pending user's
pointer); Telegram notary config; web payment rail for new-handle purchase.

## Web purchase rail (atbitcoin) — BUILT

Per "atbitcoin API — integration guide for Nacho web.md". atbitcoin owns everything;
nacho.io is a thin **same-origin proxy** + buy UI. Validated end-to-end vs live API.
- **Proxy** `app/api/atbitcoin/[...path]/route.ts` + `lib/atbitcoin.ts`: allowlisted
  pass-through to `atbitcoin.com/api/*`; Pattern-1 cookie rewrite (relay Set-Cookie
  with Domain stripped + `HttpOnly; Secure; SameSite=Strict; Path=/`), forwards
  `X-Forwarded-For` + `X-Via-Nacho`, `no-store`, 30s checkout timeout, QR binary
  pass-through. Does NOT proxy webhooks/IAP/subs. Tested: namespaces, search, full
  cart add→count→remove with cookie, 404 on disallowed.
- **Claim** = `POST /api/claim-code { code, script_pubkey }` → `{ handle }` (402 until
  payment settles, 409 if already redeemed). `lib/keys.ts` `nextScriptPubkey`/
  `nextDerivedPath` derive the key; port of the app's `Redeem.tsx`.
- **UI (`app/app/`)**: Dashboard "+" (seed sessions only) → `AddHandleSheet` (Shop /
  I have a code). `ShopView` (search→cart→checkout-stripe/lightning/bitcoin→redirect
  to `checkout_url`). `RedeemView` (manual code). `lib/atbitcoinClient.ts` wraps the
  proxy. **Auto-claim**: checkout codes stashed in `pendingClaims.ts` before the
  redirect; on return to /app they redeem against successive derived keys and the
  handles bind into the keystore (works even landing on atbitcoin's own success page,
  so no `return_url` needed for v1). Handle-list revalidation made ADDITIVE so a
  freshly-claimed handle is never dropped.
- **`return_url` wired** (atbitcoin shipped it 2026-11-17): checkout sends
  `return_url: ${origin}/checkout/success`; `app/checkout/success/page.tsx` loads the
  session + stashed pending codes, redeems them (polling past 402 while payment
  settles), then links to /app. atbitcoin appends `?bp_invoice=` (LN/BTC) or
  `?session_id=` (Stripe); the stashed `codes` are the source of truth so we don't
  need them. Disallowed/non-https return_url is silently dropped → lands on
  atbitcoin success → /app's pending-claim flow still catches it (so dev/localhost
  works too). atbitcoin allowlists exact host `nacho.io` (https) — add
  `staging.nacho.io` etc. with them when needed.
- **Before prod**: send atbitcoin the proxy egress IP (WAF allowlist); optional
  `brand=nacho` email templating. Checkout hits REAL payments — test per the guide's
  Lightning checklist.

## Deferred / external dependencies

- (done) **Web payment rail** — see "Web purchase rail" above.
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
