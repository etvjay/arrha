# Submission: Arrha

"Show Me the Use Case", Fiber Network Product Hackathon. This page is the short path through the
submission: what it is, where to click, what is real, what is not, and what comes next.

## What it is

Arrha turns the words two parties already agreed on (an email, a change order, a subcontract clause)
into a term sheet that both of them sign, holds the payment on Fiber, and releases it only when the
invoice matches what they signed. The release rule is applied by a deterministic engine, not by the
model, and the signed sheet, the invoice check and the release are recorded on CKB so a stranger can
re-verify them.

The demo case is a California direct contractor releasing retention to an electrical subcontractor. The
direct contractor has ten days to pass the subcontractor's share on (Civ. Code § 8814(a)), may withhold
at most 150% of a good-faith dispute (§ 8814(c)), and owes 2% a month on money it withholds without one
(B&P Code § 7108.5(b)).

## Where to click

| What | Link |
|---|---|
| Working product (CKB testnet, no login, no wallet) | <https://arrha.vercel.app/settle> |
| One-page brief | <https://arrha.vercel.app/brief> |
| Landing page, with a no-payment date comparison | <https://arrha.vercel.app/landing> |
| Recorded run (1m34s) | <https://arrha.vercel.app/settlement-demo.mp4>, also in the repo at [`app/data/settlement-demo.mp4`](../app/data/settlement-demo.mp4) |
| Code | <https://github.com/etvjay/arrha> (`main`) |
| Re-read every claim from the chain, no keys | [`docs/verify.md`](verify.md) |

To try it: open `/settle`, wait for the status line to read "CKB testnet", pick a scenario (matching
invoice, changed payment term, extra charge), press **Review live demo actions** and confirm. A full run
takes about 90 seconds and prints each step with its transaction link.

The public hostname is a Vercel rewrite to a Cloudflare quick tunnel on one machine, so it can be down
after a restart. [`hosting.md`](hosting.md) explains this. If the page doesn't answer, the recorded run and
the evidence checker still work.

## How Fiber and CKB are used

1. **Compile.** A model (`zai-org/GLM-5.3-Flash` on Nebius Token Factory) drafts a `settlement-terms/1`
   sheet from the negotiation text. It asks a question when a term is missing and refuses when the text
   contradicts itself.
2. **Ratify.** Both parties sign the same digest with their own keys.
3. **Hold (Fiber).** A hold invoice is created on the supplier's own Fiber node and paid by the buyer. The
   payment stays in flight.
4. **Anchor (CKB).** The sheet, both signatures and the payment hash are anchored as a v3 capsule that a
   deployed type script verifies.
5. **Check.** The invoice is read and compared with the signed sheet by the engine. A pass is anchored.
   A refusal names the reason and anchors nothing.
6. **Settle (Fiber).** `settle_invoice` runs only after nine named gates pass.
7. **Record (CKB).** A retention-ledger cell is drawn: its balance cannot be drawn twice or overdrawn.
8. **Receipt.** Everything is bundled so it can be re-verified from the chain.

This is a hold-invoice application protocol with an on-chain condition, which is the programmable
conditional payment item on the Fiber roadmap
([Fiber README](https://github.com/nervosnetwork/fiber),
[hold-invoice reference](https://www.fiber.world/docs/concept/payments/hold-invoice)).
The engine is described in [`settlement-compiler.md`](settlement-compiler.md) and the HTTP API in
[`settle-api.md`](settle-api.md).

## What is real, measured on CKB testnet

| What | Measured |
|---|---|
| Full run on testnet, compile to ledger draw | 91.4 s |
| Anchored sheet accepted by the deployed verifier | 8.59M cycles |
| Ledger draw accepted by the deployed ledger script | 2.43M cycles |
| Dispute run | $2,400 disputed, $3,600 withheld (the § 8814(c) cap), $11,200 paid, 7.2 CKB refunded; the notice is anchored |
| Capacity locked per settlement | 6,201 CKB, never reclaimed |
| Fee per anchor transaction | 0.002 CKB |
| Evidence re-read from the chain | 79 of 79 checks, six recorded settlements |
| Tests | 92 JavaScript, 14 Rust (9 verifier, 5 ledger); CI is green on GitHub |
| Fiber | three `fnn` 0.10.1 nodes (payer, payee, supplier), a 2,000 CKB channel |

## What is mocked, limited or not built

- **Testnet only.** Fiber is not mainnet-ready, so nothing here holds real value and no USD moves. The
  demo converts at a fixed 0.002 CKB per USD, stamped on every receipt.
- **Demo keys, not wallets.** The keys are generated in the browser and held by the operator for the
  demo. They are not legal identities, and a judge cannot yet sign with their own wallet.
- **The operator signs the anchor** and can refuse to anchor a record. The record proves what was
  anchored, not that the operator was obliged to anchor it.
- **The model can misread.** A misreading is caught by the signatures, not by the chain. The chain does
  not judge whether the work was done.
- **Synthetic agreement.** The sheet in the demo is contract reference CR-1187, $14,800, net 10.
- **Ledger binary not byte-reproducible.** 43,680 bytes deployed against 43,416 built from this checkout.
  The verifier is reproducible. One older ledger draw predates the rule that requires one. The first
  ledger deploy was rejected and stranded 43,581 testnet CKB.
- **Hosting is one machine** behind an ephemeral tunnel, with room for about twelve more settlements.
- **The recorded video** was made on 17 December, before the testnet cutover and the page redesign. The
  testnet runs are evidenced by the recorded receipts in [`evidence/testnet/`](evidence/testnet).
- **`inference-vm` and x402** are designed only ([`inference-vm/`](inference-vm)). The product is Arrha.
- **Not legal advice.** The statutes are quoted from the California Legislative Information site. The
  product checks arithmetic and dates against a signed sheet and does not decide whether a dispute is in
  good faith.

## Audience, market and evidence of demand

- **First user:** a direct contractor, or a small general contractor, that releases retention to
  subcontractors on California private works, and the subcontractor owed the money.
- **Why this case:** the money is already held as retention, the release trigger is documentary, and the
  payer's discretion has a statutory expiry and price. Six research reports are in
  [`research/settlement/`](research/settlement/).
- **Market size:** not sized with a defensible count. Rabbet's 2026 survey modeled $437B of slow or
  disputed contractor payment. That is context, not Arrha's addressable market.
- **Demand:** unproven. No contractor or subcontractor has used the product, and no pair has priced a
  released tranche.
- **Pricing:** none decided. A per-release fee would be tested first, not a per-seat price.

**The question that would settle it**, to ask a real pair:

> "Show me the last retention release where the owner had already paid, the balance was not in dispute,
> and the ten days still ran out. What did it cost you, and who would have signed for a rule that
> released it on day ten?"

If a pair cannot produce such a payment, the sector evidence is not enough.

## Roadmap

1. **Real wallet signing and identity binding.** The README names this as the next piece of work.
2. **A named tunnel on a domain of its own**, replacing the ephemeral quick tunnel
   ([`hosting.md`](hosting.md)).
3. **Smaller records.** Anchor a digest of the document instead of the whole body, and close a settled
   record once both parties hold their receipt. The sheet cell is the largest cost item.
4. **A byte-reproducible ledger build.**
5. **Validate with one real contractor and subcontractor pair**, in shadow mode, and measure the days
   saved and the refusal that fired.
6. **Mainnet**, once Fiber is ready for it.
7. **Other jurisdictions and payment types** that fit the same three scripts: progress payments,
   documentary credits and escrow release. Queensland retention is the next case in the research.
8. **Toolkit extraction** (`inference-vm`, an x402 per-call adapter): designed, not built.

## Team

Built from the repository [etvjay/arrha](https://github.com/etvjay/arrha) by its owner, working with AI
coding agents (Factory Droid) under the owner's direction. The agents wrote code and docs. Product
decisions (the case, the audience, pricing, what to disclose) were the owner's. A team name and member
profiles are not recorded in this repository.

## AI allowance

The $20 AI allowance covers model calls on Nebius Token Factory (`zai-org/GLM-5.3-Flash`): the term
compilation and invoice reading in the demos and recorded runs, plus fixture work.

## Judging criteria

| Criterion | Where to look |
|---|---|
| Functional completeness | `/settle` runs compile, signatures, hold, anchor, check, release, ledger draw and receipt, with refusal paths, on testnet |
| User flow and experience | One page, one confirm, each step prints what it produced and links its transaction |
| Relevance to Fiber and CKB | The money is a Fiber hold on the supplier's node; CKB holds the signed sheet, the check and the ledger, enforced by deployed scripts |
| Technical soundness | Deployed verifier (reproducible) and ledger, 92 + 14 tests, CI green, receipts re-verifiable from the chain |
| User friendliness | No login or wallet; the terms are ordinary language |
| Market viability | Statutory clock and penalty give the payer a reason to release. Demand is unproven and said so |
| Documentation quality | [README](../README.md), [engine](settlement-compiler.md), [API](settle-api.md), [verify](verify.md), [research](research/settlement/) |
| Practical usefulness | One payment tranche that is routinely late, with a documentable cause |
| Potential | The same scripts cover other documentary releases (see the roadmap) |
