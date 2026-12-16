# Sell the Receipt Where It Changes the Payment Decision

## Executive Summary

- **Checkout Is Not the Wedge**: Existing Fiber products already cover payment acceptance, checkout flows, and merchant dashboards, while the direct procurement study found no significant blockchain value or willingness-to-pay premium [3][5][30]. Do not pitch another checkout layer; attach the receipt to a paid, narrow document-check service.
- **The Closest Product Is an AP Exception Check**: The current invoice-plus-clause workflow can check invoice terms and dates, but a true three-way match requires the purchase order, receiving report, and supplier invoice [33]. Call it a contract-to-invoice terms check, not a three-way match.
- **Chargebacks Have Costs, but Need Different Evidence**: A 2026 Mastercard/Javelin study puts merchant third-party fees at $46 and internal costs at $82 per chargeback, or $128 combined [13]. Dispute decisions still depend on transaction authorization and service or delivery evidence, which the current capsule does not establish [14].
- **Invoice Finance Has More at Risk Than This Check Can Clear**: A British Business Bank example advances GBP 400,000 against GBP 500,000 of receivables at an 80% advance rate, but lender review also considers accounts, the debtor book, and creditworthiness [28]. The current two-document check cannot underwrite that risk.
- **AP Labor Cost Is a Weak Price Anchor**: APQC reports a $6.50 median total cost per AP invoice, but that includes more than manual review and is not an exception-only cost [27]. A proposed $1 check is a pilot hypothesis, not demonstrated willingness to pay.
- **Independent Records Have Mixed, Indirect Evidence**: In a conjoint study of 234 procurement managers, third-party verification had appeal, but blockchain did not show a significant perceived-value effect or WTP premium [30]. Consumer traceability results are hypothetical and do not establish demand for B2B invoice checks [31].
- **Recommendation**: Build and present an `AP Contract-to-Invoice Terms Check Receipt` for an AP outsourcer or review team. Make the receipt a condition for releasing the small check fee, not a claim that it validates or pays the underlying supplier invoice. On the evidence available, this metered service has a shorter pilot path than a new merchant-checkout product; that is a product judgment, not validated demand.

## Three Buyer Workflows and Their Real Stakes

| Candidate product | Buyer and role | Money at stake per case | Current manual-step cost | Evidence the buyer must produce | Fit with the existing build |
|---|---|---|---|---|---|
| **Pre-submission chargeback evidence check** | Ecommerce merchant's chargeback or payments-operations manager | The disputed sale amount is at risk; the sources reviewed do not give a general average transaction amount. Separately, Mastercard/Javelin reports $46 in third-party fees plus $82 in internal costs per dispute ($128 combined), which is a process-cost benchmark, not the transaction principal or a pure labor estimate [13]. | The same $128 combined benchmark is useful for sizing pain, but it does not isolate the cost of the manual evidence-assembly step [13]. | Order/receipt or contract, proof of service or delivery, full delivery address, and authorization indicators such as AVS, CVC, 3-D Secure, or IP match [14]. | **Poor fit.** An invoice and clause do not prove shipment, delivery, cardholder authorization, or service performance. A signed capsule might preserve what was checked, but it does not replace the evidence a dispute reviewer needs. |
| **Invoice-financing document-pack check** | Factoring lender's receivables-underwriting or invoice-verification manager | The receivable and requested advance. In a British Business Bank example, an 80% advance on GBP 500,000 owed is GBP 400,000; this is an example, not a typical case size [28]. | No comparable manual review cost per financing pack was found in the cited public sources. Do not substitute a general factoring fee or advance rate for labor cost. | Invoice and outstanding-invoice schedule, latest accounts, credit information, and evidence about debtor quality/payment likelihood; providers may perform credit checks [28]. | **Poor fit.** The present check does not authenticate the receivable, reconcile the ledger, evaluate the debtor, or establish creditworthiness. Its date/terms result is one small field in a larger underwriting decision. |
| **Marketplace/AP contract-to-invoice terms exception check** | AP BPO operations director, invoice-review team lead, or marketplace AP controller | The invoice or disputed line held for review; the sources reviewed do not establish a standard dollar amount per exception. The consequence can include paying for goods not received. | APQC's median total cost is $6.50 per invoice across a 6,546-company benchmark, but that is an all-in process figure, not the manual cost of an exception [27]. | For the proposed narrow check: the relevant contract clause and invoice. For a real three-way match: purchase order, receiving report, and supplier invoice [33]. | **Best fit, if narrowly named.** The current two-document flow can check clause terms against invoice dates and amount claims. It is not a PO/receipt match and cannot confirm goods receipt. |

**Decision:** Only the AP exception workflow matches the documents and rule checks already built. Even there, sell a terms/date exception check, not “automated AP approval” or “three-way matching.” For the finance case, the possible advance is larger, but so is the missing evidence burden; chargebacks have a measurable cost but require delivery and authorization evidence outside this product's scope.

## Published Price Anchors: Different Units, Not Direct Substitutes

Vendor price pages below are reported as visible on **16 December 2026**. Where the page excerpt did not show a publication or update date, that is an access date, not a claimed publication date.

| Vendor and category | Public price and unit | Price-page date and relevance |
|---|---|---|
| **Cbdefend - dispute management** | Contingency: 25% of recovered funds, no monthly fee and no-win/no-fee. Managed: $1,450/month plus 12%, up to 150 disputes. Program Recovery: $3,900/month plus 10% [20]. | Undated price page; checked 2026-12-16. These are recovery-linked and managed-service prices, not a price for an evidence hash. |
| **Disputelock - dispute management** | Starter: 25% of recovered revenue and $0 monthly. Growth: $499/month plus 18% ($415/month with annual billing). Listed event charges include $29 for Ethoca/CDRN alerts, $19 for Visa RDR resolution, and $2.50 per deflection [21]. | Undated price page; checked 2026-12-16. The alert, resolution, and deflection charges are not interchangeable with a per-dispute evidence-check fee. |
| **Stripe Identity - ID document verification** | $1.50 per completed document verification with selfie [6]. | Undated pricing page; checked 2026-12-16. Identity verification is adjacent price context, not invoice verification. |
| **Sumsub - identity verification** | Basic: $1.35 per verification; Compliance: $1.85 per verification [12]. | Undated pricing page; checked 2026-12-16. The unit is a verification, not necessarily a single document. |
| **Google Cloud Document AI - form parsing** | $30 per 1,000 pages for the first 1 million pages, then $20 per 1,000 pages [2]. | Undated pricing page; checked 2026-12-16. This is document parsing/extraction, not an assurance that an invoice's meaning or claim is correct. |
| **Nexus AP - AP software** | Starter: $199/month, or $159/month billed annually; Growth: $699/month, or $579/month billed annually. The page describes unlimited users and does not offer a per-seat price [18]. | Undated pricing page; checked 2026-12-16. Package pricing, not a seat quote. |
| **Precoro - procurement/AP software** | Core starts at $499/month billed annually; Automation at $999/month billed annually; Enterprise is custom [17]. | Undated pricing page; checked 2026-12-16. Public plan prices, but no per-seat figure is disclosed in the cited material [17]. |
| **Tipalti - AP and payments** | AP starts at $99/month; Mass Payments at $249/month. The pricing describes subscription plus transaction charges and no per-user fee [19]. | Undated pricing page; checked 2026-12-16. Not a published per-seat matching price. |

**Pricing implication:** Do not claim the proposed $1 check undercuts a verified market rate for invoice review. The public comparables are recovery percentages, identity verifications, page parsing, or AP software subscriptions. The AP vendors reviewed publish plan/package pricing rather than a simple seat rate, and none validates a $1 per-invoice-check willingness to pay.

## Does an Independently Verifiable Record Change Outcomes?

The most direct B2B evidence is cautionary. A choice-based conjoint study with **234 procurement managers** found interest in third-party-verified transparency, but did not find a significant willingness-to-pay premium over self-disclosure or significant perceived value attributable to blockchain [30]. These were stated choices in a study, not observed purchases; the study also notes limitations around its choice setup and information conditions [30]. The practical takeaway is not that no buyer values auditability. It is that a blockchain receipt alone is not proven to change procurement economics.

There is positive but weaker adjacent evidence. Two hypothetical U.S. grocery-shopping surveys involving 994 participants reported median stated willingness to pay of about $1.45 for access to traceability information and an additional $0.33-$0.38 for blockchain verification [31]. The authors characterize the choices as hypothetical, not actual purchases [31]. A wine supply-chain case study reports better data visibility and reduced duplication across two supply chains, while also finding that shared records did not remove the need to establish trust [32]. Neither result demonstrates demand for a paid AP document check.

The strongest operational counter-signal comes from how disputes are actually assembled. Stripe routes dispute responses through its Dashboard or API and asks for evidence such as proof of service/delivery, full shipping address, signed receipts or contracts, and authorization indicators [14]. That evidence supports a precise caution: a chain-anchored record of what a model checked is not a substitute for proof that an order was authorized or delivered. The sources do **not** prove that buyers only care about delivery proof or platform dashboards; rather, they show that established workflows require those records and that the current capsule is not among the listed substitutes.

**Decision:** Treat the receipt as an integrity and payment-control feature, not as an outcome-improvement claim. Test whether an AP operator will pay for it; do not claim it increases chargeback win rates, funding approvals, or supplier-payment correctness.

## Fiber/CKB Commerce Already Covers Checkout and Payment Acceptance

| Existing product | What the public material describes | Remaining gap for this team |
|---|---|---|
| **Fiber Checkout** | Listed as a checkout/payment flow for accepting Fiber-based payments [3]. | It addresses payment acceptance; the reviewed description does not show a paid check result bound to source-document and answer hashes. |
| **fiber-checkout** | Community React library that creates a Fiber invoice, renders a QR code, polls settlement, and handles expiry/success/failure states [9]. | Checkout UI and settlement states, not semantic document review or an output-bound receipt. |
| **FiberFlow** | An Aug. 3, 2026 project post describes self-hosted merchant checkout, dashboard, invoice API, webhooks, and a sample Next.js store; the post says it was actively developing and had no Shopify/WooCommerce plugin [5]. | Merchant operations and integration surface, rather than proof of what an AI check returned. The post also recommends testnet for use [5]. |
| **Fiber402** | Repository description frames it as an agent with a Fiber wallet paying for on-chain data via Fiber micropayments and x402; the repository was created March 14, 2026 [23]. | Agent payment/data access, not a human-facing AP exception workflow. |
| **Fiber Pay, Fiber SDK, Fiber Studio** | The Fiber showcase also lists an AI-friendly CLI/toolchain, SDK, and desktop/node tooling [3]. | Developer and node/payment tooling, not a buyer-facing evidence review product. |

Fiber's hold invoice can hold payment until settlement conditions are met, and the receiver can settle by revealing the preimage; expiry or cancellation behavior controls the payment state [4]. But the hold itself does not establish delivery or the truth of a real-world claim [4].

The potential gap is therefore narrow: **a paid, buyer-facing check whose signed output is bound to the exact input-document hash and exact Fiber payment, with on-chain rules that reject internally inconsistent claims.** In the reviewed Fiber materials, I found checkout and payment acceptance products, but no evidence of an equivalent output-bound document-check receipt. Avoid presenting the product as a novel checkout rail.

## Winner and Two-Day Build: AP Contract-to-Invoice Terms Check Receipt

**Product and buyer.** Name the SKU **AP Contract-to-Invoice Terms Check Receipt**. The first buyer persona should be an AP outsourcing firm's operations director or invoice-review team lead, with a marketplace AP controller as a second prospect. The use case is an exception queue where a reviewer already has a contract clause and invoice and wants a dated, attributable check before deciding what to do next.

**Offer and exact check.** Test **$1 per completed check**, with a **100-check, $100 paid pilot**. That is a pricing experiment, not a published market price or evidence of willingness to pay. The check should extract the invoice date, payment terms in days, amount, and as-of date; compute the due date; and return the specified verdict such as `past_due`, `due_today`, `terms found`, or `review needed`. The existing on-chain rules check the date arithmetic, the maximum term, and verdict/date consistency, as described in your build brief. Do not label this a three-way match unless the product also checks the purchase order and receiving report.

**What the receipt proves.** Under the supplied system description, the capsule binds the Fiber payment hash, source-document hash, answer hash, anchor block, and declared claim; the provider's secp256k1 signature covers the header and canonical body. The deployed CKB script validates the signature recovery, header/body agreement, and the stated date/verdict constraints. This makes the receipt useful as proof that the provider signed this exact answer for these exact document bytes and this exact check payment, and that the declared fields passed the script's internal rules.

It does **not** prove that the documents are genuine, that the model read them correctly, that the amount is owed, that goods were received, or that the answer is legally or commercially correct. There is no TEE or zero-knowledge proof, and CKB-VM does not run the model. The Fiber hold invoice is for the **check fee**; it is not a hold or escrow for the supplier's invoice. The buyer can make release of the small check fee conditional on verifying the capsule, but do not imply that the supplier payment should be released because of this receipt.

**What to show and disclose.** Your stated hackathon rules require a user-facing product and an explicit statement of what is mocked; infrastructure-only entries are ineligible [7]. The rules also ask entrants to say what works and what is mocked [7]. With your stated deadline of **18 December 2026, 23:59 UTC**, preserve the existing one-page flow and demonstrate the rejection path [7]. Suggested on-screen disclosure:

> Live in this demo: one invoice and one contract clause, the model-generated structured answer, Fiber hold invoice, provider-signed capsule, CKB devnet anchoring and validation, and rejection of tampered or contradicted capsules. Demo-only: devnet and test funds; no production/mainnet settlement, ERP/AP/marketplace connector, purchase-order/receiving-report match, or external delivery, debtor, or credit check. The model is live as described, but its document-reading accuracy is not independently proven; there is no TEE or zero-knowledge proof.

**Top failure mode.** An AP buyer may see the receipt as a signed record of a potentially wrong extraction, rather than evidence that reduces operational risk. The procurement conjoint's lack of a significant blockchain WTP premium reinforces that risk [30]. The pilot must measure reviewer time saved, exception disposition agreement, and willingness to pay; the capsule itself is not proof of those outcomes.

## Synthesis: Meter the AP Check, Do Not Rebuild Checkout

| Dimension | Merchant checkout/chargeback product | Metered AP document-check service |
|---|---|---|
| Buyer decision | Merchant accepts payment or assembles evidence for a card dispute; existing dispute systems require delivery and authorization evidence [14]. | AP reviewer assesses a specific clause/invoice exception; the existing prototype already accepts this document pair, subject to human review. |
| Role of the receipt | A CKB receipt does not establish cardholder authorization or delivery, so it is ancillary to the evidence that platforms request [14]. | The receipt can be central to settling the fee for the check because the payment hash and signed result are linked. It remains ancillary to the ultimate supplier-payment decision. |
| Competitive baseline | Fiber Checkout, fiber-checkout, and FiberFlow already describe checkout, invoice, and merchant-management functions [3][9][5]. | AP software is commonly priced as a subscription/package, while a per-check paid pilot is a different unit; public sources do not validate the proposed $1 price [18][17]. |
| Evidence of demand | High dispute costs are documented, but no cited source establishes that a blockchain receipt improves dispute outcomes [13][14]. | Direct blockchain WTP evidence is weak, but the buyer can trial the precise document task without waiting for a checkout integration [30]. |
| Two-day/pilot path | Requires a merchant/gateway or dispute-workflow integration and the missing delivery/authorization data; it risks duplicating existing Fiber checkout tools. | A manually uploaded 100-case pilot can use the current two-document flow and settle the check fee against the verified receipt. This is the team's best path to a paying pilot, as a reasoned product judgment, not a confirmed buyer commitment. |

**Bottom line:** Within merchant checkout and commerce, there is not enough evidence to claim a new checkout product where a CKB receipt changes the buyer's underlying purchase or settlement decision. The most defensible build is a **metered AP Contract-to-Invoice Terms Check Receipt**: sell the check, make the receipt govern payment for that check, and keep the underlying AP decision with the buyer. Compared with chargeback preparation or invoice-finance underwriting, it has the shortest path to a small paid pilot because it matches the existing inputs and can be tested through manual upload. The make-or-break question after the hackathon is not whether the script rejects contradictions; it is whether an AP review team pays for a narrow, auditable check that still requires a human to trust the extracted answer.

## References

1. *B2B and Digital Payments Tracker Series Report Recovering Revenue: A Merchant’s Guide to Automated Chargeback Management*. https://www.americanexpress.com/content/dam/amex/us/merchant/pdf/bcfm/PYMNTS-Recovering-Revenue-Tracker-August-2024.pdf
2. *Document AI pricing | Google Cloud*. https://cloud.google.com/products/document-ai/pricing
3. *Projects Built on Fiber | Fiber Network*. https://www.fiber.world/showcase
4. *Hold Invoice | Fiber Network*. https://www.fiber.world/docs/concept/payments/hold-invoice
5. *FiberFlow — self-hosted merchant payments for Fiber (try the live demo) - Applications & Ecosystem - Nervos Talk*. https://talk.nervos.org/t/fiberflow-self-hosted-merchant-payments-for-fiber-try-the-live-demo/10574
6. *Stripe Identity | Identity Verification for Payments*. https://stripe.com/identity
7. *Show Me the Use Case: Fiber Network Product Hackathon announcement! - Announcements & Meta - Nervos Talk*. https://talk.nervos.org/t/show-me-the-use-case-fiber-network-product-hackathon-announcement/11371
8. *What is the true cost of a chargeback for businesses? | Mastercard Global*. https://www.mastercard.com/global/en/news-and-trends/Insights/2025/what-s-the-true-cost-of-a-chargeback-in-2025.html
9. *fiber-checkout | Fiber Network*. https://www.fiber.world/docs/build/community-sdk/fiber-checkout
10. *The chargeback window of opportunity:*. https://www.mastercard.com/content/dam/mccom/shared/news-and-trends/insights/2025/2025-global-chargebacks-outlook/pdf/2025-state-of-chargebacks-report.pdf
11. *Invoice Finance Checklist | British Business Bank*. https://www.british-business-bank.co.uk/businesses/business-guidance/guidance-articles/finance/invoice-finance-checklist
12. *Pricing Structure and Plans | Sumsub*. https://sumsub.com/pricing3
13. *Chargebacks:*. https://www.mastercard.com/content/dam/mccom/shared/news-and-trends/insights/2026/2026-javelin-chargebacks-white/2026%20Chargebacks%20Javelin%20White%20Paper.pdf
14. *Dispute evidence best practices*. https://docs.stripe.com/disputes/best-practices
15. *Dispute sample evidence packets*. https://docs.stripe.com/disputes/visual-evidence
16. *Respond to disputes | Stripe Documentation*. https://docs.stripe.com/disputes/responding
17. *Precoro Pricing | Procurement Software That Pays Off*. https://precoro.com/pricing
18. *Pricing | AP Automation Starting at $199/month | Nexus AP*. https://www.nexusap.com/pricing
19. *Pricing and Plans | Tipalti*. https://tipalti.com/pricing/
20. *Chargeback Management Pricing | Contingency & Managed Plans | Cbdefend*. https://www.cbdefend.com/pricing
21. *Pricing — Pay When We Win | Disputelock*. https://www.disputelock.com/pricing
22. *Chargeback Management Pricing and Representment Cost*. https://customerexperience.io/blog/chargeback-management-services-pricing-representment-cost
23. *GitHub - David-Pjs/fiber402: An autonomous AI agent with its own wallet. It pays for on-chain data using CKB Fiber Network micropayments via the x402 protocol no subscriptions, no credit cards, pay for exactly what you use. · GitHub*. https://github.com/David-Pjs/fiber402
24. *GitHub - Jeremicarose/FiberAgentPay: AI agents that autonomously execute micropayment strategies via Fiber Network payment channels on CKB — DCA, streaming payments, agent-to-agent commerce. · GitHub*. https://github.com/Jeremicarose/FiberAgentPay
25. *Fiber Network: An Open Payment Network for the Digital Economy*. https://www.nervos.org/knowledge-base/fiber_network
26. *Ardent Partners - The State of ePayables 2024 -*. https://d15fjz85703yz4.cloudfront.net/7117/2227/2612/ardent-partners-state-of-epayables-2024-money-never-sleeps-PAX-NA-SRR-2406-2585.pdf
27. *Total cost to perform the process "process accounts payable (AP)" per invoice processed | APQC*. https://www.apqc.org/resources/benchmarking/open-standards-benchmarking/measures/total-cost-perform-process-process-19
28. *Invoice finance | British Business Bank*. https://www.british-business-bank.co.uk/businesses/business-guidance/guidance-articles/finance/invoice-finance
29. *What is invoice financing and how does it work? | Allianz Trade UK*. https://www.allianz-trade.com/en_GB/insights/protect-revenues/what-is-invoice-financing-and-how-does-it-work.html
30. *“Putting your money where your mouth is”: An empirical study on buyers’ preferences and willingness to pay for blockchain-enabled sustainable supply chain transparency - ScienceDirect*. https://www.sciencedirect.com/science/article/pii/S1478409224000062
31. *Consumer willingness-to-pay for blockchain-based QR code traceability of leafy greens | PLOS One*. https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0331614
32. *The impact of a blockchain platform on trust in established relationships: a case study of wine supply chains - ScienceDirect*. https://sciencedirect.com/science/article/pii/S1359854622000223
33. *Mastering Three-Way Matching in Accounts Payable | GEP Guide*. https://www.gep.com/info-guide/three-way-matching-accounts-payable-guide
34. *Guide to Resolving Match Exceptions*. https://portal.ct.gov/core-ct/-/media/core-ct/pdf/financials-kb/accounts-payable-training-information/guide-to-resolving-match-exceptions.pdf?rev=c13c447e641b4f08a9ed3061c87c528b
35. *NetSuite Applications Suite - 3 Way Match Vendor Bill Approval Workflow*. https://docs.oracle.com/en/cloud/saas/netsuite/ns-online-help/section_4096219721.html
