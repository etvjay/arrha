# Submission outline: product first, toolkit second

For "Show Me the Use Case" (Fiber Network Product Hackathon), deadline 18 December 2026 23:59 UTC.
Rules that shape everything: user-facing product required, infrastructure-only ineligible, hosted
interface plus video required, new projects only, code may stay private but must be available to
judges, and every mocked part must be stated.

## 1. One-liner

**Pay per check whose arithmetic the chain enforces.** An AP team uploads an invoice and the payment
terms clause, pays a quarter over Fiber, and releases the fee only after a receipt on CKB proves that
this answer was produced for these exact documents, for that exact payment, and that the due date it
claims equals the invoice date plus the stated terms.

## 2. Audience and problem

- **Audience:** the operations lead at an AP automation integrator or an AP outsourcing firm, and the
  AP controller at a middle-market client whose exception queue crosses a company boundary.
- **Problem:** a reviewer must decide whether an invoice breaches its agreed terms, and when the check
  is bought from an outside service, the client has no independent way to tell what the service read,
  what it concluded, what it charged for, or whether the result changed afterwards.
- **Why now:** per-check pricing is normalised in document tooling (Veryfi lists $0.16 per invoice),
  Fiber makes a sub-dollar payment economical, and a CKB type script can enforce the arithmetic of the
  claim rather than merely witnessing it.
- **What is not claimed:** no blockchain receipt premium is proven. A conjoint study of 234 procurement
  managers found no significant willingness to pay for blockchain over self-disclosure. The check is
  sold on speed and price; the receipt is the control, not the premium.

## 3. Built versus designed, as of 16 December

| Item | State |
|---|---|
| Capsule format v3 (signed header, canonical body, claim fields) | working, tested |
| CKB type script enforcing framing, provider identity, immutability, date arithmetic, verdict consistency | deployed on devnet, 5 unit tests, 9 integration tests, rejections reproduced with codes 14, 15, 16 |
| Fiber hold-invoice gate (settle only after verification) | working end to end on devnet |
| Hosted product page, happy path and refusal path | built; seven checks, receipt and refusal shown in one screen |
| Real model call (GLM-5.3-Flash on Nebius Token Factory) | built, with the deterministic stub as a labelled fallback |
| One-container deployment (devnet, two Fiber nodes, app) | built and verified end to end in a fresh container |
| `inference-vm` toolkit package (`npm install`, typings) | **designed only** |
| Testnet deployment | **not done**; everything is devnet |
| Demo video | recorded against the hosted page; `app/data/clauseproof-demo.mp4`, 1 min 50 s, title card, settled run and tamper refusal |

This table is the mock disclosure. Do not soften it.

## 4. Demo video (2 minutes)

1. **0:00** An invoice and a terms clause disagree about when payment was due.
2. **0:10** Upload both, ask the question, see the price.
3. **0:20** Pay. The Fiber payment sits held, not settled.
4. **0:35** The answer arrives with the capsule hash, the CKB transaction and the claim fields.
5. **0:55** Seven checks, including "due date equals invoice date plus terms" and "the verdict agrees
   with the dates it commits to".
6. **1:10** The money shot: a capsule with a contradicted verdict is refused, and the script error
   shows on screen.
7. **1:30** Release the payment, show the receipt.
8. **1:45** State what is verified and what is not, in one breath.

## 5. Deliverables checklist

- Project summary: the one-liner.
- Target audience, market research, PMF, acquisition: `RESEARCH-ULTRA.md` and `ECONOMICS.md`.
- Team name and members: placeholder until supplied.
- Hosted product interface: the page; happy path and both refusal paths.
- Video demonstration: storyboard above.
- Technical breakdown: `DESIGN.md` plus the deployed code hash, header offsets and error codes, and
  `../research/metered.md` for the competitive comparison.
- Roadmap and GTM: `DESIGN.md` section 12 and `ECONOMICS.md` section 5.
- AI allowance claim: itemise API spend (see below).
- Mock disclosure: the table in section 3.

### Allowance claim

We claim the $20 AI tooling allowance. Spend to date is model calls on Nebius Token Factory
(`zai-org/GLM-5.3-Flash`) during development: 11 model-backed checks recorded in
`app/data/sessions`, each a short document plus a structured answer, plus the prompts and
documentation written with an AI coding agent. The per-check model cost is cents; the allowance
covers those calls, the recorded demo, and the remaining test runs before submission.

### Team

Name and members are placeholders until supplied: `TEAM_NAME`, `MEMBER_1`, `MEMBER_2`. The build
and every artifact in this repo were produced by the agent session that wrote them.

## 6. Judging criteria mapping

| Criterion | What to show |
|---|---|
| Functional completeness | happy path and two refusal paths live, in a container that boots unattended |
| User flow and experience | one screen: documents, question, price, answer, proof, release |
| Relevance to Fiber and CKB | the hold invoice gates delivery; the payment hash sits inside the signed header; the type script enforces the claim |
| Technical soundness | deployed script, 14 tests, three rejection codes reproduced, honest trust model, published competitor comparison |
| User friendliness | no wallet or cell jargon in the user path |
| Market viability | $0.25 per check against a $0.16 per invoice unit price, a named discovery buyer, and a 100-check pilot at $25 |
| Documentation quality | README a stranger can run; design, API and research docs |
| Practical usefulness | a decision an AP reviewer makes every week |
| Potential for further development | the toolkit, a provider registry, and a bonded challenge on the roadmap |

## 7. Narrative guardrails

Say:

- "You pay for the check; the chain checks the claim; you release the fee only if it verifies."
- "We run on devnet with test funds. The model is real and named in the receipt."
- "This is provider accountability, not trustless inference."

Do not say:

- "LLM inside a smart contract." CKB-VM has no network syscall.
- "Trustless AI", "TEE-verified", "first", "only", or "novel". SarnAI, vet402, x402 receipts, Cairn and
  Attest402 already occupy adjacent ground.
- "We are an SDK." The product is the page and the receipt.

## 8. Execution order for the remaining hours

1. Deploy the container so the hosted interface is a URL, with a volume for sessions.
2. Record the video against that URL.
3. Fill the submission with the section 3 table as written.
4. Run the three demand tests if any time remains; a clean rejection is more useful than another
   feature.
