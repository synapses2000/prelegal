#!/usr/bin/env bash
# Start the Prelegal frontend (Mutual NDA creator) in the background.
#
# Usage: scripts/start.sh [--prod] [--port N]
#   --prod    build and serve the production version (default: dev server)
#   --port N  port to listen on (default: 3000, or $PORT)
#
# Stop it with scripts/stop.sh. Logs go to .run/frontend.log.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
FRONTEND="$ROOT/frontend"
RUN_DIR="$ROOT/.run"
PID_FILE="$RUN_DIR/frontend.pid"
LOG_FILE="$RUN_DIR/frontend.log"

MODE=dev
PORT="${PORT:-3000}"
while [[ $# -gt 0 ]]; do
  case "$1" in
    --prod) MODE=prod; shift ;;
    --port) PORT="${2:?--port needs a number}"; shift 2 ;;
    -h|--help) sed -n '2,8p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "Unknown option: $1 (try --help)" >&2; exit 1 ;;
  esac
done

if [[ -f "$PID_FILE" ]] && kill -0 "$(cat "$PID_FILE")" 2>/dev/null; then
  echo "Already running (PID $(cat "$PID_FILE")). Run scripts/stop.sh first."
  exit 1
fi

if lsof -nP -iTCP:"$PORT" -sTCP:LISTEN >/dev/null 2>&1; then
  echo "Port $PORT is already in use. Free it or pass --port N." >&2
  exit 1
fi

# Use the Node line in frontend/.nvmrc via nvm, if nvm is installed.
export NVM_DIR="${NVM_DIR:-$HOME/.nvm}"
if [[ -s "$NVM_DIR/nvm.sh" ]]; then
  # shellcheck disable=SC1091
  source "$NVM_DIR/nvm.sh"
  NODE_LINE="$(cat "$FRONTEND/.nvmrc")"
  nvm use --silent "$NODE_LINE" >/dev/null || {
    echo "Node $NODE_LINE is not installed. Run: nvm install $NODE_LINE" >&2
    exit 1
  }
fi
# Next.js 16 and the jsdom test environment need Node 24.15+ (or 26+).
if ! node -e 'const [a, b] = process.versions.node.split(".").map(Number);
  process.exit(a >= 26 || (a === 24 && b >= 15) ? 0 : 1)'; then
  echo "Node $(node -v) is not supported; need 24.15+ in the 24 line, or 26+." >&2
  exit 1
fi

cd "$FRONTEND"
if [[ ! -d node_modules ]]; then
  echo "Installing dependencies..."
  npm install --no-fund --no-audit
fi

mkdir -p "$RUN_DIR"
if [[ "$MODE" == prod ]]; then
  echo "Building..."
  npx next build >"$LOG_FILE" 2>&1 || { echo "Build failed; see $LOG_FILE" >&2; exit 1; }
  CMD=(npx next start -p "$PORT")
else
  : >"$LOG_FILE"
  CMD=(npx next dev -p "$PORT")
fi

nohup "${CMD[@]}" >>"$LOG_FILE" 2>&1 &
echo $! >"$PID_FILE"

printf "Starting %s server" "$MODE"
for _ in $(seq 1 60); do
  if curl -sf -o /dev/null "http://localhost:$PORT"; then
    echo
    echo "Prelegal is running at http://localhost:$PORT (PID $(cat "$PID_FILE"))."
    echo "Logs: $LOG_FILE   Stop: scripts/stop.sh"
    exit 0
  fi
  if ! kill -0 "$(cat "$PID_FILE")" 2>/dev/null; then
    echo
    echo "The server exited during startup. Last log lines:" >&2
    tail -20 "$LOG_FILE" >&2
    rm -f "$PID_FILE"
    exit 1
  fi
  printf "."
  sleep 1
done
echo
echo "Server did not respond within 60s; it may still be starting. Check $LOG_FILE" >&2
exit 1
