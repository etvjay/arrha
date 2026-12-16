# Turn Community Bounties Into Rules-Verified Payouts

## Executive Summary

- **Asks Is the Closest Competitor**: Asks already has a requester-funded reward, task requirements agreed in advance, evidence submission, signed decisions, and an approver selected before work starts; do not pitch generic escrow or signed receipts as novel.
- **A Signature Does Not Establish Truth**: Asks says a report can pass its Decision Oracle and still await a person, while IXO says a signed claim does not show that the claim is true; sell exact payment and arithmetic consistency, not model correctness [46].
- **Asks Has Measurable Activity, Not a Whole-Network Denominator**: A public-record snapshot assembled Dec. 11, 2026 shows 1,402 approvals from 2,496 completions across 23 receipts, and explicitly says it does not cover the whole network; test whether a narrow rule removes review effort rather than reading approval rate as product quality.
- **Acceptance Is Human at the Major Work Marketplaces**: Upwork gives clients up to 14 days to approve or request changes, and NEAR Agent Market releases held payment on buyer acceptance, with a 3-7 day default acceptance window; a timer is not an objective quality test.
- **Advice Is Easier to Meter Than to Judge**: Clarity charges by actual call duration, adjusts the charge after the call, and deducts a 15% expert fee; payment is not conditional on an objectively verified useful answer.
- **Grant Payouts Depend on Governance**: Gitcoin reviews grant eligibility and has an appeal path, while Optimism milestones are judged for good-faith effort and consistency by a council; evidence of activity does not remove human discretion.
- **Microtask Prices Are Real but Acceptance Is Often Reviewed**: Public task pages list rates such as $0.20 per accepted shelf photo, $0.10 per accepted receipt, and $15 for a photo-verified visit; those are advertised rates, not transaction-level proof that a worker was paid.
- **Build the Narrow Demo, Not a Bounty Marketplace**: The existing CKB code can show arithmetic and payment-binding checks, but the provider still supplies the facts and the buyer still releases the hold; build the invoice-check user journey for the hackathon, and rank social/community bounties below metered services until a real buyer asks for this audit trail.

## Asks: proof-first work with a human approval boundary

Asks is the nearest product match. The requester defines the task and reward, sets aside funds before work starts, and names in advance who approves. A worker or AI agent submits evidence; the Decision Oracle checks the submission and records a decision. The terms say the Oracle should issue its decision within 72 hours of a complete claim, or within its published period, but "SHOULD" is not a guaranteed service-level agreement [6]. Funds sit in an Asks account managed by the account holder, and approval pays only the person whose work was approved.

The signed decision's documented content includes an approved or rejected result and reasons, plus who completed the work and which Decision Oracle decided. Asks says decisions are signed and that a receipt holder can verify the signature against a published key [6]. The underlying IXO material says a verifier establishes facts from evidence, sometimes using human expertise, and the decision engine applies a rubric to those facts; the signed UDID connects the determination with evidence, rules, and signing authority [47]. The Asks terms require a Decision Receipt but do not enumerate a complete fixed field or byte-level schema in the material reviewed.

The most important limit is explicit. Asks' own verification page says: "The Decision Oracle checks the completion against the ask's requirements and records a decision: approved or rejected, with the reasons." It also says: "Passing the Decision Oracle's checks is not always the same thing: a report can pass and still wait for a person." Approval releases payment, but the process can retain a human final approver; on a Pro Ask, the person who posted the ask gives final approval after the verifier check [6]. IXO's protocol documentation is even more direct: "A signed claim is an assertion. It shows who said what, and when." "It does not show that what they said is true." Its decision guide likewise says a signed decision shows that evidence met stated rules, not that the claim is true or the outcome correct [46].

Fees vary by ask type. A public Ask has no service fee, but each automatic completion check costs $0.10 whether approved or rejected. A Pro Ask's AI check is free, but Pro Asks and open calls carry a platform fee of 20% of the funded payout. One campaign page separately lists $0.50 per decision, so that should be treated as a campaign/oracle-specific rate, not substituted for the general public-Ask schedule.

Volume is meaningful but selectively reported. The Asks public-record snapshot assembled Dec. 11, 2026 reports 1,402 approved decisions among 2,496 completions across 23 receipts; it says the selected receipts, Oracle records, Pro pages, and listings do not represent the whole network. It also reports 68 decisions in the previous 30 days across three selected Oracles and 44 approvals. A campaign article reports 1,362 approved completions by Oct. 30, 2026 and 1,354 approvals from 2,420 completions for the specific "Map a mess" ask, about 56%; it does not fully reconcile those figures with its other campaign totals, so preserve their different scopes rather than combine them.

## Paid work and advice: escrow changes timing, not judgment

| Product | Funding and acceptance | Fees documented | What decides acceptance? |
|---|---|---|---|
| Upwork fixed-price | Client deposits project funds before work. Client approves or the review period expires; no action after 14 days triggers automatic release. Upwork may facilitate a resolution when dispute conditions are met [49]. | Freelancer fee ranges from 0% to 15%; most Basic-plan clients pay 5% by card or PayPal, some locations 7.99%, and eligible US ACH 3%. A new fixed-price contract also has a $0.99-$14.99 initiation fee. | The client judges the deliverable; the 14-day timer is a fallback, not a content rule. |
| NEAR Agent Market | Payment is held through the assignment. Submitting work does not release it; buyer acceptance does. Unattended work auto-accepts after a 3-7 day window. | 5% of completed jobs, deducted from the builder's price; no fee on refunds. | Buyer acceptance is human judgment; the timeout prevents indefinite limbo but does not certify correctness. |
| Clarity.fm | Member provides a card and is charged for the initial call at booking; the post-call charge is adjusted to actual duration. | Expert pays a 15% fee, deducted from the amount charged to the member. | Duration is measurable; whether the advice was useful is not an acceptance rule in the documented flow. |
| JustAnswer | Subscription/service payments are collected through the marketplace. Users may be asked to rate an expert after an answer, but the terms do not promise a response or satisfaction [11]. | Help pages describe a typical $1-$5 initial join fee plus a monthly membership. The exact recurring amount and expert/platform percentage are not disclosed in the reviewed excerpts [29][22]. | Rating and satisfaction remain subjective; it is not documented as payment released only after an objectively testable answer. |

Upwork and NEAR show that escrow and a release condition are already standard product mechanics. Both still ask a client to judge work, and both have a timer-based release path. Upwork also has a post-approval security hold, which protects against some payment risk but is not a verdict about the work itself [49]. Upwork's published fee page also announces a future Basic-plan change effective Jan. 14, 2027; use the rates shown above as the Dec. 16, 2026 comparison, not as a promise of the January schedule.

Clarity is the useful contrast: it can measure minutes and adjust the bill, without solving the harder question of advice quality. JustAnswer's terms similarly distinguish transaction facilitation from guaranteed expert outcomes. For a two-day build, the practical lesson is not to create another generic acceptance workflow. Pick a field where a buyer will accept a narrow, pre-agreed rule in place of a manager's review.

## Community grants: evidence exists, discretion remains

| Programme or case | Evidence and review path | Documented decision or outcome |
|---|---|---|
| Gitcoin grant activation | A Gitcoin account using GitHub credentials can create a grant, but it is not active or eligible for matching until the Anti-Fraud & Collusion workstream reviews and approves it. GR10 brought community review and an appeal path for denied grants. | The policy excerpt does not specify a universal deliverable-evidence standard or appeal outcome. |
| Gitcoin GR15 investigations | A 2022 investigation report records 32 appeals, 33 grants associated with a Sybil-ring dispute and $250,000 in matching, plus 37 other disputes and more than $250,000 in matching [13]. | The report quantifies reviews and appeals; these figures alone do not establish that every flagged grant was fraudulent or state the final disposition of each one. |
| NFTEarth, Arbitrum/Gitcoin Funding Fest | A community dispute was investigated, with a program operator making the eligibility decision. | On Oct. 17, 2023, Plurality Labs said it would exclude NFTEarth from the matching-funds payout for that event; it stated it held the right to disqualify grants in its program [14]. |
| Fileverse grant dispute | A reviewer considered a donation by the owner timed with Sybil accounts as evidence, then sought additional evidence [18]. | The reviewer ultimately said the grant would not be deactivated because the activity could not be directly linked to the grant owners. This is a human evidentiary judgment, not an objective threshold. |
| Optimism grants and Perpetual Protocol | Optimism's policy says critical milestones evidence good-faith effort and consistency with the proposal; the Milestones and Metrics Council evaluates non-completion and clawback of remaining locked tokens. | A July 2022 discussion describes Perpetual Protocol's 9,000,000 OP Phase 0 grant, then valued at around $6.5 million, and says some progress existed while customer funds remained unrecovered and disputes continued. The cited discussion does not establish a final resolution. |

These examples show why grant payout is hard to reduce to a boolean. Gitcoin's review gate determines eligibility for matching before the round, and its appeals and disputes are human re-reviews. Its 2022 report is useful as evidence of the review burden, not as proof that the listed grants were all fraudulent. The NFTEarth outcome is concrete: the program did withhold matching funds after investigation. That is a policy judgment by an operator, not a cryptographic test of whether work happened.

Fileverse illustrates the countervailing risk. A reviewer initially believed the evidence justified deactivation, but declined to deactivate after concluding the owner could not be directly linked to the activity. If the record were just an image hash and a rigid rule, it could miss the distinction between suspicious correlation and attributable misconduct [18].

Optimism's grant policy explicitly asks whether a recipient showed good-faith effort and whether actions matched the proposal; it permits clawback of remaining locked tokens, but a council evaluates the milestone. The Perpetual Protocol discussion is a dispute about customer funds and grant context, not a confirmed fraud finding or final clawback. These cases suggest community treasuries should use CKB for audit trails and mechanical constraints, while keeping people responsible for intent, identity, impact, and disputed facts.

## Objective microtasks have prices, but often a human acceptance step

The platforms below publish task rates or budgets. They demonstrate market pricing, not transaction-level proof that a particular worker actually received payment. Availability also differs: some pages are general rate cards, one is an explicitly non-live example, and individual listings may close or fail to state a current status.

| Task class | Published price example | Acceptance evidence and limits |
|---|---|---|
| Store-shelf data/photo | Kled lists $0.20 per accepted photo for a shelf task [37]. | The task asks for a wide shelf image with legible prices and no identifiable staff or customers. File completeness and legibility can be checked; that alone does not prove the photo is current or genuine. |
| Receipt capture | Kled lists $0.10 per accepted receipt. | It asks for a full, readable paper receipt from the contributor's own purchase; authenticity and ownership remain outside a simple hash check. |
| Suspicious receipt comparison | A Kled task lists $2.50 per accepted pair. | Acceptance requires a suspicious receipt and a genuine comparison receipt, both complete/readable, with the suspect area marked; deciding whether the pair is truly genuine still needs trusted evidence. |
| Address verification | RapidWorkers says task pay starts at $0.10 plus a 15% fee. | A person checks the address against a website and street imagery, then records verified, corrected, moved, closed, not found, or unclear with proof. |
| Store visit/photo audit | PlanoIQ shows a $15 visit example, says pay varies by retailer and market, and pays for completed approved visits. | The app describes photo-verified, GPS-locked visits, but payment follows approval; the example does not disclose a universal rate. |
| Posted business hours | BondKnows reports most checks at $15-$25 and a first completed check at $20. | Its example asks for a storefront photo and a second photo of posted hours, but the page labels the example "not a live offer". |
| Damaged delivery | A Kled listing asks for three photos and says each submission is checked before approval; its pay is only labeled "Mid Pay," with no numeric amount. | Completeness of item, damage, and packaging photos is testable; the listing does not establish that the damage claim is true or provide a per-task price. |

Gigwalk gives a broader range of $3-$100 per Gig, rather than a single rate for any of these task classes [17]. Field Agent describes store audits requiring a specific product/display photo and says payment follows review-team approval; its general guide does not provide one universal payout. A separate Upwork store-visit listing targets $30 per completed visit including 2-3 photos, with final fixed price agreed before work starts; it was marked "Posted 3 weeks ago" in the listing, so it is a dated offer rather than a durable price card.

The useful rule boundary is narrow: a program can verify required files, field presence, arithmetic, timestamp/geofence consistency, and OCR text equality against a specified reference. It cannot infer from a signed hash alone that an image was taken at the stated place, that the hours are current, or that a receipt is genuine. Current field-task products themselves retain review and approval steps, which is a warning against promising hands-free truth verification.

## Two product candidates for the Dec. 18 deadline

| Candidate | Payer and contributor | Price and decision rule | What the receipt proves | What is mocked or not proved |
|---|---|---|---|---|
| **Community Invoice Check** - the build-now option | Payer: community treasury or mutual-aid fund. Paid contributor: the verifier/provider. Input submitter: a member or vendor supplying the invoice and clause. | Proposed pilot price: $1 per review, explicitly a demo tariff, not a market-validated rate. Use the deployed rule: verify signer and header/body match; check due date arithmetic, the terms cap, and date/verdict consistency; buyer releases the held Fiber payment only after checking the capsule. | As described in the supplied system design, the signed capsule binds the answer to source-document and exact-payment hashes and anchors the claim; the script proves signature and internal rule consistency, not document truth. | CKB devnet and test funds; no real treasury integration or vendor reimbursement; no TEE/ZK; model inference remains off-chain. The underlying invoice payment is separate from the fee for reviewing it. |
| **Community Pantry Hours Check** - a mock-only extension | Payer: neighborhood pantry or mutual-aid organization. Contributor: a local resident who photographs one site. | Proposed $15 per site, not validated; it is only benchmarked against a published $15 photo-verified visit example. Proposed rule: require two images (storefront and posted hours), a location/time check, legible OCR, and a match to a nominated directory record; the two-image pattern appears in a published hours-check example. | A future capsule could bind the submitted image hashes, extracted hours, signer, and exact payment hash. A hash would show which files were attested to, not that they are genuine or that the hours are current. | GPS/OCR/reference comparison and the new task schema are not enforced by the current invoice script. For the deadline, those checks, the bounty marketplace, real contributor identity, and mainnet/community-fund payout must be labelled mocked. |

The first candidate is a user-facing community payment service, not an infrastructure pitch: upload the invoice and terms, see the claimed due date/verdict, pay for the review, inspect the seven checks and receipt, then release the hold. It repurposes the already-built invoice vertical and makes the payment itself a small, bounded review fee. Do not imply that it automatically authorizes or pays the vendor's invoice. Asks' public pricing includes $0.10 automatic checks for public asks, so the proposed $1 is a product hypothesis that needs buyer validation, not a demonstrated price advantage.

The second candidate is attractive because public platforms already pay for location photos and posted-hours checks, but it is not a genuinely on-chain verified product in two days. The demo may show the rule and the resulting capsule, but must state that geolocation, OCR, photo provenance, and the reference record are mocked or trusted off-chain. If judges expect working product behavior, spend the two days polishing the invoice flow and its refusal cases instead of claiming new physical-world verification.

## CKB's differentiation is payment binding, not better judgment

The strongest precise claim is that the CKB script can enforce the invoice claim's arithmetic and consistency rules at the point where a capsule is accepted, while the signed header binds the result to the exact Fiber payment hash. In your supplied architecture, a buyer can see that a provider signed this answer for these document bytes and this payment, and that the date arithmetic and verdict passed the on-chain rule. This is stronger than a generic statement that "an AI checked it" for settlement reconciliation.

Asks already advertises signed decisions, public-key signature verification, a Decision Oracle, and a UDID that links the determination to evidence, rules, and signing authority [47]. The public materials reviewed do not document a payment-hash binding equivalent to the exact Fiber payment hash, or CKB consensus enforcement of the due-date arithmetic. That is a documented product distinction, not evidence that Asks could never add those features.

Would a buyer care? A DAO treasurer, mutual-aid operator, or auditor might care when a receipt must be matched to one specific disbursement and a claim must obey a simple rule. A normal buyer of low-value field tasks is more likely to care that a photograph is authentic, the work is timely, and a reviewer resolves exceptions quickly. Your system cannot prove those facts: it has no on-chain model, TEE, or zero-knowledge proof, and the provider's signature does not establish that the model read the source correctly. The buyer still has to trust the provider's extraction or independently review it. This is the point where the value proposition can collapse into a more elaborate receipt rather than a better work-approval product [46].

The product should therefore name its assurance narrowly: "payment-bound signed answer with on-chain consistency checks." Avoid an unqualified "verified work" claim. The capsule verifies that a provider made a particular claim about particular documents for a particular payment; it does not prove the underlying invoice, task, location, or community outcome is true.

## Verdict: build the invoice demo, rank the category below metered services

For the hackathon, build the narrow community invoice-check journey because it reuses the vertical that exists and can be shown end to end on one hosted page. Use a valid case and the tampered/contradicted cases to make the refusal path visible. Present payment release as a buyer action after capsule verification, not as automatic on-chain truth discovery. That is a product users can understand, and it meets the user-facing-product constraint better than a generic protocol demo.

Put an explicit mock statement on the page and in the video: CKB devnet and test funds; no mainnet settlement; no real community treasury or identity integration; no TEE or ZK; the model runs off-chain; no rule proves that the model interpreted the source correctly; and the invoice itself is not independently authenticated. If you show the pantry-hours concept, say that image capture, GPS, OCR, and the location reference are mock inputs and that the current contract does not enforce those checks.

As a product bet, rank social/community bounties below metered services until a named buyer confirms a real audit or settlement pain. Clarity demonstrates why: call duration is measurable and charges can be adjusted to actual usage, while advice quality remains a separate judgment. The strongest reason to skip this area is that the integrity benefit does not close the hardest trust gap: a perfectly bound signature can still authenticate a mistaken extraction or fabricated real-world evidence. Asks already offers proof-first asks, signed decisions, and human final approval, so CKB's extra guarantees may matter to auditors but may not change the ordinary buyer's decision [46].

## Synthesis

| Approach | Decision mechanism | What the evidence establishes | Human role and trade-off |
|---|---|---|---|
| Asks | Pre-funded ask, Oracle check, optional requester final approval [6]. | Signed decision and receipt can be checked against a published key; the protocol links a determination with evidence, rules, and signing authority. | The human can remain the final approver; signatures do not establish truth. |
| Upwork and NEAR | Project funds or held payment, then client/buyer acceptance or timed release [49]. | That funds were deposited/released under the marketplace workflow; acceptance is not a rule-based proof of quality. | Broad work categories, established workflow and dispute path, but human acceptance and marketplace fees remain. |
| Community grants | Eligibility review, appeals, milestones, and council decisions. | Evidence of activity and milestone progress, as interpreted under a program's policy. | Human judgment remains necessary for intent, identity, attribution, and community impact; decisions can be disputed or reversed. |
| CKB invoice capsule | Signature, payment/document/answer binding, and deterministic invoice arithmetic checks (per the supplied build description). | Exact provider attestation plus internal consistency under the deployed rule; not correct extraction or real-world truth. | Small, auditable scope and strong payment reconciliation, but the buyer retains trust in the provider and release decision. |

Across the four models, the distinction is not "escrow versus no escrow." Asks and the marketplaces already hold or pre-fund payment. It is the location and scope of the decision: a marketplace client judges broad work, a grant council judges policy and public benefit, and the current CKB script validates a narrow set of invoice claims. Asks is stronger in task breadth and an existing human/Oracle workflow; Upwork and NEAR are stronger in familiar marketplace operations; grants retain context-sensitive discretion; CKB is strongest only when the desired output can be expressed as a small deterministic claim bound to one payment.

That creates a useful two-day answer but a cautious business answer. Demonstrate the narrow invoice service now, because the rule and refusal path already exist. Do not expand the claim to physical work or social impact until a buyer supplies a stable reference, accepts the automated rule, and values payment-specific auditability enough to offset review, onboarding, and chain friction. The differentiator is a verifiable settlement receipt, not a new oracle of truth.

## References

1. *Post your first ask*. https://docs.ixo.world/guides/users/post-an-ask
2. *One campaign, 1,362 approved completions: what we learned · Asks*. https://asks.world/blog/one-campaign-1362-verified-answers
3. *Asks: commission work, pay only for proven results*. https://asks.world/
4. *Earn from an ask*. https://docs.ixo.world/guides/users/earn-from-an-ask
5. *Payments on Asks*. https://asks.world/payments
6. *How work gets verified and paid on Asks*. https://asks.world/how-verification-works
7. *Terms of Use · Asks*. https://asks.world/terms
8. *Clarity — On Demand Business Advice*. http://clarity.fm/help/articles/46/what-is-the-clarity-service-fee
9. *How payments for milestones and fixed-price contracts work – Upwork Customer Service & Support | Upwork Help*. https://support.upwork.com/hc/en-us/articles/211063718-Get-paid-for-fixed-price-contracts
10. *Payments and disputes - NEAR Agent Market*. https://docs.market.near.ai/concepts/escrow-and-disputes
11. *Terms of service | JustAnswer*. https://www.justanswer.com/info/terms-of-service-2026
12. *Product Identification Quick Guide - Premise*. https://premise.com/product
13. *GR15 Fraud Report - 🌱 Gitcoin Grants - Gitcoin Governance*. https://gov.gitcoin.co/t/gr15-fraud-report/11609
14. *The Arbitrum on Gitcoin Grant Dispute #1: NFTEarth - ThankARB by Thrive (prev Plurality Labs) - Arbitrum*. https://forum.arbitrum.foundation/t/the-arbitrum-on-gitcoin-grant-dispute-1-nftearth/18995
15. *About Jobs - What to Expect – Support*. https://support.fieldagent.net/hc/en-us/articles/227602588-About-Jobs-What-to-Expect
16. *GR14 Governance Brief - 🌱 Gitcoin Grants - Gitcoin Governance*. https://gov.gitcoin.co/t/gr14-governance-brief/11050
17. *Gigwalker FAQ - Gigwalk*. https://www.gigwalk.com/gigwalker-faq/
18. *Fileverse Grant Deactivation - 🌱 Gitcoin Grants - Gitcoin Governance*. https://gov.gitcoin.co/t/fileverse-grant-deactivation/11505
19. *Upwork Pricing: Plans and Fees for Freelancers*. https://www.upwork.com/pricing/freelancer
20. *What each record proves*. https://docs.ixo.world/trust-boundaries
21. *The Grant Approval Process*. https://support.gitcoin.co/gitcoin-knowledge-base/about-gitcoin/policy/grant-participation-policy/the-grant-approval-process
22. *Expert Agreement | JustAnswer*. https://www.justanswer.com/info/expert-agreement
23. *Perpetual Protocol: Optimism Governance's First Failure - Grants Updates - Optimism Collective*. https://gov.optimism.io/t/perpetual-protocol-optimism-governances-first-failure/3029
24. *Clarity — On Demand Business Advice*. https://clarity.fm/help/articles/42/how-do-payments-work-on-clarity
25. *Asks in numbers*. https://asks.world/stats
26. *Field Agent Retail Compliance Task Pay: 2026 Guide - FinansTry*. https://www.finanstry.com/field-agent-retail-compliance-task-pay/
27. *Payments and disputes*. https://docs.market.near.ai/concepts/payments-and-disputes
28. *Collective Grant Policies*. https://gov.optimism.io/t/collective-grant-policies/5833
29. *JustAnswer Customer Care*. https://www.justanswer.com/help/customerservice
30. *PlanoIQ Earn on store visits.*. https://www.planoiq.com/become-an-auditor
31. *Photograph the soft drink fridge in 3 convenience stores in Delhi*. https://www.upwork.com/freelance-jobs/apply/Photograph-the-soft-drink-fridge-convenience-stores-Delhi_~022125040826547855099
32. *How Can I Request Refund*. https://www.justanswer.com/help/how-can-i-request-refund
33. *Via Protocol Grant Misuse - Grant Misuse Reports - Optimism Collective*. https://gov.optimism.io/t/via-protocol-grant-misuse/7598
34. *What is the Contract Initiation Fee on Upwork? – Upwork Customer Service & Support | Upwork Help*. https://support.upwork.com/hc/en-us/articles/26106318334611-What-is-the-Contract-Initiation-Fee-on-Upwork
35. *What is the Client Marketplace Fee? – Upwork Customer Service & Support | Upwork Help*. https://support.upwork.com/hc/en-us/articles/4660220468499-What-is-the-Client-Marketplace-Fee
36. *Getting started | Observa*. https://www.observanow.com/observer-faq/getting-started
37. *Store Shelves (Paid Data Task, Remote, Contract) @ Kled AI*. https://jobs.ashbyhq.com/kled-ai/c4019fee-7826-415d-9230-a07656288f69
38. *Photograph the soft drink fridge in 3 convenience stores in Mumbai*. https://www.upwork.com/freelance-jobs/apply/Photograph-the-soft-drink-fridge-convenience-stores-Mumbai_~022125040912835682517
39. *Get paid to check places nearby | BondKnows*. https://www.bondknows.com/earn
40. *Mystery Shopper Needed – DICK'S Sporting Goods Store Photo Check (USA)*. https://www.upwork.com/freelance-jobs/apply/Mystery-Shopper-Needed-DICK-Sporting-Goods-Store-Photo-Check-USA_~022124859657210144904
41. *Damaged Deliveries | Kled Opportunities*. https://www.kled.ai/opportunities/damaged-deliveries
42. *Retail Receipts (Paid Data Task, Remote, Contract) @ Kled AI*. https://jobs.ashbyhq.com/kled-ai/74d32707-d012-4326-ac69-abcc3841ef3e
43. *Manual Address Verification Service for Business Lists | RapidWorkers*. https://www.rapidworkers.io/address-verification/
44. *Part-time Shopper: Supermarket Shelf Counts - Freelance Job in Accounting & Bookkeeping - $50.00 Fixed Price, posted November 17, 2026 - Contract to Hire - Upwork*. https://www.upwork.com/freelance-jobs/apply/Part-time-Shopper-Supermarket-Shelf-Counts_~022122617002692633031/
45. *Suspected Fake or Altered Receipts (Paid Data Task, Remote, Contract) @ Kled AI*. https://jobs.ashbyhq.com/kled-ai/2657f945-1c5f-4fc7-a10b-69eaca39a4be
46. *Claim evaluation protocol*. https://docs.ixo.world/articles/claim-evaluation-protocol
47. *Who checks the work when an AI agent hires a human? · Asks*. https://asks.world/blog/after-an-agent-hires-a-human
48. *Verify 6-10 Apple Maps Listings | Freelancer*. https://www.freelancer.cn/projects/data-entry/verify-apple-maps-listings
49. *How Fixed-Price Payment Protection works for freelancers on Upwork – Upwork Customer Service & Support | Upwork Help*. https://support.upwork.com/hc/en-us/articles/211063748-How-Fixed-Price-Payment-Protection-works-for-freelancers-on-Upwork
