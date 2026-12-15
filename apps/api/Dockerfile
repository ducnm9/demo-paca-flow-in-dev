# Paca Flow Demo API image. Build context = repo root (see docker-compose.yml).
# Single-stage for simplicity; optimize to multi-stage later.
# Build OFF-BOX (CI) — do not build on the 4 GB VPS (infrastructure.md §2).

FROM node:22-alpine AS base
RUN corepack enable
WORKDIR /app

# Install deps against the full workspace (needed: workspace packages).
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml* ./
COPY packages/contracts/package.json packages/contracts/
COPY packages/crypto/package.json packages/crypto/
COPY packages/database/package.json packages/database/
COPY apps/api/package.json apps/api/
# The remaining workspace package manifests (kept so the workspace resolves).
COPY apps/web/package.json apps/web/
COPY apps/worker/package.json apps/worker/

RUN pnpm install --frozen-lockfile=false

# Copy sources and build the api + its workspace deps.
COPY . .
RUN pnpm --filter @paca-flow-demo/database generate \
  && pnpm --filter @paca-flow-demo/contracts build \
  && pnpm --filter @paca-flow-demo/crypto build \
  && pnpm --filter @paca-flow-demo/database build \
  && pnpm --filter @paca-flow-demo/api build

ENV NODE_ENV=production
EXPOSE 4000
CMD ["node", "apps/api/dist/main.js"]
