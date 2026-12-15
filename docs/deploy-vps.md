# Deploy to a VPS (Docker Compose)

How to run the stack on one Linux server. Background and sizing: [infrastructure.md](infrastructure.md),
[ADR-0006](adr/0006-single-vps-deployment.md). Replace `app.example.com` with your domain.

## 1. Two ways to front the app

| Situation                                        | Use                                                                 |
| ------------------------------------------------ | ------------------------------------------------------------------- |
| The server runs only this app                    | The bundled `caddy` service (ports 80/443, automatic HTTPS)         |
| The server already has a reverse proxy on 80/443 | Skip `caddy`; connect your proxy to the `paca-flow-demo-edge` network |

```
Internet ─443─▶ Caddy ─┬─ /api/*  ─▶ paca-flow-demo-api:4000  (NestJS)
                       └─ else    ─▶ paca-flow-demo-web:3000  (Next.js)
internal network: api, worker, web, postgres, redis (postgres/redis bind to 127.0.0.1 only)
```

## 2. Prerequisites

- A DNS **A** record for `app.example.com` pointing at the server (Caddy needs it for TLS).
- Docker + the Compose plugin, and **2-4 GB swap** on a 4 GB server.
- The repository cloned on the server. Run every `docker compose` command from its root.

## 3. Configure

```bash
cp .env.example .env
chmod 600 .env
```

Edit `.env` on the server. Values that differ from local development:

```bash
NODE_ENV=production
APP_DOMAIN=app.example.com
APP_BASE_URL=https://app.example.com
NEXT_PUBLIC_API_URL=https://app.example.com/api/v1
# Inside compose the database host is "postgres", not localhost.
DATABASE_URL=postgresql://pacaflowdemo:<POSTGRES_PASSWORD>@postgres:5432/pacaflowdemo?schema=public
```

Generate secrets (hex and base64 output is safe in URLs and in `.env`):

```bash
openssl rand -hex 32       # AUTH_SECRET (32+ chars required in production)
openssl rand -hex 24       # POSTGRES_PASSWORD (also put it in DATABASE_URL)
openssl rand -base64 32    # TOKEN_ENCRYPTION_KEY (must decode to exactly 32 bytes)
```

Notes:

- `POSTGRES_PASSWORD` only takes effect the **first** time the `pgdata` volume is created.
- Storage: `STORAGE_PROVIDER=r2` needs the `S3_*` variables and a CORS rule on the bucket that
  allows `PUT` from `APP_BASE_URL`. `STORAGE_PROVIDER=local` keeps files in the `uploads` volume
  and serves them through signed, expiring links on the API. Switching later does not break
  existing files; each file is read from where it was stored.

## 4. First start

Build images in CI and pull them on the server when you can. Building on the server works but a
Next.js build can run a 4 GB machine out of memory; stop other services or add swap first.

```bash
# Bundled Caddy:
docker compose --profile app up -d --build

# Existing reverse proxy instead (do not start our caddy):
docker compose --profile app up -d --build postgres redis api worker web

# Create the tables:
docker compose run --rm api pnpm --filter @paca-flow-demo/database migrate:deploy
```

### Existing reverse proxy (Caddy example)

```bash
docker network connect paca-flow-demo-edge <proxy-container>
```

```
app.example.com {
    encode zstd gzip
    handle /api/* {
        reverse_proxy paca-flow-demo-api:4000
    }
    handle {
        reverse_proxy paca-flow-demo-web:3000
    }
}
```

`docker network connect` is lost when the proxy container is **recreated**. To make it
permanent, declare the network in the proxy's own compose file:

```yaml
services:
  caddy:
    networks: [default, paca-flow-demo-edge]
networks:
  paca-flow-demo-edge:
    external: true
```

## 5. Check

```bash
docker compose ps                               # api, worker, web, postgres, redis: Up
docker compose logs --tail=50 api worker web
curl -I https://app.example.com/login           # HTTP/2 200
curl https://app.example.com/api/v1/health
```

## 6. Update

```bash
git pull
docker compose --profile app up -d --build api worker web
docker compose run --rm api pnpm --filter @paca-flow-demo/database migrate:deploy
```

After changing only `.env`, recreate the containers (they read it at creation):
`docker compose up -d --force-recreate api worker web`. After changing `NEXT_PUBLIC_API_URL`,
rebuild `web` as well; the value is baked into the bundle.

Take a database backup before any migration that changes or removes data.

## 7. Everyday commands

```bash
docker compose logs -f api                          # follow logs
docker compose restart worker                       # restart one service
docker compose exec postgres psql -U pacaflowdemo -d pacaflowdemo
docker stats --no-stream                            # memory/CPU per container
docker compose down                                 # stop, keep data
```

> Never run `docker compose down -v` or `docker volume rm paca-flow-demo_pgdata` on a server with
> real data: it deletes the database.

## 8. Troubleshooting

| Symptom                                          | Cause                                             | Fix                                                                  |
| ------------------------------------------------ | ------------------------------------------------- | -------------------------------------------------------------------- |
| `The "xyz" variable is not set`                  | A value in `.env` contains `$`                    | Write `$$`, or use a hex secret                                      |
| `P1001 ... at localhost:5432`                    | `DATABASE_URL` still points at `localhost`        | Use host `postgres` inside compose                                   |
| `P1001` with a strange host                      | Special characters in the password broke the URL  | URL-encode it, or use a hex password                                 |
| `password authentication failed`                 | Password differs from when the volume was created | Use the original password, or recreate the volume if the DB is empty |
| Ports 80/443 already in use                      | Another proxy runs on the server                  | Use the "existing reverse proxy" path in §4                          |
| The browser calls `localhost:4000`               | Web was built without `NEXT_PUBLIC_API_URL`       | Set it, rebuild `web`                                                |
| `TOKEN_ENCRYPTION_KEY must be 32 bytes (base64)` | Key generated as hex                              | `openssl rand -base64 32`, then recreate `api` and `worker`          |
| Proxy `502` / `no such host paca-flow-demo-api`    | Proxy is not on `paca-flow-demo-edge`               | `docker network connect paca-flow-demo-edge <proxy>`                   |
| `ERR_PNPM_IGNORED_BUILDS` during build           | A dependency's install script is not allowed      | Add it to `allowBuilds` in `pnpm-workspace.yaml` deliberately        |
