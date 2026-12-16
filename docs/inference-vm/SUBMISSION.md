# Submission outline — product first, toolkit second

For "Show Me the Use Case" (Fiber Network Product Hackathon), deadline 18 December 2026 23:59 UTC.
Rules that shape everything: user-facing product required, infrastructure-only ineligible, hosted
interface plus video required, new projects only, code may stay private but must be available to
judges, and every mocked part must be stated.

## 1. One-liner

**Pay per verified answer.** A small business asks a question about a contract or invoice, pays
a few cents over Fiber, and gets an answer that arrives with a receipt anyone can check on CKB.

## 2. Audience and problem

- **Audience:** freelancers and small agencies chasing unpaid invoices, plus the small
  bookkeeping/factoring firms that serve them.
- **Problem:** deciding whether an invoice matches the agreed term is manual, slow, and the
  counterparty has no way to verify the reading. Existing tools return an opinion with no
  evidence trail.
- **Why now:** model APIs make the reading cheap; Fiber makes a per-answer price economical;
  neither alone gives a receipt a counterparty can trust.

## 3. What is built versus what is designed

| Item | State |
|---|---|
| Capsule format v2 (signed header + body) | working, tested |
| CKB type script enforcing framing, provider identity, immutability | deployed on devnet, 7 tests, rejections observed |
| Fiber hold-invoice gate (settle only on verified capsule) | working end to end on devnet |
| Reference product (hosted page) | **not built** — required deliverable |
| SDK package (`npm install`, typings, docs) | **designed only** — see `DESIGN.md`, `API.md` |
| Real model call | **not built** — the current demo uses a stub rule engine |
| Testnet deployment | **not done** — everything is devnet |

This table is the mock disclosure for the submission. Do not soften it.

## 4. Demo video (90 seconds)

1. **0:00** A freelancer's invoice is disputed. Show the clause and the invoice.
2. **0:10** Ask the question. Show the Fiber invoice and the price.
3. **0:25** Pay. Show the payment `Inflight` while the provider works.
4. **0:40** Answer arrives. Show the capsule hash, the CKB transaction, and the header fields.
5. **0:55** Verify panel: same capsule, one byte changed, verification refuses and the payment is
   not settled. This is the money shot; script code 10 or 11 on screen is ideal.
6. **1:10** Settle. Show `Paid` and the receipt.
7. **1:25** Five-second flash of the SDK call that did it, so technical judges see the surface.

## 5. Deliverables checklist

- Project summary — one paragraph, the one-liner above.
- Target audience, market research, PMF, acquisition — `ECONOMICS.md` sections 2, 5.
- Team name and members — fill in.
- Hosted product interface — the single-page app; must run the happy path and the refusal path.
- Video demonstration — storyboard above.
- Technical breakdown — `DESIGN.md` plus the deployed code hash, header offsets and error codes.
- Roadmap and GTM — `DESIGN.md` section 12, `ECONOMICS.md` section 5.
- AI allowance claim — itemise API spend used for the model call and documentation.
- Mock disclosure — the table in section 3.

## 6. Judging criteria mapping

| Criterion | What to show |
|---|---|
| Functional completeness | happy path and failure path both live, not slides |
| User flow and experience | one screen, one question, one price, one receipt |
| Relevance to Fiber and CKB | hold invoice gates delivery; payment hash inside the signed capsule; type script enforces the receipt |
| Technical soundness | deployed script, 7 tests, three rejection codes reproduced, honest trust model |
| User friendliness | answer, price and proof in the same view; no wallet jargon in the user path |
| Market viability | $0.75 per answer against $4-8 of manual labour; SaaS tier for providers |
| Documentation quality | README a stranger can run; design and API docs referenced |
| Practical usefulness | a real decision a firm makes weekly |
| Potential for further development | the toolkit and the registry, with a bonded-optimistic roadmap |

## 7. Narrative guardrails

Say:

- "The provider signs the answer; the chain enforces the receipt; you pay only if it verifies."
- "We currently run on devnet, with a stub model behind the interface; the real model call is the
  next commit."
- "This is provider accountability, not trustless inference."

Do not say:

- "LLM inside a smart contract." It cannot happen; CKB-VM has no network syscall.
- "Trustless AI" or "TEE-verified". There is no TEE.
- "We are an SDK." Lead with the product; the SDK is the second slide.

## 8. Two-day execution order

1. **Hosted page first**, wired to the existing devnet demo through a small backend. If the page
   slips, the submission is ineligible, so it outranks the package.
2. **Real model call** behind the same interface, using the AI allowance. Keep the stub as a
   fallback so the demo never dies on a network error.
3. **Package** (`inference-vm`) with `npm pack`, typings and the quickstart, because the
   technical breakdown claims a toolkit.
4. **Video**, recorded against the hosted page, then the docs, then submit.
