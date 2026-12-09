# Build a recipe demo Next app from the monorepo registry.
#   docker build -f docker/demo/Dockerfile --build-arg RECIPE=blog -t ghcr.io/…/dkit-demo:blog .
FROM node:22-alpine AS build
WORKDIR /app
ARG RECIPE=blog
ENV RECIPE=$RECIPE
ENV CI=1
ENV DKIT_ALLOW_LOCAL_PREMIUM=1
LABEL org.opencontainers.image.source="https://github.com/martijnmichel/dkit"

RUN corepack enable && corepack prepare pnpm@9.15.0 --activate

COPY package.json pnpm-workspace.yaml pnpm-lock.yaml .npmrc ./
COPY tsconfig.base.json ./
COPY scripts ./scripts
COPY packages ./packages
COPY bin ./bin

# Skip root prepare (git hooks); build workspace packages the CLI needs.
RUN pnpm install --frozen-lockfile --ignore-scripts
RUN pnpm --filter @dkit/shared build \
  && pnpm --filter @dkit/schema build \
  && pnpm --filter @kurbo/dkit build

# Frontend-only recipe scaffold (schema applied later by sync against SQLite CMS).
# --yes keeps multilocales off for every demo.
RUN node ./packages/cli/dist/bin.js create "$RECIPE" site --yes --force \
  && test -f /app/site/package.json

WORKDIR /app/site
ENV NEXT_TELEMETRY_DISABLED=1
ENV DIRECTUS_URL=http://127.0.0.1:8055
ENV NEXT_PUBLIC_DIRECTUS_URL=http://127.0.0.1:8055
# Seed runs after the image is up — never bake empty CMS responses into static pages.
RUN node -e "const fs=require('fs');const p='app/layout.tsx';let s=fs.readFileSync(p,'utf8');if(!s.includes('force-dynamic')){fs.writeFileSync(p,\"export const dynamic = 'force-dynamic';\\n\"+s);} "
RUN pnpm install && pnpm exec next build

FROM node:22-alpine
WORKDIR /app/site
ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
ENV NEXT_TELEMETRY_DISABLED=1
ENV DKIT_ALLOW_LOCAL_PREMIUM=1

RUN corepack enable && corepack prepare pnpm@9.15.0 --activate
COPY --from=build /app/site /app/site
COPY --from=build /app/packages /app/packages
COPY --from=build /app/node_modules /app/node_modules
COPY --from=build /app/package.json /app/pnpm-workspace.yaml /app/pnpm-lock.yaml /app/.npmrc /app/
COPY --from=build /app/bin /app/bin
COPY docker/demo/sync.mjs /app/demo-sync.mjs

EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=25s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/ >/dev/null || exit 1

CMD ["pnpm", "exec", "next", "start", "-H", "0.0.0.0", "-p", "3000"]
