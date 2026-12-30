# Next.js docs + premium registry API (build from monorepo root)
#   docker compose -f docker/www/compose.yaml up --build
FROM node:22-alpine AS build
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@9.15.0 --activate

COPY package.json pnpm-workspace.yaml pnpm-lock.yaml .npmrc ./
COPY tsconfig.base.json ./
COPY packages ./packages
COPY apps/www ./apps/www
COPY docker/demo/recipes.json ./docker/demo/recipes.json
# Gitignored pack output; preview-sync-recipes copies these sites into the www previewer.
COPY docker/demo/dist ./docker/demo/dist

RUN pnpm install --frozen-lockfile
# Premium tarballs for /api/registry/v1/items/* (requires submodule present in packages/)
RUN test -f packages/registry-premium/package.json \
  && pnpm --dir packages/registry-premium pack:items \
  || (echo "WARN: packages/registry-premium missing — premium downloads will 500 until pack:items" && mkdir -p packages/registry-premium/dist)
# Workspace packages export gitignored dist; www imports @dkit/install and @dkit/provision.
RUN pnpm --filter @dkit/shared build \
  && pnpm --filter @dkit/schema build \
  && pnpm --filter @dkit/provision build \
  && pnpm --filter @dkit/install build
RUN pnpm --filter @dkit/www build

FROM node:22-alpine
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@9.15.0 --activate
ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

COPY --from=build /app /app
# Persist issued license keys across restarts
VOLUME ["/app/apps/www/data"]

EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s --start-period=15s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/health >/dev/null || exit 1

CMD ["pnpm", "--filter", "@dkit/www", "start"]
