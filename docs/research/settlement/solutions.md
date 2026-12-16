# Invoice Checks, Escrow, and the Price Buyers Pay

*Scope note:* All vendor prices below are public offers, not necessarily signed customer rates. If a source gives no publication or effective date, I say "undated; checked December 16, 2026." Fees are not comparable unless their base is the same: invoice checked, payment processed, recovered dollars, project value, or funds held. The strongest evidence is dated public procurement and customer case material; most vendor pricing and performance claims are self-published.

## Executive Summary

- **AP Matching Is Already Standard**: Oracle matches invoices to purchase orders, receipts, or consumption advice, and Ramp and BILL advertise two- or three-way matching; these systems generally approve or route payment, not escrow it against a supplier-ratified plain-language term sheet [51][34][27]. -> Treat basic invoice-to-PO matching as an incumbent feature, not the market gap.
- **The Closest Published Per-Invoice Offer Is Cheap**: Verified AP advertises human checking from $1 per invoice and says it does not touch the customer's money; Secure AP starts at $7.99 per invoice, with currency and final scope not stated [21][6]. -> A new verification fee has to compete with roughly $1 per invoice for a human check, while proving what the higher-priced service actually assumes.
- **Contract Checks Have Enterprise Adoption, but Opaque Prices**: Sirion's Vodafone case reports 80% fewer supplier disputes and 60% less manual effort, while public contract-checking pages disclose no price [7][2]. -> There is evidence of value, but not a public per-invoice willingness-to-pay benchmark.
- **Recovery Audits Prove Outcome-Based Spending**: Texas reported an agreed 14% recovery-audit fee and $1.84 million paid to a prior auditor against $13.64 million recovered; a separate Virginia report used a 20% fee [55][49]. -> Buyers do pay sizable contingency fees for recovered money, but that is post-payment remediation, not pre-payment checking.
- **Escrow Is a Separate, Higher-Cost Product**: Escrow.com lists 2.4%-2.6% standard fees in its cited lower transaction tiers, while Trustless Work advertises 0.3% of released mainnet escrow value [14][25]. -> Do not treat a custody fee as the price buyers will pay for an invoice check.
- **Finance and Insurance Solve Liquidity or Default**: FundThrough advertises 1.9%-2.9% per 30 days for smaller outstanding invoice pools; Allianz Trade's indicative example is under $50,000 for $20 million of annual sales [35][13]. -> These prices buy financing or non-payment protection, not a test that an invoice matches negotiated terms.
- **Conditional Stablecoin Escrow Exists, but Is Not Terms Verification**: Trustless Work reports $273,000 released and $819 in cumulative protocol fees by November 23, 2026; its own pitch says usage is concentrated, while NayaOne describes a synthetic-funds test with no live-ledger risk [45][4]. -> Separate live escrow infrastructure from production use of an invoice-to-contract gate.
- **Fiber Readiness Is a Material Constraint**: The Fiber release page labels v0.11.0-rc2 a release candidate and warns not to use it on mainnet or with funds one cannot afford to lose [54]. -> The proposed payment rail is not validated for real-money production by the evidence reviewed here.
- **Switching and Copy Speed Are Unproven**: Ramp already combines invoice OCR, three-way matching, payment approvals, and bank-held custodial accounts; no roadmap or public launch date for this exact product was found [34][38]. -> Ramp looks structurally closest to copy, but any time-to-copy estimate would be speculation.

## 1. AP Suites Already Match Documents and Initiate Payment

For enterprise and mid-market AP, invoice matching is not a new category. Oracle defines matching as linking an invoice to a PO, receipt, or consumption record, and its system derives invoice lines and distributions from those records [51]. Coupa advertises invoice automation with matching and approval workflows, and SAP Ariba publishes a reconciliation manual covering Buying and Invoicing, Invoice Management, and Contract Invoicing [50][33]. These products do not, on the evidence reviewed, require both parties to ratify a structured commercial term sheet or condition release of payment on that bilateral record.

| Vendor / segment | Published matching and price | Where funds sit / missing piece |
|---|---|---|
| Oracle, SAP Ariba, Coupa / enterprise ERP and source-to-pay | Oracle matches to PO, receipt, or consumption records. The cited SAP and Coupa pages do not publish a price [51][33][50]. | Primarily invoice reconciliation and workflow. No public evidence in the cited pages of funds held until a cross-party term-sheet check. |
| BILL / mid-market through enterprise | AP plan prices are not stated. BILL publishes $0.59 per ACH/ePayment, $1.99 per mailed check, and 2.9% for card payments; Enterprise includes automatic two- and three-way matching [27]. | The payment agreement describes bank-held pooled funding for approved payments, not a performance escrow. Customer authorizes payments and retains material payment responsibility [39]. |
| Ramp / mid-market and enterprise | Free is $0 per user per month; Plus is $15 per user per month plus a team-size platform fee; Enterprise is custom-priced. It advertises OCR, receipt matching, three-way PO/receipt matching, and payment-release approvals [34]. | Bank custodial accounts are pooled and commingled, not described as escrow. The payment flow includes approvals but does not evidence dual-signature contract verification [38]. |
| Tipalti / mid-market and global AP | AP starts at $99 per month, plus transaction pricing; Mass Payments starts at $249 per month plus payment transaction pricing. It offers two- and three-way PO matching [30]. | Customer funds are recorded in a Tipalti account and must be supplied with instructions and fees before payment. Customer remains responsible for amounts owed to payees [40]. |
| Stampli / mid-market and enterprise | Quote-only. It offers semi-automated two- to three-way matching and lists domestic and international payment methods [24]. | The public pricing page does not say where money sits or who controls release. |

BILL's legal terms illustrate the key boundary: approved payments are sent through a bank funding account, and the customer is responsible for payment instructions. Ramp's partner bank acts as custodian, but funds are pooled and commingled rather than placed in an individually described escrow [39][38]. These are payment execution systems, not neutral stakeholder accounts holding money until a supplier and buyer resolve a contract condition.

A customer example shows how mature the matching and payment layer is. Tipalti's November 2026 comparison reports that Chomps processed 2,000 invoices monthly, went live 32 days after signing, and reported an eight-hour reduction in month-end close after moving from BILL; this is a vendor-published case, not an independently audited result [16]. **Implication:** the differentiator cannot simply be OCR, PO matching, or payment initiation. The narrower gap is bilateral terms ratification plus a rule-governed hold-and-release step.

## 2. Contract-to-Invoice Tools Sell Leakage Control, Usually Without Custody

Sirion says it links obligations, service levels, contract pricing, consumption, and billing to validate invoices and identify value leakage; it does not publish a price or describe custody [2]. Its Vodafone case is the strongest named contract-to-invoice example in this research: contract managers had compared contracts and invoices manually; the case reports 80% fewer supplier disputes and 60% less manual effort after the platform monitored obligations and validated invoices [7]. The page is undated and gives no contract or invoice volume, price, or independent validation.

| Tool / proof point | What it checks and evidence of use | Price and money movement |
|---|---|---|
| Sirion / Vodafone | Contract pricing, SLAs, obligations, and billing; Vodafone case reports 80% fewer supplier disputes and 60% less manual effort [2][7]. | No public fee or custody terms [7]. |
| Sirion platform claims | Advertises 8%-12% less spend leakage, 60% lower contract-governance cost, and 99% on-time obligation compliance [2]. | These are vendor-page claims, not a disclosed price or named audited outcome [2]. |
| AppZen / TruGreen | Nine months after launch, the vendor case reports 60% autonomous invoice processing, approximately 70% autonomous GL assignments, nearly 20,000 invoices, $785,000 in high-risk spend, and $870,000 in duplicate spend identified [46]. TruGreen is identified as having 15,000 employees [46]. | No price; scope is AP automation, coding, and risk flags, not conditional escrow or ratified-term release [46]. |
| Xelix / Euro Car Parts | The vendor's customer page reports 9 hours saved weekly, GBP 9 million-plus saved, and "ROI on day one" [8]. | No public price; case claims are not independently verified in that page. |
| Spendflo and FlexTrap | Spendflo describes reading contract rates, dates, terms, quantities, and charges; a person decides payment, not an automatic deny/release [44]. FlexTrap describes checking rate cards, discounts, fees, and off-contract bills; its Aspen Group example is a pilot involving findings at two suppliers [43]. | No public price. Neither cited page establishes custody or payment release [44][43]. |

These examples show that an enterprise will buy contract analytics and invoice review, especially where obligations are complex and supplier disputes are expensive. But they also show the smaller-than-the-pitch problem: contract analytics can already flag discrepancies and route them for human action. The additional job is not just "AI reads a contract"; it is the legal and operational work of agreeing which structured terms govern, settling who can correct a mismatch, and deciding whether the buyer's money is actually held or merely queued.

## 3. Recovery Audits and Outsourced AP Have the Clearest Price Anchors

Recovery audit firms inspect historical payments and seek credits or refunds after money has gone out. PRGX says its fee is a percentage of recovered amounts and charges nothing if there is no recovery, but does not disclose its percentage. It advertises a Fortune 200 manufacturer's $10 million-plus recovery across 10-plus ERP systems, without naming the manufacturer [20]. Broniec likewise advertises contingency pricing with no fee until recovery, but no percentage [1]. These are powerful incentives, but not real-time invoice acceptance checks.

| Recovery audit evidence | Fee basis | Outcome and date |
|---|---|---|
| Texas Comptroller / Experis US | Contract rate of 14% of recovered funds [55]. | In the FY2010-2012 report, the state analyzed $1.439 billion in transactions, identified $95,252 in claims, and reported $71,950 actually received by December 1, 2012 [55]. A prior Horn and Associates contract recovered $13.637 million and incurred $1.841 million in fees [55]. Report dated December 2012 [55]. |
| Virginia recovery audit | 20% auditor fee [49]. | State report dated December 23, 2008, reports $502,517 recaptured in FY2002-2004 and $304,750 in FY2005-2006; these are historical totals, not current pricing [49]. |
| Maine conditional award | Transparent Solutions proposed 18% of recoveries; award was conditional, so this is not evidence of an executed fee payment [22]. | Scope was AP/disbursement transactions for FY2018-2021; recoveries were to be paid to the State after Controller approval [22]. Award notice dated December 28, 2023 [22]. |
| PRGX and Broniec | Contingency, percentage undisclosed publicly [20][1]. | PRGX public page is undated; Broniec page dated January 23, 2025 [20][1]. |

Outsourced AP offers a closer per-invoice comparator. Verified AP advertises from $1 per invoice, says a person checks every invoice, says it does not touch the client's money, and says it will fix errors in its verified rows; the page does not disclose broader liability for a wrong payment, and its currency is not explicit [21]. Secure AP starts at $7.99 per invoice, with custom pricing by volume, complexity, system, and service level; currency, date, and exact included checks are not stated [6].

Actigy says AP outsourcing is usually quoted by FTE/role and that the client keeps payment approval and release [18]. Pilot's $99 monthly Bookkeeping Essentials plan does not list bill payment; its $500 monthly COO Essentials plan does list bill payment, while full AP under Custom bookkeeping has no stated price [36]. Pilot's terms do not establish responsibility for a wrong vendor payment [37]. **Implication:** a $1 human-check offer is the sharpest direct price comparator; outsourcing may own data-entry rework, but the buyer normally retains the funds and final payment authority.

## 4. Escrow, Trade Documents, and Milestones Hold Funds for Different Reasons

| Substitute | Public price / typical amount held | What happens to funds; what remains unchecked |
|---|---|---|
| M&A escrow agent, North Capital | $650 for the first 12 months, then $300 annually; KYC is $125 per covered person, domestic wire $25, international wire $45, and amendments $150 [19]. A 2026 SRS Acquiom study of 2025 deals reports a 10.0% median aggregate escrow/holdback across all deals; the median is 2.8% with RWI and 11.1% without RWI [47]. | North Capital says escrow funds sit in FDIC-insured partner-bank accounts; disputes remain held until joint written instructions or court order [19]. This holds negotiated M&A indemnity, not each invoice. |
| Property escrow, Arizona Escrow | Real-property escrow is $800-$1,250 through $500,000 gross value; above that, add $3 per $1,000. Business/personal-property escrow is $1,000-$1,700 through $500,000, with a similar add-on above that [3]. Page timestamp: June 30, 2026 [3]. | Fee schedule does not specify invoice checking, custody details, or who releases funds. |
| Online goods/services escrow, Escrow.com | For $0-$5,000, standard is 2.6% with $50 minimum; Concierge is 5.2% with $100 minimum. For $5,000.01-$50,000, standard is 2.4% with $130 minimum. Processing adds 3.05% in the lower tier; qualifying international wire adds $25 [14]. | Buyer funds go into an escrow trust account; buyer accepts/rejects during inspection, and funds are disbursed under closing terms. The fee page says payment follows transaction terms once completed and verified [41][14]. This handles delivery acceptance/dispute mechanics, not supplier invoice-versus-signed-price rules. |
| Construction milestones | PayMilestone advertises a 3% project-value fee split 1.5% to homeowner and 1.5% to contractor, plus ACH processing capped at $5 [56]. Federal construction progress payments allow up to 10% retainage until satisfactory progress [17]. | The government contracting officer approves progress estimates and can release retained money as work progresses; this is a contract-administration decision, not automatic invoice comparison [17]. |
| Marketplace fixed-price work, Upwork | Client Basic fee is 5% and Business Plus is 10%; eligible US clients paying by checking account may pay 3% or 8%. A new contract initiation fee is $0.99-$14.99 [15]. | Client funds the milestone upfront; after work submission there is a review period of up to 14 days, then client approval or automatic release, followed by a five-day security hold [11]. Platform protection is bundled with hiring, payment, and dispute services, not invoice matching [15]. |

The escrow amount is not its fee. M&A study percentages describe how much of deal value is held, while North Capital's advertised fee is a flat administration price plus transaction charges. The SRS result is based on 2025 deal subsets, and nearly 90% of deals in the study had some escrow or holdback [47]. This is strong evidence that conditional retention is normal in M&A, but weak evidence for per-invoice pricing in ordinary procurement.

Trade finance is another distinct mechanism. ACBA Bank's tariff, approved November 3 and effective November 16, 2026, charges 0.15% for fully secured USD import LCs (minimum AMD 35,000), and 0.2% per quarter for unsecured or partly secured LCs (minimum AMD 35,000); document discrepancy review costs AMD 35,000 per package [48]. Import collection order notification costs 0.2%, minimum AMD 15,000, plus VAT [48]. Fees are denominated in AMD minima even though the LC is in USD. The US Department of Commerce says banks in documentary collections exchange shipping documents for payment but do not verify document accuracy or guarantee payment; documents may be released against payment or acceptance, and nonpayment leaves the exporter to find another buyer, return the goods, or abandon them [32]. **Implication:** escrow and documentary trade mechanisms can govern who releases funds, but they do not prove that an invoice's amount, due-date formula, or late fee matches an agreed term sheet.

## 5. Factoring and Credit Insurance Price Liquidity and Default Risk

FundThrough advertises factoring at 1.9%-2.9% per 30 days for businesses with up to $999,999 in total outstanding invoices; over $1 million is custom-priced. It says it can advance up to 100% of invoice face value, less its fee, and requires completed B2B/government work and a creditworthy customer [35]. The seller gets earlier cash; the factor underwrites the receivable. This is not a neutral hold pending buyer acceptance of a price check.

Allianz Trade's US credit-insurance page gives an indicative premium of around 0.25 cents per dollar of sales and says a business with $20 million in annual sales would typically pay less than $50,000. It says cost varies with industry, insured revenue, claims history, credit procedures, and buyer creditworthiness; its estimate is non-binding [13]. Coverage is described for commercial non-payment, including buyer bankruptcy, insolvency, or very late payment [13]. The page does not say that the insurer checks invoice pricing against a bilateral term sheet or releases buyer funds when a deterministic match passes.

| Product | Published cost basis | Risk it shifts / gap |
|---|---|---|
| Factoring | 1.9%-2.9% per 30 days for smaller invoice pools; larger pools custom quote [35]. | Advances cash against eligible receivables; price includes time and debtor risk, not terms validation [35]. |
| Trade credit insurance | Indicative 0.25 cents per dollar of sales; $20 million example below $50,000 [13]. | Protects against specified non-payment risk; it does not verify the invoice or establish that the underlying work was performed [13]. |
| Documentary collection / LC | ACBA percentage commissions plus AMD minimums; see the tariff table above [48]. | Bank/document mechanism centers on payment against documents. Documentary collection itself does not guarantee payment or validate document accuracy [32]. |

A late or insolvent buyer and a disputed invoice are not the same risk. Insurance or factoring can make the seller whole or liquid sooner, subject to product terms, but neither is an alternative to buyer/supplier agreement on the amount, due date, fee, or delivery condition. No source reviewed supplies a universally applicable USD price for credit insurance; Allianz presents an indicative illustration, not a quote.

## 6. Programmable Payments Exist; Fiber and Invoice Validation Remain Separate

| Product / state | Published fee and evidence | What it does, and what is not established |
|---|---|---|
| J.P. Morgan Kinexys / programmable payments | An August 5, 2026 J.P. Morgan case study reports approximately $7 billion transacted daily and over $4 trillion processed since inception, plus named institutional and corporate use cases [52]. A 2021 Siemens item describes a tested proof of concept, not proof of a live invoice-to-contract gate [53]. | J.P. Morgan's paper describes reserving funds in the buyer's account for release once conditions are met, but gives no fee and does not say it matches invoices to a bilateral term sheet [5]. |
| Trustless Work / stablecoin escrow | Pricing page: 0.3% when value moves on mainnet [25]. Its investor page reports $273,000 released, $819 cumulative protocol fees, and 1,323 Stellar escrows as of November 23, 2026; it says four named integrations use live mainnet escrow, and reports $202,270 released through GrantFox [45]. | This is evidence of live stablecoin escrow, but the investor page indicates concentrated use. It describes role-based approvals/disputes/release, not invoice-term extraction, legal identity, work performance, or document authenticity checks [45]. |
| Request Finance / stablecoin AP | Subscription plans are $250, $500, and $1,250 per month billed annually; listed fees include free stablecoin payouts, 0.5% fiat payouts, and top-up fees of 0.10% stablecoin or 0.20% USD fiat [42]. | This is a stablecoin accounts-payable/payout price list, not evidence of a contingent invoice escrow or price-term check; no matching or fund release rule is stated [42]. |
| NayaOne smart escrow | Case study dated December 15, 2026 [4]. | It says synthetic funds were held in smart contracts and released on agreed conditions, with zero live-ledger risk. This is a pilot/test, not production payment evidence [4]. |
| Fiber on CKB | The release page labels v0.11.0-rc2 a release candidate and warns not to use it on mainnet or with funds one cannot afford to lose; no publication date is shown [54]. | This directly constrains the proposed production flow. On the evidence reviewed, it is not safe to describe Fiber as a production-ready, real-money hold-and-release channel. |

This landscape contains production payment networks, escrow APIs, and pilots, but few sources establish all four components together: plain-language contract compilation, both-party ratification, deterministic invoice comparison, and real-money conditional release. That missing combination is not evidence that no private product exists; it is a limit of the public evidence gathered. The user-provided design also appropriately separates what the chain cannot judge - actual performance, identity, and authenticity - from a rule check of invoice fields.

## 7. Price Benchmark, Buyer, Switching Case, and Copy Risk

### What buyers already accept

| Comparable paid activity | Published benchmark | How strong is the willingness-to-pay evidence? |
|---|---|---|
| Human invoice review | Verified AP advertises from $1 per invoice; Secure AP starts at $7.99 per invoice, with currency not stated [21][6]. | A current offer, not proof of a named buyer's actual invoice or the seller's full liability. Closest per-invoice benchmark. |
| AP software/payment | BILL's $0.59 ACH and $1.99 check fees are per payment; Ramp ranges from Free to $15 per user monthly plus platform fee; Tipalti AP begins at $99 monthly plus transaction fees [27][34][30]. | Strong published price acceptance for workflow and payment, but not a pure terms-check rate. |
| Recovery | Historical public contracts demonstrate 14%-20% fee structures, including actual reported recoveries and paid fees in Texas and Virginia [55][49]. | Strongest evidence of realized buyer spend, but priced on recovered money after payment, not invoice face value or per settlement. |
| Conditional custody | Escrow.com charges 2.4%-2.6% in cited standard tiers; Trustless Work advertises 0.3% of released escrow [14][25]. | Prices custody, release, dispute, or platform infrastructure. Not evidence a buyer would pay that rate for checking terms. |
| Liquidity / default | Factoring 1.9%-2.9% per 30 days; Allianz gives an indicative insurance example below $50,000 on $20 million annual sales [35][13]. | Demonstrates budget for financing and risk transfer, not invoice accuracy. |

At the 0.3% Trustless Work rate, the implied protocol fee is $3 per $1,000 released or $300 per $100,000. That is arithmetic from its advertised percentage, not evidence of a commercial invoice buyer paying that amount [25]. For a product sold strictly as an invoice check, the credible public anchor is closer to $1 per invoice than 0.3% of settlement value; a custody premium needs proof that the buyer values actual funds control, not merely an audit trail. No reliable public evidence located here gives average invoice size, savings per verified invoice, or a general days-sales-outstanding reduction.

### Where willingness to pay is proven, and where it is inferred

The strongest proven category-level willingness to pay is recovery auditing: government reports record actual recoveries and fees paid, although the best examples are historical and concern after-the-fact claims [55][49]. Public pricing pages for AP, escrow, factoring, and outsourcing show offers, but not invoice-level receipts or acceptance rates. Vodafone's contract-management results and TruGreen's AP automation results show reported operational value, but neither page discloses what the buyer paid [7][46].

Buyer roles are an inference from the workflow: a mid-market Controller or AP Director owns invoice exceptions and payment runs; a larger enterprise procurement/contract-operations lead owns negotiated rate terms, while Treasury owns cash release and liquidity. A 15,000-employee enterprise such as the TruGreen example shows the large-company end; Chomps' 2,000 monthly invoices illustrates a material AP workload, but its employee count is not disclosed [46][16]. The evidence does not support a reliable employee or revenue cutoff for a target company size, so I would not invent one.

### Switching and copy risk

A buyer is more likely to switch than add a tool when the new workflow replaces duplicate invoice checks, routes exceptions into its existing ERP/AP queue, leaves the buyer's final authority explicit, and saves enough on real disputes or review labor to justify supplier onboarding and integration. Both parties must accept the same structured sheet; otherwise the product adds a parallel reconciliation layer. These are operating hypotheses, not measured adoption findings.

**Copy-risk ranking (inference, not a sourced roadmap):** Ramp is closest because its public offer already combines invoice OCR, three-way match, payment approvals, and bank-held custodial funds [34][38]. Tipalti is a close second because it combines PO matching, invoice processing, customer payment funds, and global disbursements [30][40]. BILL and ERP suites also have matching and payment runs, while Escrow.com and specialist escrow APIs have release control but less AP context [27][14]. No public roadmap substantiates a ship date. A software-only tolerance/check feature could be a product extension; cross-party signatures, regulated custody, liability for misrelease, and a production-ready payment rail are harder dependencies, so claiming a specific copy timeline would be guesswork.

## Synthesis

The competitive landscape separates into three layers. **Invoice decisioning** is already served by ERP/AP match engines, contract analytics, human AP outsourcers, and recovery auditors. **Money movement** is served by AP payment platforms, banks, factoring, and stablecoin payouts. **Conditional custody** is served by escrow agents, marketplaces, documentary credits, construction retainage, and a small but real stablecoin escrow layer. No source reviewed proves a mature service publicly pricing the exact integrated combination at per-invoice scale.

The best price comparison is not one number. For verification labor, use the advertised $1 per invoice offer as the low direct comparator and $7.99 starting AP processing as a second, weakly specified comparator. For automated accounts payable, $0.59 per ACH or $99 per month plus transaction charges illustrates the existing payment/software budget. For conditional custody, 0.3% on released stablecoin value is a specialized on-chain benchmark, while 2.4%-2.6% online escrow fees include a broader custody/dispute proposition. Contingency audit fees of 14%-20% apply to recovered value and should not be compared with the invoice amount. The payer, pricing base, and time at risk differ in every row.

The non-obvious tension is that invoice matching is both real and incomplete: POs/receipts are matched today, yet supplier disagreements around contract obligations remain costly enough for Vodafone to report material dispute and manual-effort reductions. Conversely, a hold-and-release mechanism does not resolve whether a deliverable was actually completed or a document is genuine. In the proposed product, value therefore hinges less on the chain's audit log and more on whether counterparties trust the ratified sheet, the payment custody, and the human exception path.

The evidence ranking is: **(1) strongest realized-spend evidence:** government recovery-audit reports with amounts recovered and fees paid; **(2) strongest per-invoice price offers:** human AP checking and AP transaction-fee pages, but weakly linked to actual buyer invoices; **(3) strongest adoption evidence:** named enterprise case studies with reported outcomes but undisclosed contract prices; **(4) weakest evidence for this exact use case:** pilot smart escrow and general programmable-payment claims. The biggest factual caution is the rail itself: the cited Fiber release warning says not to use the release candidate on mainnet with funds at risk [54]. Until that production constraint is resolved, any price comparison for Fiber settlement is a scenario, not a demonstrated deployed product.

## References

1. *How much does an AP recovery audit cost? - Broniec Associates, Inc.*. https://broniec.com/faq-items/how-much-does-an-ap-recovery-audit-cost/
2. *Maximize Contract Performance Management – Sirion*. https://www.sirion.ai/platform/manage/contract-performance-management
3. *Fees & Rates Of Escrow Services | Arizona Escrow*. https://www.arizonaescrow.com/rates
4. *Programmable stablecoins & smart escrow | NayaOne Case Studies*. https://www.nayaone.com/case-studies/smart-escrow
5. *Application of Programmability to Commercial Banking and Payments*. https://www.jpmorgan.com/kinexys/documents/Application-of-Programmability-to-Commercial-Banking-and-Payments.pdf
6. *Accounts Payable Outsourcing Pricing | Secure AP LLC*. https://secureapsolutions.com/pricing
7. *Vodafone Case Study Transforms Supplier Relationships Fast*. https://www.sirion.ai/library/case-study/vodafone
8. *What our customers achieve with Xelix*. https://xelix.com/case-studies
9. *Pricing & Plans | BILL*. https://www.bill.com/product/pricing
10. *Trade Credit Insurance For Small Businesses | Allianz Trade US*. https://www.allianz-trade.com/en_US/what-is-trade-credit-insurance/small-businesses.html
11. *How payments for milestones and fixed-price contracts work – Upwork Customer Service & Support | Upwork Help*. https://support.upwork.com/hc/en-us/articles/211063718-How-payments-for-milestones-and-fixed-price-contracts-work
12. *Trustless Work | Circle Alliance Directory*. https://partners.circle.com/partner/trustless-work
13. *Trade Credit Insurance Cost & Pricing | Allianz Trade US*. https://www.allianz-trade.com/en_US/what-is-trade-credit-insurance/credit-insurance-cost.html
14. *Fees & Calculator - Escrow.com*. https://www.escrow.com/fee-calculator
15. *Upwork Pricing: Plans and Fees for Clients*. https://www.upwork.com/pricing/client
16. *Tipalti vs. BILL (Bill.com): Features, Pricing & Fit*. https://tipalti.com/resources/learn/tipalti-vs-bill-com
17. *52.232-5 Payments under Fixed-Price Construction Contracts. | Acquisition.GOV*. https://www.acquisition.gov/far/52.232-5
18. *Accounts Payable Outsourcing Pricing: Per Invoice or FTE*. https://actigy.com/resources/accounts-payable-outsourcing-pricing/
19. *M&A Escrow Services for Private Transactions | North Capital*. https://www.northcapital.com/ma-escrow
20. *Accounts Payable Recovery Audit Services | PRGX | PRGX*. https://www.prgx.com/accounts-payable-recovery-audit-services
21. *Outsourced Accounts Payable. One of Our People Checks Every Invoice. First 25 Free | Verified AP*. https://withproblemcompany.com/
22. *maine.gov*. https://www.maine.gov/tools/whatsnew/attach.php?an=5&id=11937890
23. *Accounts Payable Recovery Audits: A Guide for AP Teams*. https://www.apexanalytix.com/resources/blog/accounts-payable-recovery-audit
24. *Pricing - Stampli*. https://www.stampli.com/pricing
25. *Trustless Work - Escrow Infrastructure for Stablecoins*. https://www.trustlesswork.com/pricing
26. *Release phase*. https://docs.trustlesswork.com/trustless-work/v2-en/introduction/technology-overview/escrow-lifecycle/release-phase
27. *Pricing & Plans | BILL*. https://www.bill.com/pricing
28. *SAP Ariba Invoicing​ | Invoice Processing Automation*. https://www.sap.com/products/spend-management/ariba-invoicing.html
29. *The BPO Missed Millions in Overpayments. apexanalytix Recovered Them. - apexanalytix*. https://www.apexanalytix.com/resources/client-case-study/the-bpo-missed-millions-in-overpayments-apexanalytix-recovered-them
30. *Pricing and Plans | Tipalti*. https://tipalti.com/pricing
31. *Tariff of Charges for Trade Finance*. https://www.qnb.com.eg/sites/qnb/qnboman/document/en/enBUTarriffofCharges
32. *Documentary Collections*. https://www.trade.gov/documentary-collections
33. *help.sap.com*. https://help.sap.com/doc/73af2343135449e7a7607ec8248ed294/2608/en-US/ReconcileInvoices.pdf
34. *Ramp Pricing and Plans*. https://ramp.com/pricing
35. *Pricing*. https://www.fundthrough.com/pricing
36. *Pilot Pricing: Transparent Bookkeeping, Tax, and CFO plans for businesses*. https://pilot.com/pricing-software
37. *Pilot Terms of Service and Subscription Agreement*. https://pilot.com/terms/client-terms
38. *Payments Addendum — Ramp Legal*. https://ramp.com/legal/customer-terms/services-terms/payments-addendum
39. *BILL Payment Agreement | BILL*. https://www.bill.com/legal/bill-payment-agreement
40. *TIPALTI SERVICES AGREEMENT 20261014 | Tipalti*. https://tipalti.com/legal/tipalti-services-agreement
41. *Terms of Using the Escrow Platform - Escrow.com*. http://www.escrow.com/escrow-101/terms-of-use
42. *request.finance*. https://request.finance/pricing
43. *Invoice Compliance: Contract-Accurate Invoices | FlexTrap*. https://flextrap.ai/solutions/invoice-compliance
44. *AI Contract to Invoice Validation Agent | Spendflo*. https://www.spendflo.com/agents/ai-contract-to-invoice-validation-agent
45. *Investor Pitch | Trustless Work*. https://www.trustlesswork.com/invest
46. *TruGreen: 60% Autonomous AP Processing | AppZen*. https://www.appzen.com/how-trugreen-transformed-accounts-payable
47. *2026-deal-terms-for-ma-escrows_Aug-2026*. https://learn.srsacquiom.com/rs/664-KLJ-520/images/2026-deal-terms-for-ma-escrows.pdf?version=2
48. *TC 01-04#6 TARIFFS FOR OPERATIONS PERFORMED BY "ACBA BANK" OJSC (TRADE FINANCE TOOLS)*. https://acba.am/media/uploaded/trade-finance-tariffs.pdf
49. *RD454 (Published 2008) - Annual Report on the Commonwealth’s Recovery Audit Program - December 23, 2008*. https://rga.lis.virginia.gov/Published/2008/RD454
50. *Invoice Management Software | Coupa*. https://www.coupa.com/products/ap-automation/invoicing
51. *Matching Invoice Lines*. https://docs.oracle.com/en/cloud/saas/financials/26c/fappp/matching-invoice-lines.html
52. *How Blockchain Moved From Pilots to Production-Grade Payments*. https://www.jpmorgan.com/payments/newsroom/harvard-business-school-case-study-kinexys
53. *Programmable payments: automation becomes reality | J.P. Morgan*. https://www.jpmorgan.com/insights/payments/wallets/programmable-payments-automation-becomes-reality
54. *Releases · nervosnetwork/fiber · GitHub*. https://github.com/nervosnetwork/fiber/releases
55. *Administering Overpayment Recovery Audits in the State of Texas - Fiscal 2010 through 2012 - Report to the 83rd Legislature*. https://fmx.cpa.texas.gov/fm/audit/recovery/rpt2012/Recovery_Audit_2012.pdf
56. *PayMilestone — Milestone Payments for Construction*. https://www.paymilestone.com/pricing
