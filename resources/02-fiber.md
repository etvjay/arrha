# Fiber Network: payment channels on CKB

Fiber is a peer-to-peer, multi-asset payment and swap network settled on CKB, Lightning-like but with UDT/stablecoin support and HTLC-secured conditional payments. Channels lock assets on-chain; routine transfers happen off-chain; L1 is used to open, close, and dispute.

Docs: <https://www.fiber.world/docs> · Repo: <https://github.com/nervosnetwork/fiber> · Showcase: <https://www.fiber.world/showcase>

## 1. Version map (read before pinning)

| Version | Status | What it adds |
|---|---|---|
| v0.10.1 | stable, use for hackathon builds | native node, `fiber-js` WASM node, Docker image |
| v0.11.0-rc1 / rc2 | release candidate | **Hosted LSP** (wallets without a node), `fiber-lsp-sdk`; RPC/LSP types may change between RCs; devnet/testnet only |

Mainnet exists but requires your own trusted CKB RPC. Start on testnet.

## 2. Architecture / runtimes

| Component | Role | When to use |
|---|---|---|
| `fnn` (`crates/fiber-bin`) | full native Rust node, HTTP RPC `127.0.0.1:8227`, P2P `8228` | server-side products, routing, liquidity, CCH cross-chain |
| `fnn-cli` | official CLI + REPL for peers/channels/payments | operations, debugging |
| `fiber-js` (`@nervosnetwork/fiber-js`, `crates/fiber-wasm`) | browser WASM node in a Web Worker, IndexedDB storage | browser wallet, web game, zero-install demo |
| `fiber-ffi` (<https://github.com/joii2020/fiber-ffi>) | C ABI for Android/iOS/C++ hosts | native mobile, exploratory, not official |
| Hosted LSP | wallet signs locally, LSP holds channel capacity | wallet UX without running a node (v0.11 rc, not mainnet) |

Toolchain overview with the full ecosystem diagram: <https://www.fiber.world/docs/build/toolchain>

## 3. Setup paths

### Native node, testnet (no public IP required)
```bash
curl -sSfL https://raw.githubusercontent.com/nervosnetwork/fiber/v0.10.1/tools/install/install.sh \
  | INSTALL_REF=v0.10.1 FNN_VERSION=0.10.1 bash   # bootstrap into ~/.fiber
~/.fiber/tools/install/install.sh ~/.fiber testnet # guided: key + start-node.sh
```
Manual path: download release archive → copy `fnn`, `fnn-cli`, `config/testnet/config.yml` → `ckb-cli account new`, save 64-hex key (no `0x`) to `ckb/key` → start with `FIBER_SECRET_KEY_PASSWORD=... RUST_LOG=info ./fnn -c config.yml -d .`

### Docker
```bash
mkdir -p ./fiber-node/ckb   # put CKB private key here first
docker run --rm -it -e FIBER_SECRET_KEY_PASSWORD='...' \
  -v "$(pwd)/fiber-node:/fiber" -p 8228:8228 nervos/fiber:<tag>
```
Image includes `fnn-cli`. RPC binds `127.0.0.1:8227` inside the container by default; edit `rpc.listening_addr` before publishing it.
Docker mainnet template: `FIBER_CONFIG_TEMPLATE=/usr/local/share/fiber/config/mainnet/config.yml`.

### Mainnet
Requires `NETWORK=mainnet` and an explicit `CKB_RPC_URL`; the installer validates network match. Public CKB RPCs are not accepted automatically. Separate install directory per network.

Guides: <https://www.fiber.world/docs/quick-start/run-a-node> · <https://www.fiber.world/docs/quick-start/run-a-node/rust> · <https://www.fiber.world/docs/quick-start/run-a-node/docker> · <https://www.fiber.world/docs/quick-start/run-a-node/fiberjs>

## 4. SDKs

| Package | Scope | Link |
|---|---|---|
| `@ckb-ccc/fiber` | official TS/JS client over node JSON-RPC; channels, invoices, payments, peers | <https://www.fiber.world/docs/build/sdk/js> |
| `@nervosnetwork/fiber-js` | run a WASM node in the browser | <https://www.fiber.world/docs/build/sdk/wasm-node> |
| `fiber-lsp-sdk` (Rust) | native wallet signer for Hosted LSP, v0.11.0-rc1 | `crates/fiber-lsp-sdk` @ v0.11.0-rc1 |
| `fiber-lsp-sdk` (TS, community) | browser/Node wallet via Hosted LSP, Node 24+ | <https://github.com/joii2020/fiber-lsp-sdk-ts> |
| `@fiber-pay/sdk`, `@fiber-pay/react`, `@fiber-pay/cli` | community typed RPC client, passkey/browser layer, React hooks | <https://github.com/RetricSu/fiber-pay> |
| `fiber-checkout` | community reusable React checkout flow | <https://www.fiber.world/docs/build/community-sdk/fiber-checkout> |

Core SDK shape:
```ts
import { FiberSDK } from "@ckb-ccc/fiber";
const sdk = new FiberSDK({ endpoint: "http://127.0.0.1:8227" });
await sdk.getNodeInfo();
await sdk.openChannel({...});     // one side opens
await sdk.acceptChannel({...});   // other side accepts
await sdk.newInvoice({...});      // receive side
await sdk.sendPayment({...});     // pay side
await sdk.shutdownChannel({...}); // cooperative close
```
Every interaction is two-party. Preimage settlement is automatic for normal invoices; create a hold invoice with only `paymentHash` and call `settleInvoice({ paymentHash, paymentPreimage })` to settle manually.

## 5. Testnet resources

| Item | Value |
|---|---|
| Relay "bottle" pubkey | `02b6d4e3ab86a2ca2fad6fae0ecb2e1e559e0b911939872a90abdda6d20302be71` |
| Addr (native / WSS) | `/dns4/bottle.fiber.channel/tcp/8119/p2p/QmXen3eUHhywmutEzydCsW4hXBoeVmdET2FJvMX69XJ1Eo` · WSS on tcp/443 |
| Relay "bracer" pubkey | `0291a6576bd5a94bd74b27080a48340875338fff9f6d6361fe6b8db8d0d1912fcc` |
| Addr | `/dns4/bracer.fiber.channel/tcp/8119/p2p/QmbKyzq9qUmymW2Gi8Zq7kKVpPiNA1XUJ6uMvsUC4F3p89` |
| Minimum channel funding | 500 CKB or 10 cWBTC (499 request leaves 399 spendable after 100 CKB V2 reserve) |
| Per-side V2 reserve | 100 CKB (99 commitment cell + 1 shutdown fee) |
| Faucets | <https://faucet.nervos.org/> · <https://faucet-cwbtc.ckb.dev/> |
| Dashboard | <https://dashboard.fiber.channel/> |
| Desktop node UI | Fiber Studio <https://github.com/chukwuma619/fiber-studio> (hosted demo was returning 503 on 2026-12-14) |

Guide: <https://www.fiber.world/docs/quick-start/network-resources> · Connect peers: <https://www.fiber.world/docs/operate/connect-nodes>

## 6. Tutorials (interactive, browser nodes)

<https://www.fiber.world/docs/build/interactive-tutorials> — ranked by difficulty:
1. Connect with a WASM node (10 min)
2. Open a channel and send a payment (15 min, keysend)
3. Unidirectional private channel (20 min)
4. Cooperative close and on-chain recovery (20 min)
5. Multi-hop invoice payment (25 min)
6. Hold invoice conditional payment (20 min)
7. Pay for a verified result (25 min)
8. Unlock encrypted data with a payment preimage + AES-GCM (30 min)
9. Pay with cWBTC over Fiber (25 min)

Quick starts:
- Basic transfer: <https://www.fiber.world/docs/quick-start/basic-transfer>
- Stablecoins: <https://www.fiber.world/docs/quick-start/transfer-stablecoin>
- Multi-hop: <https://www.fiber.world/docs/quick-start/multi-hop-transfer>

## 7. Protocol reference

| Topic | Link |
|---|---|
| How it works | <https://www.fiber.world/docs/how-it-works> |
| Light paper | <https://www.fiber.world/docs/res/light-paper> |
| Architecture & modules | <https://www.fiber.world/docs/res/high-level> |
| Payment channel basics | <https://www.fiber.world/docs/res/payment-channel> |
| P2P message protocol | <https://www.fiber.world/docs/res/p2p-message> |
| Gossip protocol | <https://www.fiber.world/docs/res/gossip-protocol> |
| Cross-chain HTLC | <https://www.fiber.world/docs/res/cross-chain-htlc> |
| Glossary | <https://www.fiber.world/docs/res/glossary> |
| Cheat sheet | <https://www.fiber.world/docs/res/cheat-code> |
| RPC reference | <https://www.fiber.world/docs/api-reference> |
| On-chain scripts repo | <https://github.com/nervosnetwork/fiber-scripts> |
| WSS setup for browser nodes | <https://github.com/nervosnetwork/fiber/blob/develop/docs/fiber-node-wss.md> |

## 8. Demos and starter templates

| Demo | Stack | Shows |
|---|---|---|
| `fiber-game` | Rust/Axum + JS | rock-paper-scissors, adaptor signatures, hold invoices |
| `fiber-escrow` | Rust/Axum + JS | escrow with hold invoices |
| `fiber-l402` | Express + Astro + React | L402 paywall using `@fiber-pay/sdk` |
| `fiber-audio-player` | React + TS | micro-payment audio streaming |
| `fiber-charge-sim` | browser | per-usage charging simulation |
| `fiber-browser-extension-demo` | extension | payments from a browser extension |
| `fiber-android-demo` | Android | native mobile integration |
| 3-node local demo | docker-compose | smallest visible Fiber network + frontend |

Repo root: <https://github.com/quake/fiber-demo>, <https://github.com/RetricSu/fiber-l402>, <https://github.com/HappySonnyDev/fiber-demo-startup>
Curated list (maintained by Fiber DevRel): <https://github.com/RetricSu/fiber-hackathon-docs/blob/master/resources.md>

## 9. Operational notes

- `FIBER_SECRET_KEY_PASSWORD` encrypts `ckb/key` on first start and is required on every restart. Back up install dir and password separately.
- Storage version checks are enforced; a newer binary refuses an older store and vice versa.
- Browser builds need WASM, Web Workers, IndexedDB, and COOP/COEP headers; WASM bundle size is the usual UX cost.
- Public node operators need a stable IP, trusted CKB RPC, channel liquidity, optional TLS proxy for WSS.
