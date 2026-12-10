#!/usr/bin/env bash
# Apply schema/seed for recipe CMS using host CLI + local premium.
#
#   DKIT_DEMO_SYNC_IDS="blog artist"  — optional subset (default: all packed)
#   pnpm demos:seed / demos:push (when fingerprint changes)
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
COMPOSE_DIR="${COMPOSE_DIR:-$ROOT/deploy}"
DIST="${DKIT_DEMO_DIST:-$ROOT/docker/demo/dist}"
TOKEN="${DKIT_DEMO_TOKEN:?set DKIT_DEMO_TOKEN}"
ADMIN_EMAIL="${DKIT_DEMO_ADMIN_EMAIL:-admin@example.com}"
ADMIN_PASSWORD="${DKIT_DEMO_ADMIN_PASSWORD:-dkit-admin}"
CLI="${ROOT}/packages/cli/dist/bin.js"

DEFAULT_RECIPES=(blog artist business restaurant influencer)
if [[ -n "${DKIT_DEMO_SYNC_IDS:-}" ]]; then
  # shellcheck disable=SC2206
  RECIPES=(${DKIT_DEMO_SYNC_IDS})
else
  RECIPES=("${DEFAULT_RECIPES[@]}")
fi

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
    echo "skip $id (missing site — pnpm demos:pack --only $id)"
    continue
  fi

  port="$(cms_port "$id")"
  url="http://127.0.0.1:${port}"
  wait_cms "$url"
  stamp_token "$url"

  (
    cd "$site"
    DKIT_ALLOW_LOCAL_PREMIUM=1 \
    DKIT_MONOREPO_ROOT="$ROOT" \
    DKIT_TELEMETRY=0 \
    DIRECTUS_URL="$url" \
    DIRECTUS_TOKEN="$TOKEN" \
    node "$CLI" --no-telemetry create --continue --yes --url "$url" --token "$TOKEN" --seed
  )

  if [[ -f "$DIST/$id/sync.fingerprint" ]]; then
    cp "$DIST/$id/sync.fingerprint" "$DIST/$id/.synced-fingerprint"
    echo "[sync] $id marked synced"
  fi
done

echo "=== demos synced ==="
