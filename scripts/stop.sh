#!/usr/bin/env bash
# Stop the Prelegal frontend started by scripts/start.sh.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PID_FILE="$ROOT/.run/frontend.pid"

if [[ ! -f "$PID_FILE" ]]; then
  echo "Not running (no PID file)."
  exit 0
fi

PID="$(cat "$PID_FILE")"
if ! kill -0 "$PID" 2>/dev/null; then
  echo "Not running (stale PID $PID)."
  rm -f "$PID_FILE"
  exit 0
fi

# Collect the whole process tree (npx -> next -> workers) before signalling,
# so nothing is orphaned.
descendants() {
  local child
  for child in $(pgrep -P "$1" 2>/dev/null); do
    descendants "$child"
    echo "$child"
  done
}
PIDS=($(descendants "$PID") "$PID")

kill -TERM "${PIDS[@]}" 2>/dev/null || true
for _ in $(seq 1 10); do
  ALIVE=()
  for p in "${PIDS[@]}"; do kill -0 "$p" 2>/dev/null && ALIVE+=("$p"); done
  [[ ${#ALIVE[@]} -eq 0 ]] && break
  sleep 1
done
if [[ ${#ALIVE[@]} -gt 0 ]]; then
  kill -KILL "${ALIVE[@]}" 2>/dev/null || true
fi

rm -f "$PID_FILE"
echo "Stopped Prelegal (PID $PID)."
