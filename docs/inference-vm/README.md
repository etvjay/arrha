# Inference VM: background design notes

These notes describe a toolkit that would extract Arrha's capsule format, verifier client and compiler
into a reusable package, with an x402 per-call adapter. **None of it is built.** The product in this
repository is Arrha, the settlement compiler: see the [README](../../README.md) and
[docs/SUBMISSION.md](../SUBMISSION.md).

| File | What it is |
|---|---|
| [DESIGN.md](DESIGN.md) | Toolkit design: roles, trust model, capsule frame v3, modules, security, and the dispute path and retention ledger that Arrha implements |
| [API.md](API.md) | The TypeScript surface the toolkit would expose (design target) |
| [ECONOMICS.md](ECONOMICS.md) | Cost to serve and pricing hypotheses. The numbers are planning figures, not quotes |

Some measurements in these notes come from the earlier devnet build, so they can differ from the testnet
figures in the README.
