## Proxy Cache Service

Minimal reverse proxy with in-memory caching (Express + NodeCache).

### Requirements

- Node >= 18, pnpm >= 8

### Quick start

1. Copy `.env.example` to `.env` and set your values (do not commit secrets).
2. Install dependencies: `pnpm install`
3. Run in dev (reload): `pnpm dev` — or run normally: `pnpm start`

### Environment

- `API_BASE_URL` (required): upstream origin to proxy (e.g., `http://localhost:4000`)
- `PORT`: local server port (default `3000`)
- `LOG_LEVEL`: `fatal|error|warn|info|debug|trace` (defaults: `debug` in dev, `info` in prod)
- `PROXY_HEADER_*`: each becomes an outbound header; suffix `_` → `-`
  - Example mappings:
    - `PROXY_HEADER_X_API_KEY=example` → `X-API-KEY: example`
    - `PROXY_HEADER_X_REQUESTED_WITH=proxy` → `X-REQUESTED-WITH: proxy`

### Behavior

- Caches only GET requests with JSON responses
- Default TTL: 5 minutes; max 1000 keys
- Add `?refresh` to bypass and refresh the cache
- Response headers: `X-Cache-Key`, `X-Cache-Status` (`HIT|MISS|STORE`)
- Upstream timeout: 10s
- Health check: `GET /health`

### Usage

```sh
# Regular request (may be cached)
curl http://localhost:3000/api/users

# Force refresh and re-store
curl http://localhost:3000/api/users?refresh
```

Inject custom headers via env:

```sh
export PROXY_HEADER_X_API_KEY=example
pnpm start
```

### Docker

- Build image: `docker build -t proxy-cache-service .`
- Compose (includes optional demo backend):

```sh
docker compose --profile demo up --build
```

Configure env via `.env` or inline variables. Exposes `3000` by default.

With Docker Compose, you must explicitly list any custom header variables under the `proxy.environment` section; Compose only passes variables that are referenced. Add each `PROXY_HEADER_*` you need, for example:

```yaml
services:
  proxy:
    build: .
    image: proxy-cache-service:latest
    environment:
      PORT: ${PORT:-3000}
      API_BASE_URL: ${API_BASE_URL:-http://backend:80}
      LOG_LEVEL: ${LOG_LEVEL:-info}
      # Custom header variables (add each one you need)
      PROXY_HEADER_X_API_KEY: ${PROXY_HEADER_X_API_KEY}
      PROXY_HEADER_X_REQUESTED_WITH: ${PROXY_HEADER_X_REQUESTED_WITH}
```

Values can be provided via your shell or a `.env` file, but they must still be referenced in `docker-compose.yml` to be injected into the container.

### Formatting

Prettier:

```sh
pnpm format
pnpm format:check
```

### License

MIT
