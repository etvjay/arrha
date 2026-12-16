# AI tooling for CKB and Fiber development

Official page: <https://docs.nervos.org/docs/ai-agents/ai-resource> · Script-focused guide: <https://docs.nervos.org/docs/ai-agents/ai-assisted-script-development>

## 1. Machine-readable docs

| File | Use |
|---|---|
| <https://docs.nervos.org/llms.txt> | concise map with entry points and answer guardrails |
| <https://docs.nervos.org/llms-full.txt> | full docs corpus as clean Markdown for long-context/RAG |
| `reference/llms.txt`, `reference/llms-full.txt` | local copies downloaded 2026-12-14 |

Feed these to an agent before any CKB task instead of relying on model memory.

## 2. CKB AI MCP (alpha)

Community MCP server exposing docs, RPC tools, Cell queries, examples, and workflow prompts.

- Hosted endpoint: `https://mcp.ckbdev.com/ckbai`
- Repo: <https://github.com/sonami-tech/ckb-mcp>
- Claude Code: `claude mcp add --transport http ckb-ai https://mcp.ckbdev.com/ckbai`
- Codex: `codex mcp add ckb-ai --url https://mcp.ckbdev.com/ckbai`
- Local: `cargo run -- --ckb-rpc http://127.0.0.1:8114` (default port 3112) or `--docs-only`

Status is alpha: verify anything version-sensitive against docs/source.

## 3. Agent skill

CKB Dev Skills packages workflows for dApp integration, script development, cell/tx modeling, testing, debugging, deployment.

```bash
git clone -b dev.v0.1-2 https://github.com/joii2020/ckb-dev-skills.git
cd ckb-dev-skills && ./install.sh            # global
./install.sh --project                       # or project-local
```

## 4. Starter prompts (verbatim from official docs)

**Wallet transfer dApp**

> Help me build a minimal CKB wallet transfer dApp with a frontend UI. Use official CKB docs as the source of truth: llms.txt, llms-full.txt, CCC docs, CCC wallet docs. Include wallet connect, connected address, balance/cells, recipient input, amount input, send, status, error/loading states. Use CCC and React patterns; build by selecting cells, creating outputs, requesting signature, sending, tracking confirmation. Do not use an account-model design; model cells, inputs, outputs, witnesses.

**Write, test, deploy a script**

> Design a lock or type script, test it, choose a deployment path. Clarify lock vs type, target network, upgradeability, expected pass/fail transaction shape. Prefer Rust + `ckb-std`, maintained templates, `ckb-testtool`, OffCKB for local deploy. For testnet/mainnet verify RPC, network config, cell deps, Type ID strategy, artifacts. Include success and failure tests before declaring ready.

## 5. Agent rules to keep (also in `AGENTS.md`)

- Prefer official docs over memory; `llms.txt` first.
- Cell model: cells consumed and created; no account balances.
- Defaults: CCC for dApps, Rust + `ckb-std` for scripts, `ckb-script-templates` to scaffold, `ckb-testtool` for tests, `ckb-debugger` for debugging, OffCKB for local chain, Type ID for upgradeable scripts, Molecule for serialization, Fiber for channels.
- Never guess RPC schemas, SDK APIs, syscalls, deployed script hashes, or OffCKB/Fiber behavior. Verify.

## 6. Other useful AI-adjacent artifacts

- CKB docs repo (edit/read source): <https://github.com/nervosnetwork/docs-new>
- CKB RFCs (authoritative specs): <https://github.com/nervosnetwork/rfcs>
- Fiber repo includes `AGENTS.md` and `docs/` describing node internals and LSP: <https://github.com/nervosnetwork/fiber>
