#!/usr/bin/env bash
# Run a named tunnel from a dashboard token, so the hostname belongs to the domain.
#
# This is the remotely-managed flow: the tunnel and its public hostname are configured
# in the Cloudflare dashboard, and this machine only needs the token. It needs no
# `cloudflared tunnel login`, which is why it works on a headless box.
#
# The token is a credential. Keep it in run/tunnel.token (gitignored, chmod 600) and
# never paste it into a document, a commit, a log or a chat message.
#
# Usage: TUNNEL_TOKEN_FILE=run/tunnel.token TUNNEL_HOSTNAME=arrha.stoalabs.xyz ./scripts/tunnel-token.sh
set -euo pipefail

ROOT=$(cd "$(dirname "$0")/.." && pwd)
TOKEN_FILE=${TUNNEL_TOKEN_FILE:-$ROOT/run/tunnel.token}
TUNNEL_HOSTNAME=${TUNNEL_HOSTNAME:?set TUNNEL_HOSTNAME, e.g. arrha.stoalabs.xyz}
PORT=${PORT:-8801}
CLOUDFLARED=${CLOUDFLARED:-cloudflared}
LOG=${LOG:-$ROOT/run/cloudflared-named.log}
PID_FILE=$ROOT/run/cloudflared.pid

if [ ! -s "$TOKEN_FILE" ]; then
  echo "no token at $TOKEN_FILE" >&2
  echo "Cloudflare dashboard -> Zero Trust -> Networks -> Tunnels -> create a cloudflared" >&2
  echo "tunnel, copy the token, and save it there with: chmod 600 $TOKEN_FILE" >&2
  exit 1
fi

if [ "$(stat -c %a "$TOKEN_FILE")" != "600" ]; then
  chmod 600 "$TOKEN_FILE"
  echo "tightened $TOKEN_FILE to 600"
fi

if ! curl -sf -m 10 "http://127.0.0.1:$PORT/api/settle/health" > /dev/null; then
  echo "the app is not answering on 127.0.0.1:$PORT; start it first" >&2
  exit 1
fi

if [ -f "$PID_FILE" ] && kill -0 "$(cat "$PID_FILE")" 2>/dev/null; then
  echo "a tunnel is already running as pid $(cat "$PID_FILE")"
else
  setsid nohup "$CLOUDFLARED" tunnel run --token-file "$TOKEN_FILE" > "$LOG" 2>&1 &
  echo $! > "$PID_FILE"
  echo "started the tunnel as pid $(cat "$PID_FILE"); log at $LOG"
  sleep 8
fi

echo "waiting for https://$TUNNEL_HOSTNAME to answer"
for _ in $(seq 1 30); do
  if curl -sf -m 15 "https://$TUNNEL_HOSTNAME/api/settle/health" > /tmp/settle-health-named.json; then
    echo "up: https://$TUNNEL_HOSTNAME/settle"
    head -c 400 /tmp/settle-health-named.json; echo
    exit 0
  fi
  sleep 6
done

echo "https://$TUNNEL_HOSTNAME did not answer after three minutes; see $LOG" >&2
exit 1
