#!/usr/bin/env bash
# Run the frontend's Playwright end-to-end tests inside Microsoft's Playwright
# Docker image: the same Linux environment as CI, with all three browsers.
# Use this where Playwright cannot install browsers locally (e.g. macOS 13).
#
# Usage: scripts/e2e-docker.sh [playwright test args...]
#   e.g. scripts/e2e-docker.sh --project=chromium
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
# Keep the image in step with the installed @playwright/test version.
VERSION="$(node -p "require('$ROOT/frontend/node_modules/@playwright/test/package.json').version" 2>/dev/null \
  || node -p "require('$ROOT/frontend/package.json').devDependencies['@playwright/test'].replace(/^[^0-9]*/, '')")"
IMAGE="mcr.microsoft.com/playwright:v$VERSION-noble"

docker info >/dev/null 2>&1 || { echo "Docker is not running." >&2; exit 1; }

# node_modules and .next live in named volumes so the container's Linux
# builds never mix with the host's macOS ones.
exec docker run --rm --init --ipc=host \
  -v "$ROOT:/work" \
  -v prelegal-e2e-node-modules:/work/frontend/node_modules \
  -v prelegal-e2e-next:/work/frontend/.next \
  -w /work/frontend \
  -e CI="${CI:-}" \
  "$IMAGE" \
  bash -c 'npm ci --no-fund --no-audit --loglevel=error && npx playwright test "$@"' _ "$@"
