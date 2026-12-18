#!/usr/bin/env bash
# Move every written-down hostname from the quick tunnel to the named one, in one
# pass, so the cutover cannot be half done.
#
# Refuses to touch anything until the new hostname actually answers: rewriting the
# README to a URL that does not resolve is how a submission ends up pointing at a
# dead link.
#
# Usage: scripts/swap-hostname.sh [--dry-run] <old-host> <new-host>
set -euo pipefail

ROOT=$(cd "$(dirname "$0")/.." && pwd)
DRY_RUN=0
if [ "${1:-}" = "--dry-run" ]; then DRY_RUN=1; shift; fi

OLD=${1:?set the old host, e.g. abc.trycloudflare.com}
NEW=${2:?set the new host, e.g. arrha.stoalabs.xyz}

OLD=${OLD#http://}; OLD=${OLD#https://}; OLD=${OLD%/}
NEW=${NEW#http://}; NEW=${NEW#https://}; NEW=${NEW%/}

if curl -sf -m 20 "https://$NEW/api/settle/health" > /dev/null; then
  echo "https://$NEW answers; safe to point everything at it"
else
  echo "https://$NEW does not answer /api/settle/health; refusing to rewrite links" >&2
  exit 1
fi

# Everything a reader can open, never the run directory, dependencies or git objects.
# hosting/arrha/vercel.json is the one file that must keep the old host: it *is* the
# rewrite that points the public name at the tunnel, so swapping it would aim the
# public name at itself.
mapfile -t FILES < <(grep -rIl --exclude-dir=.git --exclude-dir=node_modules --exclude-dir=run \
  -- "$OLD" "$ROOT" | grep -v '/hosting/arrha/vercel.json$' | sort)

if [ "${#FILES[@]}" -eq 0 ]; then
  echo "nothing still mentions $OLD"
  exit 0
fi

echo "files that still name $OLD:"
for f in "${FILES[@]}"; do
  printf '  %s (%s lines)\n' "${f#"$ROOT"/}" "$(grep -c -- "$OLD" "$f")"
done

if [ "$DRY_RUN" -eq 1 ]; then
  echo
  echo "dry run: nothing written"
  exit 0
fi

for f in "${FILES[@]}"; do
  sed -i "s|$OLD|$NEW|g" "$f"
done

echo
echo "rewrote ${#FILES[@]} files to $NEW"
echo "left in git history, which is correct: the old hostname really was the hostname then"

node "$ROOT/scripts/check-doc-links.mjs" | tail -2
