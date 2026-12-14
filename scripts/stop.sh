#!/usr/bin/env bash
# Stop and remove the Prelegal container started by scripts/start.sh.
set -euo pipefail

NAME=prelegal
if [[ -z "$(docker ps -aq --filter "name=^$NAME$")" ]]; then
  echo "Not running."
  exit 0
fi
docker rm -f "$NAME" >/dev/null
echo "Stopped Prelegal."
