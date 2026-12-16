# Agent instructions for this repo

Condensed from the official CKB AI guidance (<https://docs.nervos.org/docs/ai-agents/ai-resource>).

## Ground rules

- Prefer official docs over model memory. Start from `https://docs.nervos.org/llms.txt`, `reference/llms-full.txt`, and `https://www.fiber.world/docs`.
- CKB is a **Cell model**, not an account model. Transactions consume live cells and create new cells; state changes happen by cell replacement. Lock scripts control spending, type scripts validate rules, both run in CKB-VM.
- A deployed script has no contract address. It lives in a cell and is referenced by an OutPoint through `CellDep`.
- Do not guess version-sensitive behavior: RPC schemas, SDK APIs, syscalls, deployed script code hashes, OffCKB behavior, Fiber RPC types. Verify against docs, source tags, or release notes first.

## Tool selection defaults

| Task | Default |
|---|---|
| dApp integration | CCC (`@ckb-ccc/shell` for TS, `@ckb-ccc/connector-react` for React) |
| On-chain script | Rust + `ckb-std`, scaffold from `ckb-script-templates` |
| Script unit tests | `ckb-testtool`; reproduce failures with `ckb-debugger` |
| Local devnet | OffCKB (`offckb node`) |
| Script deployment | Type ID when upgradeability matters; plain data deploy only for immutable code |
| Serialization | Molecule |
| Payments / channels | Fiber (`fnn`), SDK `@ckb-ccc/fiber` |

C with `ckb-c-stdlib` only for low-level work; JS with `ckb-js-vm` only when the target network supports it.

## Working here

- Keep the distinction: dApp work (off-chain, SDK + RPC + wallets) vs script work (CKB-VM program) vs node/RPC work.
- Devnet chain data, prefunded keys and the RPC proxy (`http://127.0.0.1:28114`) come from `offckb node`; the proxy records failed transactions for debugging.
- Testnet address prefix is `ckt`, mainnet `ckb`.
- Never commit keys, `ckb/key`, `FIBER_SECRET_KEY_PASSWORD`, or faucet-funded mainnet wallets. Back up `FIBER_SECRET_KEY_PASSWORD` separately; the encrypted key cannot be recovered without it.
- For script changes include both pass and fail tests before calling the script ready.
