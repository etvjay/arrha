# The settlement compiler

Compile a negotiation in plain words into a term sheet, have both parties sign
the same bytes, anchor it, check the invoice against it, and settle the money
over Fiber only when the check passes. No step asks anyone to understand a
blockchain.

This is the engine behind the flow. There is no page for it yet; the commands
below are the whole interface, and the run in `docs/evidence/settlement-run.txt`
is one uninterrupted devnet execution of all of them.

## The flow, command by command

| Step | Command | What it produces |
|---|---|---|
| 1 | `compile` | A term sheet from the negotiation text, or a list of questions if a term is missing, or a refusal if the text contradicts itself |
| 2 | `ratify` | A buyer signature and a supplier signature over the same sheet digest |
| 3 | `hold` | An invoice for the exact amount, held on the supplier's own Fiber node |
| 4 | `pay` | The buyer pays into the hold; the money stops in flight |
| 5 | `anchor` | The v3 capsule with the sheet, both signatures and the held payment hash |
| 6 | `check` | The invoice is read and measured against the ratified sheet, then anchored with a dated verdict, or refused with a reason |
| 7 | `settle` | The sheet and the check are re-read from the chain, the gate is applied, and only then is the preimage released |
| 8 | `receipt` | One verified record carrying terms, signatures, claim, payment and settlement |

```bash
cd app
node cli/settlement.mjs compile --negotiation-file neg.txt \
  --buyer "Northwind Factors" --supplier "Harbour Logistics" --reference PO-4417
node cli/settlement.mjs ratify <id>
node cli/settlement.mjs hold <id>
node cli/settlement.mjs pay <id>
node cli/settlement.mjs anchor <id> --payment-hash <hash from hold>
node cli/settlement.mjs check <id> --invoice-file invoice.txt --as-of 2027-01-20
node cli/settlement.mjs settle <id>
node cli/settlement.mjs receipt <id>
node cli/settlement.mjs verify-receipt <id>
```

`cli/demo.sh` runs all of it in order, including one deliberate refusal.

## Why the sheet needs no new script

The deployed v3 verifier already enforces exactly what a ratified sheet is: a
claim of "these are the terms, and nobody has committed a due date yet" is
verdict code 3 (`terms_found`) with `due = 0`. The script checks that the terms
are in 0..365 days, that a no-date verdict commits no date, and that the
provider signature covers the bytes. So the sheet is anchored by the verifier
that is already deployed, with both party signatures inside the provider-signed
body. Nothing was redeployed for this feature.

## What the chain enforces, and what it does not

Enforced by the deployed script, on every anchored record:

- `due = invoice_date + terms` for every dated verdict, recomputed from the header integers.
- `terms` in 0..365 days; `due_today` only when the as-of date equals the due date.
- A no-date verdict may not commit a due date.
- The provider signature recovers to the identity in the script args, so a swapped ratifier or an edited term fails.
- The record cannot be edited after anchoring: a change is a different capsule, not a modified one.

Not enforced, and stated in every receipt under `not_judged_by_the_chain`:

- Whether the work in the delivery condition was actually done.
- That a key belongs to a real company. The demo keys are generated on this machine.
- The CKB/USD conversion. It is an operator constant (`SETTLEMENT_CKB_PER_USD`, default 0.002) for the devnet, not a market rate.
- That the invoice document is authentic. The record commits its hash, nothing more.
- That a model read the negotiation or the invoice correctly. That is why ratification sits between compile and money, and why an unreadable invoice anchors `review_needed` instead of guessing.

## Rules the engine will not bend

- A missing term becomes a question, never a default.
- Two different amounts in the negotiation is a refusal (`amount_conflict`), not a choice.
- An invoice that states longer terms than the sheet is refused (`terms_conflict`); the supplier cannot widen the terms by printing them.
- An invoice that cannot be read with confidence anchors `review_needed`, which no gate lets money through.
- A signed body that would not parse as JSON is never signed: `assertJsonBody` refuses it.

## Evidence (devnet)

From `docs/evidence/settlement-run.txt`, session `stmxqrcvpdyrbn44`:

| What | Value |
|---|---|
| Compiled sheet | digest `0xa68b0ec1…8030`, compiler `zai-org/GLM-5.3-Flash` |
| Sheet anchor | tx `0x3b9819a6…cb1e`, block 7971, 3,210-byte frame |
| Dry run of the deployed script on the sheet frame | accepted, 8,603,600 cycles |
| Check refused | `terms_conflict`, ratified net 30 against an invoice claiming net 60 |
| Check anchored | tx `0x48c271a4…1986`, block 7974, verdict `past_due`, due 2027-01-15 = 2026-12-16 + 30 |
| Held payment | `0xdf016325…ec74`, 2,500,000,000 shannons (25 CKB at the demo constant), payee = supplier node `127.0.0.1:21716` |
| Settlement | invoice `Paid`, payment `Success` |
| Receipt re-verification | ok, from the two outpoints alone |

A second refusal, from the earlier session on the same sheet: an invoice of
$15,900 against a ratified $12,500 is refused as `amount_mismatch`, with both
numbers printed.

## Unit and integration tests

`cd app && npm test` — 68 tests, all passing. They cover the schema and every
rejection reason, the five compiler fixtures (clean, discount window, explicit
date, ambiguous, contradiction), ratification (missing party, wrong key, same
key twice, signature over another sheet), the sheet record (edited terms,
missing ratifier, a sheet that commits a date, a fake Fiber claim), the check
rules (amount, cap, terms conflict, invoice after the due date, unreadable),
the settlement gate (nine refusal codes), and the receipt (tampered terms,
tampered digest, false settlement claim, missing record).

## Known limits of this build

- No page yet. The cost of the run is real: two anchored records and a held payment per settlement.
- The buyer and supplier keys are local demo keys. The receipt says so.
- Two early check records from this build are on devnet and unreadable: they were anchored before the JSON-body guard existed, which is why the guard exists now. They are marked `invalid` in the session and are not referenced by any receipt.
- The sheet capsule is 3.2 KB because it carries the full term text and both signatures. That is a capacity cost, not a correctness one.

## Where this goes next

The same capsule and the same verifier work on a per-call rail: an x402
adapter pays first and gets the alleged output, which is the weaker version of
this. The hold is what makes the settlement compiler different, because the
money is committed before the work and released only on a ratified check.
Extracting the capsule, verifier client and compiler into an `inference-vm`
package is a separate step and is not done here.
