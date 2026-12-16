# Inference VM on Nervos: architecture assessment

Date: 2026-12-14. Based on the brief: a dedicated environment where anyone can call LLMs from smart contracts, producing a response capsule bound to a cited source, pinned at a block, attested by a provider anyone can verify, so real-world information becomes hashed, readable, and programmable for agreements that go beyond code.

> Toolkit design, API contract and build handoff now live in `../docs/inference-vm/`
> (`DESIGN.md`, `API.md`, `ECONOMICS.md`, `SUBMISSION.md`, `HANDOFF.md`). This file stays as the
> architecture assessment that led there.

## 1. The hard boundary first

CKB-VM has no network syscall. Its syscalls cover cells, transactions, VM control, and IPC between scripts (`ckb_exec`, pipes, spawn) — nothing that opens a socket. <https://docs.nervos.org/docs/script/syscalls-for-script>

Therefore "LLM inside a smart contract" can only mean one of:

1. The contract verifies a **commitment** to an inference result produced off-chain.
2. The contract reacts to an attested result delivered in a transaction (request cell → fulfilment transaction, or a callback-style relayer).
3. The result is deterministic and the contract recomputes it on-chain (not viable for an LLM).

Everything else is an oracle pattern. The design question is not "how do we run the model on-chain" but **what exactly does the contract trust, and who is accountable when it is wrong.**

## 2. What can be verified, and at what cost

| Approach | Trust assumption | On-chain cost | Latency | Verdict for this product |
|---|---|---|---|---|
| Provider signature on a receipt | Provider is honest or accountable | Low: verify one secp256k1 signature | none | Baseline, ships in days |
| TEE attestation (Nitro, dstack, H100 CC) | Hardware vendor + operator | Constant: store signed quote/hash; verify quote off-chain | near-native | Only with real hardware; not available for this build |
| Optimistic + bonded provider | 1 honest watcher, dispute window | Low, but disputes need adjudication logic | dispute window | Good phase 2 |
| zkML proof of inference | Math only | Verification is cheap, proving is not | minutes-hours | Not for LLMs in 4 days |
| zkTLS / TLSNotary for the source | Notary or verifier participated in TLS | Proof checked off-chain today | seconds | Use for source provenance, not compute |

Evidence: TEE survey and ERC-8274-style taxonomy of `zk` / `op` / `tee` / `attestation` (<https://eips.ethereum.org/EIPS/eip-8274>, <https://equilibrium.co/writing/state-of-verifiable-inference>); zkLLM proving cost and 2026 improvements (<https://eprint.iacr.org/2026/1578>); TLSNotary states on-chain verification is not the practical path yet and TLS 1.2 only (<https://tlsnotary.org/docs/faq>); Ritual's shipping design is a TEE-hosted open-weight model behind a precompile with callbacks (<https://docs.ritualfoundation.org/infernet/overview>).

Two claims worth stating plainly:

- A hash proves **integrity and ordering**, not **truth**. Hashing a wrong answer, or a forged citation, still produces a valid hash. Source authenticity needs TLSNotary/notary signatures or an authority you are willing to trust.
- TEEs shift trust to the chip vendor and the operator's deployment. They do not make inference trustless; they make it **auditable and attributable**. Say this in the pitch instead of claiming "trustless AI".

## 3. Reference architecture

```
 Consumer / agreement contract
        │  1. request {prompt, sources, model, max_price}
        ▼
 Inference service (off-chain "Inference VM")
   ├─ retrieval: fetch source, hash content, record URL + timestamp + source id
   ├─ model call inside TEE (or signed-receipt mode)
   ├─ build capsule: prompt_hash, source_hash, output_hash, model_id,
   │                block_ref, provider_sig, tee_quote_hash, payment_hash
   └─ return result + capsule, store full text off-chain (IPFS/Arweave/DB)
        │  2. deliver capsule hash + signature
        ▼
 CKB: capsule cell (type script: immutable fields, provider authorship)
        │  3. consumer verifies hash + signature (+ quote off-chain)
        ▼
 Fiber: hold invoice settles, preimage released (or per-token keysend)
        │  4. agreement contract reads capsule by type ID
        ▼
 Settlement: escrow releases / obligation marked satisfied / dispute opened
```

### Capsule fields (minimum)

| Field | Purpose |
|---|---|
| `schema` | version |
| `provider_pubkey` | who is accountable |
| `model_id`, `model_hash` | which model, pinned |
| `prompt_hash` | binds request |
| `source[]` | `{url_hash, content_hash, fetched_at, tls_receipt_hash}` |
| `anchor` | CKB block number/hash at attestation time |
| `output_hash`, `output_uri` | commitment + where the bytes live |
| `tee_quote_hash` or `receipt_sig` | compute attestation |
| `payment_hash` | binds the Fiber payment to this capsule |
| `provider_sig` | signature over all fields |

Store the capsule as a cell with a type script that enforces field layout and immutability; the full text stays off-chain unless it is small enough to justify on-chain bytes. Spore/DOB is an option if the capsule should behave as a transferable object, but a plain typed cell is cheaper and clearer for agreements.

### Binding payment to result (the interesting part)

Fiber gives you an atomicity primitive that most oracle designs lack:

- Consumer creates a **hold invoice** with `payment_hash` only.
- Provider returns result and capsule containing that `payment_hash`.
- Consumer verifies the capsule, then settles the invoice by revealing the preimage.
- If verification fails, the invoice expires and the provider is not paid.

This is exactly the "Pay for a Verified Result" and "Unlock Encrypted Data with a Fiber Payment" tutorials. For streaming/per-token pricing, keysend micropayments fit better; use hold invoices for high-value, verifiable deliverables and keysend for metered low-value calls.

### What the agreement contract actually does

It does not "understand" the clause. It checks:

1. a capsule exists with type ID owned by an allowed provider set,
2. the capsule's fields match the agreement's committed expectations (source hash, model, output hash, timestamp range),
3. the provider signature verifies (CKB has a secp256k1 recover syscall),
4. optionally, an attestation registry cell has not revoked that provider.

Any semantic judgment ("this clause means payment is due") must be encoded as a deterministic rule over structured output, or escalated to a human/arbiter. Do not pretend the contract interprets prose.

## 4. Options considered

**A. Provider-signed receipt + capsule + Fiber hold invoice** — recommended. Ships in the hackathon window. No TEE is available on this machine, so trust is provider-accountable rather than hardware-attested; say so plainly. Every piece exists today: a signing provider, Fiber hold invoices, CCC, CKB cells.

**B. Optimistic bonded oracle** — stronger against a lying provider, but requires staking, challenge windows, adjudication, and watchers. That is a protocol, not a 4-day product. Defensible phase 2 with the capsule schema unchanged.

**C. zkML** — the only trustless option, and the wrong tool for an LLM demo: proving cost and latency dominate, and tooling for frontier models is immature.

**D. Multisig/authority attestations** — simplest, weakest; acceptable only as a fallback in the demo if TEE attestation cannot be arranged.

## 5. Hackathon fit (deadline 18 Dec 2026)

The rules require a user-facing product and real Fiber use; infrastructure-only entries are ineligible. Frame this as a product, not a VM:

- **User:** a small business or freelancer settling a real agreement (invoice, delivery, SLA, contract clause).
- **Product:** upload/point to the source, ask a question, get an attested answer, pay per verified answer over Fiber, and let an escrow release when the attested facts satisfy the rule.
- **Fiber is load-bearing:** per-query payment, hold invoice releases only on verified capsule, and the payment hash is embedded in the capsule so payment and evidence reference each other.
- **Demo video:** show the channel payment, the capsule hash on a CKB explorer, the verification step, and the escrow release.

### 4-day slice

1. Day 1: pick one vertical and 3 clauses; define capsule schema v0 and the deterministic verdict rule; TEE or signed-receipt decision.
2. Day 2: inference service + retrieval + capsule builder; CKB capsule cell on devnet via CCC; Fiber hold invoice payment path.
3. Day 3: UI, happy path, failure path (bad citation → no settle), explorer proof, video.
4. Day 4: docs, market/GTM, roadmap, submit.

## 6. Risks and open decisions

- **Truth vs provenance.** Attestation proves who said what, from which bytes, at which time. It does not prove the source is truthful or the clause reading is legally correct. Liability language and dispute path are product requirements, not footnotes.
- **TEE availability.** If the demo cannot run in a real enclave, degrade to signed receipts and label it clearly as provider-accountable, not hardware-attested.
- **Source access.** Paywalled or authenticated sources need TLSNotary or user-supplied bytes; TLSNotary is TLS 1.2 only.
- **Latency and cost.** Retrieval + inference + settlement must fit the UX; hold invoices add a manual or automated verification step.
- **CKB storage economics.** Keep capsule bytes small; put the long text off-chain and anchor only hashes.
- **Legal.** "Settlement of real-world agreements" invites regulated activity depending on the vertical; pick a low-risk domain for the demo.

## 7. Recommendation

Build option A, scoped to one vertical, with the capsule schema above and Fiber hold invoices as the payment gate. Confidence: **medium-high** that this is buildable and demoable by 18 Dec; **medium** on the strength of the trust story, which is provider-accountable without a TEE.

The smallest validation that would change the recommendation: run one real model call inside a TEE and verify the quote end to end, including binding the quote hash into the capsule. Until then the product is viable but must be pitched as provider-attested, and phase 2 should add an optimistic dispute layer.

## 8. Prototype outcome (2026-12-14)

A working, UI-less prototype of option A is in `../demo/` and documented in `../demo/README.md`.
It ran against the local CKB devnet and the two devnet Fiber nodes:

- Fiber hold invoice for 5 CKB, payment hash `0x8c01…e345`, payer `Success`, payee invoice `Paid`.
- Capsule schema `inference-capsule/0` signed with the provider's secp256k1 key, anchored in tx
  `0xdd95…ed07`, cell `0xdd95…00000000`, capsule hash `0xe4fa…8190`.
- Verification from the chain bytes passed (digest, recovered provider key, payment/source/output
  hashes). A tampered copy was rejected with `digest mismatch; signature does not recover to
  provider key`.
- Settlement happens only after verification; the failure branch skips `settle_invoice`.

Two things the prototype confirmed and one it exposed:

1. The Fiber hold-invoice gate works as designed; the capsule can carry the payment hash, so
   evidence and payment reference each other.
2. The provider-signature mode is honest and cheap, and is the only mode available here.
3. A hash-string bug initially made every capsule hash identical (hex-decoding canonical JSON).
   It shows why the tamper test must exist: a verifier that only checks "signature exists" would
   have passed. Verification must recompute the digest from the bytes it was given.

### On-chain enforcement (added after the first prototype)

`script-starter/contracts/capsule-verify` is a deployed CKB type script that closes the
"verification only in JavaScript" gap:

- data is framed as `ICAP | version 2 | body_len | payment_hash | source_hash | output_hash |
  anchor_block | body | 65-byte signature`, so a contract reads the commitments at fixed offsets
  and never parses JSON;
- the script recomputes `blake2b256(header || body)` and recovers the signer, comparing
  `blake160(pubkey)` to the type args (the provider identity);
- a capsule cell cannot be rewritten: an input carrying the type script must be recreated with
  identical data, so even a correctly re-signed edit is refused;
- measured 6.9M cycles and a 128 KB binary, well inside the 200M cycle transaction budget.

Devnet evidence against the deployed script: a valid capsule committed; a body tamper rejected
with code 10; a swapped payment hash in the signed header rejected with code 10; a
provider-signed rewrite rejected with code 11.

What it still does not do: relate the JSON body to the header (the header is authoritative for
contracts), and attest that a model ran. The honest framing is unchanged, but the primitive is
now enforceable by other contracts rather than only by our own reader.


