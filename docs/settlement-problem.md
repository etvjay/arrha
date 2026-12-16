# The problem this product is aimed at

This is the narrowest version of the problem that four ultra-tier research passes
support. Sources for every number are in `docs/research/settlement/`, which holds
the four full reports and their reference lists.

## The problem, stated in three sentences

Two parties agree what is owed in ordinary words (a call, an email thread, a
change order on a drawing), and that agreement is never captured in a form either
side can check a payment against. When the invoice arrives, the payer has to
reconcile an unstructured memory against a document produced by the party that
gets paid, and the supplier has no way to prove the terms were what was agreed.
The result is not usually fraud: it is delay, rework, and a payment hold that
neither side can resolve without a human re-reading old messages.

What this product adds is a single signed record of those terms, a deterministic
check of the invoice against it, and money that cannot leave until the check
passes. It is a settlement layer for agreements that never got a contract.

## Evidence that the failure is expensive

| Number | What it measures | Source |
|---|---|---|
| **3.31% of invoice transactions had billed rates that did not match approved rates** (14 of 423, ~USD 34M sample, 2019-2023) | The exact failure: approved price versus billed price | SANDAG independent performance audit, 3 Jul 2024 [problem 7] |
| **240 of 243 flagged invoices were corrected before payment, preventing USD 1,429,828 — 3.9% of one shipper's 2025 freight spend** | Real money stopped before it left | IntelliTrans case, 29 Oct 2026 [audiences 24] |
| **14-18.4% of invoices hit an exception; USD 9.40-9.84 cost per invoice; 32.6% touchless** | The operating cost of reconciliation | Ardent Partners benchmark, Feb 2025 [problem 14] |
| **5.1-10% of deduction dollars are invalid; 60% of those are recovered** | Short payments that were wrong, not earned | Attain/CRF deduction survey, 2021 [problem 8] |
| **GBP 26B outstanding in late payment at any time; 86 staff hours per affected firm per year; 133M hours annually** | Working capital the arrangement absorbs | UK late payments research, Jul 2025 [problem 25] |
| **15% of invoices paid late by count, 14% by value; median payment time 32 days** | Lateness in the population that must report it | UK large-business payment statistics 2025, Jul 2026 [problem 40] |
| **20-30% of recovered money retained by AP audit firms; Texas paid a 14% fee, Virginia 20%** | What a buyer already pays for finding this class of error after the fact | apexanalytix pricing; Texas and Virginia recovery-audit reports [problem 22][solutions 55][solutions 49] |
| **491,000 county-court money claims in one quarter; small claims median 39.4 weeks from issue to trial; GBP 205 to issue a GBP 5,000 claim** | What escalation costs when terms are contested | Civil Justice Statistics, Jul-Sep 2026 [problem 2][problem 26] |
| **Median LCIA arbitration cost USD 117,653 and 20 months** | The far end of a terms dispute | LCIA costs and duration 2017-2024 [problem 21] |

The single best severity number is the GBP 26B of late payment outstanding: it is
measured in working capital, not sentiment, and it is the reason a supplier will
engage. The single number that most undercuts a broad pitch is USD 2.78, the
per-invoice processing cost of Ardent's best-in-class cohort: efficient AP
operations are already cheap, so "AP is expensive" is not the argument.

## Evidence that the problem is smaller than it looks

These are the findings that keep the product honest, and every one of them shaped
the build:

- **Most late payment is not a document problem.** Atradius's 2025 US survey puts
  customer liquidity at 45% of late-payment causes against invoice disputes at
  23%. A better invoice check does not pay a buyer who has no cash.
- **Contract leakage headlines are not invoice errors.** WorldCC's 9-10% of
  contract value (13% buy-side) covers scope, entitlements, delay, and missed
  obligations. It is not an overbilling rate, and quoting it as one would be
  false.
- **AP exceptions are not term mismatches.** Ardent's 14-18.4% includes coding,
  missing PO data, and missing approvals. Only a subset is a terms disagreement.
- **The loop is already closed in several industries.** Staffing through a working
  VMS, PO-driven procurement, marketplace payout ledgers, and construction
  payment platforms already connect authoritative records to release.
- **Recovery economics prove demand for cash recovered, not for prevention.** A
  contingency auditor is paid on results; a pre-payment check has to justify a fee
  before anything goes wrong.

## The slice this mechanism can actually take

The rule the research supports, stated once:

> The product fits when the amount is **already fixed**, the agreement lives in
> **messages rather than a system**, the payer will **voluntarily fund** the hold,
> and the remaining disagreement is about **what the documents say**, not whether
> the work was good.

Every case in the uses report is sorted by that rule. Twelve cases ranked:

| Priority | Use case | Pain rank | Fit rank | Principal limitation |
|---|---|---:|---:|---|
| 1 | Agency subcontracting a fixed video balance | 3 | 1 | Evidence is stronger for agency collections than subcontract payouts |
| 2 | Cross-border freelancer, fixed milestone | 4 | 2 | Existing escrow and cheap receiving rails |
| 3 | Manufacturer buying tooling, agreed change-order tranche | 5 | 3 | Tooling dispute prevalence not established |
| 4 | Property maintenance from own funds | 9 | 4 | Approval software exists; client-money rules |
| 5 | Staffing, approved-hours portion only | 6 | 5 | Cannot decide a disputed timesheet |
| 6 | Construction materials | 1 | 7 | Prefunding contradicts the financing pain |
| 7 | Franchise local supplier | 11 | 6 | Thin pain evidence; sourcing authority |
| 8 | Freight forwarder demurrage | 2 | 8 | Charge entitlement and carrier leverage dominate |
| 9 | AI agent buying a service | 10 | 9 | Security need clearer than demand |
| 10 | Marketplace delivery payout | 8 | 10 | Platforms already do conditional payout |
| 11 | Insurer and approved garage | 7 | 11 | Coverage and lawful payee precede matching |
| 12 | SaaS reseller volume rebate | 12 | 12 | Wrong payment direction; credit note |

The pattern is uncomfortable and worth stating plainly: **the largest documented
payment problems are not the cleanest fits.** Construction contractors wait an
average 56 days (Billd, 2025) against supplier terms of 45 days or less, but the
pain is financing, and asking a cash-short subcontractor to prefund a hold makes
it worse. Freight has the clearest direct loss ($1.43M prevented) but variable
fuel, accessorial, and liability rules exceed a fixed-amount check.

## Who buys, and who signs

| Evidence rank | Segment | Demonstrated expense | Budget path |
|---|---|---|---|
| 1 | Multisite industrial shippers | Prevented overcharges plus a separate named recovery case | Freight audit / transportation finance to VP supply chain or CFO |
| 2 | High-volume AP and shared services | Per-invoice operating cost, exception rate, acquisition-driven volume | AP director to controller or finance transformation |
| 3 | Advertisers auditing agency billing | USD 942K identified for immediate return in one audit | Marketing procurement to CPO or CFO |
| 4 | General contractors | 49 hours per month of payment paperwork | Project controls to CFO |
| 5 | Milestone-billing professional services | 2.1% invoice rework and client rejection in 2024 | Finance director |

The first three are where expense and a reachable owner coincide. Note that
Treasury becomes a stakeholder the moment the money is held, which is a real
adoption cost: the product asks finance to fund before delivery.

## What buyers already pay (price anchors, not medians)

| Comparable paid activity | Published price | What it proves |
|---|---|---|
| Human invoice review | USD 1 per invoice (Verified AP); USD 7.99 starting (Secure AP) | The sharpest per-invoice comparator for a check |
| AP payment rails | USD 0.59 per ACH (BILL); Ramp free to USD 15 per user per month | Existing software and payment budget |
| Recovery audit | 14-20% of recovered money; 20-30% commonly retained | Proven spend on post-hoc recovery |
| Online escrow | 2.4-2.6% of transaction, USD 50-130 minimum | What custody and dispute handling cost |
| On-chain escrow | 0.3% of released mainnet value (Trustless Work) | Implied USD 3 per USD 1,000 released |
| Invoice factoring | 1.9-2.9% per 30 days | Price of liquidity, not of accuracy |
| Letter of credit | 0.15-0.2% per quarter plus discrepancy review per package | Price of payment assurance in trade |

A per-settlement price for this product therefore has a credible ceiling near
USD 1 per invoice for the check alone, and only a custody premium above that if
the buyer genuinely values funds control. Anyone pricing at 1% of settlement value
is charging more than escrow.

## The gap no one publicly prices

Three layers exist and none of them does the whole job:

- **Invoice decisioning**: ERP and AP suites (Oracle, SAP, Coupa, Tipalti, Ramp,
  BILL), contract analytics (Sirion, Xelix, AppZen, Spendflo), human AP
  outsourcers, and recovery auditors. They approve, route, or advise. They do not
  require both parties to ratify the terms that govern release.
- **Money movement**: banks, AP payment platforms, factoring, stablecoin payouts.
- **Conditional custody**: escrow agents, marketplaces, documentary credits,
  construction retainage, a small on-chain escrow layer.

No reviewed source shows a mature product pricing the integrated combination at
per-invoice scale. The copy risk is real and close: Ramp already combines invoice
OCR, three-way matching, approvals, and bank-held custodial funds; Tipalti adds PO
matching and global disbursement. What is hard to copy is not the check, it is
cross-party signatures, liability for a wrong release, and a production payment
rail.

## Four exclusions to say out loud

- **Rebates owed back to a reseller**: the money runs the other way, and the
  accounting object is a credit note.
- **Property repairs from a client trust account**: a signed invoice does not
  authorize a withdrawal; the trust account and beneficiary records do.
- **Insurance repair where coverage or payee is unsettled**: agreement on the
  invoice does not create the insurer's obligation.
- **Freight demurrage**: entitlement is contractual and contested; correct
  documents do not move a stronger counterparty.

## The constraint that decides the timeline

Fiber's release page labels v0.11.0-rc2 a release candidate and warns against
mainnet use with funds at risk. The devnet demonstration is therefore a
demonstration of the mechanism, not of a production payment rail. Any claim that
this is live money movement would be false until that changes.

## The test that would kill this

The research is explicit that no public evidence establishes willingness to pay
for this exact product. The falsifying question, asked of a real pair of
counterparties:

> "Show me the last payment where you had both already agreed what was owed, yet
> the documents made settlement difficult. Who would have funded the hold, and
> what would you have paid to avoid that specific event?"

If the pair cannot produce such a payment, sector statistics are not enough, and
the right response is to stop rather than to widen the pitch. The ten design
partner profiles and their first-call disqualifiers are in `uses.md`
("What The First Ten Design Partners Should Look Like").

## What changed in the build because of this

The first demonstration used an industrial pallet delivery: a fixed total, net 30,
goods received. The research moved the demonstration to the case with the best
combination of documented pain and mechanism fit: **an independent agency settling
the fixed balance of a video job with a freelance studio**, where the amount is
already agreed, the deposit is already paid, and the only open question is whether
the final invoice matches the terms.

That is also the honest shape of the first sale: one accepted balance, two parties
who both want it settled, one signed sheet, one held payment.

## Sources

Four ultra-tier reports, 16 December 2026:

- `docs/research/settlement/problem.md` — 43 references on cost, lateness, deductions, leakage, recovery, litigation, and scale.
- `docs/research/settlement/audiences.md` — 43 references ranking twelve buyer segments with budget routes and reservations.
- `docs/research/settlement/solutions.md` — 56 references on incumbents, substitutes, and published prices.
- `docs/research/settlement/uses.md` — 45 references on twelve transactions, fit, exclusions, and design-partner screeners.

Bracketed citations above point at the numbered references in those files.
