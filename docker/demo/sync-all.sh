#!/usr/bin/env bash
# Apply schema/seed for every recipe CMS using the **host** CLI + local premium.
# Runtime Next apps are bind-mounted from docker/demo/dist/<id>/runtime;
# continue uses docker/demo/dist/<id>/site (no license key on the server).
#
#   pnpm demos:pack && pnpm demos:push
#   # or on the server after dist is present:
#   cd <app-root>/deploy && ../docker/demo/sync-all.sh
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
COMPOSE_DIR="${COMPOSE_DIR:-$ROOT/deploy}"
DIST="${DKIT_DEMO_DIST:-$ROOT/docker/demo/dist}"
TOKEN="${DKIT_DEMO_TOKEN:?set DKIT_DEMO_TOKEN}"
ADMIN_EMAIL="${DKIT_DEMO_ADMIN_EMAIL:-admin@example.com}"
ADMIN_PASSWORD="${DKIT_DEMO_ADMIN_PASSWORD:-dkit-admin}"
CLI="${ROOT}/packages/cli/dist/bin.js"

RECIPES=(blog artist business restaurant influencer)

# Host ports published by compose.demos.yaml (CMS)
cms_port() {
  case "$1" in
    blog) echo "${DKIT_DEMO_BLOG_CMS_PORT:-3091}" ;;
    artist) echo "${DKIT_DEMO_ARTIST_CMS_PORT:-3093}" ;;
    business) echo "${DKIT_DEMO_BUSINESS_CMS_PORT:-3095}" ;;
    restaurant) echo "${DKIT_DEMO_RESTAURANT_CMS_PORT:-3097}" ;;
    influencer) echo "${DKIT_DEMO_INFLUENCER_CMS_PORT:-3099}" ;;
    *) return 1 ;;
  esac
}

if [[ ! -f "$CLI" ]]; then
  echo "CLI missing at $CLI — build with: pnpm --filter @kurbo/dkit build" >&2
  exit 1
fi

wait_cms() {
  local url="$1"
  local i
  for i in $(seq 1 90); do
    if curl -sf "$url/server/health" >/dev/null 2>&1; then
      return 0
    fi
    # login probe for older Directus
    if curl -sf -o /dev/null -w '' "$url/server/info" >/dev/null 2>&1; then
      return 0
    fi
    sleep 2
  done
  echo "CMS not ready: $url" >&2
  return 1
}

stamp_token() {
  local url="$1"
  local login access user_id
  login="$(curl -sf -X POST "$url/auth/login" \
    -H 'Content-Type: application/json' \
    -d "{\"email\":\"$ADMIN_EMAIL\",\"password\":\"$ADMIN_PASSWORD\"}")"
  access="$(node -e "const j=JSON.parse(process.argv[1]); if(!j?.data?.access_token) process.exit(2); process.stdout.write(j.data.access_token)" "$login")"
  user_id="$(curl -sf "$url/users/me" -H "Authorization: Bearer $access" \
    | node -e "let s='';process.stdin.on('data',d=>s+=d);process.stdin.on('end',()=>{const j=JSON.parse(s); if(!j?.data?.id) process.exit(2); process.stdout.write(j.data.id)})")"
  curl -sf -X PATCH "$url/users/$user_id" \
    -H "Authorization: Bearer $access" \
    -H 'Content-Type: application/json' \
    -d "{\"token\":\"$TOKEN\"}" >/dev/null
}

cd "$COMPOSE_DIR"

for id in "${RECIPES[@]}"; do
  echo "=== sync $id ==="
  site="$DIST/$id/site"
  runtime="$DIST/$id/runtime"
  if [[ ! -f "$site/dkit.json" ]]; then
    echo "Missing $site/dkit.json — run pnpm demos:pack (and demos:push) first" >&2
    exit 1
  fi
  if [[ ! -f "$runtime/server.js" ]]; then
    echo "Missing $runtime/server.js — run pnpm demos:pack first" >&2
    exit 1
  fi

  port="$(cms_port "$id")"
  url="http://127.0.0.1:${port}"
  wait_cms "$url"
  stamp_token "$url"

  (
    cd "$site"
    DKIT_ALLOW_LOCAL_PREMIUM=1 \
    DKIT_MONOREPO_ROOT="$ROOT" \
    DIRECTUS_URL="$url" \
    DIRECTUS_TOKEN="$TOKEN" \
    node "$CLI" create --continue --yes --url "$url" --token "$TOKEN" --seed
  )
done

echo "=== all demos synced ==="
