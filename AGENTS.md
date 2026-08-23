<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# DHOF

A day-trading decision-support platform: real-time options flow and futures,
charts with Greeks-derived levels plotted on them, and a workspace of composable
widgets fed by **dxFeed** streaming data and **CBOE** options data.

Everything below is project law. Where it conflicts with a habit from another
Next.js codebase, this file wins.

`ARCHITECTURE.md` is the same system explained rather than legislated — the
reasoning, the worked import examples, and what is deliberately out of scope.
Read it once; this file is the one to obey. **One fact, one home:** a rule lives
either here, in `ARCHITECTURE.md`, or in a directory's `README.md` — never two.

---

## Non-negotiables

1. **Read `node_modules/next/dist/docs/` before writing Next.js code.** This is
   Next 16.3.1 and several patterns you remember are now wrong (see below).
2. **Never leak a credential to the client.** dxFeed and CBOE secrets live only
   in `src/config/env.ts` (`server-only`). No secret gets a `NEXT_PUBLIC_` prefix.
3. **Never render stale market data as if it were live.** A confidently wrong
   price is worse than no price. Every data surface handles *loading*,
   *no data / market closed*, and *stale connection* explicitly.
4. **Units go in every name.** `ivPercent` (18.5) vs `ivDecimal` (0.185).
   Mixing them produces plausible, wrong Greeks — the most likely bug here.
5. **Tick data never enters React state at tick rate.** Always via the batched
   store in `src/market-data/store/`.

---

## Architecture — three planes

Data is separated by *how it moves*, not by which screen shows it.

| Plane | Lives | Carries | Never |
|---|---|---|---|
| **Hot** — streaming | Browser | Quotes, trades, Greeks, tick candles | Touches the server per update |
| **Cold** — request/response | Server | Chain snapshots, historical flow, layouts | Handles per-tick data |
| **Pure** — computation | Anywhere | Black-Scholes, Greeks, GEX, expected move | Performs I/O |

```
   dxFeed WS ──▶ market-data/transport ──▶ store ──▶ hooks ──▶ widgets
                        (normalize)                    │
   CBOE REST ──▶ server/market-data ──▶ features/*/server ──▶ RSC
                                                       │
                                     lib/quant (pure) ──┘
```

**Normalize at the edge.** Vendor event shapes stop at `transport/` and
`server/market-data/`. Vendor types are prefixed (`DxQuoteEvent`,
`CboeChainResponse`); ours are bare (`Quote`, `Greeks`, `ChainRow`). A `Dx*`
type inside a feature is visibly wrong on sight.

### Structure

```
src/
├── app/            ROUTING ONLY — composes, never calculates
│   └── api/        Thin HTTP adapters
├── market-data/    The hot plane: transport/, store/, hooks/, types.ts
├── features/       Vertical slices — see src/features/README.md
├── widgets/        registry.ts — the composition root
├── server/         Infrastructure: http/, api/, cache/, integrations/,
│                   observability/
├── lib/            The pure plane: quant/, market-hours, errors, result, format
├── config/         env (server-only), public-env, cache, site
├── components/     ui/ (shadcn, CLI-owned) · layout/ · providers/
├── hooks/          Global client hooks
└── types/
```

Vendor code lives in **`server/integrations/<vendor>/`** — `dxfeed/`, `cboe/`.
One folder per vendor holds its client, its types and its auth, which is what
makes "no `Dx*` type outside `integrations/`" a rule you can see being broken.

Logging is I/O, so it is **not** in `lib/`. Server logging lives in
`server/observability/`; `instrumentation.ts` (`onRequestError`) is the server
error sink, and `instrumentation-client.ts` is the client one.

### Dependency direction — one way

```
app/ ──▶ widgets/ ──▶ features/ ──▶ market-data/ ──▶ lib/ + config/
                                ──▶ server/       ──▶ lib/ + config/
```

- `lib/` and `config/` are **leaves** — they import nothing internal.
  `lib/` may import `config/`; `config/` may **not** import `lib/`.
- `market-data/` and `server/` **never** import from `features/`.
- **Features never import each other.** Hoist shared logic to `lib/`,
  `market-data/`, or `server/`. A lateral feature import is always a bug.
- Only `widgets/registry.ts` imports many features — that is its purpose.

**These are lint-enforced**, not review conventions — `eslint.config.mjs`
encodes the graph as `no-restricted-imports` blocks and `npm run lint` fails on
a violation with a message naming the correct alternative. Two things to know
before editing that file: flat config does **not** merge rule *options*, so
every block restates its full pattern set (a later block would silently drop an
earlier one's patterns); and relative-path and `next/dynamic` escapes are
covered by separate blocks. The header comment there has the canary command.

### The four rules

1. **Features are sealed** — import via `@/features/<name>` only. No deep imports.
2. **Barrels at the feature root only** — nested barrels break tree-shaking.
3. **`model/` and `lib/quant/` are pure** — no `fetch`, no `Date.now()`, no
   React. The instant is always a parameter.
4. **`app/` holds no logic** — a page composes widgets; it does not compute Greeks.

---

## Naming

### Files

| Thing | Convention | Example |
|---|---|---|
| All files and folders | `kebab-case` | `gex-profile.tsx`, `greeks-levels/` |
| Component file | `kebab-case.tsx` → PascalCase export | `gex-profile.tsx` → `GexProfile` |
| Hook file | `use-<thing>.ts` → `use<Thing>` | `use-quote.ts` → `useQuote` |
| Barrel | `index.ts`, **feature root only** | `features/options-flow/index.ts` |

### Identifiers

- Components `PascalCase` · hooks `useCamelCase` · functions `camelCase`,
  verb-first (`calculateGex`, `normalizeQuote`, `fetchChain`).
- Types `PascalCase`, **no `I` prefix**.
- Zod: `camelCaseSchema` + `type PascalCase = z.infer<typeof camelCaseSchema>`.
- Booleans read as assertions: `isConnected`, `hasEntitlement`, `shouldReconnect`.
- **Union string literals over `enum`** — `type Side = "call" | "put"`.
- **Named exports** everywhere except Next route files, which need a default.

### Domain naming

```ts
ivPercent      // 18.5     NOT  iv
ivDecimal      // 0.185    NOT  iv
priceUsd, notionalUsd, strikeUsd, minutesRemaining, daysToExpiry
```

- **Timestamps end in `At`** — `receivedAt`, `expiresAt`. Wall-clock strings
  carry the zone: `sessionOpenEt`, `expiryDateEt`. Market data is **always ET**;
  never store a naive local time.
- Spell out option semantics: `side: "call" | "put"` (not `type`), `bid`/`ask`
  (not `b`/`a`), `openInterest` (not `oi`). `gex`, `iv`, `rth` are fine as
  industry terms; single letters are not.

### Keys

- **Cache tags** come from `server/cache/tags.ts` — `cacheTags.chain("SPX")`.
  Never a bare string.
- **Widget ids** are `<feature>.<widget>` and are **permanently stable** —
  persisted layouts reference them; renaming needs a migration map.
- **API routes** use plural nouns, kebab-case — `/api/chains/[symbol]`.
- **Env vars** `SCREAMING_SNAKE_CASE`.

---

## Next.js 16.3.1 — what changed

| Do not write | Write instead |
|---|---|
| `middleware.ts` | **`proxy.ts`**, exporting `proxy` (a default export is equally valid). Node runtime only; setting `runtime` throws |
| `revalidateTag(tag)` | `revalidateTag(tag, 'max')` — the 1-arg form is deprecated |
| `error.tsx` with `reset` | **`retry`** — `reset` only re-renders the boundary's children *without re-fetching*. Stable since 16.3.0 |
| `const { id } = params` | `const { id } = await params` — also `searchParams`, `cookies()`, `headers()` |
| `experimental.ppr` / `dynamicIO` | Removed — use top-level `cacheComponents: true` |
| `runtime = 'edge'` | Deprecated on route segments; remove it |
| Relying on cached `fetch` | `fetch` is **uncached by default**. Use `use cache` or `<Suspense>` |
| `connection()` (`next/server`) | Prefer **`io()` from `next/cache`** — code after it can still be cached and prefetched |

Also available, and easy to miss:

- **`refresh()`** (`next/cache`, Server Actions only) — reruns dynamic work but
  leaves cached entries in place. Dynamic reads have no tag to invalidate, so
  this is the correct call after a mutation on the hot plane.
- **`catchError`** (`next/error`) — programmatic, component-level error recovery
  callable from a Client Component. This is how a widget gets its own boundary
  (see `widgets/README.md`); it handles `redirect()`/`notFound()` correctly and
  retries inside a Transition, which a hand-rolled boundary does not.
- **`instant = false`** (route segment config) — marks a segment as allowed to
  block. It does **not** clear sync-IO prerender errors: `new Date()`,
  `Math.random()` and `crypto.randomUUID()` still fail the build. In a
  market-data app that is most of what you would reach for it for.
- **`'use cache: private'`** (per-viewer, when runtime data genuinely cannot be
  passed as an argument) and **`'use cache: remote'`** (network roundtrip,
  usually a platform cost). Neither is a default — reach for plain `use cache`.

`cacheComponents` also changes navigation: routes are kept mounted as
`<Activity mode="hidden">` rather than unmounted. Effects clean up, state does
not reset. This governs subscription teardown — see *Real-time*.

Type route contexts with the generated globals: `PageProps<'/path/[slug]'>`,
`LayoutProps<'/'>`, `RouteContext<'/api/chains/[symbol]'>`. No import needed.

---

## UI — Base UI, not Radix

`src/components/ui/` is the shadcn **`base-nova`** style, built on **Base UI**.
It is CLI-owned: regenerate with `npx shadcn add`, do not hand-edit.

| Do not write | Write instead |
|---|---|
| `asChild` | `render={<Button/>}` |
| `React.forwardRef` + `displayName` | A plain function declaration |
| `tailwind.config.js` | Tailwind v4 is CSS-first — edit `src/app/globals.css` |

- Every component carries `data-slot="..."`; styling hooks off it
  (`has-data-[slot=card-footer]:pb-0`).
- Always compose classes with `cn()` from `@/lib/utils`.
- CVA for variants, with inline defaults (`variant = "default"`).
- `"use client"` goes as **deep as possible** — on leaf interactive components,
  never on a page or layout.

---

## Data and caching

**Server Components fetch directly from the source.** Never fetch your own Route
Handler from an RSC — it fails the build during prerendering and costs a wasted
round trip at runtime.

`cacheComponents: true` is enabled. Uncached runtime data is a build error unless
wrapped in `<Suspense>`.

- **Every `use cache` scope calls `cacheLife(...)` explicitly**, using a name
  from `config/cache.ts`. Call it *at the cached call site* — never wrap
  `cacheLife` itself in a helper. `server/cache/profiles.ts` chooses the profile
  *name*; the call stays where the caching is.
- **Cache profiles are session-aware** — use `server/cache/profiles.ts`. A chain
  snapshot is stale in seconds during RTH and frozen after the close; a fixed
  TTL is wrong half the day.
- **Arguments to a `use cache` function are part of its cache key.** Never pass
  a `Date`, a timestamp, or anything else high-cardinality — the cache will miss
  every single call, silently. Pass a coarse discriminator (`MarketSession`) and
  read the clock outside.
- **Never server-cache the hot plane.**
- Read `cookies()`/`headers()` **outside** cached scopes; pass values in as args.

### Who owns which cache

Four mechanisms overlap here. Each has exactly one owner:

| Cache | Owner | Notes |
|---|---|---|
| HTTP response headers | `next.config.ts` `headers()` | Security headers today; no CSP until `proxy.ts` exists |
| Next data cache | `use cache` + `cacheLife` | Names from `config/cache.ts`, mirrored in `next.config.ts` |
| Outbound vendor fetch | `server/http/fetch-json.ts` | `no-store` — vendor responses are cached by the `use cache` scope above it, not by `fetch` |
| Hot plane | **nobody** | No profile, no tag, no server cache. Ever |

### Invalidation

| Context | Call |
|---|---|
| Server Action, user must see their own write | `updateTag(tag)` |
| Route Handler, background refresh acceptable | `revalidateTag(tag, 'max')` |
| Webhook / external system needs immediate expiry | `revalidateTag(tag, { expire: 0 })` |
| Mutation affecting dynamic (untagged) reads | `refresh()` |

---

## API and security

`route.ts` files parse, validate, authorize, delegate, serialize — **no business
logic**. The same DAL function backs both the Route Handler and the RSC.

- **Validate every input with zod at the boundary.** `params`, `searchParams`,
  headers and body are all untrusted.
- **Re-verify auth inside every handler and every Server Action.** Server
  Actions are reachable by direct POST regardless of what the UI renders — a
  page-level or proxy-level check is *not* a security boundary. A Server
  Function is a POST to *the route where it is used*, so moving one to another
  route silently removes any `proxy.ts` matcher coverage it had.
- **Take IDs, not objects.** A well-formed object can still reference a resource
  the caller may not access. Derive identity from the session, then look up by
  ownership.
- **All error responses go through `server/api/response.ts`.** Never build one
  by hand; it will eventually echo a vendor body or stack trace to a client.
- **All outbound vendor HTTP goes through `server/http/fetch-json.ts`** — that
  is what guarantees timeouts and bounded retries.
- `GET` handlers are dynamic by default; opt into static explicitly.

**`app/api/dxfeed/token/route.ts` is the highest-risk file in the repo.** It
mints short-TTL, minimally-scoped tokens and returns nothing else. No upstream
passthrough, no entitlement details.

### Where schemas live

Next to the boundary they guard — there is no central `validation/` directory
(it would force `lib/` to import feature types and break the leaf rule).

| Schema | Home |
|---|---|
| Request: `params`, `searchParams`, body | The `route.ts` / `actions.ts` that reads it |
| Vendor response | `server/integrations/<vendor>/` — never leaves it |
| Domain object | `features/<name>/model/` |
| Environment | `config/env.ts`, `config/public-env.ts` |
| Persisted widget layout | `features/workspace/model/` — a saved layout is untrusted input |

### DTOs

**The DAL owns the DTO.** `features/<name>/server/queries.ts` returns our shape,
never a vendor payload. A `CboeChainResponse` does not leave
`server/integrations/cboe/`; a `ChainRow` is what crosses.

This is also the serialization boundary: whatever an RSC hands to a Client
Component must be plain serializable data. Convert at the DAL, not in the
component — a `Date`, a `Map`, or a class instance crossing that line is a bug.

---

## Real-time and performance

- Widgets call `market-data/hooks/`. **Never** `transport/` or `store/` directly.
- Store requirements are correctness, not optimisation: reference-counted
  subscriptions, RAF-batched flush, per-symbol notification, and a **stable
  `getSnapshot`** (an unstable one loops `useSyncExternalStore` forever).
- **Chart updates use the imperative API** (`series.update()`) inside an effect —
  never a React re-render per tick.
- Virtualize the options chain and time & sales.
- Throttle `ResizeObserver` callbacks; grid drags fire them continuously.
- **Navigation does not unmount a widget.** Under `cacheComponents`, Next keeps
  routes mounted as `<Activity mode="hidden">`: effects clean up and re-run, but
  component state survives. Subscription teardown must therefore live in an
  effect cleanup — never in an unmount assumption — and any state holding a last
  price must be treated as stale on re-show, not rendered as live.
- `reactCompiler` is enabled. It auto-memoizes; it does not rescue any of the above.

---

## Errors

- **Expected errors are return values, not throws.** Use `Result<T, E>` from
  `lib/result.ts` for validation failures, missing symbols, and vendor gaps.
  Throw only for genuinely unexpected faults.
- Use the `AppError` taxonomy in `lib/errors.ts`. Every error carries a log-only
  `message` and a client-safe `publicMessage`. Assume an attacker reads the latter.
- Each widget sits behind its own error boundary — one broken widget must not
  take down the workspace.
- `instrumentation.ts` correlates the user-facing `error.digest` with the server
  stack. It is the only way to debug a production report.

### `Result` or throw

**`Result`** when the caller can do something about it and the case is expected:
an unknown symbol, a closed market, a vendor returning no data, a failed input
parse. **Throw** when no caller can act — a missing credential, a broken
invariant, a bug. If you find yourself catching your own throw one frame up, it
should have been a `Result`.

### The flow — one shape per layer, no layer invents its own

| Layer | Carries | Becomes |
|---|---|---|
| `lib/`, `features/*/model/` | `Result<T, AppError>` | Returned, never thrown |
| `features/*/server/` (DAL) | `Result<T, AppError>` | Vendor faults wrapped by `fetch-json.ts` as `UpstreamError` |
| `route.ts` | — | `server/api/response.ts` maps `AppError.status` → HTTP. Never hand-built |
| RSC | — | Throw to reach `error.tsx`; the `digest` is the only link to the server stack |
| Widget | — | `catchError` from `next/error` — a local boundary, not a workspace-wide one |

An `AppError` keeps its identity the whole way down. The only place it becomes
something else is `response.ts`.

---

## Commands

```bash
npm run dev           # Turbopack dev server
npm run build         # also the real test that cacheComponents is satisfied
npm run typecheck     # tsc --noEmit
npm run lint          # eslint .
npm run format        # prettier --write .
```

No test runner yet — this is the largest known gap, concentrated in `lib/quant/`.

Formatting is Prettier with **`semi: false`**, matching the shadcn CLI output
that makes up most of the codebase. Do not add semicolons.
