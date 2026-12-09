#!/usr/bin/env bash
# Apply schema/seed for every recipe CMS (run from deploy/ or repo root with compose).
#   cd <app-root>/deploy && ./../docker/demo/sync-all.sh
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
COMPOSE_DIR="${COMPOSE_DIR:-$ROOT/deploy}"
TOKEN="${DKIT_DEMO_TOKEN:?set DKIT_DEMO_TOKEN}"
ADMIN_EMAIL="${DKIT_DEMO_ADMIN_EMAIL:-admin@example.com}"
ADMIN_PASSWORD="${DKIT_DEMO_ADMIN_PASSWORD:-dkit-admin}"

RECIPES=(blog artist business restaurant influencer)

cd "$COMPOSE_DIR"

for id in "${RECIPES[@]}"; do
  echo "=== sync $id ==="
  docker compose --profile demos run --rm --no-deps \
    -e DIRECTUS_URL="http://demo-${id}-cms:8055" \
    -e DIRECTUS_TOKEN="$TOKEN" \
    -e DIRECTUS_ADMIN_EMAIL="$ADMIN_EMAIL" \
    -e DIRECTUS_ADMIN_PASSWORD="$ADMIN_PASSWORD" \
    -e DKIT_SITE_ROOT=/app/site \
    -e DKIT_MONOREPO_ROOT=/app \
    -e DKIT_ALLOW_LOCAL_PREMIUM=1 \
    "demo-${id}" \
    node /app/demo-sync.mjs
done

echo "=== all demos synced ==="
