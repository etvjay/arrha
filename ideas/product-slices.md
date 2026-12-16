# Product slices for the attested-capsule primitive

The same primitive — signed capsule committing to a prompt, cited source bytes, an output, a
block reference and a Fiber payment — covers more than reading clauses. Clause reading is one
instance of "turn an unstructured real-world document into a fact a contract can check".

The primitive is always: **hash the evidence, sign the claim, pin the time, pay for it
atomically.** What changes per slice is who supplies the source, what the contract checks, and
who is liable when the reading is wrong.

| Slice | What the capsule commits to | What a contract can enforce | Who pays |
|---|---|---|---|
| 1. Clause and obligation reading | Source document hash, extracted fields (amount, due date, counterparty), reading | Rule over fields: e.g. release escrow when `amount_due` and `due_date` satisfy the agreement | The party relying on the reading, per document |
| 2. Invoice and receivable verification | Invoice PDF hash, PO hash, matched line items, duplicate check | Pay advance or release factoring funds when the invoice matches the PO within tolerance | Financier / buyer |
| 3. Proof of delivery / service completion | Signed delivery note, timestamp, geolocation hash, photo hash | Milestone release when delivery is attested for the right order and window | Buyer, from escrow |
| 4. Parametric triggers | API response hash (weather, price, outage status), source URL, fetch time | Automatic payout when the attested value crosses a threshold | Policy buyer / counterparty |
| 5. Compliance and vendor checks | Document hashes (never the PII), sanctions-list version, pass/fail outputs | Gate a pool or a payment on a valid attestation, with revocation | The regulated party |
| 6. Dispute evidence packs | Bundle of source hashes plus an ordered account of what each says | Arbitration contract reads the pack; both sides fund a bond | Both disputants |
| 7. Agent and model audit trail | Model id/revision, prompt hash, tool calls, output hash, cost | Reproduce or challenge a decision; meter usage | Agent operator or its client |
| 8. Content provenance | Article hash, cited-source hashes, retrieval time | Label or rank content by whether claims trace to pinned sources | Publisher / reader |
| 9. Metered AI APIs | Per-call receipt, keysend micropayment, receipt hash in the response | Prepaid balance cells top up automatically; usage is auditable | API consumer |
| 10. Agreement settlement beyond code | The set of capsules an agreement references, in order | Escrow releases on the conjunction of attested facts; a human arbiter only sees the exception | Both parties |

## What the demo already covers, and what each new slice needs

The prototype proves the mechanism for slices 1, 6 and 10 in skeleton form: a document is
hashed, an answer is signed, the capsule is pinned to a CKB block, payment is bound by hash and
released only after verification.

- Slices 2, 3, 5 need **authenticated source access** (bank, ERP, carrier, sanctions feed). That
  is procurement and integration work, not cryptography. Without TLSNotary or a trusted
  integration, the provider is simply trusted about what the source said.
- Slice 4 needs a **reliable public API** and a dispute rule for API errors. Parametric insurance
  is the cleanest commercial buyer.
- Slice 7 is the most natural fit for an LLM-heavy product and the easiest to demo: the "source"
  is the model's own context and the audit trail is the value.
- Slices 8 and 9 are distribution plays: cheap per call, high volume, Fiber keysend rather than
  hold invoices.
- Slice 10 is where "settlement beyond code" lives, but it only works once at least one slice
  produces facts a contract can compare. It is a composition layer, not a standalone product.

## The line that matters in every slice

A capsule proves **who asserted what, from which bytes, at which block, and that they were
paid**. It does not prove the bytes are true, the reading is legally correct, or the model is
honest. Sell the audit trail and the payment binding; price the liability explicitly; give every
slice an exception path to a human. With no TEE, the honest label is
**provider-accountable attestation**, and the roadmap to stronger trust is a bonded optimistic
layer (challenge window, stake, adjudication) rather than a claim of trustless inference.
