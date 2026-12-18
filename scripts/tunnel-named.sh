#!/usr/bin/env bash
# Bind a durable hostname to the app with a Cloudflare named tunnel.
#
# Prerequisites, both on the Cloudflare account that owns the domain:
#   1. the domain is added as a zone and its nameservers point at Cloudflare;
#   2. `cloudflared tunnel login` has been run once (it opens a browser and writes
#      ~/.cloudflared/cert.pem). Without a zone in that account there is nothing to
#      authorise, which is why this cannot run before step 1.
#
# Usage: TUNNEL_HOSTNAME=settle.example.com ./scripts/tunnel-named.sh
set -euo pipefail

TUNNEL_NAME=${TUNNEL_NAME:-clauseproof}
TUNNEL_HOSTNAME=${TUNNEL_HOSTNAME:?set TUNNEL_HOSTNAME, e.g. settle.example.com}
PORT=${PORT:-8801}
CLOUDFLARED=${CLOUDFLARED:-cloudflared}

if [ ! -f "$HOME/.cloudflared/cert.pem" ]; then
  echo "no ~/.cloudflared/cert.pem: run 'cloudflared tunnel login' first," >&2
  echo "after the domain's nameservers point at this Cloudflare account" >&2
  exit 1
fi

if ! "$CLOUDFLARED" tunnel list 2>/dev/null | awk '{print $2}' | grep -qx "$TUNNEL_NAME"; then
  echo "creating tunnel $TUNNEL_NAME"
  "$CLOUDFLARED" tunnel create "$TUNNEL_NAME"
else
  echo "tunnel $TUNNEL_NAME already exists"
fi

echo "routing $TUNNEL_HOSTNAME to $TUNNEL_NAME"
"$CLOUDFLARED" tunnel route dns "$TUNNEL_NAME" "$TUNNEL_HOSTNAME" || true  # a second run reports the existing record

# The app has to be answering before the tunnel has anything to serve.
if ! curl -sf "http://127.0.0.1:$PORT/api/settle/health" > /dev/null; then
  echo "the app is not answering on 127.0.0.1:$PORT; start it first:" >&2
  echo "  PORT=$PORT setsid nohup node --watch server.mjs > /tmp/settle-server.log 2>&1 &" >&2
  exit 1
fi

if pgrep -f "cloudflared tunnel run $TUNNEL_NAME" > /dev/null; then
  echo "tunnel $TUNNEL_NAME is already running"
else
  setsid nohup "$CLOUDFLARED" tunnel run --url "http://127.0.0.1:$PORT" "$TUNNEL_NAME" \
    > /tmp/cloudflared-named.log 2>&1 &
  sleep 8
fi

echo "waiting for https://$TUNNEL_HOSTNAME to answer"
for i in $(seq 1 30); do
  if curl -sf "https://$TUNNEL_HOSTNAME/api/settle/health" > /tmp/settle-health-named.json; then
    echo "up: https://$TUNNEL_HOSTNAME/settle"
    head -c 400 /tmp/settle-health-named.json; echo
    echo
    echo "now replace the quick-tunnel hostname everywhere it is written down:"
    grep -rl "trycloudflare.com" --include="*.md" . 2>/dev/null || true
    exit 0
  fi
  sleep 6
done

echo "https://$TUNNEL_HOSTNAME did not answer after three minutes; see /tmp/cloudflared-named.log" >&2
exit 1
