#!/usr/bin/env bash
# Pull latest GHCR image and recreate www.
#   cd /opt/apps/dkit/deploy && ./up.sh
set -euo pipefail
cd "$(dirname "$0")"
docker compose pull
docker compose up -d --force-recreate --remove-orphans
docker compose ps
curl -sf "http://127.0.0.1:${DKIT_WWW_PORT:-3082}/api/health" && echo || true
