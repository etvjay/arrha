# Ecosystem: standards, wallets, explorers, examples

## 1. Asset and token standards

| Asset | Analogy | Protocol | Docs |
|---|---|---|---|
| xUDT / sUDT | ERC-20 | extensible user-defined token; sUDT is the minimal core | <https://docs.nervos.org/docs/assets-token-standards/xudt> · RFC 0025 <https://github.com/nervosnetwork/rfcs/blob/master/rfcs/0025-simple-udt/0025-simple-udt.md> |
| Spore | ERC-721 / Ordinals | on-chain digital object (DOB) with intrinsic CKB value; melt to reclaim | <https://docs.nervos.org/docs/assets-token-standards/spore-protocol> · contract <https://github.com/sporeprotocol/spore-contract> |
| DOB/0, DOB/1 | metadata / SVG rendering | DNA + Pattern + Decoder | <https://docs.spore.pro/dob/Introduction> · <https://docs.spore.pro/dob/dob0-protocol> |
| RGB++ | Bitcoin-bound assets | isomorphic UTXO-to-Cell binding, client-side validation | <https://docs.nervos.org/docs/assets-token-standards/rgbpp> · <https://rgbpp.com/> · example <https://rgbpp.com/docs/examples/udt> |
| NervosDAO | staking/lock | deposit CKB, earn secondary issuance | CCC `dao` module, docs <https://docs.nervos.org/docs/ecosystem-scripts/nervos-dao> |

Overview table: <https://docs.nervos.org/docs/assets-token-standards/assets-overview>
Issuance guide: <https://docs.nervos.org/docs/dapp/create-token> · DOB guide: <https://docs.nervos.org/docs/dapp/create-dob>

### xUDT notes
- Issuance patterns: Single-Use Lock (burn-on-issue, no re-mint) and Type ID (controlled future minting). Both are demonstrated in the CCC app: <https://app.ckbccc.com/>.
- Extension fields allow regulatory hooks (freeze, whitelist) — xUDT is designed for that composability.
- CCC helpers: `@ckb-ccc/udt`. Spore helpers: `@ckb-ccc/spore`.

## 2. Wallets and connectors

| Wallet | Type | Integration |
|---|---|---|
| JoyID | passkey / WebAuthn, multi-chain (CKB, EVM, BTC, Nostr) | `@ckb-ccc/joy-id` |
| OKX, UniSat, MetaMask-style EVM | extension | `@ckb-ccc/ccc` aggregate, `@ckb-ccc/eip6963` |
| Nostr (NIP-07) | extension | `@ckb-ccc/nip07` |
| Portal Wallet | legacy | `@ckb-ccc/lumos-patches` |
| Neuron | official desktop | manual / node RPC |
| UTXO Global, imToken, SafePal, Ledger | various | listed at <https://docs.nervos.org/docs/integrate-wallets/intro-to-wallets> |

CCC connector docs: <https://docs.nervos.org/docs/integrate-wallets/ccc-wallet>
React quick start: `npm i @ckb-ccc/connector-react`, wrap app in `ccc.Provider`, use `useCcc()` and `useSigner()`.

## 3. Explorers, indexers, data

| Resource | URL |
|---|---|
| Official explorer | <https://explorer.nervos.org/> |
| Fiber dashboard | <https://dashboard.fiber.channel/> |
| Public RPC latency benchmarks | <https://openchainbench.com/benchmarks/ckb-rpc> |
| CKB node + built-in indexer | <https://github.com/nervosnetwork/ckb> (indexer since v0.105.0) |
| Mercury / xUDT indexer ecosystem | search "Mercury indexer CKB" for current state; verify before depending on it |

## 4. Example code and templates

| Resource | Contents |
|---|---|
| CCC examples | transfer, transfer-all, UDT, DAO, Spore create/transfer, backend signer: <https://docs.ckbccc.com/en/docs/code-examples> |
| CCC playground | run examples against a live chain: <https://live.ckbccc.com/> |
| CCC app | reference dApp with wallet connect: <https://app.ckbccc.com/> · repo <https://github.com/ckb-devrel/ccc> |
| DOB cookbook | DOB/0 recipes, colorful loot: <https://github.com/sporeprotocol/dob-cookbook> |
| ckb-script-templates | Rust script scaffold, tests, deploy scripts: <https://github.com/cryptape/ckb-script-templates> |
| Production scripts | sUDT, xUDT and other C reference implementations: <https://github.com/nervosnetwork/ckb-production-scripts> |
| CKB Cookbook | protocol and developer recipes: <https://cookbook.ckbdapps.com/> |
| Learn CKB in 45 minutes | <https://github.com/truthixify/learn-ckb-in-45-minutes> |
| 24-lesson CKB course | <https://website-sooty-chi-72.vercel.app/lessons> |
| Fiber hackathon docs | onboarding, resources, tutorials: <https://github.com/RetricSu/fiber-hackathon-docs> |

## 5. Learning paths

- **Concepts first:** How CKB Works → Cell model → Script → transaction anatomy. Then build a transfer dApp.
- **dApp builder:** OffCKB devnet → CCC transfer → wallet connector → xUDT or Spore integration → testnet deploy.
- **Script developer:** Rust quick start → `ckb-script-templates` → `ckb-testtool` unit tests → deploy with Type ID → debug with `ckb-debugger`.
- **Payments builder:** run `fnn` on testnet → basic transfer → open/close channel → `@ckb-ccc/fiber` in an app → hold invoice or L402 paywall.

## 6. Ecosystem map (current, verify before production)

- DeFi/stablecoins: stablecoin experiments on Fiber are testnet-only; cWBTC is the experiment token.
- Bitcoin alignment: RGB++ for issuance, CCH (cross-chain hub) for Lightning ↔ Fiber swaps.
- Gaming: Fiber micro-payments + Spore DOBs for assets.
- Infrastructure: public relays, LSPs, watchtowers, indexers, node installers and dashboards.
- Grants/support: CKB Community Fund DAO and CKB Devrel; Nervos Talk <https://talk.nervos.org/> for announcements.
