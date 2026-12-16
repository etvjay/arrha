# CKB core: concepts, networks, RPC, SDKs, scripts

## 1. Mental model and docs

| Topic | Link |
|---|---|
| How CKB works | <https://docs.nervos.org/docs/getting-started/how-ckb-works> |
| Quick start (5 min) | <https://docs.nervos.org/docs/getting-started/quick-start> |
| Cell model | <https://docs.nervos.org/docs/ckb-fundamentals/cell-model> |
| CKB-VM (RISC-V) | <https://docs.nervos.org/docs/ckb-fundamentals/ckb-vm> |
| Transaction structure | <https://docs.nervos.org/docs/tech-explanation/transaction> |
| Lock vs type script | <https://docs.nervos.org/docs/tech-explanation/lock-script> · <https://docs.nervos.org/docs/tech-explanation/type-script> |
| Cell deps | <https://docs.nervos.org/docs/tech-explanation/cell-deps> |
| Witness | <https://docs.nervos.org/docs/tech-explanation/witness> |
| Fee estimator | <https://docs.nervos.org/docs/tech-explanation/fee-estimator> |
| Molecule serialization | <https://docs.nervos.org/docs/serialization/serialization-molecule-in-ckb> |
| Glossary | <https://docs.nervos.org/docs/tech-explanation/glossary> |

Key differences from EVM: state is a set of cells; capacity (CKBytes) is both storage deposit and value; scripts are referenced by outpoint, not address; "contract calls" are cell consumption plus type-script validation.

## 2. Networks

| Network | Purpose | Address prefix | RPC |
|---|---|---|---|
| Mainnet | production value | `ckb` | `https://mainnet.ckb.dev/`, `https://mainnet.ckbapp.dev/` |
| Testnet | development with real PoW chain | `ckt` | `https://testnet.ckb.dev/`, `https://testnet.ckbapp.dev/` |
| Devnet | local, instant blocks | `ckt` | `http://127.0.0.1:8114` (OffCKB adds proxy on `:28114`) |

- Endpoint list and caveats: <https://docs.nervos.org/docs/reference/rpc>
- Community public nodes are not for production. Ankr's endpoint (`https://rpc.ankr.com/nervos_ckb/`) requires an API key.
- Since CKB v0.105.0 the indexer runs inside the node, so one URL serves node + indexer.
- HTTP only for RPC basics; subscriptions need TCP (`rpc.tcp_listen_address`) or WebSocket (`rpc.ws_listen_address`). Do not expose RPC to the internet.
- RPC protocol source: <https://github.com/nervosnetwork/ckb/blob/master/rpc/README.md>

## 3. Faucets and explorers

| Resource | URL |
|---|---|
| CKB testnet faucet ("Nervos Pudge") | <https://faucet.nervos.org/> |
| cWBTC testnet faucet (100 per request) | <https://faucet-cwbtc.ckb.dev/> |
| Official explorer | <https://explorer.nervos.org/> |

## 4. SDKs

| Language | Package / repo | Notes |
|---|---|---|
| TypeScript (recommended) | `@ckb-ccc/core`, `@ckb-ccc/shell` | CCC. Docs <https://docs.ckbccc.com/> |
| React wallet UI | `@ckb-ccc/connector-react`, `@ckb-ccc/connector` | Prebuilt hooks / web component |
| TypeScript (legacy) | `ckb-sdk-js` <https://github.com/ckb-js/ckb-sdk-js> | Old but maintained |
| TypeScript (legacy) | Lumos <https://github.com/ckb-js/lumos> | Migrate via `@ckb-ccc/lumos-patches` |
| Rust | `ckb-sdk-rust` <https://github.com/nervosnetwork/ckb-sdk-rust> | RPC, tx assembly, signing |
| Go | `ckb-sdk-go` <https://github.com/nervosnetwork/ckb-sdk-go> | |
| Java | `ckb-sdk-java` <https://github.com/nervosnetwork/ckb-sdk-java> | |

CCC package map: `@ckb-ccc/core` (primitives, tx, signers), `shell` (Node + browser aggregate), `ccc` (all wallet integrations), `connector` / `connector-react` (UI), `spore` (DOB), `udt` (sUDT/xUDT), `ssri` (script method calls), `joy-id`, `eip6963`, `nip07`, `lumos-patches`.
Playground: <https://live.ckbccc.com/> · Demo app: <https://app.ckbccc.com/>

## 5. On-chain script toolchain

| Tool | Link |
|---|---|
| `ckb-std` (Rust std for CKB-VM) | <https://github.com/nervosnetwork/ckb-std> |
| Script templates (scaffold) | <https://github.com/cryptape/ckb-script-templates> |
| `ckb-testtool` (unit tests) | <https://docs.rs/ckb-testtool/latest/ckb_testtool> |
| `ckb-debugger` (VM debug, GDB) | <https://github.com/nervosnetwork/ckb-standalone-debugger> |
| `ckb-cli` (keys, wallet, deploy, DAO) | <https://github.com/nervosnetwork/ckb-cli> |
| C stdlib | <https://github.com/nervosnetwork/ckb-c-stdlib> |
| C example scripts (sUDT, xUDT) | <https://github.com/nervosnetwork/ckb-production-scripts> |
| JS VM (QuickJS) | <https://github.com/nervosnetwork/ckb-js-vm> · `@ckb-js-std/bindings`, `@ckb-js-std/core` |
| Lua VM | <https://github.com/nervosnetwork/ckb-lua-vm> |

Languages: Rust recommended for production; C for low-level/legacy; JS and Lua interpreted inside deployed VM scripts (higher cycle cost). Any language works if it compiles to RISC-V or has a VM.

### Deployment
- Scripts are deployed as data in a cell; upgrading means pointing a type script reference at new code.
- **Type ID** gives a stable identity across code upgrades: <https://docs.nervos.org/docs/sdk-and-devtool/offckb#deploy-a-ckb-smart-contract>
- OffCKB handles local deploy (`offckb deploy`); for testnet/mainnet verify RPC, network config, cell deps and deployment artifacts first.

### Testing
- Guide: <https://docs.nervos.org/docs/script/script-testing-guide>
- Write both pass and fail cases (wrong witness, missing cell dep, capacity overflow).

## 6. dApp tutorials

| Tutorial | Link |
|---|---|
| Transfer CKB | <https://docs.nervos.org/docs/dapp/transfer-ckb> |
| Store data on a cell | <https://docs.nervos.org/docs/dapp/store-data-on-cell> |
| Create a fungible token (xUDT) | <https://docs.nervos.org/docs/dapp/create-token> |
| Create a DOB (Spore) | <https://docs.nervos.org/docs/dapp/create-dob> |
| Build a simple lock | <https://docs.nervos.org/docs/dapp/simple-lock> |
| Wallet connector (CCC) | <https://docs.nervos.org/docs/integrate-wallets/ccc-wallet> |
| Sign a transaction | <https://docs.nervos.org/docs/how-tos/how-to-sign-a-tx> |
| Query tx state | <https://docs.nervos.org/docs/how-tos/how-to-query-tx-state> |
| CCC code examples | <https://docs.ckbccc.com/en/docs/code-examples> |
| CKB Cookbook | <https://cookbook.ckbdapps.com/> |

## 7. Node operation

- Overview <https://docs.nervos.org/docs/node/node-overview> · install <https://docs.nervos.org/docs/node/install-ckb>
- Devnet with OffCKB <https://docs.nervos.org/docs/node/run-devnet-node#quick-start-with-offckb>
- Custom devnet (`Dummy-Worker` for fixed block intervals, `Eaglesong-Worker` for real PoW) <https://docs.nervos.org/docs/node/run-devnet-node#custom-devnet-setup>
- Devnet from existing mainnet/testnet data <https://docs.nervos.org/docs/node/devnet-from-existing-data>
