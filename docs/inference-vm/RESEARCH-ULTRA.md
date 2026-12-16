# Ultra research synthesis, 16 December 2026

Five Parallel deep-research runs at the `ultra` processor, one per hackathon focus area. Full reports:
[`metered.md`](../research/metered.md), [`commerce.md`](../research/commerce.md),
[`crossborder.md`](../research/crossborder.md), [`gaming.md`](../research/gaming.md),
[`social.md`](../research/social.md). Every report was given the same factual description of what is
built, including the deployed script hash and the two hard limits (no TEE, no model on chain).

## Verdict per area

| Area | Verdict | Decisive evidence |
|---|---|---|
| Metered services | **Ship here.** One invoice-plus-clause due-date check at a test price of **$0.25** per pair, sold to an AP automation integrator or AP outsourcer. Named discovery account: AvidXchange. Kill gate: three demand tests in 24 hours | Veryfi publishes $0.16 per invoice as the nearest unit price; per-check pricing is normal across document tools; the receipt has a natural object to bind (one answer, one rule set, one payment) |
| Merchant checkout and commerce | **Do not rebuild checkout.** The defensible version is the same AP check sold as a $1 completed check with a 100-check paid pilot. Chargeback work is ancillary because disputes need delivery and authorisation evidence, which the capsule does not provide | Stripe dispute pricing ($15 per dispute, $15 per counter) shows real spend, but dispute evidence is proof of delivery, not an AI reading |
| Regional and cross-border | **Demo only.** Frame as a Singapore-to-Thailand B2B invoice gate on devnet, never as a live corridor. The narrowest real pilot needs a licensed partner in both countries | 6.36% global remittance cost (World Bank Q3 2025) and 65-80% first-presentation refusal (ICC 2022 estimate) are real, but a CBUAE/SPB-style licence is a precondition the team cannot meet before the deadline |
| Gaming and digital goods | **Dead end for this primitive.** If shown at all, label it as a server-judged conditional payment | Store cuts of 15-30%, bundled currency, and regulators who require the operator's own records. Emergent's fair-play policy states AI cannot decide a dispute or final result |
| Social and community payments | **Build the invoice journey, rank the category below metered.** Do not claim verified work | Asks already signs decisions with a Decision Oracle and human approval; the gap is payment-hash binding and CKB-enforced arithmetic, which matters to an auditor more than to an ordinary buyer |

## What the ultra reports changed in our story

1. **"Nobody enforces the content" was wrong.** SarnAI (`agent-output-verifier`, created 1 October
   2026) already advertises per-output JSON Schema and business-rule checks with a signed attestation
   bound to output, schema, rules, request and payment. Its `agent_id` is caller-supplied and its
   receipts are not chain-enforced, but it exists. Our claim must narrow to: a CKB script enforces the
   date arithmetic and verdict consistency, and the Fiber payment hash is inside the signed header.
   Do not say "first", "only", or "novel".
2. **A blockchain receipt has no proven price premium.** A choice-based conjoint study of 234
   procurement managers found interest in third-party verification but no significant willingness to
   pay for blockchain over self-disclosure. The product must sell the check and treat the receipt as
   payment control, never as a premium feature.
3. **The buyer is the outsourcer, not the freelancer.** Both the metered and commerce reports name the
   AP automation integrator or AP outsourcing operations lead, because a check result crossing a
   company boundary is where an independently verifiable record has a job.
4. **The price anchor is per unit, not per hour.** $0.25 against Veryfi's $0.16 per invoice, not $0.75
   against $9.40 of manual labour. The labour comparison flatters the product and is not what this
   buyer prices against.

## What did not change

The build. The ultra reports describe the same winner we already ship: one document pair in, one
structured answer, one rule-checked claim, one payment held until the buyer verifies. No new vertical,
no new rule engine, no new integration. The remaining work is copy, submission, video and deploy.

## Kill gate before spending more on the receipt

1. Show five AP operations people the normal answer and the receipt side by side. Kill if nobody
   changes an approval, release, escalation or evidence-retention step.
2. Ask for a 100-check pilot at $0.25, a budget-owner introduction, or permission to run sanitised
   real documents. Kill if no qualified prospect takes any of the three.
3. Kill if the buyer requires extraction correctness, because no signature can supply it.

## Honest comparison for the submission

| Product | What its receipt proves | What it does not prove |
|---|---|---|
| x402 signed offers and receipts | A server-offered resource and a successful response flow, optionally with a transaction hash | Output correctness; an offer is not proof of payment |
| vet402 | Purchase terms, payment, response hash, outcome, daily anchor | That the response is correct or useful |
| Cairn, Jurat, Attest402 | Payment flow conformance, observed URL or API bytes, integrity and time | Meaning, truth, or business-rule satisfaction |
| SarnAI | Per-output schema and declared business-rule pass/fail with a signed attestation | Truth, and its agent identity is unauthenticated |
| This product | The provider signed this exact answer over these exact document bytes for this exact Fiber payment, and the claim passed CKB date and verdict rules | That the model read the documents correctly, that the invoice is owed, or that money moved beyond the devnet test fee |

The distinguishing combination is a payment hash inside the signed header plus chain-enforced
arithmetic before release. That is a narrow mechanism, not a moat.
