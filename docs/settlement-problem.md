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

These are anchors, not demand. The fifth report is explicit that no published
evidence establishes willingness to pay for this exact combination, so a
per-settlement ceiling is an inference, not a finding. Reading the anchors, a
check alone has to beat USD 1 per invoice, and anything at 1% of settlement value
is charging more than escrow for less than escrow does.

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

## The case we chose, attacked

A fifth ultra report (`research/settlement/validate-case.md`) was asked to break
the agency choice rather than confirm it. It does break it, in one specific way.

What holds up:

- Creative production does suffer serious nonpayment: New York City's consumer
  and worker protection department announced a USD 528,817 settlement with a
  creative production company on 24 February 2026, covering 350 freelancers.
- AICP's own guidance on late payments names the friction points: missing
  contractual deadlines, cost-plus reviews, an unapproved commercial, sequential
  liability, and the advertiser's financial trouble.

What does not hold up:

- **Slow is not the same as late.** PHD Media's payment practice report shows a
  60-day average to pay but only 2% of invoices outside agreed terms, with 25%
  paid at 61 days or more. That is long agreed credit, not breached terms.
- **The documented blockers are outside the mechanism.** Approval, sequential
  liability, whether the advertiser paid, and whether the agency can fund the
  payment are not documentary mismatches. A deterministic check decides none of
  them, which is the report's sharpest point: *the cleanest mechanism fit may be
  the smallest remaining problem.* Once acceptance, amount, authority and funding
  are settled, cheap substitutes are strong; before they are settled, the real
  disputes are over things the chain explicitly does not judge.
- **No published frequency for this exact transaction**: not days to payment, not
  the late rate, not the disputed balance, not the share caused by scope creep.
- **The money and the motive sit on opposite sides.** The studio owner wants an
  irrevocable promise; agency finance holds the funds and would have to give up
  discretion. No evidence was found that a budget holder pays to remove their own
  ability to withhold.
- **Prefunded conditional release already exists** at a published price:
  Contra's paid projects (USD 29 platform fee, ACH 0.8% capped at USD 5, about
  USD 34 on a USD 5,000 balance), Escrow.com milestones at 2.6%, Upwork at 5%
  for common card clients. AICP's own recommended schedule is 75% on award and
  25% on approval of dailies, with change orders negotiated before work starts,
  so the agreement structure is often already there without a payment channel.
- **Willingness to pay for this combination is unmeasured.** Published tariffs
  exist for adjacent risks (escrow, credit insurance under 1% of insured
  turnover, invoice finance from 0.25% plus base + 2.5%, mediation at GBP 650 per
  party). None of them prices a documentary check on an already agreed balance.

The report's closing argument is Macaulay's 1963 finding on relational
contracting: repeat counterparties settle by adjustment and the value of future
work, and formalising a relationship can be commercially unwelcome. For
established agency-studio pairs that is a serious counterargument, not a
refutation.

**Verdict, adopted here:** the agency case is a narrowly bounded hypothesis, not
the best-supported opportunity. The selection criterion that replaces it is
concrete and checkable: a release condition that is objectively verifiable by
both parties, funding that is already committed before the work, and a payer who
gains from surrendering discretion rather than losing a lever.

## Where the criterion points

A sixth ultra report (`research/settlement/criterion.md`) applied the rule from the
fifth: an objectively verifiable release condition, funding committed before the
dispute, and a payer who gains from surrendering discretion. It found five
relationships that satisfy all three, and ranked them on the strength of the
incentive, the verifiability of the trigger, evidence quality, willingness to pay,
and how little the chain has to judge.

| Rank | Relationship | Why it qualifies |
|---|---|---|
| 1 | Queensland final cash retention released at expiry of the defects-liability period | The money is already in a statutory retention trust; withholding past entitlement, without reasonable excuse, carries a statutory maximum of 200 penalty units or a year's imprisonment |
| 2 | Louisiana document-complete mortgage loss-draft draw | The servicer already holds the insurance proceeds; release or a specific refusal reason is due within 10 business days, with penalties up to USD 500 per day |
| 3 | Issuing bank honouring a complying documentary credit | The undertaking is committed before the beneficiary performs; wrongful dishonour carries the drawn amount, interest and legal fees |
| 4 | Federal prime paying a certified subcontract tranche | Payment is due within 7 days of the prime receiving the government's progress payment, with interest thereafter |
| 5 | Federal agency paying an accepted-goods invoice | Automatic interest after 30 days — but GSA reports 99.8% on time, which makes the average problem small |

The report's own warning is worth keeping: the strongest compliance case can still
have infrequent disputes, cheap incumbent workflows and little appetite to pay.
It also insists on a boundary most pitches blur. A rule that checks amount, date
and terms cannot establish a retention ledger balance, an expiry event, or the
absence of a valid security draw. Those are inputs the parties must authorise, not
facts a model reads off an invoice.

**Case adopted for the build: a California direct contractor releasing retention to
an electrical subcontractor.** It is not the report's first rank, but it carries the
same shape in the currency the engine supports, with the statute text verified
directly:

- **Civ. Code § 8812(a)**: an owner must pay retention to the direct contractor
  within 45 days after completion of the work of improvement.
- **Civ. Code § 8814(a)**: the direct contractor must pay each subcontractor's
  share **within 10 days after receiving** all or part of a retention payment.
- **Civ. Code § 8814(c)**: with a good faith dispute it may withhold no more than
  150% of the estimated value of the disputed amount.
- **B&P Code § 7108.5(b)**: a violation makes the licensee liable for a penalty of
  **2% of the amount due per month** for every month payment is not made.

All three conditions hold. The retention is money the contractor already holds, not
money the subcontractor must prefund. The release trigger is documentary: the
subcontract's retention rate, the owner's retention payment, the ledger balance, and
an open-dispute flag. And the payer's incentive is the opposite of the agency case:
past the ten-day clock, withholding earns 2% a month for the payee and a
disciplinary exposure for the licence.

What the case does not fix: no published frequency for disputes over this exact
tranche, incumbents that already handle retention paperwork (Textura, GCPay,
Siteline), and no evidence that a contractor pays to give up the discretion. The
difference from the agency case is that the discretion has an expiry date and a
statutory price.

## What changed in the build because of this

The demonstration has been through three cases, each move driven by the case before
it failing a test:

1. An industrial pallet delivery, net 30, goods received. Dropped because the pain
   evidence was about general payment terms, not this mechanism.
2. An independent agency settling the fixed balance of a video job with a freelance
   studio. Dropped because the money and the motive sat on opposite sides, the
   documented blockers were outside a documentary check, and prefunded release
   already exists at published prices.
3. **A California direct contractor releasing retention to an electrical
   subcontractor**, ten days after the owner paid retention, with 2% a month on what
   is withheld. This is the case the fixtures, the demo and the page now use, and the
   transcript in `docs/evidence/settlement-run.txt` is a full devnet run of it.

What the build does not do is prove demand. It demonstrates the mechanism on a
relationship where the payer's discretion has expired and where the release is
checkable from documents both parties signed. The kill question from the fifth
report still stands, now in a sharper form:

> "Show me the last retention release where the owner had already paid, the balance
> was not in dispute, and the ten days still ran out. What did it cost you, and who
> would have signed for a rule that released it on day ten?"

## Sources

Four ultra-tier reports, 16 December 2026:

- `docs/research/settlement/problem.md` — 43 references on cost, lateness, deductions, leakage, recovery, litigation, and scale.
- `docs/research/settlement/audiences.md` — 43 references ranking twelve buyer segments with budget routes and reservations.
- `docs/research/settlement/solutions.md` — 56 references on incumbents, substitutes, and published prices.
- `docs/research/settlement/uses.md` — 45 references on twelve transactions, fit, exclusions, and design-partner screeners.

Bracketed citations above point at the numbered references in those files.
