# dkit CLI telemetry (build from monorepo root)
#   docker build -f apps/telemetry/Dockerfile -t dkit-telemetry .
FROM node:22-alpine AS build
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@9.15.0 --activate

COPY package.json pnpm-workspace.yaml pnpm-lock.yaml .npmrc ./
COPY tsconfig.base.json ./
COPY apps/telemetry ./apps/telemetry

RUN pnpm install --frozen-lockfile --filter @dkit/telemetry...
RUN pnpm --filter @dkit/telemetry exec prisma generate
RUN pnpm --filter @dkit/telemetry build

FROM node:22-alpine
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@9.15.0 --activate
ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

COPY --from=build /app /app

EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/health >/dev/null || exit 1

CMD ["sh", "-c", "pnpm --filter @dkit/telemetry exec prisma migrate deploy && pnpm --filter @dkit/telemetry start"]
