#!/usr/bin/env bash
# Keep the demo answering while it is being judged.
#
# Restarts only the app process, on the same port and with the same environment, so
# the public hostname does not change. The Cloudflare quick tunnel is deliberately not
# restarted: a new tunnel brings a new hostname, which would silently break the URL in
# the submission, so a dead tunnel is reported in the log instead and fixed by hand.
set -uo pipefail

ROOT=$(cd "$(dirname "$0")/.." && pwd)
PORT=${PORT:-8801}
INTERVAL=${INTERVAL:-45}
PUBLIC_URL=${PUBLIC_URL:-https://julian-pool-hitachi-smith.trycloudflare.com}
LOG=${LOG:-$ROOT/run/keep-alive.log}
ENV_FILE=${ENV_FILE:-/root/.env}

say() { printf '%s %s\n' "$(date -u +%FT%TZ)" "$*" >> "$LOG"; }

start_app() {
  local env=()
  if [ -r "$ENV_FILE" ]; then
    # /root/.env holds the Nebius key under lowercase names; map them to the app's.
    local key base model
    key=$(grep -m1 '^nebius_api_key=' "$ENV_FILE" | cut -d= -f2-)
    base=$(grep -m1 '^base_url=' "$ENV_FILE" | cut -d= -f2-)
    model=$(grep -m1 '^model=' "$ENV_FILE" | cut -d= -f2-)
    [ -n "$key" ] && env+=("MODEL_API_KEY=$key" "MODEL_PROVIDER=openai")
    [ -n "$base" ] && env+=("MODEL_BASE_URL=$base")
    [ -n "$model" ] && env+=("MODEL_ID=$model")
  fi
  ( cd "$ROOT/app" && env "${env[@]}" PORT="$PORT" setsid nohup node server.mjs >> /tmp/settle-server.log 2>&1 & )
  say "started the app on $PORT"
}

tunnel_reported=0
while true; do
  if ! curl -sf -m 10 "http://127.0.0.1:$PORT/api/settle/health" > /dev/null; then
    say "app is not answering on $PORT"
    pkill -f "node server.mjs" 2>/dev/null
    sleep 1
    start_app
    sleep 5
    if curl -sf -m 10 "http://127.0.0.1:$PORT/api/settle/health" > /dev/null; then
      say "app is back"
    else
      say "app did not come back on its own; see /tmp/settle-server.log"
    fi
  fi

  if [ "$tunnel_reported" = 0 ] && ! curl -sf -m 20 "$PUBLIC_URL/api/settle/health" > /dev/null; then
    say "the public URL is not answering; a restart would change the hostname, so this needs a hand"
    tunnel_reported=1
  fi

  sleep "$INTERVAL"
done
