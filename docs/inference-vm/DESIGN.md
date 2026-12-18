# Inference VM — toolkit design

Status: design only. Nothing in `packages/` exists yet; this document is the build target.
Author: session ending 2026-12-16. Companion docs: `API.md`, `ECONOMICS.md`, `SUBMISSION.md`,
`HANDOFF.md`.

## 1. What the toolkit is

A library for building products where **payment is released only for a verified answer**.

Three roles:

- **Provider** runs a model, signs a capsule that commits to the answer, the cited source bytes,
  the model revision, an anchor block and a payment hash, then anchors it in a CKB cell.
- **Consumer** pays through a Fiber hold invoice, verifies the capsule against the invoice, and
  settles only if it passes.
- **Contract** reads the capsule's fixed header (payment hash, source hash, output hash, anchor
  block) and enforces its own agreement rule without parsing JSON or trusting the reader.

The toolkit packages the three surfaces that make that repeatable: `provider`, `consumer`,
`verify`. The CKB type script (`capsule-verify`) is the enforcement layer and already exists.

Positioning rule, for anything user-facing: the **product** is "pay per verified answer", the
toolkit is the layer underneath. Do not lead a product submission with "SDK".

## 2. Goals and non-goals

Goals:

1. A provider can go from "answer computed" to "capsule anchored" in a few calls.
2. A consumer can go from "invoice" to "settled only on verified capsule" in a few calls, with a
   hard failure path.
3. A contract author can rely on fixed header offsets and a stable error-code table.
4. The package is usable by someone who has never seen this repo: `npm install`, typed API,
   quickstart, and a runnable example.

Non-goals (state these in the docs, they are not oversights):

- No model hosting, prompt orchestration or retrieval pipeline. The provider supplies the answer
  and the source bytes.
- No trustless inference. No TEE in the reference deployment, so trust is provider-accountable.
- No custody, no wallet UI, no key management beyond accepting a signing key or a CCC signer.
- No mainnet deployment configuration until the script is audited.

## 3. Trust model

| Claim | Proven by | Not proven |
|---|---|---|
| These bytes are what the provider signed | type script: recovered pubkey hash equals type args | that the provider is honest |
| The payment hash in the header is the one paid | Fiber hold invoice + header inside the signed digest | that the price was fair |
| The capsule was not edited after anchoring | type script: input capsule must reappear with identical data | that the provider did not create a second, different capsule |
| Source bytes were the ones cited | source hash in header, signed | that the source is authentic (no TLS attestation) |
| The answer follows from the source | nothing | correctness, legal meaning, model compliance |

Consumers get attribution and evidence, not truth. Every user-facing doc says this once, plainly.

## 4. Data formats

### 4.1 Frame (on-chain cell data, version 2)

```
0        4     5          9          41         73         105      113
+--------+-----+----------+----------+----------+----------+--------+---------------+----+
| "ICAP" | ver | body_len | payment  | source   | output   | anchor | body          |sig |
+--------+-----+----------+----------+----------+----------+--------+---------------+----+
```

- `ver` = 2, `body_len` u32 LE, max 64 KiB.
- `payment_hash`, `source_hash`, `output_hash` are 32 bytes each; `anchor` is u64 LE.
- The signed digest is `blake2b256(header || body)` with CKB blake2b (personalization
  `ckb-default-hash`), matching `@ckb-ccc/core`'s `HasherCkb` and `ckb-hash` on-chain.
- Signature is 65 bytes `r || s || recid` over that digest (secp256k1, no prehashing).
- Type script args are the provider's lock args: `blake160(compressed pubkey)`, 20 bytes.

### 4.2 Capsule body (canonical JSON, sorted keys)

Schema `inference-capsule/0`. Required fields: `schema`, `created_at`, `provider.pubkey`,
`provider.lock_args`, `model.id`, `model.revision`, `request.prompt_hash`, `sources[]` with
`content_hash`, `anchor.block_number`, `anchor.block_hash`, `output.hash`, `output.summary`,
`payment.payment_hash`, `payment.amount_shannons`, `attestation.type`.

`attestation.type` is `provider-signature` today; `quote_hash` stays null until a TEE exists.

Canonicalization: recursive key sort, no whitespace, JSON string escaping. The header fields are
derived from the body at signing time; after that the **header is authoritative for contracts**.
Document that the JSON is evidence and the header is the commitment.

## 5. Modules

Target layout under `packages/inference-vm/`:

| File | Responsibility | Source of truth today |
|---|---|---|
| `src/canonical.js` | canonical JSON, blake2b256/blake160 wrappers | `demo/capsule-lib.mjs` |
| `src/frame.js` | header build/parse, frame encode/decode | `demo/capsule-lib.mjs` |
| `src/sign.js` | sign/verify with secp256k1 recovered signatures | `demo/capsule-lib.mjs` |
| `src/provider.js` | build capsule body, sign, encode frame | `demo/demo.mjs` step 3 |
| `src/chain.js` | anchor frame in a typed cell, fetch cell, devnet script override | `demo/anchor-lib.mjs`, `demo/anchor-capsule.mjs` |
| `src/fiber.js` | hold invoice, pay, wait, settle, invoice status | `demo/demo.mjs` (CLI), replace with `@ckb-ccc/fiber` |
| `src/consumer.js` | verify frame, gate settlement, return receipt | `demo/demo.mjs` steps 5-6 |
| `src/errors.js` | typed errors, script error code table | `contracts/capsule-verify/src/main.rs` |
| `src/index.js` | public exports | — |
| `index.d.ts` | hand-written declarations (no build step) | — |

Dependencies: `@ckb-ccc/core`, `@ckb-ccc/fiber` (canary, pinned exactly), `@noble/curves`
(secp256k1). ESM only, Node 20+. No bundler, no compile step: ship JS + `.d.ts` so the package
audits as source.

Why `@ckb-ccc/fiber` rather than shelling out to `fnn-cli`: the SDK exposes typed
`newInvoice`, `getInvoice`, `settleInvoice`, `sendPayment`, `getPayment` over the node's JSON-RPC
and serializes bigints correctly. `newInvoice` takes a **payment preimage**, not a hash, and
derives the hash with `ckb_hash` by default, which matches the on-chain digest function.

## 6. Flows

### 6.1 Happy path

```
consumer                      provider                     CKB                 Fiber
   |  request (prompt, source)     |                          |                    |
   |----------------------------->|                          |                    |
   |                              | newInvoice(preimage)     |                    |
   |                              |----------------------------------------------->|
   |  invoice address             |                          |                    |
   |<-----------------------------|                          |                    |
   |  pay invoice                 |                          |                    |
   |---------------------------------------------------------------------------->|
   |                              | fetch + hash source      |                    |
   |                              | run model -> output      |                    |
   |                              | build body -> sign       |                    |
   |                              | anchor frame             |                    |
   |                              |----------------------------------------------->|
   |  frame + outpoint            |                          |                    |
   |<-----------------------------|                          |                    |
   |  read cell, verify frame     |                          |                    |
   |  header.payment_hash == invoice.payment_hash             |                    |
   |  settle(preimage)            |                          |                    |
   |---------------------------------------------------------------------------->|
```

### 6.2 Failure path

If verification fails (digest, provider args, payment hash, source hash, output hash), the
consumer does **not** settle. The invoice expires and the provider is unpaid. The SDK's
`settleOnVerified` must make this the default and require an explicit opt-out flag to settle
anything unverified.

## 7. Configuration

| Setting | Devnet (today) | Testnet | Mainnet |
|---|---|---|---|
| CKB RPC | `http://127.0.0.1:8114` (proxy `:28114`) | public node | own node |
| Script code hash | `0x92af…3ee5` (v2, `data2`) | redeploy, no public hash yet | not deployed |
| Secp cell dep | devnet outpoint override required | default `KnownScript` | default |
| Fiber currency | `Fibd` | `Fibt` / `Fibb` | per asset |
| Fiber endpoints | `:21714` payer, `:21715` payee | own nodes | own nodes |

The devnet secp override is not optional: without it, lock validation fails with `-31`
(`ERROR_PUBKEY_BLAKE160_HASH`). `src/chain.js` must expose it as a first-class option, not a
hack buried in a demo.

## 8. Errors

Two layers, kept separate in the API:

- **SDK errors** (`InferenceVmError` with `code`): `FRAME_INVALID`, `BODY_INVALID`,
  `DIGEST_MISMATCH`, `SIGNATURE_INVALID`, `PROVIDER_MISMATCH`, `PAYMENT_HASH_MISMATCH`,
  `SOURCE_HASH_MISMATCH`, `OUTPUT_HASH_MISMATCH`, `PAYMENT_NOT_INFLIGHT`, `SETTLE_FAILED`,
  `INSUFFICIENT_CAPACITY`, `CELL_NOT_FOUND`.
- **Script errors** (i8 exit codes the chain returns): 1 system, 5 bad args, 6 bad magic, 7 bad
  version, 8 bad length, 9 bad signature, 10 provider mismatch, 11 capsule mutated, 12 missing
  capsule, 13 zeroed header hash.

The docs must show the mapping, because a consumer debugging a rejected transaction sees the
script code.

## 9. Security notes to carry into the docs

- **Replay:** a capsule is bound to a payment hash, so reusing it for a second payment fails the
  header comparison. Do not weaken this to "any capsule proves any payment".
- **Expiry:** hold invoices expire; the SDK waits for `Inflight` before settling and surfaces
  invoice expiry as an error rather than hanging.
- **Provider rotation:** the provider identity is in the type args; rotating keys means a new
  type args value and new capsules. No revocation registry yet; that is roadmap.
- **Keys:** the provider key in this repo is a devnet key. The package must never log a private
  key, and must accept a CCC signer for deployments that keep keys elsewhere.
- **Anchor cost:** 1 CKB per byte, locked rather than burned. Measured on devnet: a 3,331-byte
  sheet frame locks 3,731 CKB (frame + 400 bytes of cell overhead), and the two records of one
  settlement lock 6,173 CKB. Document the economics so integrators do not discover it in
  production; it is the largest cost item by orders of magnitude.
- **Deployment hazard:** never fund an anchor from the code cell. Spending it destroys the
  deployment and makes typed capsules unspendable. The chain module filters candidate cells.

## 10. Testing plan

- Unit: canonicalization stability, digest vectors, frame round-trip, header tamper, body tamper,
  wrong provider, truncated frame, expected-hash mismatches.
- Gate: `settleOnVerified` calls settle only on pass, never on fail (fake Fiber client).
- Integration (env-gated): anchor against devnet, read back, verify; reject a tampered frame;
  create a hold invoice, pay, settle. Skip when `CKB_RPC_URL` / `FIBER_*` are unset.
- Contract: the existing `ckb-testtool` suite (7 tests) is the reference; the package must not
  duplicate it, only call it in CI.

## 11. Packaging and release

- `package.json`: `"name": "inference-vm"`, `"version": "0.1.0"`, `"type": "module"`,
  `"exports": { ".": { "import": "./src/index.js", "types": "./index.d.ts" } }`, `files` limited
  to `src`, `index.d.ts`, `README.md`, `LICENSE`, `CHANGELOG.md`.
- `engines.node >= 20`.
- `CHANGELOG.md` starts at 0.1.0 with the v2 frame contract.
- Publish only with explicit approval; for the hackathon, `npm pack` and hand judges the tarball
  plus a private repo link satisfies "code privately available".
- Semver rule: any change to header offsets, digest composition or error codes is a major bump,
  because contracts hardcode those.

## 12. Roadmap after 0.1

1. `0.2`: provider-side HTTP service helper (request, invoice, anchor, respond) so a provider is
   a single process.
2. `0.3`: contract-side helper crate + example escrow that reads header offsets.
3. `0.4`: bonded optimistic challenge (stake, dispute window) to move beyond pure provider trust.
4. `1.0`: optional TEE attestation path, `attestation.type = tee-quote` with `quote_hash`.

## 13. The dispute path

A check that is not paid in full is the normal case in construction, not the
exception, so the withholding rules are part of the product rather than a
footnote.

### 13.1 The arithmetic, which is testable

`app/lib/dispute.mjs` holds the only numbers the engine trusts:

| Rule | Source | Where it is enforced |
|---|---|---|
| Withholding may not exceed 150% of the disputed amount | Cal. Civ. Code § 8814(c) | `evaluateDispute`, refuses one cent over |
| The undisputed part is due within 10 days | Cal. Civ. Code § 8814(a) | `releaseBy` on the notice; past it the notice expires |
| 2% a month on amounts wrongfully withheld | Cal. Bus. & Prof. Code § 7108.5(b) | stated once the notice expires |

The module returns the payable amount, the cap, the release date and the reason
for every refusal. It refuses rather than clamps: a payee that asked to withhold
$3,600.01 against a $2,400 dispute is told it broke the cap, not silently given
$3,600. `app/test/dispute.test.mjs` covers the cap boundary, a dispute larger
than its check, a malformed date, and the day the window closes.

### 13.2 The constraint that shapes the money

Fiber lets an invoice be cancelled **only while it is `Open`**
(`fnn-cli invoice cancel_invoice --help`). Once the payer has paid it, the hold
cannot be cancelled or partially settled, so a withholding decided after the
money is held cannot shrink that hold. The sheet also commits the payment hash
before it anchors, which is why the money is committed before the record exists.
Two ways out:

1. **Declare the dispute before the hold.** The check would have to be read
   before funding, and the sheet would have to anchor before the check exists.
   That breaks the binding between the anchored record and the money it names,
   which is the property the whole design rests on.
2. **Pay in full, then return the withheld part.** The hold releases in full to
   the supplier, the supplier sends the withheld amount back to the payer in a
   second Fiber payment on the same channel, and one dispute capsule anchors the
   notice with both parties' signatures: the check, the disputed amount, the
   withheld amount inside the cap, the release date, and both payment hashes.

Option 2 keeps the binding and costs one extra anchored capsule (about 3.7k CKB)
per disputed run. It is not yet wired: the module and its tests are in place, the
flow is not.

### 13.3 How the notice is anchored

The notice is a v3 capsule, so the deployed verifier already governs it and no
redeploy is needed. Its header is not a placeholder claim: the disputed amount
becomes due ten days after the notice, so the notice is a **dated claim** with
`invoice_days = notice date`, `terms_days = 10`, `due_days = notice date + 10`
and `amount_cents = withheld`. The script then enforces the arithmetic
(`notice + 10 = due`), the 0..365 range and the verdict that matches the as-of
date, which turns the ten-day window from a promise in prose into a rule the
chain checks. `verdict` is `within_terms` before the deadline, `due_today` on it
and `past_due` after it.

Body (`settlement-dispute/1`): the sheet digest and outpoint, the check outpoint
and its frame hash, the notice (disputed, withheld, cap, reason, statute codes),
both ratifications, and the forward and refund payment hashes.

### 13.4 Wiring order, when the build resumes

1. `buildDisputeCapsule` / `anchorDispute` / `verifyDisputeRecord` in
   `app/lib/dispute.mjs`, modelled on `buildCheckCapsule` in `app/lib/check.mjs`.
2. `POST /api/settle/:id/dispute` in `app/settlement-api.mjs`, refusing unless
   the settlement gate has released (the money has to have arrived before it can
   come back): body `{ disputed_cents, withheld_cents, reason, statutory_basis,
   notice_date }`, run through `evaluateDispute` against the passing check's
   amount.
3. Refund leg: `createRefundInvoice` on the payer node, `sendPayment` from the
   supplier node, `settleInvoice` back on the payer node, each waited on.
4. Anchor, then read the frame back and re-verify it, exactly as the sheet and
   the check do.
5. Panel on `/settle`: the four `disputeLines`, the explorer links for the
   notice, and the refund payment hash.
6. Tests: the arithmetic is covered; add the API refusal cases (no settlement,
   over the cap, expired window) and one live disputed run.

Cost: one settlement (6,173 CKB) plus one notice capsule (about 3.7k CKB), with
the refund travelling inside the existing channel.

## 14. The retention ledger

Several invoices are paid out of one retention balance: each release draws the
balance down, the balance may never go negative, and no invoice may be paid
twice. The owner's call is to **enforce that on chain, whatever it costs**, so
the balance is a cell rather than a number the server remembers.

### 14.1 Shape

One live **retention cell** per sheet, holding a data record: the sheet digest,
the balance in shannons, the total released, and the set of payment hashes
already drawn against it. Its type script, not the API, decides whether a
transition is allowed:

- the successor cell carries the same sheet digest (identity cannot be swapped),
- released + this draw ≤ balance, and the new balance is exactly the old minus
  the draw (no arithmetic drift between record and money),
- the balance never exceeds the retention cap and never goes below zero,
- a payment hash already in the set cannot be drawn again (no double counting),
- the set only grows, and the record's own counters agree with its history.

Because the cell must be consumed and recreated on every settlement, a double
spend of the same invoice is a transaction the script rejects rather than an
error the server is expected to remember.

### 14.2 What it costs, and why it is worth it

A new script and a deploy of about 44k CKB from the remaining capacity (measured:
the stripped binary is 43,520 bytes). That
buys the property the product actually claims: the ledger is not a table we are
trusted to keep honest, it is the chain's state. The gate keeps its role for the
things the chain cannot know (whether an amount matches a sheet), and the
verifier keeps checking dates and verdicts.

### 14.3 Order of work

1. `contracts/retention-ledger`: type script with the five rules above, plus
   ckb-testtool cases for each rejection (wrong sheet, overdraft, replay, cap).
2. `scripts/deploy-verifier.mjs` already deploys a plain data cell; the ledger
   needs a type-args deployment (Type ID) so the identity survives a redeploy.
3. `app/lib/ledger.mjs`: build the transition, sign it, send it, and re-read the
   new cell.
4. Wire `settle` to require the transition, and show the balance and the drawn
   hashes on the receipt.
