#!/usr/bin/env bash
# Compare what the old nameservers say with what the new zone will say, before
# anyone touches the registrar. Every record the domain currently answers with
# has to answer the same way from the Cloudflare side, or the move costs mail.
#
# Usage: scripts/dns-parity.sh [new-nameserver]
set -uo pipefail

DOMAIN=${DOMAIN:-stoalabs.xyz}
OLD_NS=${OLD_NS:-dns1.namecheaphosting.com}
NEW_NS=${1:-ram.ns.cloudflare.com}

# name type pairs that exist today. A blank answer on both sides counts as parity,
# so a probe that was wrong to begin with shows up instead of hiding.
PROBES=(
  "$DOMAIN A"
  "www.$DOMAIN CNAME"
  "mail.$DOMAIN CNAME"
  "autodiscover.$DOMAIN CNAME"
  "autoconfig.$DOMAIN CNAME"
  "webmail.$DOMAIN A"
  "ftp.$DOMAIN A"
  "cpanel.$DOMAIN A"
  "cpcontacts.$DOMAIN A"
  "cpcalendars.$DOMAIN A"
  "webdisk.$DOMAIN A"
  "$DOMAIN MX"
  "$DOMAIN TXT"
  "_dmarc.$DOMAIN TXT"
  "default._domainkey.$DOMAIN TXT"
)

ask() { dig +short "$2" "$1" "@$3" 2>/dev/null | sed 's/"//g' | sed 's/ //g' | sort; }

fail=0
printf '%-42s %-8s %s\n' "record" "result" "detail"
for probe in "${PROBES[@]}"; do
  name=${probe% *}
  type=${probe#* }
  old=$(ask "$name" "$type" "$OLD_NS")
  new=$(ask "$name" "$type" "$NEW_NS")
  if [ "$old" = "$new" ]; then
    printf '%-42s %-8s %s\n' "$name $type" "match" "${old:-<empty>}" | head -2
  else
    fail=$((fail + 1))
    printf '%-42s %-8s\n' "$name $type" "DIFFERS"
    printf '   old (%s): %s\n' "$OLD_NS" "${old:-<empty>}"
    printf '   new (%s): %s\n' "$NEW_NS" "${new:-<empty>}"
  fi
done

echo
if [ "$fail" -eq 0 ]; then
  echo "all ${#PROBES[@]} records answer the same from both sides; the nameserver change is safe"
else
  echo "$fail of ${#PROBES[@]} records differ; fix those before changing nameservers"
fi
exit $((fail > 0))
