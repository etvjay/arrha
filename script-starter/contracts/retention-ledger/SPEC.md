# retention-ledger — type script specification

One live cell holds the retention balance for one sheet. Every settlement that
draws on the balance must consume this cell and create its successor, so the
chain — not the settlement API — decides whether a draw is allowed.

The script is a **type** script. It reads the previous record from the input
cell that carries its own type, read-writes it against the record in the output
cell, and rejects the transaction when the change is not one the ledger allows.
The lock on the cell is the provider's, so spending already requires the
provider's signature; the type script only has to judge the arithmetic.

## Identity

Type args = a 32-byte ledger id, written once at creation
(`blake2b256(sheet_digest ‖ project_slug)`). Identity is therefore the script
code hash plus these args, and a transaction may not swap it: a successor cell
must carry byte-identical args and be locked by the same lock script.

## Data layout (molecule)

```
struct Ledger {
    sheet_digest: Byte32,   // the ratified sheet this balance belongs to
    cap:          Uint64,   // retention cap in shannons, fixed at creation
    balance:      Uint64,   // shannons still retained
    released:     Uint64,   // shannons released so far (monotonic)
    drawn_count:  Uint64,   // number of draws, equals drawn.length
    drawn:        Byte32Vec, // payment hashes already drawn, append-only
}
```

Fixed 76-byte header followed by a `Byte32Vec` of 32-byte hashes. No floats, no
strings, no JSON: every number here is compared by the script.

## Rules

| # | Rule | Why |
|---|---|---|
| R1 | exactly one input cell and one output cell carry this type | a draw is one step, not a batch that hides a bad intermediate |
| R2 | output args and output lock equal the input's | identity and control cannot change owner silently |
| R3 | `sheet_digest` and `cap` unchanged | a balance cannot be repointed at another agreement or widened |
| R4 | `balance == input.balance − draw`, `released == input.released + draw`, and `draw > 0` | the record cannot drift from the money that moved |
| R5 | `balance ≤ cap` and `released + balance ≤ input.released + input.balance` | no minting, no release past the cap |
| R6 | the drawn hash is appended exactly once, `drawn_count` equals the new length, and the hash is not already present | the same invoice cannot be paid twice |
| R7 | the successor keeps every prior drawn hash in order | history cannot be rewritten to re-open a hash |

The amount drawn is the value of the CKB moved in that settlement, measured by
the script from the cell deps' referenced frame (`payment_hash` and
`amount_shannons`), not taken from the record's own words.

## Errors

| Code | Meaning |
|---|---|
| 10 | input record unreadable |
| 11 | output record unreadable |
| 12 | identity changed (args, lock, digest or cap) |
| 13 | arithmetic does not close (`R4`) |
| 14 | balance or release outside the cap (`R5`) |
| 15 | drawn hash repeated or count wrong (`R6`) |
| 16 | history not preserved (`R7`) |

Exit codes are the only diagnostic, so each rule gets its own: a rejection must
be attributable from the test, not from a log line a node never keeps.

## Tests (ckb-testtool, in `../tests`)

Acceptance:

1. first draw on a fresh ledger: balance −= draw, released += draw, one hash
2. second draw with a different hash
3. draw that empties the balance exactly

Rejection, one case per error:

4. two inputs carry the type (R1)
5. args changed (R2)
6. lock changed (R2)
7. digest changed (R3)
8. cap widened (R3)
9. balance not reduced by the draw (R4)
10. draw of zero (R4)
11. released increased without balance falling (R5)
12. balance above cap (R5)
13. same hash appended twice (R6)
14. drawn_count does not match the length (R6)
15. an older hash dropped from history (R7)

## Build

Measured 2026-12-18: 20,189,616 bytes with debug info, **43,520 bytes**
stripped, which is about 43.7k CKB of capacity to deploy — inside the ~200k the
provider holds, unlike the 130k estimate this was planned against.

Use `contracts/capsule-verify/Makefile`'s flags — a build without
`-C target-feature=+zba,+zbb,+zbc,+zbs -C passes=lower-atomic` produces
instructions CKB-VM rejects, and that cost hours to find once already. Strip with
`llvm-objcopy --strip-debug --strip-all` before deploying, and deploy with Type
ID so the identity survives a redeploy: `data2` referencing, per §14.2 of
`docs/inference-vm/DESIGN.md`.
