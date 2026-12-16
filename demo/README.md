# Attested inference capsule — working prototype (no UI)

End-to-end prototype for the "Inference VM" brief: a provider answers a question over a cited
source, signs a capsule that commits to the answer, the source, the model and the payment, the
capsule is anchored in a CKB cell, the consumer verifies it against chain data, and the Fiber
hold invoice is settled only if verification passes.

Run: `node demo.mjs` in this directory. Requires the local devnet (`offckb node`) and the two
Fiber nodes from `resources/07-fiber-channel-demo.md` (RPC 21714 / 21715).

## Result of the last run

| Item | Value |
|---|---|
| Source | `source-clause.txt` (30-day payment clause) |
| Answer | `{clause: net_30, amount_due: 12500, verdict: payment_due_30_days, confidence: 0.94}` |
| Payment | Fiber hold invoice, 5 CKB, `Fibd` |
| Payment hash | `0x8c013085b948e53d5b46308157e9faf806ccbf820017a2f559b7a006044ae345` |
| Anchor tx | `0xdd95220937579c742582a6bdaa962af3eb8d76293c8aab5675359aa6b16ded07` |
| Capsule cell | `0xdd95…ded0700000000` |
| Capsule hash | `0xe4fa595b448d29d81e337b6b1680d62856cdc7fb69253fef61f3cfd34bf08190` |
| Verify from chain bytes | pass (digest + recovered provider key + payment/source/output hashes) |
| Verify tampered copy | rejected: `digest mismatch; signature does not recover to provider key` |
| Invoice status (payee) | `Paid` |
| Payment status (payer) | `Success` |

## Flow

1. Consumer hashes the question, the source text and the answer (`blake2b256`), and creates a
   Fiber hold invoice whose `payment_hash` is `blake2b256(preimage)`.
2. Payer sends the invoice payment. It stays `Inflight`; the payee holds it.
3. Provider builds the capsule (schema `inference-capsule/0`): provider pubkey and lock args,
   model id/revision, `prompt_hash`, `sources[].content_hash`, `anchor.block_number/hash`,
   `output.hash`, `payment.payment_hash`, `attestation.type = provider-signature`, plus a
   secp256k1 signature over `blake2b256(header || body)` where the header commits to the payment
   hash, source hash, output hash and anchor block at fixed offsets.
4. `anchor-lib.mjs` spends the provider's largest live cell into a new cell whose data is the
   capsule, waits for confirmation, then reads the data back from the chain.
5. `verifyCapsule` recomputes the digest from the chain bytes, recovers the signer from the
   signature, and checks provider lock args, payment hash, source hash and output hash.
6. Only on success does the payee call `settle_invoice` with the preimage. A tampered copy is
   rejected, and the same branch would skip settlement.

## On-chain enforcement (type script)

`script-starter/contracts/capsule-verify` is a CKB type script that enforces the capsule format
and the provider signature on-chain, so a consuming contract no longer has to trust its own
reader. Frame v2 puts the commitments in a fixed header and signs header + body.

| Item | Value |
|---|---|
| Code hash | `0x92afd00dca722c7bd572eb3674da6a32bdf9a68c8bbafd4388df44f228293ee5` |
| Hash type | `data2` |
| Code cell | `0x87a068e41e8e3ed9fadfbd30f626cad9bc47beef6559996754c4b66800c3f614:0` |
| Type args | provider lock args `0xdfa85b0130547baae20e4ea3cda2e11967da6b7f` |
| Anchored capsule | tx `0x8daf82f60ed310032a3ed5127030e9340c753f5817bafb2e4059149bec057dbd`, cell `0x8daf…7dbd00000000` |
| Frame | 1321 bytes (113-byte header + 1143-byte body + 65-byte signature) |
| Cycles | 6,901,498 for a valid capsule (testtool), limit used 200M |
| Binary size | 128 KB |

Header offsets a contract can rely on: magic 0, version 4, body length 5, payment hash 9,
source hash 41, output hash 73, anchor block 105, body 113, signature after the body.

Evidence from the devnet, not just unit tests:

- A valid capsule cell was created with the type script attached; the chain data round-trips to
  the same canonical body and hash.
- A frame with a byte flipped in the body was rejected by the *deployed* script with error code
  **10** (`ProviderMismatch`).
- A frame with the payment hash swapped in the header, body and signature untouched, was
  rejected with code **10**: the header is part of the signed digest.
- A rewrite that the provider signed correctly (`output.summary.amount_due` changed and
  re-signed) was rejected with code **11** (`CapsuleMutated`): a capsule cell can only be
  recreated with identical data.

Error codes: 1 system, 5 bad args, 6 bad magic, 7 bad version, 8 bad length, 9 bad signature,
10 provider mismatch, 11 capsule mutated, 12 missing capsule, 13 zeroed header hash.

## Files

| File | Role |
|---|---|
| `provider.key` | devnet secp256k1 key for the provider (never commit a funded key) |
| `capsule-lib.mjs` | canonical JSON, blake2b256/blake160, capsule body/hash, sign, verify |
| `anchor-lib.mjs` | devnet client with the correct secp cell dep, anchors a file as cell data |
| `demo.mjs` | the whole loop: invoice → payment → capsule → anchor → verify → settle |
| `demo-result.json` | machine-readable result of the last run |
| `capsule.json` | the signed capsule that was anchored |
| `hash-test.mjs` | one-off probe that established the payment-hash algorithm |
| `anchor-capsule.mjs` | anchors a capsule under the deployed type script, then shows a tampered frame rejected |
| `rewrite-test.mjs` | signs a modified capsule and shows the type script refuses to rewrite a cell |
| `header-tamper.mjs` | swaps the payment hash in the header only; the signature check refuses it |
| `anchor-result.json` / `rewrite-result.json` / `header-tamper-result.json` | evidence from the on-chain runs |

## Findings that cost time (all verified against this build)

- **Fiber's payment hash is `blake2b256(preimage)`, not sha256.** A sha256 hash gets
  `settle_invoice` rejected with `Hash mismatch`. This build is fnn 0.10.1.
- **Settling needs a payment in flight.** Calling `settle_invoice` on an open invoice with the
  correct preimage returns `Invoice is still open`; settle after the payer's TLC is `Inflight`.
- **`fnn-cli invoice get_invoice` puts `status` at the top level**, not inside `invoice`.
- **A CKB cell stores roughly one byte per CKB of capacity.** A 1000 CKB cell holds ~900 bytes
  of capsule; the demo funds 2000 CKB so a compact capsule fits with margin.
- **Devnet script signing needs the devnet secp cell dep**, otherwise the lock fails with `-31`
  (`ERROR_PUBKEY_BLAKE160_HASH`). `makeClient()` overrides `KnownScript.Secp256k1Blake160`.
- **Hash-string handling was a real bug.** Hashing the canonical JSON through a hex decoder
  produced the hash of empty input for every capsule, so every signature "verified". Fixed by
  treating only `0x…` strings as hex and everything else as UTF-8; the tamper test now fails
  as it should.

## What this does and does not prove

Proves: the capsule is committed to a CKB cell, the bytes read back from the chain verify
against the provider key, the payment hash in the capsule is the one that was paid, and a
modified answer fails verification.

Does not prove:

- The answer is correct, or legally sound. The prototype's "model" is a stub rule engine, not
  an LLM call, and the source is a local file, not a TLS-attested fetch.
- That the provider actually ran any particular model. With no TEE, trust is
  **provider-accountable**, not hardware-attested. The signature makes the provider attributable
  and the evidence checkable; it does not make inference trustless.
- On-chain enforcement of the *commitment* now exists (the type script above), but the semantic
  reading still happens off-chain: JSON field checks (payment hash, source hash, output hash)
  run in JavaScript. A contract that consumes capsules gets the framing, the provider identity
  and immutability from the chain; it must still carry its own expectations.
- Independence: both Fiber nodes and the provider key are controlled by the same operator.
