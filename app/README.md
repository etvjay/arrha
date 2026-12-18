# ClauseProof — pay per verified answer

The reference product for the Inference VM build. A small business pastes a payment clause and an
invoice, asks one question, and gets a reading with a receipt anchored on CKB devnet. The answer is
paid through a Fiber hold invoice, and the payment is released only after the receipt verifies.

One page, one question, one price, one receipt. No wallet UI, no cell vocabulary in the user path.

## What runs where

```
browser (public/) ──► server.mjs ──► Fiber payee node :21715   hold invoice, settle
                          │  └──────► Fiber payer node :21714   sends the payment
                          ├─────────► CKB devnet :8114          anchors the receipt, reads it back
                          └─────────► lib/capsule3.mjs          canonical JSON, frame v3, claim checks
```

- `server.mjs` — HTTP server, session state, verification gate, tamper dry run.
- `provider.mjs` — answer → sign → anchor → read back → verify.
- `lib/chain.mjs` — devnet client, typed anchoring, funding-cell filtering, script dry run.
- `lib/fiber.mjs` — `fnn-cli` bridge for hold invoices, payments and settlement.
- `lib/model.mjs` — stub and model readers, with the engine recorded in the receipt.
- `lib/capsule.mjs` — re-exports the proven v2 primitives from `demo/capsule-lib.mjs`.
- `lib/capsule3.mjs` — frame v3: claim fields, signing, and the claim rules the script enforces.

The deployed verifier is the `capsule-verify` type script, version 3:
code hash `0xd22c08a0ae45a94f3842c18c4f73ac9147274e3d447f0d0f8cda42c4f1732fd7`, `data2`,
code cell `0xadc9d6862445b0f35a2f753b80b62b58ba48bbaca03939bc5917e3acadf7b5b2:0`.
It checks framing, the provider signature, immutability, `due = invoice + terms`, and that the
verdict agrees with the dates. Version 2 (`0x92afd00d…93ee5`, code cell
`0x87a068e4…c3f614:0`) stays deployed so its older cells still verify; the app does not use it.

### Using your own provider key

The script's args are `blake160(provider pubkey)`, so the deployed copy only accepts capsules
signed by this demo's provider. To anchor with your own key, build and deploy the script with
your args (`script-starter/contracts/capsule-verify`, then `CAPSULE_CODE_HASH` and
`CAPSULE_CODE_TX` point the app at it), and set `PROVIDER_KEY_PATH` to your key.

## Run it

Prerequisites: local devnet, two Fiber nodes, provider key at `demo/provider.key`, and enough plain
CKB under the provider key to anchor receipts: a record locks about 1 CKB per byte, so the 3,331-byte
sheet frame of one run locked 3,731 CKB and both records of a settlement lock about 6,200 CKB.

```bash
# terminal 1: chain
offckb node

# terminal 2: Fiber nodes, if they are not already running
offckb fiber start --nodes 2 --binary-path "$(which fnn)"

# once: fund anchor capacity (provider address, not the deploy account)
offckb deposit <provider-address> 6000

# terminal 3: the app, from the repository root
cd app && node server.mjs        # http://127.0.0.1:8801
```

`node --watch server.mjs` is convenient while editing. Sessions are written to `data/sessions/` and
reloaded on boot; delete that directory for a clean slate.

### Configuration

| Variable | Default | Meaning |
|---|---|---|
| `PORT` | `8801` | HTTP port |
| `PRICE_SHANNONS` | `100000000` | 1 CKB test payment per answer |
| `PRICE_USD` | `0.25` | test list price shown in the UI, anchored to per-unit vendor pricing, not to labour |
| `CKB_RPC_URL` | `http://127.0.0.1:8114` | devnet RPC |
| `FIBER_PAYER_RPC` | `http://127.0.0.1:21714` | node that pays |
| `FIBER_PAYEE_RPC` | `http://127.0.0.1:21715` | node that issues the hold invoice |
| `FNN_BIN` | `/root/.fiber/fnn-cli` | Fiber CLI |
| `PROVIDER_KEY_PATH` | `../demo/provider.key` | devnet signing key |
| `CAPSULE_CODE_HASH` / `CAPSULE_CODE_TX` | deployed values above | verifier deployment |
| `MODEL_PROVIDER` | `stub` | `stub` or `openai` (any OpenAI-compatible chat-completions endpoint) |
| `MODEL_BASE_URL` | `https://api.tokenfactory.us-north1.nebius.com/v1` | endpoint base URL |
| `MODEL_API_KEY` | unset | provider key; without it the app runs the stub |
| `MODEL_ID` | `zai-org/GLM-5.3-Flash` | model name sent to the endpoint, recorded in the capsule |
| `MODEL_REVISION` | model id | revision string recorded in the capsule |
| `MODEL_TIMEOUT_MS` | `30000` | per-call timeout |

### Real model call

`lib/model.mjs` calls an OpenAI-compatible `/chat/completions` endpoint in JSON mode, validates the
result field by field, and builds the same answer object the stub returns. The capsule's
`model.id` and `model.revision` come from the engine that actually answered, so a stub answer and
a model answer are distinguishable on-chain. If the call fails or returns something invalid, the
app falls back to the stub and the answer records `engine.fallback_from` and
`engine.fallback_reason`; the capsule then names the stub, not the model.

The HTTP path was exercised end to end against a local OpenAI-compatible mock (`mock-openai-1`):
session `232d195f` produced a receipt with `model.id = mock-openai-1`, verified and settled
(tx `0xa0b9769b…beb4b`). With the endpoint stopped, session `64ec3fb2` fell back to
`stub-rules-v1` with `fallback_from: mock-openai-1` (tx `0xc0cb2457…ecb647`).

**The live provider run happened.** Nebius Token Factory, region `us-north1`,
`https://api.tokenfactory.us-north1.nebius.com/v1`, model `zai-org/GLM-5.3-Flash`, capsule
version 3:

| Session | Result |
|---|---|
| `b5f388c5` (through the page) | block 5209, 2256-byte frame, `model.id = zai-org/GLM-5.3-Flash`, 7/7 checks including the two claim checks, paid, tx `0xd68d086d…4b4573` |
| `da6a9b98` (curl) | block 5203, claim `invoice 20758 + 30 = due 20788`, read 20803, verdict past due, claim checks pass, paid, tx `0x5135b684…9dd57b` |

Claim enforcement was proven by dry run against the deployed script before anchoring anything:

| Capsule | Result |
|---|---|
| consistent claim | accepted |
| verdict `within_terms` while the dates are past due | rejected, script error 16 |
| due date one day after `invoice + terms` | rejected, script error 15 |

The mock evidence is kept for the fallback path: session `232d195f` (`model.id = mock-openai-1`,
tx `0xa0b9769b…beb4b`) and session `64ec3fb2` (stub with `fallback_from`, tx `0xc0cb2457…ecb647`).

Model config is read from the environment (`MODEL_PROVIDER`, `MODEL_BASE_URL`, `MODEL_ID`,
`MODEL_API_KEY`). On this machine those four are exported from a `.env` outside the repository,
so no key is ever committed; without them the app runs the stub reader and says so in the record.

## Flow

1. `POST /api/ask` creates a hold invoice on the payee node with `payment_hash = blake2b256(preimage)`
   and returns the price and payment request.
2. `POST /api/session/:id/pay` sends the payment from the payer node and waits for `Inflight`.
3. The provider reads the documents, builds the v3 capsule with the claim fields, signs it,
   anchors it under the type script, reads the cell back and verifies the bytes and the claim.
4. `POST /api/session/:id/verify` re-reads the record from the chain and checks the signature,
   provider identity, header/body agreement, all three committed hashes, and the claim: body
   against header, `due = invoice + terms`, verdict against dates.
5. `POST /api/session/:id/settle` verifies again, then settles the hold invoice and waits for
   `Success`. On a failed verification it returns 409 and never calls settle.
6. `POST /api/session/:id/tamper` flips one digit in the receipt body and submits it to the
   deployed script as a dry run. The script rejects it with error code 10; the session records the
   refusal and the UI keeps the payment held.

`GET /api/health` reports chain tip, Fiber reachability and the configured price.

## Evidence from this build (devnet, 2026-12-16)

| Case | Result |
|---|---|
| Happy path, session `3fa657e1` | receipt `0xe632b6ba…07f508` at block 2649, anchor tx `0x9d677d73…043ba3`, settled, invoice `Paid`, payment `Success` |
| Refusal, session `d9c92b7a` | receipt `0x486edb8f…67ffcb` at block 2659, anchor tx `0x6957595b…7440ff`, altered copy refused with **script error 10**, payment held |
| Browser checks | both paths exercised with agent-browser; screenshots in `data/shot-*.png`; no page errors |

The happy path settled a real 1 CKB hold invoice (`invoice: Paid`, `payment: Success`). The refusal
path ran against the deployed script, not a mock.

## Honest scope

| Item | State |
|---|---|
| Receipt format v3, signing, anchored verification | real, working |
| Type script enforcement (framing, provider identity, immutability, claim arithmetic, verdict consistency) | real, deployed on devnet |
| Fiber hold-invoice payment gate | real, two local nodes |
| Document reader | **real model** by default: `zai-org/GLM-5.3-Flash` on Nebius Token Factory; the stub remains only as a labelled fallback |
| Model call | OpenAI-compatible `/chat/completions`, JSON mode, field validation, model id and revision inside the signed capsule |
| TEE / trustless inference | **absent**; trust is provider-accountable |
| Hosting | **not deployed**; runs locally against devnet and the local Fiber nodes |
| Payments | 1 CKB test token between two nodes run by the same operator; not real money |

What the receipt proves: these answer bytes are the ones the provider signed, the payment hash
inside the signed header is the one that was paid, the source and answer hashes match, and the
record was not edited after anchoring. It does not prove the answer is correct, that a particular
model ran, or that the source was authentic.

## Notes for the next person

- Header offsets, digest composition and script error codes are frozen for frame v3. Changing them
  means a redeploy and a version bump; sessions recorded under v2 no longer verify against the v3
  script, which is why the version lives in the frame.
- Claim arithmetic is checked by the script; the body is not parsed by the script, so the client
  compares the body's claim against the header's claim. If you add a claim field, add it to both.
- The app never spends the verifier cell: funding selection skips typed cells, the code outpoint,
  and any plain cell that carries data (that protects the recorded demo capsules).
- `data/sessions/*.json` contains devnet preimages so a restart can still settle. Devnet only; do
  not publish that directory.
- Do not present this as an SDK. The product is the page and the receipt; the toolkit underneath is
  documented in `../docs/inference-vm/`.

## One container

The image runs the whole stack unattended: CKB devnet, verifier deployment, two Fiber nodes with a
funded channel, a per-boot provider key and record cell, then the app on `$PORT`.

```bash
docker build -t clauseproof .
docker run -p 8801:8801 -e PORT=8801 clauseproof
```

Cold start reaches healthy in about 95 s (verifier deploy, channel open, provider funding), and 43 s
after a restart. On a fresh devnet the entrypoint deploys `capsule-verify` itself and exports the new
outpoint, so the code cell does not need to exist beforehand. The image contains no model key and no
provider key: pass `MODEL_PROVIDER`, `MODEL_BASE_URL`, `MODEL_ID` and `MODEL_API_KEY` at runtime for
the real reader, otherwise the labelled stub runs.

Mount a volume at `/app/app/data` to keep sessions across restarts and redeploys. The entrypoint
writes its logs to `/app/run/` and tails them before exiting non-zero, so a failed boot is readable
from the platform log stream.

## Hosting

`railway.json` sets the health check to `/api/health` with a 300 s timeout, because the cold start
takes longer than a default probe allows. Any host that runs a Dockerfile works the same way; the
only requirements are the port from `$PORT`, outbound network at build time, and the data volume.
