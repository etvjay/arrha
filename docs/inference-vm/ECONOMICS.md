# Inference VM — unit economics and pricing (draft)

Assumptions are labelled. These are planning numbers for the hackathon submission, not quotes.

## 1. Cost to serve one answer

| Cost | Basis | Estimate |
|---|---|---|
| Model call | hosted API, short document + 300-token answer | $0.002 – $0.02 |
| Anchoring | 1 CKB per byte of cell data; measured: a 3,331-byte frame locks 3,731 CKB, both records of one settlement lock 6,173 CKB | capacity is **locked**, not burned; recoverable only by spending the cell, which is what destroys the record |
| Transaction fee | measured: 200,000 shannons per anchor on devnet | 0.004 CKB for the two transactions, about $0.000008 at the demo's $0.002/CKB |
| Fiber payment | routing fee on a private channel | negligible; sub-cent |
| Verification | consumer-side compute, no network | ~0 |
| Working capital per settlement | 6,173 CKB locked by the two records | $12.35 at $0.002/CKB, $30.87 at $0.005/CKB; returned when the cells are spent |
| **Marginal cost, cash** | model call plus fees | **$0.005 – $0.03 per settlement** |
| **Capital locked** | the records themselves | **$12 – $31 per open settlement**, which is the number that decides the design |

The storage line dominates, and the arithmetic is unforgiving. CKB locks 1 CKB per byte of cell
data. One settlement writes two records: a 3,331-byte sheet frame in a 3,731 CKB cell and a
2,042-byte check frame in a 2,442 CKB cell, 6,173 CKB together. Fees are 0.004 CKB for the two
transactions; the capacity is the cost. Ten thousand settlements lock 61.7 million CKB — 61.7 GB —
which is about $12,300 of working capital at the demo's $0.002/CKB and about $308,000 at $0.005.
At $0.005/CKB one settlement's records lock $31 against a $14,800 payment: 0.2% of a single
retention release, held for as long as the record must exist.

The capacity is not burned. It comes back when the cell is spent, which is also what ends the
record's independent existence. That tension is the design constraint, and it is the reason the
next version anchors a digest of the document rather than the whole body, and the reason a
settled record should be closed once both parties have their receipt. State this openly: a
reviewer who works it out from the explorer will trust everything else less.

## 2. Price the product, not the token

Document work has a visible alternative: a paralegal or bookkeeper spending 10-20 minutes on a
clause check. At $25/hour that is $4-8 of labour. An answer priced at **$0.50-$2.00** with a
verifiable receipt is an easy comparison, and it is the range where per-answer Fiber payments make
sense.

Suggested list price for the reference product: **$0.25 per verified check** (one invoice plus one
terms clause), with a 100-check pilot at $25. That is anchored to per-unit vendor pricing, not to
labour: Veryfi lists $0.16 per invoice for extraction alone. A blockchain receipt premium is not
proven; a conjoint study of 234 procurement managers found no significant willingness to pay for
blockchain over self-disclosure, so the check must stand on price and speed.

## 3. Revenue models for the toolkit

| Model | Mechanics | Revenue at modest volume | Verdict |
|---|---|---|---|
| Settlement fee | 1-2% of each paid answer routed through the SDK | 10k checks × $0.25 × 2% = **$50/mo** | Thin alone; useful as a long-term take rate |
| Provider SaaS | $99-$499/mo per provider for anchoring, dashboards, key custody, SLA | 10 providers × $199 = **$1,990/mo** | Best early revenue; predictable |
| Platform licence | white-label the product to a factoring/accounting platform | $5k-$25k ACV | Strongest, needs a sales motion |
| Verification API | per-call verification for third parties | near zero; verification is local | Skip |

Recommendation: lead with **provider SaaS + a small settlement fee**, and pitch the platform
licence as the expansion motion. A pure take-rate story needs volume the product will not have in
month one, and judges from MDI/BRI will ask exactly that.

## 4. Why a partner would not just fork it

Be honest in the pitch: the code is not the moat. What compounds is:

1. **A shared receipt format.** Contracts, auditors and counterparties only benefit when more
   capsules share one schema and one verification path. Forking fragments that.
2. **A provider registry.** Consumers want to know which providers are bonded, insured or
   audited. A registry with history is expensive to recreate.
3. **Anchored history.** A provider's past capsules are a track record; moving it means
   re-establishing trust.
4. **Integrations.** Accounting, factoring and escrow connectors are where the switching cost
   lives, not in the library.

The pitch line: "The SDK is open enough to audit and easy enough to adopt, and the network of
verified answers is what you cannot copy."

## 5. Go-to-market sketch

- **Beachhead:** small accounting/bookkeeping firms in one jurisdiction, where clause and invoice
  checks are frequent, low-stakes and currently manual.
- **Acquisition:** partner with one bookkeeping community; give the tool free for the first 50
  invoices; publish a public verification page so a counterparty can check a capsule without an
  account.
- **Expansion:** the same primitive sells to factoring (invoice validity), insurance (parametric
  evidence), and any workflow where a payment depends on a document being read correctly.
- **Metric that matters:** repeat usage by the same firm, not signups. A firm that checks 20
  invoices a week is the signal.

## 6. Risks and honest caveats

- **Trust premium is negative until proven.** "Provider-accountable" is weaker than "audited".
  Price accordingly and publish the evidence, including the failure cases.
- **Commodity risk.** Model APIs are cheap; the defensible part is the receipt and the payment
  gate, not the inference.
- **Regulatory.** Legal reading for settlement touches regulated advice in some jurisdictions.
  Keep the demo vertical low-stakes and say the product assists, not advises.
- **Storage cost at scale.** Capsule bytes lock capacity. Keep bodies small; hash documents, store
  text off-chain.
- **No TEE.** Do not price as if attestation were hardware-grade.

## 7. What the submission must claim

- Price per verified answer, with the labour-cost comparison.
- SaaS tier for providers, with a real number and a named first customer profile.
- One sentence on why the format and registry compound, not the code.
- Explicit note that storage is locked, and that the reference deployment runs on devnet.
