# The settlement compiler API

The page is a client of this API; nothing on the page is computed in the browser
except the two signatures. So the whole mechanism is reachable without a browser,
which is what makes it usable as a building block rather than a demo.

Base URL is wherever the app is served (`PORT`, default 8801). The public URL in the
submission is a Cloudflare quick tunnel and changes when that process restarts.

All bodies are JSON, all responses are JSON. There is no authentication: a session
id (`st` + timestamp + 6 random base-36 characters) is the capability, and the API is
throttled per address. It is a demo, not an identity system.

## Endpoints

| Method | Path | What it does |
|---|---|---|
| `GET` | `/api/settle/health` | Chain tip, the three Fiber nodes, which compiler is loaded |
| `POST` | `/api/settle/sessions` | Compile a negotiation into a term sheet (or questions, or a refusal) |
| `GET` | `/api/settle/sessions/:id` | Read a session back |
| `POST` | `/api/settle/sessions/:id/sign` | Add one party's signature over the sheet digest |
| `POST` | `/api/settle/sessions/:id/fund` | Open the supplier's hold and pay into it |
| `POST` | `/api/settle/sessions/:id/anchor` | Write the sheet to a v3 capsule and dry-run the deployed verifier |
| `POST` | `/api/settle/sessions/:id/check` | Read an invoice against the sheet; anchor the verdict or refuse |
| `POST` | `/api/settle/sessions/:id/settle` | Re-read sheet and check from the chain, apply the gate, release the preimage |
| `POST` | `/api/settle/sessions/:id/receipt` | Assemble and re-verify the receipt from the two outpoints |

Errors come back as `{ "error": "...", "reasons": [...] }` with the HTTP status that
says what kind of problem it is: `400` the request is wrong, `409` the session is at
the wrong stage, `422` the money would not be safe to move, `429` throttled, `503` the
devnet is short of something.

## A full run in curl

```bash
BASE=http://127.0.0.1:8801

# 1 · compile. The caller's reference and party names outrank the model's reading.
curl -s -X POST $BASE/api/settle/sessions \
  -H 'content-type: application/json' \
  -d '{"negotiation":"...the email thread...","buyer":"Calder Ridge Construction",
       "supplier":"Vasquez Electric Inc.","reference":"CR-1187-RET","as_of":"2026-12-22"}'
# -> {"status":"compiled","session":{...}} | {"status":"needs_clarification","questions":[...]}
#    | {"status":"refused","reasons":[{"code":"amount_conflict",...}]}

# 2 · sign, once per role. The digest is session.compiled.digest; the signature is
#     65 bytes, r||s||recovery, over that digest with the plain secp256k1 key.
curl -s -X POST $BASE/api/settle/sessions/$ID/sign \
  -H 'content-type: application/json' \
  -d '{"role":"buyer","public_key":"02…","signature":"…"}'

# 3 · commit the money. Refuses before opening the hold if the record could not
#     then be anchored.
curl -s -X POST $BASE/api/settle/sessions/$ID/fund

# 4 · anchor the ratified sheet.
curl -s -X POST $BASE/api/settle/sessions/$ID/anchor

# 5 · check an invoice.
curl -s -X POST $BASE/api/settle/sessions/$ID/check \
  -H 'content-type: application/json' -d '{"invoice":"...","as_of":"2026-12-22"}'

# 6 · release, only if the gate passes.
curl -s -X POST $BASE/api/settle/sessions/$ID/settle

# 7 · receipt, re-verified from the chain.
curl -s -X POST $BASE/api/settle/sessions/$ID/receipt
```

## The refusals, by code

Compile:

| Code | Meaning |
|---|---|
| `amount_conflict` | Two different amounts in the negotiation. The compiler will not choose |
| `parties_conflict` | The pasted text names someone other than the caller's parties |
| questions (not a code) | A term is missing; it is asked for, never defaulted |

Check (the invoice is refused before anything is anchored):

| Code | Meaning |
|---|---|
| `terms_conflict` | The invoice states longer terms than the sheet |
| `amount_mismatch` | The invoice total differs from the ratified amount |
| `amount_exceeds_cap` | The amount is over an `up_to` cap |
| `due_date_mismatch` | An explicit due date on the invoice contradicts the sheet |
| `invoice_after_due_date` | The invoice was issued after the date it claims |
| `unreadable` | The invoice could not be read with confidence; anchors `review_needed` |

Settle (the gate re-reads both records and will not release on any of these):

`sheet_not_verified`, `sheet_not_ratified`, `check_not_verified`, `review_needed`,
`check_for_other_sheet`, `check_not_due`, `payment_hash_mismatch`,
`payment_not_held`, `payee_not_supplier`.

## Limits of this deployment

- Devnet only. Fiber's release candidate is not mainnet-ready, and the CKB/USD rate
  is an operator constant (`SETTLEMENT_CKB_PER_USD`), not a market rate.
- Throttled for a demo: 6 compiles per 10 minutes per address, 30 fund attempts and
  60 settlements an hour in total, 512 KB request bodies.
- The compiler uses a model when configured (`MODEL_*`) and a deterministic reader
  otherwise; the record says which one read it.
- Everything a receipt does not prove is listed in the receipt itself under
  `not_judged_by_the_chain`.
