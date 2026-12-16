#!/usr/bin/env bash
# End-to-end run of the settlement compiler on the local devnet: compile, ratify,
# hold, pay, anchor, one refused check, one passing check, settle, receipt.
# Each step prints its JSON, so the output itself is the evidence.
#
#   MODEL_PROVIDER=openai MODEL_BASE_URL=... MODEL_ID=... MODEL_API_KEY=... ./cli/demo.sh
#
# Requires: CKB devnet on 127.0.0.1:8114, payer node on 21714, supplier node on
# 21716 with a channel from the payer, and a provider key at demo/provider.key.
set -euo pipefail
cd "$(dirname "$0")/.."

NEGOTIATION=${NEGOTIATION:-/tmp/neg1.txt}
INVOICE_PASS=${INVOICE_PASS:-/tmp/inv_pass.txt}
INVOICE_REFUSE=${INVOICE_REFUSE:-/tmp/inv_terms.txt}
AS_OF=${AS_OF:-2027-01-20}
BUYER=${BUYER:-"Northwind Factors"}
SUPPLIER=${SUPPLIER:-"Harbour Logistics"}
REFERENCE=${REFERENCE:-PO-4417}

step() { printf '\n=== %s ===\n' "$1"; }

step "compile"
COMPILED=$(node cli/settlement.mjs compile --negotiation-file "$NEGOTIATION" \
  --buyer "$BUYER" --supplier "$SUPPLIER" --reference "$REFERENCE" --as-of 2026-12-16 2>/dev/null)
echo "$COMPILED"
ID=$(ls -t data/settlement/*.json | grep -v receipt | head -1 | xargs -n1 basename | sed 's/\.json$//')
echo "session: $ID"

step "ratify"
node cli/settlement.mjs ratify "$ID"

step "hold (supplier node is the payee)"
node cli/settlement.mjs hold "$ID"

step "pay (money stops in flight)"
node cli/settlement.mjs pay "$ID"

step "anchor (the sheet commits the held payment hash)"
PH=$(node -e "console.log(require('./data/settlement/$ID.json').payment.paymentHash)")
node cli/settlement.mjs anchor "$ID" --payment-hash "$PH"

step "dry run through the deployed verifier"
node cli/settlement.mjs dryrun "$ID"

step "check refused: invoice states net 60 against a ratified net 30"
node cli/settlement.mjs check "$ID" --invoice-file "$INVOICE_REFUSE" --as-of "$AS_OF" || true

step "check passes and anchors"
node cli/settlement.mjs check "$ID" --invoice-file "$INVOICE_PASS" --as-of "$AS_OF"

step "settle (re-reads sheet and check from the chain first)"
node cli/settlement.mjs settle "$ID"

step "receipt"
node cli/settlement.mjs receipt "$ID"

step "verify the receipt from the chain alone"
node cli/settlement.mjs verify-receipt "$ID"

step "done"
node cli/settlement.mjs show "$ID"
