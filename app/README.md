# Arrha — the app

The engine and the page. This is where terms are compiled, signed, anchored, checked and paid; the
product story, the deployed addresses and every measured number live in the [repository README](../README.md).

No framework, no build step: `server.mjs` serves `public/` and answers `/api/settle/*`, and
`lib/` holds the mechanism.

## What the app does

| Route | What it is for |
|---|---|
| `GET /brief` | the case, the diagram, the recorded run and the limits, for a reader who wants the argument before the buttons |
| `GET /settle` | the product: one button runs the whole flow, and each stage prints what it produced |
| `GET /settlement-demo.mp4` | the recorded run, range-streamed so it plays in place |
| `POST /api/settle/sessions` | compile a negotiation into a term sheet, questions, or a refusal |
| `POST /api/settle/sessions/:id/fund` | open the hold invoice at the supplier's node and pay it |
| `POST /api/settle/sessions/:id/anchor` | anchor the ratified sheet |
| `POST /api/settle/sessions/:id/check` | read the invoice against the sheet; anchor the verdict or refuse |
| `POST /api/settle/sessions/:id/settle` | the gate, the Fiber release, and the ledger draw |
| `POST /api/settle/sessions/:id/dispute` | the 150% cap, the refund leg, and the anchored notice |
| `GET /api/settle/sessions/:id/receipt` | the receipt, with `verifyReceipt()` re-reading the chain |
| `GET /api/health` | chain tip, the three Fiber nodes, the live model, the demo rate |

[docs/settle-api.md](../docs/settle-api.md) has every route with curl, the refusal codes and the
rate limits.

## Which chain

`lib/network.mjs` is the only place the chain is decided: RPC, verifier cell, hash type, Fiber ports,
currency (`Fibt` on testnet, `Fibd` on devnet) and the provider key path.

```bash
CKB_NETWORK=testnet node server.mjs   # public CKB testnet
node server.mjs                       # local devnet (the default)
```

Every stored session records the network it ran on, so a reader can tell a devnet run from a testnet
run without guessing from its outpoints.

## Run it

```bash
npm install
npm run vendor        # the audited secp256k1 and blake2b primitives, vendored
npm test              # 92 tests
node server.mjs       # http://127.0.0.1:8801
```

A real run needs the chain and the Fiber nodes:

```bash
offckb node                                             # devnet RPC at 127.0.0.1:8114
scripts/testnet-nodes.sh init && scripts/testnet-nodes.sh start   # testnet: 22714 payer, 22715 payee, 22716 supplier
```

and a funded provider key at `run/testnet/provider.key` (testnet) or `demo/provider.key` (devnet):
each settlement locks about 6,201 CKB permanently in its two records.

## Configuration

| Variable | Default | Meaning |
|---|---|---|
| `PORT` | `8801` | HTTP port |
| `CKB_NETWORK` | `devnet` | `devnet` or `testnet` |
| `CKB_RPC_URL` | from `network.mjs` | override the RPC |
| `CAPSULE_CODE_HASH` / `CAPSULE_CODE_TX` / `CAPSULE_HASH_TYPE` | deployed values | point at another verifier deployment |
| `PROVIDER_KEY_PATH` | `run/testnet/provider.key` on testnet | the key that signs anchors |
| `FIBER_PAYER_RPC` / `FIBER_PAYEE_RPC` / `FIBER_SUPPLIER_RPC` | from `network.mjs` | the three Fiber nodes |
| `FIBER_CURRENCY` | from `network.mjs` | `Fibt` or `Fibd` |
| `MODEL_PROVIDER` | `openai` when a key is set, else `stub` | `openai` (any OpenAI-compatible endpoint) or `stub` |
| `MODEL_BASE_URL` | Nebius Token Factory | endpoint base URL |
| `MODEL_ID` / `MODEL_REVISION` | `zai-org/GLM-5.3-Flash` | recorded inside the signed record |
| `MODEL_API_KEY` | unset | without it the app runs the stub reader and says so on the receipt |
| `SETTLEMENT_DIR` / `SETTLEMENT_KEY_DIR` | `data/settlement` / `data/keys` | where sessions and demo keys are kept |
| `INVOICE_EXPIRY_SECONDS` | 1800 | how long a hold may sit unpaid |
| `PRICE_SHANNONS` / `PRICE_USD` | 1 CKB / $0.25 | the stand-alone ask endpoint's price, not the settlement amount |

## The flow, in the order the code runs it

1. **compile** — `lib/compiler.mjs` makes one JSON-mode model call and validates the result against
   `settlement-terms/1` (`lib/terms.mjs`). Ambiguity returns questions; a contradiction refuses.
2. **ratify** — `lib/ratify.mjs` verifies both parties' secp256k1 signatures over the canonical digest.
3. **anchor** — `lib/sheet.mjs` builds a v3 capsule with `verdict_code = terms_found`, the provider
   signs, `lib/chain.mjs` anchors it and reads it back.
4. **fund** — `lib/supplier.mjs` opens a hold invoice on the *supplier's* node and pays it from the payer.
5. **check** — `lib/check.mjs` reads the invoice, applies the transition rule, and anchors a capsule
   that names the sheet digest, or refuses with a named code.
6. **settle** — `settlementGate()` runs nine conditions; only then does `settleHold()` release.
7. **ledger** — `lib/ledger-tx.mjs` moves the retention cell first as a dry run, then for real, so a
   settlement cannot release money without a ledger transition.
8. **dispute** — `lib/dispute.mjs` refuses to clamp: a withholding above 150% of the disputed amount
   is an error, not a rounded-up cap.

`lib/receipt.mjs` assembles all of it and re-reads both outpoints, so an edited receipt stops verifying.

## Where things live

| File | What it holds |
|---|---|
| `lib/terms.mjs` | the term schema, canonical hashing, the plain-language render, and `humanOnlyClauses()` |
| `lib/compiler.mjs`, `lib/model.mjs` | the model call, its validation and the labelled stub fallback |
| `lib/sheet.mjs`, `lib/check.mjs` | the two capsule kinds, their transition rules and their verifiers |
| `lib/chain.mjs` | the client, anchoring, read-back, and a dry run that rejects a tampered frame |
| `lib/fiber.mjs`, `lib/supplier.mjs` | the Fiber surfaces, the hold, the gate, the refund leg |
| `lib/dispute.mjs` | the statute arithmetic, the notice capsule, its verifier |
| `lib/ledger.mjs`, `lib/ledger-tx.mjs` | the retention ledger record, its rules mirrored client-side, and the transactions that move it |
| `cli/verify-evidence.mjs` | re-reads every claim in the README from the public RPC, no keys required |
| `cli/full-run.mjs`, `cli/sign-drive.mjs`, `cli/ledger-open.mjs` | a full settlement from the CLI, the two-device proof, and a ledger open |

## Notes for the next person

- **Reference the code cell with `data2`, never `data`.** The same cell with `data` makes testnet
  reject every anchor with `VM Internal Error: MemWriteOnExecutablePage`.
- **Build contracts through the Makefile.** Without `-C target-feature=+zba,+zbb,+zbc,+zbs` the VM
  rejects the binary, and an unstripped 20 MB binary fails with no attributable error code.
- **Call `completeFeeBy(signer)`.** Hand-subtracting the fee is what got a ledger draw rejected as an
  overflow, and skipping it makes the node reject the fee rate.
- **A draw must reference the check capsule as a cell dep**, or the ledger script refuses with error 17.
- **Restarting takes about 30 seconds** under `scripts/keep-alive.mjs`; the page serves code from disk,
  so a change to `lib/` needs a restart but a change to `public/` does not.
- **The hostname is a quick tunnel** and moves if the tunnel restarts; a named tunnel needs a domain.
