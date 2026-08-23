# `src/config/`

Static configuration and validated environment. The **deepest leaf**: it imports
nothing internal at all. `lib/` imports `config/`, never the reverse — allowing
both directions is how you get a cycle. Lint-enforced.

| File | Contents | Importable from |
|---|---|---|
| `env.ts` | Server env, zod-validated. **`server-only`.** | Server code only |
| `public-env.ts` | `NEXT_PUBLIC_*` only, zod-validated | Anywhere |
| `cache.ts` | `cacheLife` profile names, mirroring `next.config.ts` | Anywhere |
| `site.ts` | Site name, description, market time zone | Anywhere |

## Rules

- **No secret ever carries a `NEXT_PUBLIC_` prefix.** Those values are inlined
  into the client bundle at build time and are public forever once shipped.
- Adding a variable means updating three places: `.env.example`, the zod schema
  in `env.ts` or `public-env.ts`, and your local `.env.local`.
- Vendor credentials are currently **optional** in the schema so `next build`
  works without secrets. `requireDxFeedEnv()` / `requireCboeEnv()` turn a
  missing value into a loud, specific error at the point of use rather than an
  `undefined` silently interpolated into an auth header.
- Adding a `cacheLife` profile means adding it in **both** `next.config.ts` and
  `cache.ts` — Next reads the config; `cache.ts` only makes the name typo-proof.
- `cache.ts` supplies profile *names*. The `cacheLife()` call itself always
  stays at the cached call site — never wrapped in a helper, so the lifetime is
  readable where the caching happens.
