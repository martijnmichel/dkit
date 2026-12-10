#!/usr/bin/env bash
# Pull latest GHCR image(s) and recreate.
#   ./up.sh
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
docker compose exec -T www wget -qO- http://127.0.0.1:3000/api/health && echo || true
