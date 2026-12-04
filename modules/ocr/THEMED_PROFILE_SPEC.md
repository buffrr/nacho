# ThemedProfileView — native renderer spec (iOS Swift + Android Kotlin)

A native Expo **view** that renders a themed profile with real platform-native
polish (SwiftUI `List`/Compose `LazyColumn`), because @expo/ui's `Form` can't
drop its grouped background (`scrollContentBackground` crashes) and can't do the
immersive themed look. Web is out of scope (the web app renders themes itself).

## The golden rule: keep the two in sync

- **All data + logic lives in JS.** The native view is a **pure renderer** — it
  decodes two JSON props and draws. No resolving, no fetching, no business rules.
- iOS (`modules/ocr/ios/ThemedProfileView*.swift`) and Android
  (`modules/ocr/android/.../ThemedProfileView*.kt`) implement the **same spec
  below**. Any visual change is made in BOTH, in the same PR, matching values.
- The JS wrapper (`src/ThemedProfileView.tsx` + `.ios`) is the single source of
  prop shapes; both native sides decode exactly those shapes.

## Props (both platforms decode identically)

- `theme` (string): JSON of the resolved `Tokens` from `src/profileTheme.ts`
  `resolve()`. Relevant fields the renderer uses:
  - `dark` (bool), `background` `{ color, gradient: {angle,from,to,toStop}|null, radial }`
  - `text`, `accent|null`, `labels` ("normal"|"lower"|"upper"), `font.name`
    ("inter"|"lexend"|"serif"|"mono") → map to a platform face (serif→Georgia/serif, mono→Menlo/monospace)
  - `link` `{ fill|null, text, borderColor|null, borderWidth, radius, clipped, gap, shadow }`
  - `icons` ("colour"|"outline"|"none"), `pay` `{ fill, text, borderColor|null, borderWidth, shadow }`
  - `picture` `{ shape, radius, ring, outline|null, glow|null }`
  - `seal` `{ fill, tick, outline|null }`, `sovereign` `{ fill, outline|null }`
  - `details` ("terminal"|"amber"|null), `fx` `{ wobble, scanlines, glow|null }`
- `profile` (string): JSON built in JS:
  ```
  { handle, local, sovereign: bool, note?: string,
    pay?: { label },                              // present → render Pay button
    verified: Row[], other: Row[] }               // Row = { id, kind, label, value, verified }
  ```
  `kind` is the record key ("website"|"x"|"github"|"nostr"|"btc"|…) → the native
  side maps it to an icon (phase 1: colour squircle + SF Symbol / Material; phase
  2: bundled brand glyphs). JS re-sends `profile` as cross-verify results land, so
  `verified` seals stream in.
- `immersive` (bool): hide platform chrome expectations — the view fills the
  whole screen and draws its own back button; false → it sits under the app header.

## Events (both platforms emit identically)

- `onAction` `{ type: "open"|"proof"|"pay"|"back", id?: string }` — JS owns what
  each does (open URL, open proof, pay URI, navigate back). The native side only
  reports the intent + which row.

## Visual spec (identical on both)

1. **Background** fills the whole view: solid `background.color`, else a vertical
   gradient (`from`→`to` at `toStop`), else the amber radial. Native list uses
   `scrollContentBackground(.hidden)` / transparent container so it shows.
2. **Header** (centred): avatar (initials on a hue-from-handle gradient, shape +
   ring/outline/glow from `picture`), name in `text`+font, then a seal line
   (`checkmark.seal.fill` in `sovereign.fill`) + "Sovereign"/"Registered".
3. **Pay** (if `profile.pay`): full-width button, `pay.fill`/`pay.text`, bolt +
   "Pay {local}".
4. **Verified accounts** section (if any) then **Links/Other**: grouped rows with
   the record glyph, label (`labels` case) in `link.text`, value in a muted
   `link.text`, and an orange **seal** on verified rows (tappable → `proof`; row
   tap → `open`). Row fill = `link.fill`; outline styles use `link.borderColor`.
5. **Terminal/amber `details`**: left-aligned prompt chrome / bracket frame, mono
   font, `fx.scanlines` overlay, `fx.glow` text shadow, and the wobble outline
   (native Canvas/Shape — SwiftUI CAN do this, unlike @expo/ui). Phase 2.
6. **Immersive**: custom back chevron top-left (tint `text` on a faint scrim),
   content padded below it; tab bar hidden by the existing `TabBarStyle.setHidden`.

## Phases

1. Core (this pass): bg + header + pay + themed rows (SF/Material icons), iOS.
2. Real brand glyphs (bundled assets), terminal/amber details + wobble + fx.
3. Android Kotlin/Compose to match (until then Android falls back to the RN
   `ThemedProfileNative`, kept for parity reference).
