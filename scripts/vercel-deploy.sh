#!/usr/bin/env bash
# Point the public Vercel hostname at whichever tunnel host is answering today.
#
# The rewrite target is compiled into vercel.json, because a platform-level rewrite
# cannot read an environment variable at request time. That also means a tunnel change
# is a redeploy, which is why this is one command and not a checklist.
#
# Usage: scripts/vercel-deploy.sh [origin-host]
set -euo pipefail

ROOT=$(cd "$(dirname "$0")/.." && pwd)
DIR=$ROOT/hosting/arrha
TOKEN_FILE=${VERCEL_TOKEN_FILE:-$ROOT/run/vercel.token}
PUBLIC_HOST=${PUBLIC_HOST:-arrha.vercel.app}

if [ ! -s "$TOKEN_FILE" ]; then
  echo "no Vercel token at $TOKEN_FILE" >&2
  echo "create one at https://vercel.com/account/tokens and save it there with chmod 600" >&2
  exit 1
fi
chmod 600 "$TOKEN_FILE" 2>/dev/null || true
TOKEN=$(tr -d '\n' < "$TOKEN_FILE")

ORIGIN=${1:-}
if [ -z "$ORIGIN" ]; then
  if [ -s "$ROOT/run/tunnel.host" ]; then
    ORIGIN=$(tr -d '\n' < "$ROOT/run/tunnel.host")
  else
    echo "no origin given and run/tunnel.host is empty; pass the tunnel host explicitly" >&2
    exit 1
  fi
fi
ORIGIN=${ORIGIN#http://}; ORIGIN=${ORIGIN#https://}; ORIGIN=${ORIGIN%/}

# A rewrite to an origin that does not answer is a public 502 with the product's name
# on it, so the origin is checked before anything is generated or deployed.
if ! curl -sf -m 20 "https://$ORIGIN/api/settle/health" > /dev/null; then
  echo "https://$ORIGIN is not answering /api/settle/health; refusing to deploy" >&2
  exit 1
fi
echo "origin $ORIGIN answers"

sed "s|__ORIGIN__|$ORIGIN|g" "$DIR/vercel.json.tmpl" > "$DIR/vercel.json"
echo "wrote $DIR/vercel.json"

cd "$DIR"
npx --yes vercel@latest deploy --prod --yes --token "$TOKEN" 2>&1 | tee /tmp/vercel-deploy.log | tail -5

echo
echo "waiting for https://$PUBLIC_HOST to answer"
for _ in $(seq 1 20); do
  if curl -sf -m 20 "https://$PUBLIC_HOST/api/settle/health" > /tmp/vercel-health.json; then
    echo "up: https://$PUBLIC_HOST/settle"
    head -c 400 /tmp/vercel-health.json; echo
    printf '%s' "$ORIGIN" > "$ROOT/run/tunnel.host"
    exit 0
  fi
  sleep 6
done

echo "https://$PUBLIC_HOST did not answer after two minutes; see /tmp/vercel-deploy.log" >&2
exit 1
