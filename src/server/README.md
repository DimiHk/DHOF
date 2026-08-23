# `src/server/` — server infrastructure

Cross-cutting server capability. **Not** feature logic — a feature's own data
access lives in `features/<name>/server/` and calls into here.

```
server/
├── http/           fetch-json.ts — the single outbound path for vendor calls
├── api/            response.ts — the single place an error becomes an HTTP response
├── cache/          tags.ts (typed tag factory), profiles.ts (session-aware TTLs)
├── integrations/   One folder per vendor: cboe/, dxfeed/            [Step 4]
├── observability/  logger.ts — server logging                       [when needed]
└── auth/           session + verifySession DAL                      [when auth lands]
```

## Rules

- **Every module starts with `import "server-only"`.** Reaching one of these
  from a Client Component must be a build error, not a code-review catch.
- **Never imports from `features/`.** Infrastructure does not know about
  features. The dependency runs the other way.
- **Only this layer and `config/env.ts` read `process.env`.** Credentials have
  exactly one home.
- **All outbound vendor HTTP goes through `http/fetch-json.ts`** — that is what
  guarantees a timeout, bounded retries, and errors that do not leak the vendor,
  the URL, or the credential.
- **All error responses go through `api/response.ts`.** A handler that builds
  its own error response will eventually echo a vendor body to a client.

## `integrations/` — one folder per vendor

Everything vendor-shaped lives under `integrations/<vendor>/`: the client, its
request/response zod schemas, its auth, its quirks. Nothing vendor-shaped leaves.

- **Vendor types are prefixed** — `CboeChainResponse`, `DxTokenResponse`. Ours
  are bare. A `Cboe*` type outside this folder is visibly wrong on sight, which
  is the whole point of the naming rule.
- **Normalize on the way out.** These modules return our types, so swapping a
  vendor touches one folder rather than every feature.
- A vendor being unreachable is an expected failure, not a fault — it comes back
  as `UpstreamError` from `http/fetch-json.ts`, wrapped in a `Result`.

## `observability/`

Logging is I/O, so it cannot live in `lib/`. `logger.ts` here is `server-only`
and is where structured server logging goes.

The error sinks are file conventions and live at the repo root, not here:
`instrumentation.ts` exports `onRequestError` (the server sink — note `error` is
typed `unknown` and may not be the original instance, so narrow it and lean on
`digest`), and `instrumentation-client.ts` is the client equivalent.

## Data access layer contract (for `features/*/server/`)

1. Runs only on the server.
2. Performs the authorization check itself — a page-level or proxy-level check
   is **not** a security boundary. Server Actions and Route Handlers are both
   reachable by direct POST regardless of what the UI renders.
3. **Owns the DTO.** Returns our minimal shape, never a raw vendor payload. This
   is also the serialization boundary: what an RSC hands to a Client Component
   must be plain data, so convert here rather than in the component.
4. Takes IDs, not objects. A well-formed object from a client can still
   reference something the caller may not access.
5. Returns `Result<T, AppError>` for expected failures. Throw only for faults no
   caller can act on.
