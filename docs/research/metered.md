# Sell a Verifiable Invoice Due-Date Check

Pricing and competitor capabilities below are snapshots of public vendor pages reviewed on 16 December 2026. A published price shows that a vendor offers a product at that price; it does not establish sales volume, customer retention, or willingness to switch. The proposed prices for this team's products are hypotheses unless explicitly identified as a vendor benchmark.

## Executive Summary

- **Ship One Narrow Check**: Sell one invoice-plus-terms-clause due-date check, not a generic AI agent or a payment rail. It is the only candidate already aligned with the built invoice/clause flow; keep the question, answer schema, and deterministic rule narrow.
- **Test $0.25 Per Pair**: Veryfi publishes $0.16 per invoice, while its billing unit is one document (up to 15 pages); $0.25 is a proposed price for the extra clause comparison, signed capsule, and buyer-controlled release, not proven willingness to pay [3].
- **Use AvidXchange as a Discovery Account, Not a Claimed Customer**: Its public product materials describe invoice capture, matching, routing, approvals, payments, and accounting-system connections [24]. I found no public evidence that AvidXchange wants an external blockchain receipt; the target account is a hypothesis, not a qualified lead.
- **Metered Checks Fit Better Than Generic Checkout or Tips**: The paid unit is an answer that can be checked against stated rules, and the Fiber hold can be tied to that exact answer. Ordinary checkout proves a purchase flow; social tips and memberships do not normally have a machine-checkable deliverable.
- **Do Not Claim Novelty or Semantic Truth**: x402 and Cairn cover paid API flows, vet402 records paid response evidence, and SarnAI already describes per-output schema and business-rule checks [8][11][6][23]. The distinctive claim here is narrower: a CKB script checks the specified date arithmetic and verdict and binds that capsule to the service-fee payment hash. It does not prove the model interpreted the documents correctly.
- **Disclose the Demo Boundary**: The described model runs off-chain; there is no TEE or ZK proof, and all payments are devnet test funds. The receipt proves a provider signature over hashes and an internally consistent claim under the deployed rules, not factual correctness or settlement of the underlying supplier invoice.
- **Falsify Demand Before Expanding**: In 24 hours, interview AP product and operations buyers, compare the receipt against their existing audit trail, and ask for a pilot commitment at $0.25. If nobody can name a workflow that changes or will share a sample/commitment, stop treating the receipt as a product differentiator.
- **Rank This First for This Primitive**: Metered output checks are the best fit, merchant checkout is second, and social/community payments are third. This is a fit ranking for the team's current primitive, not a claim about market size.

## Five Metered Products, Ranked by Demo Fit

The table separates a proposed offer from the public price of an incumbent. For data enrichment, the $0.28 figure is the arithmetic equivalent of a monthly credit plan, not a published one-off price. The last three products would need new rule sets and should not be added to the two-day demo.

| Rank and product | Buyer and job to be done | Proposed price and incumbent evidence | Billing unit | What the receipt changes / constraint |
|---|---|---|---|---|
| **1. Invoice-plus-clause due-date check** | AP automation integrator, AP outsourcer, or a middle-market AP controller: compare invoice date and amount with payment terms, return a due-date/verdict check. | **Test $0.25 per pair.** Veryfi publishes $0.16 per invoice and $0.08 per receipt; it bills one charge per document, including a document up to 15 pages [3]. Named workflow incumbent/discovery account: AvidXchange, whose materials describe invoice extraction, matching, routing, approvals and payments [24]. | One invoice plus one relevant clause, one answer. | Adds a provider-signed answer hash, source-document hash, payment hash, and rule-checked date verdict; the buyer can verify before releasing the **service fee**. It does not settle the supplier's invoice or prove the clause was interpreted correctly. |
| **2. Per-contract or clause review** | Small law firm or SMB buyer: identify a clause's obligations, dates, or risks before signing or responding to redlines. | **Test $4 per contract.** Dryink lists contract review starting at $4 per contract and describes review before signing and redline response [4]. | One reviewed contract, or one defined clause question if the scope is narrowed. | The receipt could bind a specific document and answer to one payment, useful when review is bought from an outside service. But it cannot certify legal advice or semantic correctness; today's on-chain date rules are not a general contract-review validator. |
| **3. KYC ID-document check** | A fintech onboarding team or identity-verification integrator: record the result of one ID-document and selfie check. | **Test $1.50 per completed check**, matching Stripe Identity's published $1.50 per ID-document verification and selfie, charged on completion; Stripe also lists a $0.50 ID-number lookup [1]. | One completed ID-document verification. | Adds a signed, payment-linked record of which document hash and answer were checked. The receipt does not establish that the ID is genuine or that screening meets a regulatory requirement; a KYC-specific verification rule is not part of the current build. |
| **4. Per-report conformance or audit check** | Accessibility consultant, software vendor, or audit team: buy one repeatable scan/report with evidence of the run and result. | **Test $49 per report**, using Conform's listed one-time $49 report as a price benchmark [9]. Conform itself warns automated tests detect only about 30-40% of WCAG success criteria, so a report is not a full conformance determination [9]. | One scan/report. | A receipt could bind the report to a particular scan, ruleset, time and payment, improving provenance. It cannot convert an incomplete automated scan into proof of full compliance; a new conformance ruleset and data source are required. |
| **5. Per-call data enrichment** | Recruiting, CRM, or lead-data integrator: request one person-profile match and record the returned result. | **Test $0.28 per successful match**, based on People Data Labs' $98/month plan for 350 credits and one credit per successful enrichment request [12][13]. This is an effective subscription-plan unit cost, not a true pay-as-you-go quote. PDL says a successful request returns at least one matched record [13][19]. | One successful enrichment response. | Makes a paid result's input/output hashes and payment auditable. A hash receipt alone cannot establish profile accuracy, freshness, or reuse rights; this has the weakest fit with the current invoice/date script and creates additional privacy design work. |

The invoice check wins on two-day feasibility, not on proven demand. The public prices are useful anchors but compare different scopes: OCR, legal review, ID verification, accessibility reporting, and enrichment are not interchangeable products. No public source reviewed establishes that buyers would pay extra specifically for a blockchain receipt.

## Competitive Picture as of 16 December 2026

| Product | What its receipt, signature, or report proves | What it does not prove / distinction from this capsule |
|---|---|---|
| **x402 Signed Offers & Receipts extension** | The server-signed offer binds a resource, network, amount, pay-to address, and expiry; a signed receipt records a successful-response service flow and fields such as resource, payer, network, issue time, and optionally a transaction hash [8]. | An offer is not proof of payment. The receipt does not prove output correctness; an optional transaction hash is not by itself proof of settlement finality [8]. It is a general payment artifact, not a per-invoice date-rule validator. |
| **Cairn** | Its flow checks payment status, recipient, payer, and memo; where the transaction has no memo, the wallet can sign a message linking the transaction to the question [11]. | The payment evidence does not validate whether the returned answer is correct or whether the model read the source properly [11]. |
| **Jurat** | A signed URL snapshot records the canonical URL, fetch time, status, content type, length, body hash, and archived bytes; its conformance report records Jurat's observations about declared paid API operations and related service behavior [16][18]. | The snapshot proves what Jurat observed, not whether it was true. The conformance report is not a semantic answer verifier, and the pages reviewed did not document a separate transaction-linked payment-receipt schema [16][18]. |
| **vet402** | Its signed purchase receipt records terms, payment, response hash, outcome and related identifiers; the receipt's signature/hash and inclusion in an anchored daily payload provide evidence that the record was not changed and was included by that time [6]. | It explicitly does not prove that a response is correct or useful, that future delivery will occur, or that the seller agreed to anything outside the observed purchase [6]. |
| **Portkey** | The reviewed docs describe a model/provider gateway and logs containing time, model, tokens, cost, and request/response data, with a Do Not Track option that omits content [21][5]. | The pages reviewed do not document a signed payment receipt or semantic per-check verifier; logs are not the same thing as a buyer-verified, payment-bound claim [21][5]. |
| **SarnAI agent-output-verifier** | This is the closest direct competitor found: it advertises per-output JSON Schema and business-rule checks, pass/fail results, fix hints, and a signed attestation/receipt bound to output, schema, rules, request and payment [23]. Its repository metadata says it was created 1 October 2026 [23]. | It verifies structure and declared deterministic rules, not factual truth or semantic correctness; its `agent_id` is caller-supplied and unauthenticated [23]. This rules out claiming that CKB is the first product to verify paid AI output. |
| **Invoance** | It records a model call's input/output, provider, model, version and time with hashes and a tenant Ed25519 signature, supporting integrity and issuer verification [20][22]. | Hashes and signatures do not establish that the output is correct or appropriate; the reviewed pages describe call provenance, not a rule-based invoice check [20][22]. |
| **Attest402** | It captures exact public web/API response bytes, hashes and timestamps/signs the evidence for offline verification [15]. | It proves an observation and its integrity/time, not truth, legality, authorship, or that the observed content satisfies a business rule [15]. |

The competitive opening is therefore not "signed receipts are new." x402 and Cairn focus on payment flow; vet402 focuses on purchase evidence; Jurat and Attest402 focus on observed web/API evidence; Portkey focuses on model routing/logging. SarnAI already performs deterministic per-output checks. The team's credible distinction is the combination of a CKB-enforced invoice-date rule with a Fiber payment hash and a buyer-controlled hold/release. That is a narrow combination, not a moat until a buyer shows that this verification changes a workflow.

## Winner: $0.25 Due-Date Check for AvidXchange

**Product:** Invoice Due-Date Receipt. **Target account:** AvidXchange, specifically an AP product or partner-engineering lead; the daily user would be an AP controller or AP operations lead at a middle-market customer. AvidXchange is a named discovery account, not a known customer or qualified prospect. Its public materials describe an AP automation workflow, but do not state demand for an externally signed CKB receipt [24].

**Price:** $0.25 per invoice-plus-clause pair, shown as a test price. It is above Veryfi's $0.16 per invoice list price because this offer also compares payment terms and produces a payment-bound receipt; that difference is a hypothesis, not validated willingness to pay [3]. **Billing unit:** one submitted invoice and one applicable terms clause. **Pitch:** "Pay $0.25 for an invoice-plus-clause due-date check, and release the service fee only after verifying that the provider-signed CKB receipt is tied to your documents, answer, and Fiber payment and passes the stated date rules."

Why might this buyer choose it over alternatives? For an AP platform or outsourcer consuming an external model/service, the capsule gives the buyer an independently checkable link among document hashes, the answer, the exact service-fee payment, and the deterministic date verdict. x402 can provide generic signed offer/receipt metadata, while SarnAI already checks output schema and business rules; neither is a reason to claim superiority in general. The proposed advantage is the specific CKB rule enforcement and Fiber hold/release composition. If AvidXchange performs the check entirely inside its own trusted system, ordinary application logs or AP workflow controls may be enough, and an external chain receipt may add no value.

**Two-day scope:**

1. **Day 1:** Freeze the product to the existing invoice-plus-clause flow. Set one displayed unit price, one question, one JSON result shape, and one pass/fail explanation. Reuse the current Fiber hold, signed capsule, CKB type-script checks, and hosted page; do not add KYC, enrichment, or generic contract review.
2. **Day 2:** Exercise the valid path and both existing refusal paths (tampered capsule and contradicted verdict). Make the page explain what each verification check means and what it cannot establish. Record one end-to-end video: submit documents, pay with devnet test funds, inspect the answer/receipt, verify, then show a rejected tamper or contradiction. Keep a visible limitation notice on the hosted page and in the video.

**What is mocked or not in scope:** The demo uses CKB devnet and test funds, so it is not a real-money sale; $0.25 is a pricing hypothesis, not collected commercial revenue. Do not imply an AvidXchange, ERP, or BPO integration, production SLA, or real supplier-invoice settlement. The model is off-chain, not on CKB-VM. The described system has no TEE or ZK proof. The on-chain rule verifies signature recovery, consistency between header/body, and the specified date/verdict constraints; it does not prove the model read or understood the source documents correctly. It also does not release the underlying supplier payment; it controls only the service fee described in the system design.

**Strongest argument against the winner:** AP platforms already automate capture, matching, routing, approvals, payments and accounting connections, so an internal check may be cheaper and easier to audit in existing software [24]. Even if the output receipt is useful, a provider signature cannot cure a bad extraction or a wrong interpretation of the clause. The two-day demo can show rule enforcement, not customer value or correctness.

## Three Demand Tests That Can Kill the Idea Within 24 Hours

These are proposed tests, not evidence that demand already exists.

1. **Workflow interview:** Contact the AvidXchange AP product/partner-engineering role and four AP controllers, AP outsourcing leads, or AP automation integrators. Show the one-screen flow and a normal AP approval/log beside the CKB receipt. Ask what work changes when the receipt is present. **Kill** if nobody can name a cross-company audit, reconciliation, dispute, or approval step that changes, or if they say the existing log is sufficient. AvidXchange's public workflow makes it a relevant discovery target, but not a buyer already asking for this [24].
2. **Blind proof comparison:** With three AP operations teams or service providers, show the same sample result first as a normal JSON answer and then with the receipt and rule checks. Ask each person to explain what they would independently verify and what decision they would make differently. **Kill** if the receipt only looks reassuring, but nobody changes approval, release, escalation, or evidence retention; also kill if they require semantic correctness that the current signature/rules cannot provide. Use only permissioned, appropriately redacted documents.
3. **Price and commitment ask:** Offer a 100-check pilot at $0.25 per invoice-plus-clause pair to qualified interviewees; request a written pilot commitment, a budget-owner introduction, or permission to test on a small set of sanitized real examples. **Kill** if zero qualified prospects will take one of those steps. A devnet payment is not a willingness-to-pay signal because it uses test funds.

Do not use positive comments, demo views, or test-fund payments as substitutes for a committed buyer, data sample, or budget conversation. The quickest useful result is a clean rejection of the idea if no workflow owner values the receipt.

## Ranking Against Checkout and Social Payments

This ranks fit for the team's current proof primitive, not market opportunity overall.

| Rank | Area | Why it fits or does not fit this primitive | Decision |
|---|---|---|---|
| **1** | **Metered services and pay-as-you-go access** | Each unit is a discrete answer or check; the buyer can inspect the result, verify the exact receipt, and decide whether to release the service fee. The payment hash and rule-checked claim map directly to that unit. | Ship the invoice due-date check first; validate incremental value over ordinary API logs and existing AP controls. |
| **2** | **Merchant checkout/commerce** | Checkout is naturally user-facing, but a purchase receipt usually proves a transaction, not that a delivered recommendation or product fact is correct. At very low check prices, card economics can also be awkward: Stripe lists 2.9% plus $0.30 for a successful domestic online card transaction, so the $0.30 fixed component alone exceeds a $0.25 check. That is a card-price illustration, not a Fiber fee comparison [25]. | Do not pivot to generic checkout unless the product's central value is a verifiable digital deliverable. |
| **3** | **Social/community payments** | Tips and memberships are real user-facing payment patterns, but payment is typically for support or access, not for a deterministic claim that can be checked against a document. Ko-fi lists 0% service fee on one-time tips for its free/no-Standard setup and 5% on memberships, with payment processor fees still applying [26]. | Lowest fit: a signed receipt adds little unless the community sells a specific, verifiable output. |

## Synthesis

The key contrast is **what is being vouched for**. A generic x402 or Cairn flow can show that a paid request was made and a service response followed; vet402 can preserve purchase terms and response evidence; Jurat and Attest402 can preserve what a public endpoint returned; Portkey can log model usage; SarnAI can test output against declared schemas and business rules [8][11][6][16][23][15][21]. The proposed CKB capsule should be described as another integrity-and-rule artifact, with the particular advantage that the service fee is tied to a buyer-verifiable CKB rule check before release. It should not be marketed as proof that an AI answer is true.

On **scope and mechanism**, commerce and social payments are broader but their receipts are weakly connected to the correctness of an answer. Metered checks have a more natural proof object: one answer, one rule set, one payment. On **trade-offs**, the exact rule improves deterministic validation but narrows the supported use case and can still encode a mistaken assumption about how contractual terms are interpreted. On **evidence**, published vendors show meaningful price benchmarks, but there is no public evidence here that AvidXchange or another buyer pays a premium for this kind of receipt. On **time horizon**, the current demo is viable in two days precisely because the date-check vertical already exists; adding identity, accessibility, or enrichment would require new rules and would distract from validating demand.

So the decision is to ship a sharply labeled $0.25 invoice-plus-clause check for a discovery conversation with AvidXchange, and to treat the first day of buyer tests as a kill gate. If a real AP buyer does not care about independently checking the service result and controlling release of that specific fee, the right conclusion is not to add more cryptography. It is that this workflow does not yet need the receipt.

## References

1. *Stripe Identity | Identity Verification for Payments*. https://stripe.com/identity
2. *Pricing, Contract Review from £10 (No Subscription) | Ookulli*. https://www.ookulli.com/pricing
3. *Veryfi Pricing | OCR API from $0.08/receipt*. https://www.veryfi.com/ocr-api-pricing
4. *Dryink — AI Contract Review, Pay Per Contract. Word Redlines on Your Playbook.*. https://dryink.ai/pricing
5. *AI Gateway*. https://portkey.ai/docs/product/ai-gateway
6. *Signed purchase receipts for x402 purchases | vet402*. https://vet402.com/docs/receipts
7. *x402 payments: how buying from jurat works | jurat docs*. https://jurat.dev/docs/payments
8. *Signed Offers & Receipts*. https://docs.x402.org/extensions/offer-receipt
9. *Pricing — Conform*. https://useconform.com/pricing
10. *Pricing - $0.50 per Document, First Document on Us | TamperCheck.ai*. https://tampercheck.ai/pricing
11. *The protocol — Cairn*. https://cairnwake.com/protocol.html
12. *Person Data Pricing, Plans & Credits | People Data Labs*. https://peopledatalabs.com/pricing/person
13. *How credits work*. https://docs.peopledatalabs.com/support/billing/how-credits-work
14. *Pre-flight: check an x402 endpoint before you pay it | jurat docs*. https://jurat.dev/docs/preflight
15. *Attest402 — Signed evidence of any public web or API response*. https://attest402.com/
16. *Notarized URL snapshots and offline verification | jurat docs*. https://jurat.dev/docs/attestations
17. *Pricing | EnrichmentAPI*. http://enrichmentapi.com/pricing
18. *Signed conformance reports for x402 services | jurat docs*. https://jurat.dev/docs/conformance
19. *Person Enrichment API | People Data Labs*. https://www.peopledatalabs.com/person-data/enrichment-api
20. *AI Attestations API | Invoance*. https://www.invoance.com/developers/ai-attestations
21. *Logs*. https://portkey.ai/docs/product/observability/logs
22. *Verifying attestations | Invoance*. https://www.invoance.com/developers/ai-attestations/verification
23. *GitHub - sarnai-dev/agent-output-verifier: Independent verification of AI agent output before you pay: check an AI agent's JSON against your JSON Schema and business rules (totals, unique IDs). Signed attestation and receipt over MCP and REST. By SarnAI. · GitHub*. https://github.com/sarnai-dev/agent-output-verifier
24. *Accounts Payable Automation Software | AvidXchange*. https://www.avidxchange.com/solutions/accounts-payable-automation
25. *Stripe Pricing & Fees | Simple, Transparent Pricing*. https://stripe.com/pricing
26. *Ko-fi Pricing | Just 0-5% fees*. https://ko-fi.com/pricing
27. *AI-Powered AP Automation Software | Tipalti*. https://tipalti.com/ap-automation
