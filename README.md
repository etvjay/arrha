# Arrha

[![track](https://img.shields.io/badge/Show%20Me%20the%20Use%20Case-CKB%20%2B%20Fiber-e0321c)](#for-the-judges)
[![network](https://img.shields.io/badge/network-CKB%20testnet-141413)](#deployed-on-testnet)
[![tests](https://img.shields.io/badge/tests-92%20javascript%20%C2%B7%2014%20rust-1f7a4d)](#run-it-yourself)
[![evidence](https://img.shields.io/badge/evidence-79%2F79%20re--read%20from%20chain-1f7a4d)](#check-it-yourself-in-90-seconds)
[![live](https://img.shields.io/badge/live-brief%20%C2%B7%20settle-141413)](https://arrha.vercel.app/brief)
[![repo](https://img.shields.io/badge/github-etvjay%2Farrha-141413)](https://github.com/etvjay/arrha)
[![ci](https://github.com/etvjay/arrha/actions/workflows/ci.yml/badge.svg)](https://github.com/etvjay/arrha/actions/workflows/ci.yml)

**Arrha turns the words two parties agreed on into a term sheet they both sign, holds the
money on Fiber, and releases it only when the invoice matches what they signed.**

*Arrha* is the Latin for the earnest money that binds a bargain — the payment that makes an
agreement stick, and the root of the word *earnest*. This product is that idea with two signatures
and a check in front of it.

Two people agree what is owed in an ordinary email thread. That agreement is never written in a form
either side can check a payment against, so when the invoice arrives the payer reconciles a memory
against a document written by the party getting paid. The money stops, and nobody can point at the
sentence that decided it.

**Why AI, why Fiber?** Contractors agree to payment terms in emails, contracts, and
change orders. A payment rail can move the money, but it cannot tell what the parties
meant by “release retention within ten days of the owner’s payment.” Arrha uses AI to
draft a term sheet from that language and extract dates and amounts from the invoice.
The point is to let people see what they’re authorizing without having to understand
the blockchain first. Both parties review and sign the same sheet. The settlement
engine, not the model, applies the signed rules before releasing the Fiber hold. CKB
records the signed sheet and the invoice check so either party can verify those
records later.

Arrha compiles the thread into a term sheet, gets a signature from each party, commits the
amount to a Fiber hold invoice, then checks the arriving invoice against the signed sheet. If the
check passes, the hold settles and the supplier is paid. If it fails, the page names the reason, no
capsule is anchored, and no money moves. Both records are anchored on CKB as typed cells a stranger
can re-read, and the release is drawn from a retention ledger whose balance is a script, not a row in
a database.

> **What it means for your money.** A California direct contractor receives retention from the owner
> and has ten days to pay the electrical subcontractor's share (Civ. Code § 8814(a)), or it owes 2% a
> month on what it withheld without a good faith dispute (B&P Code § 7108.5(b)). Arrha holds
> the $14,800, checks the invoice against the ten-day term both parties signed, and pays. If the
> contractor has a real dispute, it withholds up to the § 8814(c) ceiling of 150% of the disputed
> amount and anchors a notice that dates the clock: the rest is paid now, and the withheld part is
> due on a date the record states.

**Live on CKB testnet now.** [The one-page brief](https://arrha.vercel.app/brief)
· [the product](https://arrha.vercel.app/settle) · [the walkthrough](https://vimeo.com/1256619991) (1:55)
· [check every number](docs/verify.md)

The verifier is a deployed RISC-V script, not an emulation: code cell
[`0xcc5b6bf3…29e5a`](https://pudge.explorer.nervos.org/transaction/0xcc5b6bf3a596e48f9c0516846037a8458b341fd476f7c690b2ef7451c8e29e5a)
(128,056 bytes, 128,117 CKB). `make build` in `script-starter/` produces those exact bytes: the
blake2b256 of the binary this checkout builds is `0xd22c08a0…32fd7`, the code hash the chain holds.

### What only Arrha does

- **It checks the invoice against a sheet both parties signed, not against a contract nobody read.**
  The compiled terms are hashed, ratified by two independent keys over that digest, and anchored as a
  capsule whose type args are the provider's lock. Editing a term after anchoring breaks the
  signature; the chain rejects the transaction, and so does `test_tool`.
- **The money is held before the check, not paid before it.** The payee is the supplier's own Fiber
  node, not the payer's, so "pay the supplier" is not theatre. Nine named conditions must hold before
  `settle()` will touch the hold, and each has a test.
- **The withholding arithmetic is a statute, and it refuses rather than clamps.** Ask to withhold
  more than 150% of the disputed amount (Civ. Code § 8814(c)) and the API returns
  `withheld_exceeds_cap`; it will not silently round your number down to the limit.
- **The retention balance is a script, not a table.** A settlement may not release money until a
  ledger cell moves: the ledger opens at the full cap, refuses a second draw of the same payment
  hash, refuses an overdraft, and refuses a successor that rewrites its own history. Deployed, and
  drawn against on testnet.
- **A dispute is a dated claim on the chain.** The notice carries the disputed amount, the withheld
  amount, the cap it sits inside, the statute it quotes, and the day the withheld part falls due.
- **A receipt re-reads the chain instead of trusting the page.** `verifyReceipt()` fetches both
  capsules from their outpoints and re-runs every check; edit any field and it stops verifying.
- **Nothing is claimed that the chain cannot support.** Every receipt states what it does not prove,
  and the limits section below says where this build is thin.

### What the evidence shows

Each finding links to the record and to the command that re-reads it.

1. **A model reads the negotiation into a term sheet, and refuses rather than guessing.** Five
   fixtures cover a clean net-30, a discount window, an explicit date, an ambiguous "payment as
   usual" (which returns `needs_clarification` with the questions, and never a guess), and a
   contradiction (two different amounts, which returns `amount_conflict` and stops). 92 tests.
   [docs/settlement-compiler.md](docs/settlement-compiler.md)
2. **Both parties sign the same digest, and one key cannot sign for both.** Each unsigned role in the
   sign step carries a link; opening it on another device makes a key there, signs there, and posts
   only the signature back. `node cli/sign-drive.mjs <base>` drives it in a clean browser profile and
   prints `digest matches: true` with no page errors. A single key presented as both parties is
   refused with `sheet_not_ratified`.
3. **The chain rejects a rewritten capsule, and the check is cheap enough to run on every
   settlement.** 14 contract tests: a tampered header, a tampered body, a truncated frame, a wrong
   provider, a contradicted verdict and a wrong due date all fail; a valid capsule passes and
   rewrites with identical data still pass. A real anchored sheet dry-runs in **8.59M cycles**.
4. **Money waits for the check.** The hold is paid, then nine gates must pass before it settles:
   `sheet_not_verified`, `sheet_not_ratified`, `check_not_verified`, `review_needed`,
   `check_for_other_sheet`, `check_not_due`, `payment_hash_mismatch`, `payment_not_held`,
   `payee_not_supplier`. Each has a unit test that asserts zero settle calls on refusal.
5. **A refusal is a sentence with the numbers in it.** The demo runs a wrong invoice first: the page
   names `amount_mismatch`, prints both amounts, anchors nothing, and the supplier is not paid. Then
   the matching invoice is checked, `past_due` comes back from the deployed script, and the hold
   settles. [A full transcript](docs/evidence/settlement-run.txt).
6. **Withholding has a ceiling and a clock, and the chain holds both.** On session `stmxt12l9799e919`
   a $2,400 dispute against a $14,800 check withheld $3,600, exactly the § 8814(c) cap of 150%, paid
   $11,200, and anchored a 2,168-byte notice that falls due on 2026-12-28 — ten days after the notice,
   as § 8814(a) requires. The refund leg moved 7.2 CKB back and settled.
   [Notice `0xabf3666c…`](https://pudge.explorer.nervos.org/transaction/0xabf3666c1fa57b00242b835db45b5e8aa0f3e36f43a53d9f3e0be0659b83ff1f)
7. **The retention ledger is enforced by a script, and a draw was proven against it.** The ledger
   opens holding the whole cap, and each draw must spend the previous cell, append its payment hash,
   subtract its cents, and change nothing else. A live draw moved 1,480,000 cents to zero balance in
   **2.43M cycles**; five contract tests cover creation, the legal draws, changed args, every refusal,
   and two matching frames being ambiguous.
8. **Everything above can be re-read by a stranger with no keys.** `verify-evidence.mjs` fetches both
   code cells, six recorded settlements, two capsules each, the dispute notice and the ledger draw
   transaction, and re-runs the same checks the product runs. **79 of 79 passes.**

### The required deliverables

The hackathon lists ten. This is where each one is.

| Required | Where |
|---|---|
| Project summary | This README, the [submission page](docs/SUBMISSION.md) and the [product brief](https://arrha.vercel.app/brief) |
| Team name and members | Not recorded in this repository; see [Team](docs/SUBMISSION.md#team) |
| Target audience, market research, fit, acquisition | [Case and statutes](#the-case-and-the-statutes-it-quotes) and [research reports and sources](docs/research/settlement/) |
| Hosted product interface | [/settle](https://arrha.vercel.app/settle) — no login, one button |
| Video showing Fiber functionality | [The walkthrough on Vimeo](https://vimeo.com/1256619991) (1:55): the hold, the gate and the release, with the mocked parts named. No video file is stored in this repository |
| Technical breakdown of Fiber use | [docs/settlement-compiler.md](docs/settlement-compiler.md), [docs/inference-vm/DESIGN.md](docs/inference-vm/DESIGN.md) |
| Roadmap and go-to-market | [Roadmap](docs/SUBMISSION.md#roadmap) and [what is not built](docs/settlement-compiler.md#not-built); the pricing position is in [the submission](docs/SUBMISSION.md#audience-market-and-evidence-of-demand) |
| AI allowance claim | With model mode enabled, both term compilation and invoice reading use `zai-org/GLM-5.3-Flash` in the hosted demo. See [what it costs to run](#what-it-costs-to-run) |
| Code available to judges | [github.com/etvjay/arrha](https://github.com/etvjay/arrha) — public, default branch `main`, with the CI workflow that builds every contract and runs both test suites |
| Functional demo, mocked parts stated | Live demo above; see [Honest limits](#honest-limits) |

### Measured

Every number here was produced by a command in this repository against the public testnet.

| What | Measured |
|---|---|
| Evidence re-read from chain, no keys | **79 of 79 checks passed** across 6 recorded settlements, both code cells, the dispute notice and a ledger draw (2026-12-18) |
| A full settlement, end to end | **91.4 s** on testnet: compile → both signatures → hold funded → sheet anchored → check → settle → ledger drawn |
| Anchored sheet | 3,276–3,356 bytes, **8.59–8.62M cycles** for the deployed script to accept it |
| Anchored invoice check | 2,045 bytes, verdict `past_due` read back from the chain |
| Ledger draw | **2.43M cycles** (2,434,818 last measured), balance 1,480,000 → 0 cents, one drawn hash |
| Dispute notice | 2,168 bytes, **8.60M cycles**, withheld $3,600 inside a $3,600 cap, due 2026-12-28 |
| Capacity locked per settlement | **6,201 CKB** for the sheet and check cells (3,756 + 2,445), never reclaimed |
| Transaction fee per anchor | **0.002 CKB** (measured from inputs minus outputs) |
| Money moved in the demo | **29.6 CKB** for $14,800 at the demo constant of 0.002 CKB/USD (stated on the receipt as a constant, not a market rate) |
| Refund leg of a dispute | 7.2 CKB, received and settled on the payer's node |
| Tests | **92** JavaScript, **14** Rust contract tests (9 verifier, 5 ledger) |
| Provider headroom | **78,537 CKB** left: twelve more settlements before a top-up |
| Verifier reproducible from source | yes — blake2b256 of `build/release/capsule-verify` equals the deployed code hash, and its bytes match the cell exactly |

### Check it yourself in 90 seconds

1. Open **[the brief](https://arrha.vercel.app/brief)**: the case with its
   statutes, the eight-step diagram, the recorded run playing in place, and what the chain does and
   does not prove. Then press the button on [/settle](https://arrha.vercel.app/settle)
   and watch a refused invoice and a settled one in the same run.
2. Open the anchored sheet and the invoice check in the explorer and read the bytes yourself:
   sheet [`0x3cf4434c…`](https://pudge.explorer.nervos.org/transaction/0x3cf4434c81633e08b586f9bfafd2d7dd5b69d89b62578229e0281d75cd96d85a),
   check [`0xa344a6ff…`](https://pudge.explorer.nervos.org/transaction/0xa344a6ff29e818e4bbe625e3c4b283cf69dae7b24c7748dc6dc6f660a114c66f).
3. Run the checker. It needs Node 20+, no keys, and no wallet:

   ```bash
   cd app && npm install && npm run vendor
   CKB_NETWORK=testnet node cli/verify-evidence.mjs --all \
     --host https://arrha.vercel.app
   ```

   It prints one line per claim and ends with `79 of 79 checks passed`. It exits non-zero the moment
   something the README says is not on the chain. [What each check means](docs/verify.md).

### For the judges

The nine criteria in the announcement, and where each one is answered.

| Judged on | Where to see it |
|---|---|
| **Functional completeness** | One run does the whole job: compile, two signatures on two devices, hold funded, sheet anchored, a refused invoice, a matching invoice, the release, the ledger draw, the receipt. [Measured](#measured): 91.4 s on testnet |
| **User flow and experience** | [/settle](https://arrha.vercel.app/settle) is one page with one button; each stage prints what it produced and links its transaction. A refusal is a sentence with both amounts, not an error code |
| **Relevance to Fiber and CKB** | Fiber holds the money (hold invoice against the supplier's node, `settle_invoice` only after the gates); CKB enforces the terms (three type scripts: capsule-verify, the check reference, the retention ledger). [How it works](#how-it-works) |
| **Technical soundness** | 92 + 14 tests, green in CI on a public clone ([run](https://github.com/etvjay/arrha/actions/runs/50338153011)); the deployed verifier reproduces byte for byte from this checkout; the script dry-runs every frame before broadcasting; `make build && make test` is the CI gate. [Why the build flags matter](#run-it-yourself) |
| **User friendliness** | No wallet, no login, no key management to watch the demo. Value appears before identity: the whole flow runs on demo keys the operator holds, and the page says so |
| **Market viability** | The payer is the party with the statutory clock and the penalty exposure; the price would be per release, not per seat. **Unpriced on purpose** — no pair has priced a released tranche yet, and the submission says so rather than inventing a number |
| **Documentation quality** | Problem, engine, API, design, economics, submission, evidence and a repository map. `scripts/check-doc-links.mjs` verifies every relative target in 31 markdown files |
| **Practical usefulness** | The mechanism is aimed at the one tranche where the trigger is documentary and the penalty is statutory: retention release inside the ten days § 8814(a) gives the contractor |
| **Potential for further development** | The ledger is the first multi-invoice object; the same three scripts cover progress payments, documentary credits and escrow release. [docs/settlement-compiler.md](docs/settlement-compiler.md) ends with what is not built and the roadmap |

### How it works

```
negotiation text ──compile──▶ term sheet ──sign by both──▶  ┌──────────────┐
                                   │                        │ CKB: sheet   │  verdict 3, due_days 0
                                   ▼                        └──────────────┘
                            Fiber hold invoice ──paid──▶ money parked at the supplier's node
                                   │
invoice text ──read──▶ check ──gates──▶  ┌──────────────┐
                                   │     │ CKB: check   │  names the sheet digest, carries the verdict
                                   ▼     └──────────────┘
                        settle_invoice ──▶ supplier paid
                                   │
                                   ▼     ┌──────────────┐
                            ledger draw ─▶│ CKB: ledger  │  balance cap → 0, payment hash appended
                                          └──────────────┘
```

1. **Compile.** One model call in JSON mode turns the thread into `settlement-terms/1`: parties,
   currency, amount or cap, a due-date rule (`net_days` | `explicit_date` | `discount_window`), a late
   fee, a delivery condition. Ambiguity returns questions; contradiction returns a refusal. The
   compiler never picks between two numbers it was given.
2. **Ratify.** Both parties sign the canonical hash of the sheet with their own key. The page refuses
   one key signing twice. The signatures ride inside the capsule body, under the provider signature.
3. **Anchor the sheet.** A v3 capsule with `verdict_code = terms_found` and `due_days = 0`, so the
   script enforces "no due date on a sheet" without a new script. The provider signs; the deployed
   verifier checks framing, signature, both hashes and the claim arithmetic.
4. **Hold the money.** The payer opens a channel to the supplier's Fiber node and pays a hold invoice
   created *there*. The payment parks in flight.
5. **Check the invoice.** The invoice is read the same way and compared to the ratified sheet: amount
   against the cap, due date against the rule, reference against the sheet. A pass anchors a check
   capsule whose `source_hash` is the sheet's digest; a refusal anchors nothing.
6. **Gate, then settle.** Nine conditions, each named, before `settle_invoice` is called. Then the
   ledger draw: a transaction that consumes the ledger cell and writes its successor. If the ledger
   refuses, the money is not released — and if the money already moved, the settlement finishes the
   ledger step rather than leaving a gap.
7. **Dispute, if there is one.** The payer settles the hold in full, opens a refund hold for the
   withheld part, and anchors a notice that carries the amounts, the statute, the cap and the release
   date. Fiber cannot cancel a hold once it has paid, so the refund is a second invoice, not a
   rollback; the doc says this plainly.
8. **Receipt.** Everything the run produced, in one canonical JSON, with `verifyReceipt()` re-reading
   the chain from the outpoints.

**Where the trust sits.** The model reads; the signatures decide; the chain enforces; the operator
signs the anchor. A misreading by the model is caught by the signature step, not by the chain. The
operator cannot alter an anchored record, but it can refuse to anchor one — the record proves what
was anchored, not that the operator was obliged to anchor it. The limits say this too.

### The case, and the statutes it quotes

A California direct contractor releasing retention to an electrical subcontractor, ten days after the
owner paid retention.

| Statute | What it says | Why it matters here |
|---|---|---|
| Civ. Code § 8812(a) | An owner must pay retention to the direct contractor within 45 days after completion of the work of improvement | The trigger upstream: the money arrives on a documentary event |
| Civ. Code § 8814(a) | The direct contractor must pay each subcontractor's share within 10 days after receiving a retention payment | The clock this product checks an invoice against |
| Civ. Code § 8814(c) | With a good faith dispute, no more than 150% of the estimated value of the disputed amount may be withheld | The cap the dispute path enforces, and refuses to exceed |
| B&P Code § 7108.5(b) | A violation makes the licensee liable for 2% of the amount due per month | The payer's reason to settle on time |

[Read the research reports and sources](docs/research/settlement/).

### Deployed on testnet

| What | Where |
|---|---|
| Verifier (capsule-verify v3) | [`0xcc5b6bf3…:0`](https://pudge.explorer.nervos.org/transaction/0xcc5b6bf3a596e48f9c0516846037a8458b341fd476f7c690b2ef7451c8e29e5a) · code hash `0xd22c08a0…32fd7` · 128,056 B · 128,117 CKB · `data2` |
| Retention ledger | [`0x4a2da760…:0`](https://pudge.explorer.nervos.org/transaction/0x4a2da760db0b2ffbfaccc62d86b7f43584b8e01c2fc7ea0d0f3a5bb0a3fbdb78) · code hash `0x98391079…c21db` · 43,680 B · 43,741 CKB · `data2` |
| Fiber nodes | three `fnn` 0.10.1 nodes on CKB testnet: payer, payee, supplier, with a real 2,000 CKB channel between payer and supplier |
| Recorded settlements | [docs/evidence/testnet/](docs/evidence/testnet) — five complete runs, each with its sheet, check, verdict, payment and ledger record |
| Dispute notice | [`0xabf3666c…`](https://pudge.explorer.nervos.org/transaction/0xabf3666c1fa57b00242b835db45b5e8aa0f3e36f43a53d9f3e0be0659b83ff1f) |
| Ledger draw | [`0xc3a32125…`](https://pudge.explorer.nervos.org/transaction/0xc3a3212554a3472ed9ca8f9ebfb095939c3ea794b1f85e15470e083131f4d50f) — 1,480,000 cents released, balance 0 |

The devnet deployment (`0xd22c08a0…` at `0xadc9d686…:0`, the same binary) is still up; the app
chooses a network in one file, `app/lib/network.mjs`, and `CKB_NETWORK=testnet` is the only switch.

### Run it yourself

```bash
# The engine and the page. No wallet, no keys.
cd app
npm install
npm run vendor        # the audited secp256k1/blake2b primitives, vendored
npm test              # 92 tests
npm start             # the page on http://127.0.0.1:8801

# Everything the README claims, re-read from the chain.
CKB_NETWORK=testnet node cli/verify-evidence.mjs --all

# A whole settlement from the command line, on a chain you choose.
CKB_NETWORK=testnet node cli/full-run.mjs
CKB_NETWORK=testnet node cli/sign-drive.mjs http://127.0.0.1:8801   # two devices, in a clean browser

# The on-chain scripts: build them the way the Makefile does, then test them.
cd ../script-starter
make build            # all contracts → build/release, stripped
make test             # 14 contract tests
```

A full run needs `MODEL_PROVIDER`, `MODEL_BASE_URL`, `MODEL_ID` and `MODEL_API_KEY` for the compiler,
`PORT` for the page, and the Fiber nodes from `scripts/testnet-nodes.sh init && scripts/testnet-nodes.sh
start`. The chain side needs a funded provider key at `run/testnet/provider.key`.

Two things this cost, kept here because they will cost the next person the same: build the contracts
through `make build` (the `+zba,+zbb,+zbc,+zbs` target features and the `lower-atomic` pass are not
optional — without them CKB-VM rejects the binary), and reference the code cell with `data2` —
pointing at the same cell with `data` made CKB testnet reject every anchor with
`VM Internal Error: MemWriteOnExecutablePage`.

### What it costs to run

- **6,201 CKB locked per settlement**, permanently: 3,756 for a 3,356-byte sheet capsule, 2,445 for
  its 2,045-byte check. The cells are never consumed; that is the difference between a record and a
  log.
- **0.002 CKB per anchor transaction**, measured as inputs minus outputs. A ledger draw costs less:
  0.000154 CKB (15,420 shannons) on the draw above.
- **29.6 CKB moved** for a $14,800 settlement at the demo constant of 0.002 CKB/USD. The constant is
  stamped on the receipt as an operator constant, not a market rate.
- **Model calls happen during term compilation and invoice reading**, not on page load.
  With model mode enabled, a truncated response can trigger another request. If the model
  request fails, the engine can fall back to a labeled deterministic reader.
- The provider address holds **78,537 CKB**, which is twelve more settlements before the operator
  tops it up. Testnet tokens have no value; the number is stated because capacity is the thing that
  breaks a demo in front of a judge.

### Repository

Public at [github.com/etvjay/arrha](https://github.com/etvjay/arrha). Default branch `main`.

| Path | What is there |
|---|---|
| `app/` | the engine, the HTTP API, the page script, and `app/cli/` — the verification and demo CLIs |
| `app/lib/` | terms and canonical hashing, the compiler, ratification, capsules, the chain, the check, the gate, the dispute arithmetic, the ledger client, the receipt |
| `app/public/` | the page: brief and settle, one button, no framework |
| `script-starter/contracts/capsule-verify/` | the deployed v3 type script, `README.md`, its `Makefile`, and the frame layout |
| `script-starter/contracts/retention-ledger/` | the ledger script and `SPEC.md`: seven rules, error codes, fifteen cases |
| `script-starter/tests/` | `ckb-testtool` tests: 9 for the verifier, 5 for the ledger |
| `docs/` | [submission](docs/SUBMISSION.md) · [research](docs/research/settlement/) · [engine](docs/settlement-compiler.md) · [API](docs/settle-api.md) · [verify](docs/verify.md) · [design](docs/inference-vm/DESIGN.md) · [hosting](docs/hosting.md) |
| `docs/evidence/` | the committed transcripts and the six testnet settlement records the checker reads |
| `docs/quality/winner-scorecard.json` | the 13-axis score with its evidence, including the zeros |
| `hosting/arrha/` | the Vercel rewrite that serves [arrha.vercel.app](https://arrha.vercel.app), and why it is a front door rather than a host |
| `scripts/` | node bring-up, verifier deploy, tunnelling, the Vercel redeploy, the hostname swap, the DNS parity check, doc links, keep-alive |
| `.github/workflows/ci.yml` | two gates: syntax + 92 tests + doc links, and the CKB-VM build |
| `resources/` | the CKB and Fiber reference pack this build started from, kept because it is useful |

### Honest limits

- **Testnet, not mainnet.** No contract here holds real value, and the demo parties' keys are held by
  the operator. Nothing on this page should be read as a claim about a production deployment.
- **The parties are demo keys, not wallets.** A judge cannot sign as the supplier with their own
  wallet yet; the link hands the second role a key made on that device. Real wallet support is the
  next piece of work, not a thing this build has.
- **The repository is public, and the history is honest.** [etvjay/arrha](https://github.com/etvjay/arrha)
  was pushed with its commit messages intact, including the ones that record a stranded deploy, an
  unreproducible ledger binary and a name that did not survive scrutiny.
- **The public name is stable; the origin behind it is not.** `arrha.vercel.app` is a Vercel
  rewrite, and that rewrite points at a Cloudflare quick tunnel whose hostname changes when the
  tunnel restarts. `scripts/vercel-deploy.sh` repoints it in one command, but that is a redeploy,
  not a self-healing service. A named tunnel on a domain of its own removes the hop; the DNS
  work for it is staged in `docs/hosting.md`.
- **The ledger binary is not byte-reproducible.** The deployed ledger cell holds 43,680 bytes; this
  checkout builds 43,416 from the same `src/main.rs`, so `make build` does not reproduce the deployed
  ledger. The verifier *is* byte-reproducible, and the checker prints the difference every run rather
  than hiding it. The script's rules are covered by its tests and by live draws.
- **One ledger draw predates the rule.** Session `stmxt12l9799e919` settled before `settle()`
  required a ledger transition; its sheet's ledger cell carries a draw of 1,480,000 cents made from
  the CLI proof. The checker prints that as a note on every run.
- **A rejected deploy stranded 43,581 CKB.** The first ledger deploy rejected creation with error 12;
  the second one works and is the live one. The first cell is dead capacity on testnet, disclosed
  because it is a real cost of the build.
- **The dispute panel has no screenshot from this session.** The Chromium snap on this machine is
  wedged by orphaned headless instances, so a fresh capture of the dispute panel could not be taken;
  the record itself is on chain and is what the checker reads.
- **Unpriced on purpose.** No fee has been decided. The submission states what would be charged and
  why, and that no pair has priced a released tranche yet.
- **Not legal advice.** The statutes are quoted from the California Legislative Information site; the
  product checks arithmetic and dates against a signed sheet, and does not decide whether a dispute
  is in good faith.
- **What the chain does not judge.** Whether the work was done, whether a backcharge is real, whether
  a signature was authorised by a company, and whether the parties are who they say. The receipt lists
  these; `verifyReceipt()` will not pretend otherwise.

### Licence

MIT. See [LICENSE](LICENSE).
