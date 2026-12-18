#!/usr/bin/env bash
# Two Fiber nodes on the public CKB testnet, for the settlement engine to talk to.
# Each node gets its own directory, p2p port and RPC port; the config starts from
# the testnet template that ships with fnn and only the endpoints change.
#
#   ./testnet-nodes.sh init          # write run/testnet/nodes/{payer,supplier}/config.yml
#   ./testnet-nodes.sh start         # start both nodes detached
#   ./testnet-nodes.sh stop
#   ./testnet-nodes.sh info          # node id, p2p address and wallet address
set -uo pipefail
FNN=${FNN:-/root/.fiber/fnn}
FNN_CLI=${FNN_CLI:-/root/.fiber/fnn-cli}
TEMPLATE=${TEMPLATE:-/root/.fiber/config/testnet/config.yml}
BASE=${BASE:-/root/nervos/run/testnet/nodes}
P2P_PAYER=${P2P_PAYER:-22828}
P2P_SUPPLIER=${P2P_SUPPLIER:-22829}
P2P_PAYEE=${P2P_PAYEE:-22830}
RPC_PAYER=${RPC_PAYER:-22714}
RPC_SUPPLIER=${RPC_SUPPLIER:-22716}
RPC_PAYEE=${RPC_PAYEE:-22715}
CKB_RPC=${CKB_RPC:-https://testnet.ckb.dev/rpc}
PASSWORD_FILE=${PASSWORD_FILE:-/root/nervos/run/testnet/fiber-password}

ensure_key() {
  local dir=$1
  mkdir -p "$dir/ckb"
  if [ ! -s "$dir/ckb/key" ]; then
    openssl rand -hex 32 > "$dir/ckb/key"
    chmod 600 "$dir/ckb/key"
  fi
}

write_config() {
  local dir=$1 p2p=$2 rpc=$3
  mkdir -p "$dir"
  python3 - "$TEMPLATE" "$dir/config.yml" "$p2p" "$rpc" "$CKB_RPC" <<'PY'
import sys
src, dst, p2p, rpc, ckb_rpc = sys.argv[1:6]
text = open(src).read()
out, in_fiber, in_rpc = [], False, False
for line in text.splitlines():
    stripped = line.strip()
    if stripped == "fiber:":
        in_fiber, in_rpc = True, False
    elif stripped == "rpc:":
        in_fiber, in_rpc = False, True
    elif stripped and not line.startswith((" ", "\t")) and not stripped.startswith("#"):
        in_fiber = in_rpc = False
    if in_fiber and stripped.startswith("listening_addr:"):
        line = f'  listening_addr: "/ip4/0.0.0.0/tcp/{p2p}"'
    elif in_fiber and stripped.startswith("announce_listening_addr:"):
        line = "  announce_listening_addr: false"
    elif in_rpc and stripped.startswith("listening_addr:"):
        line = f'  listening_addr: "127.0.0.1:{rpc}"'
    elif not in_fiber and not in_rpc and stripped.startswith("rpc_url:"):
        line = f'  rpc_url: "{ckb_rpc}"'
    out.append(line)
open(dst, "w").write("\n".join(out) + "\n")
PY
}

password() {
  mkdir -p "$(dirname "$PASSWORD_FILE")"
  [ -s "$PASSWORD_FILE" ] || { openssl rand -hex 16 > "$PASSWORD_FILE"; chmod 600 "$PASSWORD_FILE"; }
}

cmd=${1:-}
case "$cmd" in
  init)
    password
    write_config "$BASE/payer" "$P2P_PAYER" "$RPC_PAYER"
    write_config "$BASE/supplier" "$P2P_SUPPLIER" "$RPC_SUPPLIER"
    write_config "$BASE/payee" "$P2P_PAYEE" "$RPC_PAYEE"
    ensure_key "$BASE/payer"
    ensure_key "$BASE/supplier"
    ensure_key "$BASE/payee"
    echo "wrote configs under $BASE (p2p $P2P_PAYER/$P2P_SUPPLIER/$P2P_PAYEE, rpc $RPC_PAYER/$RPC_SUPPLIER/$RPC_PAYEE)"
    ;;
  start)
    password
    for name in payer supplier payee; do
      dir="$BASE/$name"
      [ -s "$dir/config.yml" ] || { echo "no config for $name; run init first"; exit 1; }
      if [ -s "$dir/fnn.pid" ] && kill -0 "$(cat "$dir/fnn.pid")" 2>/dev/null; then
        echo "$name already running (pid $(cat "$dir/fnn.pid"))"; continue
      fi
      # setsid: the node must outlive the shell that starts it.
      setsid env RUST_LOG=${RUST_LOG:-info} FIBER_SECRET_KEY_PASSWORD=$(cat "$PASSWORD_FILE") "$FNN" -c "$dir/config.yml" -d "$dir" \
        >> "$dir/fnn.log" 2>&1 < /dev/null &
      echo $! > "$dir/fnn.pid"
      echo "started $name (pid $(cat "$dir/fnn.pid"))"
    done
    ;;
  stop)
    for name in payer supplier payee; do
      dir="$BASE/$name"
      [ -s "$dir/fnn.pid" ] || continue
      pid=$(cat "$dir/fnn.pid")
      kill "$pid" 2>/dev/null && echo "stopped $name ($pid)"
      rm -f "$dir/fnn.pid"
    done
    ;;
  info)
    for name in payer supplier payee; do
      case "$name" in
        payer) rpc="$RPC_PAYER" ;;
        supplier) rpc="$RPC_SUPPLIER" ;;
        *) rpc="$RPC_PAYEE" ;;
      esac
      url="http://127.0.0.1:$rpc"
      out=$("$FNN_CLI" -u "$url" --no-banner -o json info node_info 2>&1)
      printf '%s: %s\n' "$name" "$(echo "$out" | head -c 600)"
    done
    ;;
  *)
    sed -n '2,10p' "$0"; exit 1
    ;;
esac
