# Submission: Arrha, the settlement compiler

For "Show Me the Use Case" (Fiber Network Product Hackathon), deadline 18 December
2026 23:59 UTC. The rules that shape this document: a user-facing product is
required, infrastructure alone is ineligible, a hosted interface and a video are
required, projects must be new, and every mocked or limited part must be stated.

## 1. One-liner

**An agreement in plain words becomes a sheet both parties sign, and the money
moves on a dated record instead of a promise.** The buyer commits the money to a
Fiber hold, the invoice is checked against the sheet the two parties signed, and
the hold is released only when the check passes. Every receipt says what it does
not prove.

**Where to click:** <https://arrha.vercel.app/brief> is a
one-page brief a judge can read cold: the case, the mechanism, the recorded run, the
limits. <https://arrha.vercel.app/settle> is the working
product. No login, no wallet to install: the two signing keys are generated in the
browser. Press **Run all eight steps** and the page walks the retention case end to
end in 35–44 seconds and prints what each step produced (50 and 63 seconds when two
runs share the devnet).

**The code is public:** <https://github.com/etvjay/arrha>, default branch `main`, with
both test suites and the CKB-VM contract build in CI.

The public name is stable; the origin behind it is a Cloudflare quick tunnel in front
of this machine, so a tunnel restart needs one redeploy (`scripts/vercel-deploy.sh`,
disclosed in `docs/hosting.md`). If it does not answer, the recording in section 4 is
the same run, and `app/README.md` starts the same page locally in three commands.

## 2. Audience, case and problem

- **Audience in the demo:** the finance or compliance lead at a California direct
  contractor that administers retention, and the owner of the electrical
  subcontractor waiting to be paid.
- **The case:** the owner has paid retention to the direct contractor. California
  Civil Code § 8814(a) gives the contractor **ten days** to pass each
  subcontractor's share on. A good faith dispute allows withholding only up to
  150% of the disputed amount (§ 8814(c)), and Business and Professions Code
  § 7108.5(b) makes a violation a disciplinary matter with a penalty of **2% of
  the amount due per month** payable to the subcontractor.
- **Why this case and not the obvious ones:** the money is already held as
  retention, so nobody is asked to prefund a creditor. The release trigger is
  documentary: the subcontract's retention rate, the owner's retention payment,
  the ledger balance, and whether a good faith dispute is open. And the payer's
  discretion has an expiry date with a statutory price, so releasing is not a
  favour.
- **The problem in one sentence:** the balance is not in dispute, the work is
  accepted, the owner has paid, and the ten days still run out because the
  paperwork lives in email, a ledger, an invoice and a payment run that no one
  can check against each other.
- **What is not claimed:** that anyone will pay for this. Six deep research
  reports are in `../research/settlement/`; the sixth leaves this relationship
  as the one with an objectively checkable release, committed money and a payer
  who benefits from releasing. Willingness to pay for a documentary check on an
  already agreed balance is **unproven**, and the report says so.

### Fit with the roadmap the Fiber team wrote

This is not an adjacent use of Fiber; it is an instance of what the project says
it is building, cited from their own pages:

- The Fiber README's roadmap lists, verbatim, "**Programmable conditional payment** —
  official roadmap item covering PTLC, **hold-invoice application protocols**,
  **on-chain contract conditions**, and agent fair exchange"
  (<https://github.com/nervosnetwork/fiber>). This build is a hold-invoice
  application protocol whose condition is checked by an on-chain contract.
- The documentation roadmap names "Conditional payments with hold invoices" as a
  roadmap item (<https://www.fiber.world/docs>), and the hold-invoice reference
  page documents the exact primitives used here: create with `payment_hash` only,
  settle with `settle_invoice`, states `Open → Received → Paid` or `Cancelled`
  (<https://www.fiber.world/docs/concept/payments/hold-invoice>).
- The Fiber dev log of 1 October 2026 announces an interactive tutorial where
  "a customer places a Testnet CKB payment on hold while the application checks
  … The payment is released if the result passes verification or cancelled if it
  fails" (<https://github.com/nervosnetwork/fiber/discussions/1676>). That is this
  mechanism, applied to a real settlement case with a deployed verifier, a second
  anchored record for the invoice, and a receipt a stranger can re-verify.

What this build adds to those primitives: a condition the chain can check by
itself (dates and a signed sheet, not an oracle), a record of both the agreement
and the check, and a gate that refuses release on nine named grounds.

## 3. What is built

| Item | State |
|---|---|
| Compiler: negotiation text to a structured term sheet, with questions when a term is missing and refusal when the text contradicts itself | working, model-backed (`zai-org/GLM-5.3-Flash` on Nebius Token Factory), with a deterministic fallback that is labelled in the record |
| Ratification: buyer and supplier each sign the sheet digest with a key held in their own browser, optionally on **separate devices** | working; each unsigned role carries a handoff link (`/settle?sign=supplier#s=<session>`), the second device makes its own key and posts only a signature, the server recovers it and refuses one key signing as both parties; `cli/sign-drive.mjs` proves it in a clean browser profile |
| v3 capsule anchored on CKB **testnet**, carrying the sheet, both signatures and the held payment hash | working; the same verifier is deployed on both networks (code hash `0xd22c08a0…32fd7`), testnet code cell `0xcc5b6bf3…29e5a` referenced with `data2`, accepted the sheet frame in 8.6M cycles |
| Invoice check against the ratified sheet with named reasons (`terms_conflict`, `amount_mismatch`, …) and a dated verdict, or `review_needed` | working; two refusals and one pass in the recorded run |
| Fiber hold opened on the supplier's own node, paid by the buyer, released only after the gate re-reads both records from the chain | working end to end on both networks; on testnet the three nodes run against `https://testnet.ckb.dev/rpc` with real testnet keys and a 2,000 CKB channel opened between them |
| Receipt assembled from the two outpoints and verified the way a stranger would verify it | working; `verify-receipt` re-reads the chain |
| One button on the page runs the whole flow and prints what each step produced | working; 10 of 10 steps in 35.5 s, 39.1 s and 43.6 s in a real browser, 50.2 s and 63.5 s with two runs at once, no page errors |
| Money is not committed unless the anchored record can follow it | working; a funding-capacity preflight refuses before the hold opens, after a real failure where the anchor ran out of capacity with the payment in flight |
| HTTP API for the same flow, so the mechanism is usable without a browser | working; nine routes documented in `../../docs/settle-api.md` with the refusal codes |
| CI gate | **green on GitHub**: [run 50338153011](https://github.com/etvjay/arrha/actions/runs/50338153011) — engine success, contract success. The workflow runs the syntax check, the 92 engine tests, a relative-link check over 34 markdown files, builds the page assets from a clone (`npm run vendor`), and gates the contracts: every script builds through the Makefile with the flags CKB-VM requires, then the 14 contract tests run against those binaries. Its first two runs failed, and both failures were real reproducibility bugs this checkout had been hiding — an undeclared `demo/` dependency and a provider key the suite required but never created — so the green run is the fix, not a re-run |
| Hosted page at `/` (`/settle`) | live at <https://arrha.vercel.app>: a Vercel project holding one catch-all rewrite in front of the engine on this machine. The public name is stable; the tunnel behind it is ephemeral, so a restart needs one redeploy, disclosed in `docs/hosting.md` |
| Judge-facing brief at `/brief`: the case with its statutes, the eight-step diagram, the recorded run playable in place, what the chain proves and does not, the measured cost, the limits | working; the call to action lands on the working page, the diagram decodes at full size, the video streams with range support; checked in a browser on localhost and through the tunnel |
| Cost per settlement, measured from the run's own transactions | 0.002 CKB per anchor transaction (inputs minus outputs); capacity locked **6,201 CKB** for the two records (3,756 for a 3,356-byte sheet, 2,445 for its 2,045-byte check), never reclaimed; a ledger draw costs 0.000154 CKB (15,420 shannons). The submission states the design consequence rather than hiding it: 1 CKB per byte makes the record the largest cost item, so the next version anchors a digest of the body |
| CLI that drives the same engine and stores sessions in the same directory | working; `cli/demo.sh` is a full run |
| `inference-vm` toolkit package and x402 adapter | **designed only, not built** |
| Mainnet deployment | **not done**, and Fiber is not mainnet-ready. Testnet is live: verifier cell `0xcc5b6bf3…29e5a`, and the hosted page anchors real testnet records |
| Capacity for the hosted key | **78,537 CKB left, about twelve more settlements** (199,999 CKB was funded; the ledger deploys took 87,322 and each settlement locks 6,201 permanently in two typed cells). The testnet faucet caps an address at 200,000 CKB, so a refill is a deliberate step. Stated here because a judge who runs it ten times will hit it |
| Evidence a judge can re-read without keys | `app/cli/verify-evidence.mjs` fetches both code cells, six recorded settlements, the dispute notice and a ledger draw transaction from the public RPC and re-runs the same checks the product runs: **79 of 79 passed on 2026-12-18**, with two notes it prints rather than hides. `docs/verify.md` says what each check proves |
| Team names | **placeholders** |

This table is the mock disclosure. Do not soften it.

![The eight steps, and which three leave state on the chain](../settlement-compiler.svg)

The diagram is `docs/settlement-compiler.svg`, drawn from the same facts the code
uses; it opens the technical breakdown and is embedded in the brief page.

## 4. The video

`../../app/data/settlement-demo.mp4` (1m34s), also playable at
<https://arrha.vercel.app/brief>, recorded in a real
browser against the
public URL. It opens on the one button, clicks it, and lets the page run: the log
fills step by step with what each step produced and how long it took — the sheet
the model read, both browser signatures, the 29.6 CKB hold in flight, the anchor
the deployed verifier accepted, a net-30 invoice refused with the numbers that
refused it, the matching invoice passing as `past_due due 2026-12-15`, the release,
and the receipt re-verified from both outpoints. It closes on the card that lists
what the run does not prove.

Recorded by `cli/ui-video.mjs --one-click`, paced by `cli/video-encode.mjs`, and
held to its own log by `cli/ui-one-click.mjs`. The same page still has the manual
buttons for anyone who wants to drive one step at a time.

## 5. Deliverables checklist

- Hosted product interface: the page, happy path and both refusal paths.
- Video demonstration: above.
- Technical breakdown: `../../docs/settlement-compiler.md` for the engine, the
  deployed code hash, the header offsets and the rules the chain enforces.
- HTTP API: `../../docs/settle-api.md`. The page is a client of it, so the whole
  mechanism is reachable without a browser.
- Problem and evidence: `../../docs/settlement-problem.md`, with the six research
  reports under `../../docs/research/settlement/`.
- Flow transcript: `../../docs/evidence/settlement-run.txt` — one uninterrupted
  devnet run of the whole thing from the command line.
- AI allowance claim: below.
- Mock disclosure: the table in section 3.
- Hosting: `../../docs/hosting.md` says what serves the page, why the hostname is a
  quick tunnel, and the one command that replaces it with a durable hostname.

### Allowance claim

We claim the $20 AI allowance. It covers model calls on Nebius Token Factory
(`zai-org/GLM-5.3-Flash`) during development and the recorded runs: every compile
and every invoice read in the demos, the fixture work, and the six Parallel
research reports at the ultra tier that moved the case from pallet supply to
agency film work to retention. Model cost per settlement is cents; the research
runs are the larger share.

### Pricing: unpriced, on purpose

There is no price on this page and none in this submission. The reason is that the
number that matters is not ours to invent: the buyer is the payer, the payer is the
party the mechanism asks to commit first, and no pair has yet told us what a
released tranche on day ten is worth to them. Section 8 names the question that
settles it. Putting a figure here before that answer would be a demand claim with a
dollar sign on it.

What is decided: it will not be priced per seat, because a construction office does
not buy seats for a payment it makes ten times a year. What would be tested first,
with the three pilot pairs, is a per-release fee and whether the general contractor
or the owner carries it. Both are open, and this section will be replaced with a
real number when a real pair gives one.

### Team

| Who | Role | One line |
|---|---|---|
| `TEAM_NAME` | the team as entered | placeholder until supplied |
| `MEMBER_1` | `ROLE_1` | `BIO_1` |
| `MEMBER_2` | `ROLE_2` | `BIO_2` |

The placeholders are honest: names, roles and bios are the owner's to supply, and
inventing them would be the one thing in this submission a judge could check in a
minute and disbelieve everything else over. The build and every artefact in this
repository were produced by the agent session that wrote them, against the owner's
decisions on case, audience, pricing and disclosure.

## 6. Judging criteria mapping

| Criterion | What to show |
|---|---|
| Functional completeness | the page runs compile → signatures (optionally on two devices) → hold → anchor → check → release → receipt, with two refusals, on CKB testnet |
| User flow and experience | one button runs all eight steps and prints what each produced; the manual path is still there for anyone who wants to drive it step by step, and every hash is shown next to the thing it commits |
| Relevance to Fiber and CKB | the money is a Fiber hold created on the payee's own node; the payment hash sits in the anchored record; the deployed script enforces the date arithmetic and the record's immutability |
| Technical soundness | deployed verifier, 9 Rust integration tests, 72 JavaScript tests, a page driver, a published trust model, and a receipt that re-verifies from the chain |
| User friendliness | the terms are ordinary language; the only thing a signer holds is a key in their browser |
| Market viability | the statutory clock and penalty give the payer a reason to release; the case was chosen by a stated criterion, not by loudness — and willingness to pay is flagged as unproven, with the pricing position stated in section 5 and the question that settles it in section 8 |
| Documentation quality | problem, engine, API reference (`../../docs/settle-api.md`), evidence transcript, six research reports |
| Practical usefulness | one decided payment tranche, ten days late, with a documentable cause |
| Potential | the same capsule and script cover any documentary release: retention, loss drafts, documentary credits |

## 7. Narrative guardrails

Say:

- "The chain enforces the arithmetic and the immutability of the record. It does
  not judge the work."
- "Both parties sign the same digest, and each key stays in its owner's browser."
- "This is testnet. The model is real and named in the record."

Do not say:

- "Trustless AI", "TEE-verified", "first", "only", or "novel".
- "Escrow" without saying that the payer commits before release, which is the
  part that has to be sold.
- "It will pay for itself", or any demand claim. The evidence for demand is
  explicitly absent.

## 8. The question that would end this

Asked of a real pair, and it is the honest test of the whole thing:

> "Show me the last retention release where the owner had already paid, the
> balance was not in dispute, and the ten days still ran out. What did it cost
> you, and who would have signed for a rule that released it on day ten?"

If the pair cannot produce such a payment, the sector evidence is not enough and
the right response is to stop.


### The retention ledger

Deployed on testnet as a plain data cell (43,680 bytes, 43,741 CKB), code hash
`0x983910790aea65b0867f4298e6adf2a2db025467fa8fa5b09757bdfecd8c21db` at
`0x4a2da760db0b2ffbfaccc62d86b7f43584b8e01c2fc7ea0d0f3a5bb0a3fbdb78:0`,
referenced with `data2`. Identity is the code hash plus the 32-byte ledger id in
the type args, which is stable without Type ID: the rules are not meant to
change, so an upgrade is a new script and a new id rather than a mutable one.
`settle()` now requires the transition: it finds or opens the ledger, dry-runs
the draw before releasing the hold, and records the transition with the
settlement. A refusal therefore costs nothing, and a settlement cannot release
money without moving the ledger cell.


Two deployments were needed. The first, `0x6d3cd034…:0` (43,581 CKB), only
judged transitions: it refused the transaction that creates a ledger cell at all,
which the tests missed because they only exercised draws. The script now judges
creation too — a new record must hold the whole cap, nothing released and no
drawn hashes, so a ledger cannot be opened with a balance it was never granted —
and it is redeployed at the hash above (43,680 bytes, 43,741 CKB). The first cell
is stranded; it proves nothing and nothing references it.

### The ledger transition, proven on testnet

Opening: `0xc9aeac25b40db9216eee9a410f69f6bb6eb1662fba54136b8848efa36ca563f1:0`,
a cell holding the whole $14,800 cap with nothing released. Drawing:
`0x2fdfe2b92f48236b472ce0d0d0d6bbc1504c9e7e013ead942e399c2d0057910c`, accepted by
the deployed script in 2,420,648 cycles on a dry run before it was sent. The
successor holds balance 0, released 1,480,000 cents and one drawn hash against the
same sheet digest, and the old cell is no longer live: the ledger moved rather
than being copied.

The transition has to name the check capsule as a cell dep, or the script refuses
with error 17 `NoDraw` — the drawn amount comes from the frame, not from the
record, which is the rule that stops a ledger inflating its own balance.
