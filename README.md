# Settlement compiler, on CKB and Fiber

**The product:** one page where two parties turn an agreement in plain words into
a term sheet they both sign, commit the money to a Fiber hold, check the invoice
against the signed sheet, and release the money only when the check passes. Every
receipt states what it does not prove.

**Status:** running on the public **CKB testnet**, at
<https://julian-pool-hitachi-smith.trycloudflare.com/settle>. The verifier is a
deployed RISC-V script, not an emulation: code cell
[`0xcc5b6bf3…29e5a`](https://pudge.explorer.nervos.org/transaction/0xcc5b6bf3a596e48f9c0516846037a8458b341fd476f7c690b2ef7451c8e29e5a)
(128,117 CKB, referenced with `data2`), and each settlement anchors two typed
cells that anyone can re-read from a public RPC.

- The one-page brief: <https://julian-pool-hitachi-smith.trycloudflare.com/brief> — the
  case, the mechanism diagram, the recorded run (playable there), the testnet
  evidence, and the limits, for a reader who wants the argument before the buttons.
- Hosted page: <https://julian-pool-hitachi-smith.trycloudflare.com/settle> (a Cloudflare
  quick tunnel in front of this machine, so the hostname moves if the tunnel restarts;
  `cloudflared tunnel --url http://127.0.0.1:8801` recreates it). One button on it
  runs the whole flow — compile, both signatures, the hold, the anchor, a refused
  invoice, the matching one, the release, the verified receipt — and prints what each
  step produced. Measured 35.5 s, 39.1 s and 43.6 s on an idle machine, 50 s and 63 s
  when two runs share the chain, and about a minute per run on testnet because the
  confirmations are real.
- Two devices, two parties: each unsigned role in the sign step carries a link
  (`/settle?sign=supplier#s=<session>`). Opening it on another device makes a key
  there, signs the same digest there, and posts only that signature back; the page
  refuses one key signing as both parties. `node cli/sign-drive.mjs <base>` proves it
  in a clean browser profile.
- The case in the demo: a California direct contractor releasing retention inside the
  ten days Civ. Code § 8814 gives it, where B&P Code § 7108.5 puts 2% a month on what
  it withholds without a good faith dispute.
- Read `docs/settlement-problem.md` for why this case, `docs/settlement-compiler.md`
  for the engine, `docs/evidence/settlement-run.txt` for a full devnet transcript.
- Run it: `cd app && npm install && npm run vendor && npm test`. For the chain the app
  talks to, set `CKB_NETWORK=testnet` or leave it on `devnet`; `app/lib/network.mjs`
  holds the only differences (RPC, verifier cell, Fiber ports, currency code `Fibt`
  against `Fibd`). The testnet Fiber nodes come up with
  `scripts/testnet-nodes.sh init && scripts/testnet-nodes.sh start`, and the verifier
  deploys with `node scripts/deploy-verifier.mjs testnet <binary>`. The page needs
  `PORT` (default 8801) and the model variables `MODEL_PROVIDER`, `MODEL_BASE_URL`,
  `MODEL_ID`, `MODEL_API_KEY`.

Two things this cost, kept here because they will cost the next person the same:
build the contract through `contracts/capsule-verify/Makefile` (the `+zba,+zbb,+zbc,+zbs`
target features are not optional; without them the VM rejects the binary), and
reference the code cell with `data2` — pointing at the same cell with `data` made
CKB testnet reject the anchor with `VM Internal Error: MemWriteOnExecutablePage`.

---

# Nervos CKB + Fiber — Build Resource Pack

Compiled 2026-12-14 from official sources (`docs.nervos.org`, `fiber.world`, `github.com/nervosnetwork`).
Version-sensitive items are flagged. Re-check release tags before pinning dependencies.

## What is here

| File | Contents |
|---|---|
| `resources/01-ckb-core.md` | CKB concepts, networks, RPC, faucets, SDKs, script toolchain, deployment |
| `resources/02-fiber.md` | Fiber node, SDKs, testnet relays, tutorials, demos, Hosted LSP |
| `resources/03-ecosystem-standards.md` | xUDT, Spore/DOB, RGB++, wallets, explorers, indexers, examples |
| `resources/04-hackathon.md` | "Show Me the Use Case" hackathon brief, rules, deliverables, deadlines |
| `resources/05-ai-tooling.md` | LLM doc files, CKB AI MCP, agent skills, starter prompts |
| `resources/06-installed.md` | What is installed here, versions, paths, service endpoints |
| `resources/07-fiber-channel-demo.md` | Two devnet channels, balances, settled payments |
| `ideas/inference-vm.md` | Architecture assessment for the attested LLM capsule idea |
| `ideas/product-slices.md` | Ten product slices that reuse the capsule primitive, and what each needs |
| `docs/inference-vm/DESIGN.md` | Toolkit design: roles, trust model, frame v2, modules, security, roadmap |
| `docs/inference-vm/API.md` | TypeScript API contract for provider, consumer, verify and Fiber surfaces |
| `docs/inference-vm/ECONOMICS.md` | Cost to serve, pricing models, why partners would not fork it, GTM |
| `docs/inference-vm/SUBMISSION.md` | Product-first hackathon outline, deliverables, demo storyboard, mock disclosure |
| `docs/inference-vm/HANDOFF.md` | Build handoff: current state, acceptance criteria, pitfalls, commands |
| `demo/` | Working capsule demo: hold invoice → signed capsule → CKB anchor → verify → settle (no UI) |
| `reference/` | `llms.txt` and `llms-full.txt` from the official docs (offline corpus) |
| `sandbox/` | Node project with CCC, Fiber, Spore, UDT SDKs (smoke-tested) |
| `script-starter/` | Rust CKB script workspace: `capsule-verify` (v2 capsule type script, 7 tests green) plus `hello-world` |
| `AGENTS.md` | Agent rules for working in this repo, condensed from the official AI guidance |

## Environment readiness (checked 2026-12-14)

| Tool | Present | Version | Needed for |
|---|---|---|---|
| Node.js | yes | v24.19.0 | OffCKB CLI, CCC, `@ckb-ccc/fiber`, fiber-js (docs require >= 20) |
| npm | yes | 11.16.0 | package installs |
| Rust / Cargo | yes | 1.100.1 | CKB scripts (`ckb-std`), `fnn`, `ckb-cli` from source |
| Docker | yes | 29.7.2 | Fiber node image, 3-node local demo |
| git | yes | 2.55.0 | cloning templates |
| Python | yes | 3.14.8 | tooling scripts |
| `offckb` | yes | 0.5.1 | devnet, accounts, deploy, debug |
| `ckb-cli` | yes | 2.0.0 | keys, wallet, FNN key handling |
| `ckb-debugger` | yes | 1.1.2 | VM-level script debugging |
| `fnn` / `fnn-cli` | yes | 0.10.1 | Fiber node in `/root/.fiber` |
| rustup toolchain | yes | rustc 1.100.1 | script builds |
| RISC-V target | yes | `riscv64imac-unknown-none-elf` | CKB-VM binaries |
| `cargo-generate` | yes | 0.26.1 | script scaffolding |
| `clang` / `make` | yes | 22.1.8 / 4.4.1 | template build chain |

The machine has 2 CPUs / 15 GB RAM. Rust builds of the CKB node or FNN from source are slow here; prefer release binaries and Docker.

## Fastest path to something running

```bash
# 1. Local CKB devnet + prefunded accounts + proxy RPC
npm install -g @offckb/cli
offckb node                     # RPC http://127.0.0.1:8114, proxy http://127.0.0.1:28114

# 2. Scaffold a dApp that talks to it
npx create-ccc-app@latest          # CCC dApp template with wallet connection
# or, for a script project with a contract:
offckb create <project-name> -c <contract-name>

# 3. Testnet funds for scripts and Fiber channels
#    https://faucet.nervos.org            (CKB)
#    https://faucet-cwbtc.ckb.dev         (cWBTC UDT, 100 per request)

# 4. Fiber node on testnet (no public IP needed; outbound to public relays)
curl -sSfL https://raw.githubusercontent.com/nervosnetwork/fiber/v0.10.1/tools/install/install.sh \
  | INSTALL_REF=v0.10.1 FNN_VERSION=0.10.1 bash
~/.fiber/tools/install/install.sh ~/.fiber testnet
```

## Decision map

- **dApp (frontend/backend, wallets, tokens):** CCC (`@ckb-ccc/core`, `@ckb-ccc/connector-react`) + OffCKB devnet + xUDT/Spore SDKs.
- **On-chain script (lock/type):** Rust + `ckb-std`, `ckb-script-templates`, `ckb-testtool`, `ckb-debugger`; deploy with Type ID.
- **High-frequency / micro-payments or swaps:** Fiber. Server-side product → native `fnn` + `@ckb-ccc/fiber`. Browser product → `@nervosnetwork/fiber-js` (WASM). Wallet without running a node → Hosted LSP (v0.11.0-rc1+, devnet/testnet only).
- **Bitcoin-aligned assets:** RGB++ (isomorphic UTXO binding between Bitcoin and CKB cells).

## Sources of truth

- CKB docs: <https://docs.nervos.org/> · machine map <https://docs.nervos.org/llms.txt> · full corpus <https://docs.nervos.org/llms-full.txt>
- Fiber docs: <https://www.fiber.world/docs>
- CKB RFCs: <https://github.com/nervosnetwork/rfcs>
- CKB node: <https://github.com/nervosnetwork/ckb>
