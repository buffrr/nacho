# Payment records and the Pay button

Implementation spec for nacho: which SIP-7 address records to support, how each is validated and labelled, what the Pay button does, and the exact deep links to build.

4 December 2026 · For the implementing agent · Applies to the web app, the profile page and the mobile apps

## 1. What to build

1. **Support 22 address records** (section 3). Two exist today (`addr:btc`, `addr:ln`); `addr:eth` is already in the SIP-7 recommended keys; the rest are new keys.
2. **Replace "Pay with Bitcoin" with one "Pay <name>" button** that opens a sheet listing every payment record the keyname has (section 5).
3. **Build one combined `bitcoin:` link** from all Bitcoin-family records (section 4.1), and a plain `scheme:address` link for each other coin that has a scheme (section 4.2).
4. **Records with no dependable link are copy-only.** This is expected and correct, not a gap to fill.
5. **Keep validation light** (section 6). Only three checks are required; the rest are optional hints.

## 2. The model

SIP-7 address records are `ADDR` records: a key plus zero or more UTF-8 string values. Keys are case-sensitive and may use only `a-z`, `0-9` and `-`. Duplicate keys and multiple values per key are allowed. The spec has no network or coin field; the address value is expected to carry its own network through its prefix.

- **One key per network.** Ethereum and Citrea share the `0x` format but are separate records, so the owner opts in to each network explicitly.
- **Stablecoins get their own keys.** USDT has one key per network (`usdt-trx`, `usdt-eth`, `usdt-sol`), because there is no single USDT address; the same token exists separately on each chain. ctUSD has one key (`ctusd`), on Citrea.
- **The mapping from key to label and link lives in the app,** not in the record. Keep it in one shared table used by web and mobile.
- **Unknown `addr:` keys must still render:** show the key as the label and offer copy.
- **No `name@domain` Lightning addresses.** Those depend on ICANN domains. They are not supported as a record and must not be accepted as a value of `addr:ln`.

This document writes records as `addr:<key>`, the notation already used in the app.

## 3. Records to support

### 3.1 Bitcoin family

| Record | Status | Label shown | Value | Action |
|---|---|---|---|---|
| `addr:btc` | have | Bitcoin | On-chain address | Part of the combined bitcoin link; copy |
| `addr:ln` | have | Lightning | BOLT 12 offer (`lno1…`) | Part of the combined bitcoin link (`lno=`); copy |
| `addr:sp` | new | Silent Payments | `sp1…` address | Part of the combined bitcoin link (`sp=`); copy |
| `addr:ark` | new | Ark | Ark address (`ark1…`), not version 0 | Part of the combined bitcoin link (`ark=`); copy |
| `addr:arkade` | new | Arkade | Arkade address (`ark1…`), version 0 | Part of the combined bitcoin link (`ark=`); copy |

### 3.2 Other networks

| Record | Status | Label shown | Value | Action |
|---|---|---|---|---|
| `addr:eth` | in spec | Ethereum | `0x…` address | Open link; copy |
| `addr:citrea` | new | Citrea | `0x…` address | Open link; copy |
| `addr:base` | new | Base | `0x…` address | Open link; copy |
| `addr:arb` | new | Arbitrum | `0x…` address | Open link; copy |
| `addr:pol` | new | Polygon | `0x…` address | Open link; copy |
| `addr:xmr` | new | Monero | Monero address or subaddress | Open link; copy |
| `addr:ltc` | new | Litecoin | Litecoin address. May hold two values: standard and MWEB (private) | Open link (standard value); copy |
| `addr:bch` | new | Bitcoin Cash | CashAddr address | Open link; copy |
| `addr:trx` | new | Tron | `T…` address | Open link; copy |
| `addr:sol` | new | Solana | Solana address | Copy only |
| `addr:xno` | new | Nano | `nano_…` address | Open link; copy |
| `addr:zec` | new | Zcash | Zcash address. May hold several values (unified, shielded, transparent) | Open link (first value); copy |
| `addr:zano` | new | Zano | Zano address | Open link; copy |

### 3.3 Stablecoins

| Record | Status | Label shown | Value | Action |
|---|---|---|---|---|
| `addr:usdt-trx` | new | USDT on Tron | Tron address (`T…`) | Copy only |
| `addr:usdt-eth` | new | USDT on Ethereum | `0x…` address | Copy only |
| `addr:usdt-sol` | new | USDT on Solana | Solana address | Copy only |
| `addr:ctusd` | new | ctUSD on Citrea | `0x…` address | Copy only |

> **Stablecoin rows never open a wallet link.** A `tron:` or `ethereum:` link cannot select the token, so a wallet opened that way would offer the chain's own coin and the payer could send the wrong asset. Copy the address and show the network.

**Out of scope for now:** Decred, Wownero, Dogecoin, USDC, USDT on Citrea, USDT on Base (see section 7), and Lightning addresses (`name@domain`).

## 4. Deep links

### 4.1 Bitcoin family: one combined link

Build a single BIP-321 `bitcoin:` link from every Bitcoin-family record present. The payer's wallet picks the method it supports.

```
bitcoin:<addr:btc>?lno=<addr:ln>&sp=<addr:sp>&ark=<addr:ark>&ark=<addr:arkade>
```

| Record | Goes in | Notes |
|---|---|---|
| `addr:btc` | The path | First value only. Leave the path empty if there is no `addr:btc`. |
| `addr:ln` | `lno=` | BOLT 12 offer. (`lightning=` is the BIP-321 key for a BOLT 11 invoice; a static record cannot hold an invoice, so it is not used.) |
| `addr:sp` | `sp=` | |
| `addr:ark`, `addr:arkade` | `ark=` | One `ark=` parameter per value. The parameter may repeat. |

**Rules**

- Omit any parameter whose record is missing. If nothing but `addr:btc` exists the link is just `bitcoin:<address>`.
- Percent-encode every parameter value.
- Do not add `amount`, `label` or `message`.
- Fixed parameter order: `lno`, `sp`, `ark`.
- With no `addr:btc`, the link becomes `bitcoin:?lno=…`. BIP-321 allows an empty path when the query carries a payment instruction, but stricter parsers reject it (reported for the Arkade wallet's own parser). In that case still offer the link, and make sure each method also has its own copy row.

**Examples** (addresses shortened)

```
bitcoin:bc1q…
bitcoin:bc1q…?lno=lno1…
bitcoin:bc1q…?lno=lno1…&sp=sp1…&ark=ark1…
bitcoin:?lno=lno1…&ark=ark1…
```

### 4.2 Other coins: `scheme:address`

Most of these are the schemes Cake Wallet documents; the EVM chains use ERC-681 and Zcash uses ZIP-321. The format is `scheme:address` with an optional query. Send the address only; do not add an amount.

| Record | Link | Notes |
|---|---|---|
| `addr:xmr` | `monero:<address>` | Cake's amount parameter is `tx_amount` (not used here). |
| `addr:ltc` | `litecoin:<address>` | Use the standard address, not the MWEB one. |
| `addr:bch` | `bitcoincash:<address>` | If the stored value already begins with `bitcoincash:`, do not add the prefix twice. |
| `addr:eth` | `ethereum:<address>@1` | ERC-681. Always write the chain ID; a link without one is read as Ethereum mainnet. |
| `addr:citrea` | `ethereum:<address>@4114` | ERC-681 with Citrea mainnet's chain ID. Not a Cake scheme; wallet support unverified. |
| `addr:base` | `ethereum:<address>@8453` | ERC-681 with Base's chain ID. No dedicated scheme was found; wallet support unverified. |
| `addr:arb` | `ethereum:<address>@42161` | ERC-681 with Arbitrum One's chain ID. No dedicated scheme was found; wallet support unverified. |
| `addr:pol` | `polygon:<address>` | Cake's own scheme. Other wallets may not answer it. |
| `addr:trx` | `tron:<address>` | Cake's own scheme. Other wallets may not answer it. |
| `addr:xno` | `nano:<address>` | |
| `addr:zec` | `zcash:<address>` | ZIP-321, Zcash's payment link standard. `zcash:<address>` is equivalent to `zcash:?address=<address>`. Cake does not list a `zcash:` scheme. |
| `addr:zano` | `zano:<address>` | |
| `addr:sol` | None | Cake lists only `solana-wallet:`, which restores a wallet. Copy only. |

Cake also registers `cakewallet:`, which forces a link to open in Cake (for example `cakewallet:bitcoin?address=…&amount=…`). Do not use it; nacho should not favour one wallet.

### 4.3 When a link has no handler

- A scheme with no wallet installed does nothing, and the page cannot reliably detect that. Never make the link the only route.
- Every row therefore has **Copy** and **QR** as well as **Open wallet**.
- The QR for a row encodes the same link the Open button uses. For copy-only rows it encodes the bare address.

## 5. The Pay button

### 5.1 Button

- Label: **Pay <name>**, for example "Pay sam". Not "Pay with Bitcoin".
- Shown when the keyname has at least one supported payment record. Hidden otherwise.
- Tapping it opens the pay sheet. It never opens a wallet directly, even when there is only one record.

### 5.2 Pay sheet

| Row | Content and behaviour |
|---|---|
| **Bitcoin** (first, if any Bitcoin-family record exists) | One row for the whole family. Small labels list what is inside, for example "Lightning · On-chain · Ark". Primary action opens the combined link from 4.1. Expanding the row shows each method with its own Copy and QR. |
| **One row per other record** | The label from section 3, the address shortened in the middle, and the actions listed for that record: Open wallet where a link exists, plus Copy and QR. |
| **Stablecoin rows** | Label "USDT on Tron", "ctUSD on Citrea" and so on. Copy and QR only. Under the address: "Send USDT on the Tron network only." (substitute the asset and network). |

- **Default order:** Bitcoin, USDT rows, ctUSD, then the rest in the order of section 3.2.
- **The network name is always visible** next to the address, on every row, in the sheet and in the copy confirmation ("Tron address copied").
- **Desktop:** lead with the QR code; payment links rarely have a wallet registered there. **Phone:** lead with Open wallet.
- **A record with several values** (for example two `addr:ark` values) shows one row per value.

### 5.3 Adding a payment method (owner side)

- "Add payment method" opens a list of the labels in section 3, grouped as Bitcoin, Stablecoins, Other networks.
- After choosing one, a single address field. Apply the required checks in section 6. Where an optional hint fails, warn but let the owner save, for example "That looks like a Tron address. Ethereum addresses start with 0x."
- For records that share a format, offer a shortcut: "Use my Ethereum address" on Citrea, Base, Arbitrum, Polygon and USDT on Ethereum; "Use my Citrea address" on ctUSD; "Use my Tron address" on USDT on Tron; "Use my Solana address" on USDT on Solana.
- Payment records are not "verified" and never show the verified mark. They are signed with the rest of the record set and nothing more.

## 6. Validation

Validation is light. Most records are stored as entered. Three checks are required; everything else is an optional hint that warns without blocking.

### 6.1 Required checks

| Record | Rule | Message |
|---|---|---|
| `addr:ark` | Refuse an address whose version is 0. | "That is an Arkade address. Add it as Arkade instead." |
| `addr:arkade` | Refuse an address whose version is not 0. | "That is not an Arkade address. Add it as Ark instead." |
| `addr:ln` | Refuse `name@domain` values and BOLT 11 invoices. Accept only a BOLT 12 offer (`lno1…`). | "Lightning records take a BOLT 12 offer." |

Both Ark records use the `ark` prefix and differ only by the version inside the address. See section 7: this version split is not yet confirmed as a stable convention, so keep the check in one function.

### 6.2 Optional format hints

Use these to warn the owner about an obvious mismatch or a testnet address. Do not block saving. Confirm each against the chain's own documentation before relying on it.

| Records | Expected | Likely mistake |
|---|---|---|
| `btc` | `bc1q…`, `bc1p…`, legacy `1…`, `3…` | Testnet: `tb1…`, `bcrt1…` |
| `sp` | Begins `sp1` | Testnet: `tsp1…` |
| `ark`, `arkade` | Begins `ark1` | Testnet: `tark1…` |
| `eth`, `citrea`, `base`, `arb`, `pol`, `usdt-eth`, `ctusd` | `0x` followed by 40 hex characters | A Tron or Solana address |
| `trx`, `usdt-trx` | Base58, begins `T`, 34 characters | A `0x…` address |
| `sol`, `usdt-sol` | Base58, 32 to 44 characters | A `0x…` address |
| `xmr` | Begins `4` (standard) or `8` (subaddress) | |
| `ltc` | `ltc1…`, legacy `L…` or `M…`; MWEB `ltcmweb1…` | Testnet: `tltc1…` |
| `bch` | CashAddr, with or without the `bitcoincash:` prefix | `bchtest:` |
| `zec` | Unified `u1…`, shielded `zs1…`, transparent `t1…` or `t3…` | Testnet: `utest…`, `ztestsapling…`, `tm…` |
| `xno` | Begins `nano_` | |
| `zano` | Not checked for this spec | |

## 7. Open questions and unverified facts

| Item | Status |
|---|---|
| Ark versus Arkade address versions | Seen in one library's source only (version 0 labelled Arkade, version 1 for the bark wallet). No shared spec was found. Ask both teams whether this is a stable convention. Until confirmed, implement the check behind a single function so it can be changed in one place. |
| ctUSD | Citrea's documentation covers buying ctUSD through MoonPay, and Citrea's mainnet launch coverage describes it as Citrea's native stablecoin. Its token contract address, and whether it exists on any chain other than Citrea, were not checked. If it appears on another chain later, add a suffixed key in the style of `usdt-trx`. |
| USDT on Citrea | Not confirmed to exist. No record defined. |
| USDT on Base | Not defined. Base does not appear on Tether's list of supported networks or on USDT0's deployment list, so any USDT there is a bridged token, not one issued by Tether. USDC is the stablecoin issued on Base. Decide between adding `addr:usdc-base`, accepting bridged USDT as `addr:usdt-base`, or neither. |
| USDT on Arbitrum | Not defined. It exists as USDT0, Tether's cross-chain form, which apps usually label plain USDT. `addr:usdt-arb` could be added on request. |
| Zano | Not checked whether it is single-asset, nor its address format. |
| Cake's coin list | The scheme list is from Cake's documentation. The wider list of supported coins came from a third-party article. |
| Wallet support for each link | Not tested on any device. `polygon:`, `tron:`, `nano:` and `zano:` are documented by Cake; other wallets may ignore them. The `ethereum:…@<chain id>` links for Citrea, Base and Arbitrum are untested, as is `zcash:`. |
| Reverse lookup | SIP-7 tags address records so indexers can map an address back to a keyname. The same value will now appear under several keys (for example `eth`, `citrea`, `usdt-eth`, `ctusd`), so lookups must return the key with the keyname. |
| Record order | The sheet uses a fixed default order. Owner-set ordering is not specified here. |

## 8. Wording

- "keyname", never "handle". "Pay sam", never "Pay with Bitcoin".
- Labels as in section 3: "USDT on Tron", not "USDT (TRC-20)". "Litecoin (private)" for an MWEB address, not "MWEB".
- Copy confirmation names the network: "Tron address copied".
- No orange on the Pay button or the sheet. Orange is reserved for the verified mark.

## 9. Sources

- SIP-7, Records wire format: https://github.com/buffrr/sips/blob/main/sip-0007.mediawiki
- Cake Wallet, URI schemes: https://docs.cakewallet.com/faq/glossary/uri-scheme
- Cake Wallet, receiving funds: https://docs.cakewallet.com/features/basic/receive-funds
- ERC-681, URL format for transaction requests: https://eips.ethereum.org/EIPS/eip-681
- Citrea chain information: https://docs.citrea.xyz/welcome/chain-information-quickstart
- Citrea, ctUSD through MoonPay: https://docs.citrea.xyz/developer-documentation/citrea-usd-ctusd/moonpay-ctusd-country-availability
- Arkade address structure: https://docs.arkadeos.com/wallets/v0.3/ark-addresses
- Ark library address versions: https://docs.rs/ark-lib/0.1.1/src/ark/address.rs.html
- ZIP-321, Zcash payment request URIs: https://zcash-zips-qedit.netlify.app/zip-0321
- USDT and USDC support by chain: https://eco.com/support/en/articles/18391702-multichain-stablecoin-support-matrix-chains-by-provider-2026
- BIP-321 parameters in use (lno, sp, ark): https://docs.rs/crate/lwk_payment_instructions/0.18.0/source/src/bip21.rs
- Empty-path bitcoin links rejected by strict parsers: BTCPay Arkade plugin issue 34 (ArkLabsHQ/btcpay-arkade)