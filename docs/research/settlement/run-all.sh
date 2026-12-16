#!/usr/bin/env bash
# Run the four settlement research questions at the ultra tier, in parallel.
# Each run writes its own JSON plus a markdown report; nothing is overwritten.
set -u
cd /root/nervos/docs/research/settlement

run() {
  local name=$1
  local prompt=$2
  echo "[$(date -Is)] start $name"
  parallel-cli research run -f "$prompt" -p ultra --text --timeout 3600 -o "$name" > "$name.run.log" 2>&1
  echo "[$(date -Is)] exit $? for $name"
}

run audiences q1-audiences.txt &
run problem q2-problem.txt &
run solutions q3-solutions.txt &
run uses q4-uses.txt &
wait
echo "[$(date -Is)] all four finished"
ls -la *.md *.json 2>/dev/null
