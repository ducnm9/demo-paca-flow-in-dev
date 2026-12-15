# Paca Flow Demo web image (Next.js). Build context = repo root (see docker-compose.yml).
# NEXT_PUBLIC_API_URL is inlined into the client bundle at BUILD time, so pass it
# as a build arg (docker-compose.yml reads it from .env).

FROM node:22-alpine
RUN corepack enable
WORKDIR /app

# The web app has no workspace deps; install only it (manifests keep the
# workspace resolvable, pnpm-workspace.yaml carries the allowBuilds policy).
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml* ./
COPY apps/web/package.json apps/web/
RUN pnpm install --filter @paca-flow-demo/web --frozen-lockfile=false

COPY apps/web apps/web

ARG NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_API_URL=${NEXT_PUBLIC_API_URL}
ENV NEXT_TELEMETRY_DISABLED=1
RUN pnpm --filter @paca-flow-demo/web build

ENV NODE_ENV=production
EXPOSE 3000
CMD ["pnpm", "--filter", "@paca-flow-demo/web", "start"]
