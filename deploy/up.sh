#!/usr/bin/env bash
# Pull latest GHCR image(s) and recreate.
#   cd <app-root>/deploy && ./up.sh
# Demos too:
#   DEPLOY_DEMOS=1 ./up.sh
set -euo pipefail
cd "$(dirname "$0")"
docker compose pull
if [[ "${DEPLOY_DEMOS:-0}" == "1" ]]; then
  docker compose --profile demos up -d --force-recreate --remove-orphans
else
  docker compose up -d --force-recreate --no-deps www
fi
docker compose ps
curl -sf "http://127.0.0.1:${DKIT_WWW_PORT:-3082}/api/health" && echo || true
