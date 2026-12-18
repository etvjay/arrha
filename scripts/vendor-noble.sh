#!/usr/bin/env bash
# Copy the browser ESM the page needs for signing (noble curves and hashes) out
# of node_modules into public/vendor. The page imports them through an import map
# in settle.html, so bare specifiers work without a bundler.
set -euo pipefail
here=$(cd "$(dirname "$0")/.." && pwd)
# app/package.json pins @noble/curves and @noble/hashes, so a clone only needs the
# app's own install. An earlier version read them out of sandbox/node_modules, which
# no install command regenerates.
src="$here/app/node_modules/@noble"
dest="$here/app/public/vendor/noble"
[ -d "$src" ] || { echo "no node_modules at $src; run npm install in app/ first"; exit 1; }
mkdir -p "$dest/curves" "$dest/hashes"
for pkg in curves hashes; do
  (cd "$src/$pkg" && find . -name '*.js' -type f | tar -cf - -T - package.json | tar -xf - -C "$dest/$pkg")
done
echo "vendored $(du -sh "$dest" | cut -f1) into app/public/vendor/noble"
