#!/usr/bin/env bash
# Build the Prelegal Docker image and run it in the background.
# The app (frontend and API) is served at http://localhost:${PORT:-3000}.
# A fresh SQLite database is created each time the container starts.
#
# Usage: [PORT=N] scripts/start.sh      Stop with scripts/stop.sh.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
NAME=prelegal
PORT="${PORT:-3000}"

docker info >/dev/null 2>&1 || { echo "Docker is not running." >&2; exit 1; }

docker build -t "$NAME" "$ROOT"
# Replace any previous container, so running this again restarts the app.
docker rm -f "$NAME" >/dev/null

RUN_ARGS=(-d --name "$NAME" -p "$PORT:3000")
[[ -f "$ROOT/.env" ]] && RUN_ARGS+=(--env-file "$ROOT/.env")
docker run "${RUN_ARGS[@]}" "$NAME" >/dev/null

printf "Starting"
for _ in $(seq 1 30); do
  if curl -sf -o /dev/null "http://localhost:$PORT/api/health"; then
    echo
    echo "Prelegal is running at http://localhost:$PORT"
    echo "Logs: docker logs -f $NAME   Stop: scripts/stop.sh"
    exit 0
  fi
  printf "."
  sleep 1
done
echo
echo "Prelegal did not respond within 30s. Last log lines:" >&2
docker logs --tail 20 "$NAME" >&2
exit 1
