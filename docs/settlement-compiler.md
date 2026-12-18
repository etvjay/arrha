# The settlement compiler

Compile a negotiation in plain words into a term sheet, have both parties sign
the same bytes, anchor it, check the invoice against it, and settle the money
over Fiber only when the check passes. No step asks anyone to understand a
blockchain.

The commands below are the whole engine, and the run in
`docs/evidence/settlement-run.txt` is one uninterrupted devnet execution of all of
them. The same engine is served to a browser at `/`; the page adds nothing but the two
signing keys, which are generated in the browser and never reach the server.

The page also has one button that runs the whole flow: load the retention case,
compile, sign as both parties, commit the money, anchor, refuse the net-30
invoice, accept the matching one, release, verify the receipt. It walks the same
eight cards as the manual buttons and prints what each step produced, with the
time it took, so a stranger can see the mechanism in one click instead of six.
Measured 35.5–43.6 seconds end to end in a real browser, because the model reads are
real and each anchor is a devnet transaction.

![The eight steps, and which of them leave state on the chain](settlement-compiler.svg)

## The flow, command by command

| Step | Command | What it produces |
|---|---|---|
| 1 | `compile` | A term sheet from the negotiation text, or a list of questions if a term is missing, or a refusal if the text contradicts itself |
| 2 | `ratify` | A buyer signature and a supplier signature over the same sheet digest |
| 3 | `hold` | An invoice for the exact amount, held on the supplier's own Fiber node |
| 4 | `pay` | The buyer pays into the hold; the money stops in flight |
| 5 | `anchor` | The v3 capsule with the sheet, both signatures and the held payment hash |
| 6 | `check` | The invoice is read and measured against the ratified sheet, then anchored with a dated verdict, or refused with a reason |
| 7 | `settle` | The sheet and the check are re-read from the chain, the gate is applied, and only then is the preimage released |
| 8 | `receipt` | One verified record carrying terms, signatures, claim, payment and settlement |

```bash
cd app
node cli/settlement.mjs compile --negotiation-file neg.txt \
  --buyer "Calder Ridge Construction" --supplier "Vasquez Electric Inc." --reference CR-1187-RET
node cli/settlement.mjs ratify <id>
node cli/settlement.mjs hold <id>
node cli/settlement.mjs pay <id>
node cli/settlement.mjs anchor <id> --payment-hash <hash from hold>
node cli/settlement.mjs check <id> --invoice-file invoice.txt --as-of 2026-12-22
node cli/settlement.mjs settle <id>
node cli/settlement.mjs receipt <id>
node cli/settlement.mjs verify-receipt <id>
```

`cli/demo.sh` runs all of it in order, including two deliberate refusals. It
defaults to the retention case in `cli/fixtures/retention/`.

The compiler asks the model for JSON and gives it a token budget wide enough for
its reasoning plus the sheet (`COMPILER_MAX_TOKENS`, default 8192). Reasoning
tokens count against that budget and vary between calls on the same thread, so an
answer truncated at the budget is retried at 2x and then 4x before the caller
falls back to the deterministic read. A 1500-token budget was spent entirely on
reasoning and returned no content at all, which is why the budget is explicit and
why an empty response reports its `finish_reason`.

## Why the sheet needs no new script

The deployed v3 verifier already enforces exactly what a ratified sheet is: a
claim of "these are the terms, and nobody has committed a due date yet" is
verdict code 3 (`terms_found`) with `due = 0`. The script checks that the terms
are in 0..365 days, that a no-date verdict commits no date, and that the
provider signature covers the bytes. So the sheet is anchored by the verifier
that is already deployed, with both party signatures inside the provider-signed
body. Nothing was redeployed for this feature.

## What the chain enforces, and what it does not

Enforced by the deployed script, on every anchored record:

- `due = invoice_date + terms` for every dated verdict, recomputed from the header integers.
- `terms` in 0..365 days; `due_today` only when the as-of date equals the due date.
- A no-date verdict may not commit a due date.
- The provider signature recovers to the identity in the script args, so a swapped ratifier or an edited term fails.
- The record cannot be edited after anchoring: a change is a different capsule, not a modified one.

Not enforced, and stated in every receipt under `not_judged_by_the_chain`:

- Whether the work in the delivery condition was actually done.
- That a key belongs to a real company. The demo keys are generated on this machine.
- The CKB/USD conversion. It is an operator constant (`SETTLEMENT_CKB_PER_USD`, default 0.002) for the devnet, not a market rate.
- That the invoice document is authentic. The record commits its hash, nothing more.
- That a model read the negotiation or the invoice correctly. That is why ratification sits between compile and money, and why an unreadable invoice anchors `review_needed` instead of guessing.

## Rules the engine will not bend

- A missing term becomes a question, never a default.
- Two different amounts in the negotiation is a refusal (`amount_conflict`), not a choice.
- An invoice that states longer terms than the sheet is refused (`terms_conflict`); the supplier cannot widen the terms by printing them.
- An invoice that cannot be read with confidence anchors `review_needed`, which no gate lets money through.
- A signed body that would not parse as JSON is never signed: `assertJsonBody` refuses it.
- Money is not committed unless the record that follows can be anchored. Before
  opening a hold the engine checks that the devnet account has a funding cell big
  enough for a capsule, and refuses with an operator-facing message instead of
  leaving the payer's funds in flight with nothing on chain to point at. This was
  a real failure: after several hundred anchors the funding cells fragmented, the
  anchor failed after the hold was open, and the payment sat `Inflight` until it
  expired. The account now holds a 500,000 CKB cell and the preflight runs first.

## Evidence (devnet)

From `docs/evidence/settlement-run.txt`, session `stmxqtifbd3j299a`, the retention
case, with the model doing both reads:

| What | Value |
|---|---|
| Compiled sheet | CR-1187-RET, exactly USD 14,800.00, net 10 from the invoice date, compiler `zai-org/GLM-5.3-Flash` (`simulated: false`) |
| Sheet anchor | tx `0x30747f58…515c`, block 8694, 3,356-byte frame, commits the held payment hash |
| Dry run of the deployed script on the sheet frame | accepted, 8,616,145 cycles |
| Refusal 1 | `terms_conflict`, ratified net 10 against an invoice claiming net 30 |
| Refusal 2 | `amount_mismatch`, USD 14,800.00 ratified against USD 17,200.00 invoiced, both numbers printed |
| Check anchored | verdict `past_due`, due 2026-12-15 = 2026-12-05 + 10, as of 2026-12-22 |
| Held payment | 2,960,000,000 shannons (29.6 CKB at the demo constant), payee = the supplier's own Fiber node |
| Settlement | invoice `Paid`, payment `Success` |
| Receipt re-verification | ok, from the two outpoints alone |

Earlier sessions ran the same flow on a pallet-supply negotiation
(`stmxqrcvpdyrbn44`) and on an agency video balance (`stmxqs6j08mcmhxl`); their
records are still on devnet. The [research reports](research/settlement/) document
the use cases considered for the demo.

The same run through the served page, with keys generated in the browser:

| Way it was driven | Session | Evidence |
|---|---|---|
| `cli/page-drive.mjs`, DOM harness against the real `settle.js` | `stmxqu8w3l9t5hj1` | every step asserted, both refusals rendered in the page's copy |
| `cli/ui-drive.mjs`, headless Chromium over the public URL | `stmxquw20gq0g3gu` | eleven screenshots, no page errors, settled on devnet |
| `cli/ui-video.mjs --one-click`, CDP screencast of the one button | `stmxrzyuga5c1x0` | a 1m34s screencast of that run, kept out of the repository; the published cut is [the walkthrough](https://vimeo.com/1256619991) |
| `cli/ui-one-click.mjs`, headless Chromium clicking the one button | `stmxrzvatwy9i71n`, `stmxs036nzlcfo5r` | 10 of 10 steps done, 35.5 s, no page errors; the log names what each step produced |
| Two of those at the same time, to test the anchor's retry | `stmxs0rtptg5kp8q`, `stmxs0ru0sgnfpg8` | both 10 of 10 (50.2 s and 63.5 s) after the transient-capacity retry was added |

## Unit and integration tests

`cd app && npm test` — 72 tests, all passing. They cover the schema and every
rejection reason, the five compiler fixtures (clean, discount window, explicit
date, ambiguous, contradiction), the model path (a truncated reply retried with a
wider budget, the caller's reference and parties outranking the model's reading,
the retention fixture compiled by the model and refused by the deterministic
rules), ratification (missing party, wrong key, same
key twice, signature over another sheet), the sheet record (edited terms,
missing ratifier, a sheet that commits a date, a fake Fiber claim), the check
rules (amount, cap, terms conflict, invoice after the due date, unreadable),
the settlement gate (nine refusal codes), and the receipt (tampered terms,
tampered digest, false settlement claim, missing record).

## Known limits of this build

- The buyer and supplier keys are local demo keys. The receipt says so.
- The hosted page is served through a Cloudflare quick tunnel, so its URL changes
  when the tunnel restarts. The engine is the same one the CLI drives.
- Two early check records from this build are on devnet and unreadable: they were anchored before the JSON-body guard existed, which is why the guard exists now. They are marked `invalid` in the session and are not referenced by any receipt.
- The sheet capsule is 3.2 KB because it carries the full term text and both
  signatures. CKB charges 1 CKB per byte held in a cell, so that is a capacity cost,
  not a correctness one: 3,731 CKB for the sheet frame and 2,442 for the check frame,
  6,173 CKB locked on that session (later runs with larger frames lock 6,201 CKB). The fees are 200,000 shannons a transaction.
  Measured on session `stmxstuyusmlnbt9`; the units matter, and
  `docs/inference-vm/ECONOMICS.md` works through what they mean at scale.

## Not built

- **Wallet signing.** The buyer and supplier keys are demo keys made in the browser. There is no wallet
  connection and no identity binding.
- **Mainnet.** Testnet only. Fiber is not mainnet-ready.
- **Digest-only anchoring.** The capsule carries the full term text and both signatures. A digest of the
  body would cut the capacity cost, and a settled record cannot yet be closed.
- **A byte-reproducible ledger build.** The verifier reproduces from source; the ledger does not.
- **Real-pair validation.** No contractor and subcontractor have used it, and nothing is priced.
- **The `inference-vm` package and the x402 adapter.** Designed, not built.
- **Legal judgement.** The product checks arithmetic and dates. It does not decide whether a dispute is in
  good faith or whether the work was done.

## Roadmap

1. Wallet signing and identity binding.
2. A named tunnel on a domain of its own, replacing the quick tunnel.
3. Digest-only anchoring and closing a settled record.
4. A reproducible ledger build.
5. One real contractor and subcontractor pair in shadow mode, measuring days saved and the refusal that fired.
6. Mainnet once Fiber is ready.
7. Other jurisdictions and payment types that fit the same scripts: progress payments, documentary credits,
   escrow release.

## Where this goes next

The same capsule and the same verifier work on a per-call rail: an x402
adapter pays first and gets the alleged output, which is the weaker version of
this. The hold is what makes the settlement compiler different, because the
money is committed before the work and released only on a ratified check.
Extracting the capsule, verifier client and compiler into an `inference-vm`
package is a separate step and is not done here.
