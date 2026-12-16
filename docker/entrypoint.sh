#!/usr/bin/env bash
# Brings up the whole ClauseProof stack inside one container: CKB devnet,
# the verifier deployment, two Fiber nodes with a channel, a funded provider
# key, then the app in the foreground.
set -Eeuo pipefail

RUN_DIR="${RUN_DIR:-/app/run}"
APP_DIR="${APP_DIR:-/app/app}"
CKB_RPC_URL="${CKB_RPC_URL:-http://127.0.0.1:8114}"
PAYER_RPC="${FIBER_PAYER_RPC:-http://127.0.0.1:21714}"
PAYEE_RPC="${FIBER_PAYEE_RPC:-http://127.0.0.1:21715}"
FNN_BIN="${FNN_BIN:-/app/bin/fnn-cli}"
VERIFIER_SO="${VERIFIER_SO:-/app/bin/capsule-verify}"
CHANNEL_FUNDING_SHANNONS="${CHANNEL_FUNDING_SHANNONS:-100000000000}"   # 1000 CKB
PROVIDER_DEPOSIT_CKB="${PROVIDER_DEPOSIT_CKB:-20000}"
DEFAULT_CODE_TX="0xadc9d6862445b0f35a2f753b80b62b58ba48bbaca03939bc5917e3acadf7b5b2"

export HOME="${HOME:-/root}"
export CKB_RPC_URL FIBER_PAYER_RPC="$PAYER_RPC" FIBER_PAYEE_RPC="$PAYEE_RPC" FNN_BIN
export PROVIDER_KEY_PATH="${PROVIDER_KEY_PATH:-$RUN_DIR/provider.key}"
export PORT="${PORT:-8801}"

mkdir -p "$RUN_DIR"

log() { printf '[entrypoint] %s\n' "$*"; }

dump_logs() {
  local file
  for file in "$RUN_DIR"/*.log; do
    [ -f "$file" ] || continue
    printf '\n===== tail -n 60 %s =====\n' "$file" >&2
    tail -n 60 "$file" >&2 || true
  done
}

fail() {
  printf '[entrypoint] FATAL: %s\n' "$*" >&2
  dump_logs
  exit 1
}
trap 'fail "startup aborted on line $LINENO"' ERR

# wait_for <label> <timeout-seconds> <command...>
wait_for() {
  local label="$1" limit="$2" waited=0
  shift 2
  while [ "$waited" -lt "$limit" ]; do
    if "$@" >/dev/null 2>&1; then
      log "$label ready after ${waited}s"
      return 0
    fi
    sleep 1
    waited=$((waited + 1))
  done
  fail "$label did not become ready within ${limit}s"
}

rpc_ok() {
  curl -sf --max-time 3 -X POST "$1" -H 'content-type: application/json' \
    -d "{\"id\":1,\"jsonrpc\":\"2.0\",\"method\":\"$2\",\"params\":$3}" | jq -e '.result' >/dev/null
}

tx_committed() {
  curl -sf --max-time 3 -X POST "$CKB_RPC_URL" -H 'content-type: application/json' \
    -d "{\"id\":1,\"jsonrpc\":\"2.0\",\"method\":\"get_transaction\",\"params\":[\"$1\"]}" \
    | jq -e '.result.tx_status.status == "committed"' >/dev/null 2>&1
}

tip_number() {
  curl -sf --max-time 3 -X POST "$CKB_RPC_URL" -H 'content-type: application/json' \
    -d '{"id":1,"jsonrpc":"2.0","method":"get_tip_header","params":[]}' \
    | jq -r '.result.number // empty'
}

mining() {
  local number
  number="$(tip_number)"
  [ -n "$number" ] && [ "$((number))" -ge 2 ]
}

fiber_up() {
  "$FNN_BIN" -u "$1" info -o json 2>/dev/null | jq -e '.pubkey' >/dev/null 2>&1
}

channel_ready() {
  "$FNN_BIN" -u "$PAYER_RPC" channel list_channels -o json 2>/dev/null \
    | jq -e '[.channels[]? | select(.state.state_name == "ChannelReady")] | length > 0' >/dev/null 2>&1
}

provider_address() {
  cd "$APP_DIR"
  node --input-type=module -e '
    import { makeClient, providerAddress } from "./lib/chain.mjs";
    const client = await makeClient();
    const { address } = await providerAddress(client);
    process.stdout.write(address);
  '
}

# A ~2.3 KB frame needs ~2.7 KB of capacity; keep headroom for a second anchor.
provider_funded() {
  cd "$APP_DIR"
  node --input-type=module -e '
    import { makeClient, providerAddress } from "./lib/chain.mjs";
    const needed = 2600n * 100000000n;
    const client = await makeClient();
    const { lock } = await providerAddress(client);
    let best = 0n;
    for await (const cell of client.findCells(
      { script: lock, scriptType: "lock", scriptSearchMode: "exact" }, "asc", 50,
    )) {
      if (cell.cellOutput.type) continue;
      if (cell.cellOutput.capacity > best) best = cell.cellOutput.capacity;
    }
    process.exit(best >= needed ? 0 : 1);
  '
}

# ---------------------------------------------------------------- provider key
if [ ! -s "$PROVIDER_KEY_PATH" ]; then
  log "generating provider signing key at $PROVIDER_KEY_PATH"
  (umask 077 && openssl rand -hex 32 > "$PROVIDER_KEY_PATH")
fi
chmod 600 "$PROVIDER_KEY_PATH"

# --------------------------------------------------------------- CKB devnet
log "starting CKB devnet (offckb node)"
( cd /app && offckb node ) >"$RUN_DIR/ckb.log" 2>&1 &
wait_for "ckb rpc" 120 rpc_ok "$CKB_RPC_URL" get_tip_header '[]'
wait_for "ckb mining" 60 mining

# ---------------------------------------------------------------- verifier
if tx_committed "$DEFAULT_CODE_TX"; then
  log "verifier code cell already on chain at $DEFAULT_CODE_TX"
else
  log "deploying capsule-verify type script"
  ( cd /app && offckb deploy --network devnet --target "$VERIFIER_SO" \
      --output "$RUN_DIR/deployment" -y ) >"$RUN_DIR/deploy.log" 2>&1 \
    || fail "verifier deploy failed"
  CODE_TX="$(jq -r '.devnet["capsule-verify"].cellDeps[0].cellDep.outPoint.txHash // empty' "$RUN_DIR/deployment/scripts.json")"
  CODE_HASH="$(jq -r '.devnet["capsule-verify"].codeHash // empty' "$RUN_DIR/deployment/scripts.json")"
  CODE_TYPE="$(jq -r '.devnet["capsule-verify"].hashType // empty' "$RUN_DIR/deployment/scripts.json")"
  [ -n "$CODE_TX" ] && [ -n "$CODE_HASH" ] || fail "deployment record is missing the verifier outpoint"
  [ "$CODE_TYPE" = "data2" ] || fail "verifier deployed with hashType $CODE_TYPE, the app expects data2"
  export CAPSULE_CODE_TX="$CODE_TX" CAPSULE_CODE_HASH="$CODE_HASH"
  log "verifier at $CODE_TX (code hash $CODE_HASH)"
fi

# --------------------------------------------------------------- Fiber nodes
log "starting two Fiber nodes"
( cd /app && offckb fiber start --nodes 2 --binary-path /app/bin/fnn ) >"$RUN_DIR/fiber.log" 2>&1 &
wait_for "fiber payer rpc" 180 fiber_up "$PAYER_RPC"
wait_for "fiber payee rpc" 180 fiber_up "$PAYEE_RPC"

if ! channel_ready; then
  log "opening a channel from the payer to the payee"
  PAYEE_INFO="$("$FNN_BIN" -u "$PAYEE_RPC" info -o json)"
  PAYEE_PUBKEY="$(printf '%s' "$PAYEE_INFO" | jq -r '.pubkey')"
  PAYEE_ADDR="$(printf '%s' "$PAYEE_INFO" | jq -r '[.addresses[] | select(test("/tcp/"))][0] // .addresses[0]')"
  [ -n "$PAYEE_PUBKEY" ] && [ -n "$PAYEE_ADDR" ] || fail "payee node did not report a pubkey and address"
  "$FNN_BIN" -u "$PAYER_RPC" peer connect_peer --address "$PAYEE_ADDR" --save -o json >"$RUN_DIR/peer.log" 2>&1 \
    || log "peer connect reported an error (continuing; the nodes may already be connected)"
  "$FNN_BIN" -u "$PAYER_RPC" channel open_channel --pubkey "$PAYEE_PUBKEY" \
      --funding-amount "$CHANNEL_FUNDING_SHANNONS" --public true -o json >"$RUN_DIR/channel.log" 2>&1 \
    || fail "opening the fiber channel failed"
  wait_for "fiber channel" 120 channel_ready
fi

# ------------------------------------------------------------ anchor capacity
log "funding the provider address with $PROVIDER_DEPOSIT_CKB CKB"
ADDRESS="$(provider_address)"
[ -n "$ADDRESS" ] || fail "could not derive the provider address"
log "provider address $ADDRESS"
if ! offckb deposit "$ADDRESS" "$PROVIDER_DEPOSIT_CKB" >"$RUN_DIR/deposit.log" 2>&1; then
  # offckb deposit spends the miner account, which only holds immature cellbase
  # rewards on a devnet this young; fall back to a genesis allocation account.
  log "offckb deposit had no spendable coins yet, transferring from a genesis account"
  ( cd "$APP_DIR" && node tools/fund-provider.mjs "$ADDRESS" "$PROVIDER_DEPOSIT_CKB" ) \
    >"$RUN_DIR/fund.log" 2>&1 || fail "could not fund the provider address"
fi
wait_for "provider funding cell" 120 provider_funded

# ------------------------------------------------------------------ the app
log "starting the app on port $PORT"
cd "$APP_DIR"
exec node server.mjs
