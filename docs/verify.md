# Check every number

Every claim in this repository that touches money, a date or a chain can be re-read from a public
RPC with no keys, no wallet and no trust in the operator. `app/cli/verify-evidence.mjs` is that
check. It reads; it never writes and never signs.

```bash
cd app && npm install && npm run vendor
CKB_NETWORK=testnet node cli/verify-evidence.mjs --all \
  --host https://julian-pool-hitachi-smith.trycloudflare.com
```

Last run, 2026-12-18: **65 of 65 checks passed** across five recorded settlements, both code cells,
the dispute notice and a ledger draw. Two notes, both listed under the README's limits, print on
every run and are excluded from the count.

## What it reads, and why that is the check

| Where the check looks | What it proves | How it could fail |
|---|---|---|
| `get_live_cell` on the verifier outpoint | The code cell is live and its data hashes to the code hash the app references | The cell was consumed, or the hash differs from the one in `app/lib/network.mjs` |
| `get_live_cell` on the ledger outpoint | The ledger script is where the client says it is | Same |
| `blake2b256(build/release/capsule-verify)` | This checkout builds the exact bytes the chain holds | A source change after deploy, a different build profile, an unstripped binary |
| Each sheet outpoint, then `verifySheetRecord` | The frame is a v3 capsule, the provider signature recovers to the type args, the body hashes to the header output hash, and buyer **and** supplier signed the same digest | A term edited after anchoring, a swapped ratifier, a truncated body |
| Each check outpoint, then `verifyCheckRecord` | The check names this sheet's digest, commits this payment hash, and its verdict is the one the record claims | A check pointed at another sheet, a rewritten verdict |
| The dispute notice, then `verifyDisputeRecord` | The notice hashes to its own output, the withheld amount falls due ten days after the notice date, and it withholds no more than its stated cap | An arithmetic edit, a back-dated notice |
| The draw transaction's output 0 | The successor released what the receipt says, holds the balance it says, lists this payment hash, and is governed by the ledger script's type | A fabricated receipt, a draw that never committed, a successor from another script |
| `/api/health` on the host | The hosted page is serving this network, the chain is reachable from it, all three Fiber nodes answer, and the model is live rather than simulated | A stale deployment, a dead Fiber node, a fallback reader |

The draw check reads the transaction rather than the indexer, because a transaction that has just
been broadcast is not yet indexed. Where a session predates the draw being recorded, the check falls
back to the live cell and compares the balance instead.

## The two notes

Neither is a failure, and neither is hidden.

1. **`this checkout builds a different retention-ledger`.** The deployed ledger cell holds 43,680
   bytes; `make build` produces 43,416 from the same `src/main.rs`. The deployed script is immutable
   and its rules are covered by five contract tests and by live draws, but the byte difference is
   real, so it is printed rather than papered over. The verifier has no such gap: it reproduces byte
   for byte.
2. **`a draw of 1480000 cents is on the ledger with no session recording it`.** One sheet's ledger
   draw was made from the CLI proof before `settle()` required the transition. The chain shows the
   draw; the page session for that sheet records none. Both statements are true and only together do
   they describe the state.

## What it does not check

- Whether the work was done, whether a backcharge is real, or whether a party was authorised to sign.
  The chain cannot see any of that, which is why every receipt lists the clauses a human still owns.
- Whether the supplier's node was honest about the payment it says it received. The payment hash ties
  the Fiber payment to the anchored check, but the node's own report is the only witness to delivery.
- Anything about a network other than the one it is pointed at. Sessions recorded on the devnet are
  counted and skipped by name.
