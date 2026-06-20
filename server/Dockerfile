# syntax=docker/dockerfile:1

# ---------------------------------------------------------------------------
# Builder stage: install all deps (incl. dev) and compile TypeScript
# ---------------------------------------------------------------------------
FROM node:24-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json* ./
COPY shared/package.json shared/package.json
COPY server/package.json server/package.json
COPY agent/package.json agent/package.json

RUN npm ci

COPY shared shared
COPY server server

RUN npm run build --workspace=shared && npm run build --workspace=server

# ---------------------------------------------------------------------------
# Runtime stage: production deps only, non-root user
# ---------------------------------------------------------------------------
FROM node:24-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production

COPY package.json package-lock.json* ./
COPY shared/package.json shared/package.json
COPY server/package.json server/package.json

RUN npm ci --omit=dev --workspace=server --workspace=shared --include-workspace-root

COPY --from=builder /app/shared/dist shared/dist
COPY --from=builder /app/server/dist server/dist
COPY server/public server/public

USER node

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget --spider -q http://localhost:${PORT:-8080}/healthz || exit 1

CMD ["node", "server/dist/index.js"]
