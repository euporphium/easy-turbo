## Proxy Cache Service

A minimal proxy + cache layer built with Express and NodeCache.

### Quick start

1. Copy `.env.example` to `.env` and set your values (do not commit secrets).
2. Install dependencies:

```sh
pnpm install
```

3. Run in dev mode (with reload):

```sh
pnpm dev
```

4. Or run normally:

```sh
pnpm start
```

### Environment

- `PORT`: local server port (default `3000`)
- `API_BASE_URL`: target origin to proxy to (e.g. `http://localhost:4000`)
- Any number of `PROXY_HEADER_*` variables become outbound headers. The suffix
  is turned into the header name with `_` converted to `-`.

Examples:

```
PROXY_HEADER_X_API_KEY=example -> X-API-KEY: example
PROXY_HEADER_X_REQUESTED_WITH=proxy -> X-REQUESTED-WITH: proxy
```

### Formatting

Use Prettier:

```sh
pnpm format
pnpm format:check
```
