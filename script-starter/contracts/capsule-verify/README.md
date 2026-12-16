# capsule-verify

CKB type script that enforces an attested inference capsule on-chain: framing, provider
signature, committed hashes, immutability, and the arithmetic of the claim the answer makes.
With it attached, a consuming contract reads the payment hash, source hash and output hash at
fixed offsets and knows those bytes are exactly what the provider signed under the provider
identity in the type args. No JSON parsing required.

Version 3 adds the claim fields, so "verified" no longer means only "signed and unmodified": the
script recomputes the due date and checks that the verdict agrees with the dates it commits to.

## Cell data layout (frame version 3)

```
0        4     5          9          41         73         105      113    115   119   123   127      135 136
+--------+-----+----------+----------+----------+----------+--------+------+-----+-----+-----+--------+---+----------+----+
| "ICAP" | ver | body_len | payment  | source   | output   | anchor | inv  | trm | due | asof| amount | v | body     |sig |
+--------+-----+----------+----------+----------+----------+--------+------+-----+-----+-----+--------+---+----------+----+
```

| Offset | Size | Field |
|---|---|---|
| 0 | 4 | magic `ICAP` |
| 4 | 1 | version, `3` |
| 5 | 4 | body length, little-endian `u32`, max 64 KiB |
| 9 | 32 | payment hash |
| 41 | 32 | source hash (blake2b256 of the cited source bytes) |
| 73 | 32 | output hash (blake2b256 of the answer bytes) |
| 105 | 8 | anchor block number, little-endian `u64` |
| 113 | 4 | invoice date, days since 1970-01-01, little-endian `u32` |
| 117 | 2 | payment terms in days, little-endian `u16`, 0..365 |
| 119 | 4 | due date, days since 1970-01-01, little-endian `u32` |
| 123 | 4 | date the reading was made, days since 1970-01-01, little-endian `u32` |
| 127 | 8 | amount due in cents, little-endian `u64` |
| 135 | 1 | verdict code |
| 136 | body_len | canonical (sorted-key) JSON body of the capsule |
| 136 + body_len | 65 | secp256k1 signature `r || s || recid` |

Verdict codes: `0` past due, `1` within terms, `2` due today, `3` terms found, `4` needs review.
Dates are integer days so the comparison is exact, with no calendar or timezone logic in the
script.

The signed digest is `blake2b256(header || body)` using CKB's blake2b (personalization
`ckb-default-hash`). Type script args are the provider's lock args: 20 bytes,
`blake160(compressed pubkey)`.

## Rules

1. Framing: magic, version 3, exact length, non-empty body.
2. The three header hashes must be non-zero.
3. Recover the pubkey from the signature over `blake2b256(header || body)`; its `blake160` must
   equal the type args.
4. Claim range: terms are 0..365 days.
5. Claim arithmetic: `due = invoice + terms`, computed with a checked add. A capsule whose
   committed due date does not equal its own invoice date plus terms is rejected.
6. Claim consistency: `past_due` requires `as_of > due`, `within_terms` requires
   `as_of <= due`, `due_today` requires `as_of == due`. Verdicts `3` and `4` must not commit a
   due date. A dated answer must also commit a non-zero amount and non-zero dates.
7. Every output cell in the group is validated, and at least one must exist.
8. If an input cell carries this type script, some output must carry identical data. A capsule
   can be moved, but not rewritten, even by the provider.

## Error codes

| Code | Meaning |
|---|---|
| 1 | system / syscall error |
| 5 | args are not 20 bytes |
| 6 | bad magic |
| 7 | unsupported version |
| 8 | bad length (too short, zero body, overflow, trailing bytes) |
| 9 | signature failed to parse or recover |
| 10 | recovered provider does not match the type args, or the signed data was altered |
| 11 | a capsule input was not recreated with identical data |
| 12 | no output cell with this type script in the group |
| 13 | a committed hash in the header is all zero |
| 14 | claim out of range (terms beyond 365 days, missing amount or dates) |
| 15 | due date is not invoice date plus terms |
| 16 | the verdict contradicts the committed dates, or is unknown |

## Build and test

```bash
cd /root/nervos/script-starter
make build                       # builds every contract into build/release
make test                        # ckb-testtool suite, 9 tests
cargo test -p capsule-verify     # 5 unit tests for the claim rules and their error codes
```

The integration suite covers a valid capsule, a tampered body, a swapped header hash, a wrong
provider, a truncated frame, a rewrite with different data, a move with identical data, a
contradicted verdict and a wrong due date.

## Deploy (devnet)

```bash
offckb deploy --network devnet --target build/release/capsule-verify -y
# records land in deployment/scripts.json
```

Current devnet deployment (version 3, deployed 2026-12-16):

| Field | Value |
|---|---|
| code hash | `0xd22c08a0ae45a94f3842c18c4f73ac9147274e3d447f0d0f8cda42c4f1732fd7` |
| hash type | `data2` |
| code cell | `0xadc9d6862445b0f35a2f753b80b62b58ba48bbaca03939bc5917e3acadf7b5b2:0` |

The previous version 2 deployment (`0x92afd00d…93ee5`, cell `0x87a068e4…f614:0`) is left in
place: its cells still validate under their own code hash, which is why the frame version is
carried in every capsule rather than assumed.

Devnet evidence for version 3, from `sendTransactionDry` against the real script:

| Capsule | Result |
|---|---|
| consistent claim (past due, `as_of > due`, `due = invoice + 30`) | accepted |
| verdict `within_terms` with dates that are past due | rejected, script error 16 |
| due date one day after `invoice + terms` | rejected, script error 15 |

Caution learned the hard way: deploy from an account whose cells are separate from the key that
funds capsule anchoring. Anchoring selects cells by capacity, and spending the 128k CKB code cell
as a funding input destroys the deployment (the type script's code hash then has no live code
cell). The JS helper filters candidates to plain cells under 10,000 CKB.

## Scope and limits

- The script proves the header and body are the bytes the provider signed, that the cell was
  created under that provider's args, and that the claim inside the header is internally
  consistent. The body repeats the claim; the client checks the two agree, because the script
  does not parse JSON.
- It does not prove the extracted dates and amounts match the document, and it does not prove the
  answer is correct or that a particular model ran. Extraction correctness is still provider
  accountability. A TEE quote or reproducible inference would be the next step.
- `k256` is pure Rust and portable to CKB-VM; a C secp256k1 build would cut cycles and size if
  this ever needs to be cheaper.
