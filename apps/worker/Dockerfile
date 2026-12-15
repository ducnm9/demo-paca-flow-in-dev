# Paca Flow Demo worker image. Build context = repo root (see docker-compose.yml).
# Build OFF-BOX (CI) — not on the 4 GB VPS (infrastructure.md §2).

FROM node:22-alpine AS base
RUN corepack enable
WORKDIR /app

COPY pnpm-workspace.yaml package.json pnpm-lock.yaml* ./
COPY packages/contracts/package.json packages/contracts/
COPY packages/crypto/package.json packages/crypto/
COPY packages/database/package.json packages/database/
COPY apps/worker/package.json apps/worker/
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/

RUN pnpm install --frozen-lockfile=false

COPY . .
RUN pnpm --filter @paca-flow-demo/database generate \
  && pnpm --filter @paca-flow-demo/contracts build \
  && pnpm --filter @paca-flow-demo/crypto build \
  && pnpm --filter @paca-flow-demo/database build \
  && pnpm --filter @paca-flow-demo/worker build

ENV NODE_ENV=production
CMD ["node", "apps/worker/dist/index.js"]
