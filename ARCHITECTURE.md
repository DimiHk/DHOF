# DHOF architecture

This explains the system. [`AGENTS.md`](AGENTS.md) legislates it — where the two
disagree, `AGENTS.md` wins and this file is the bug.

Rules live in exactly one place: cross-cutting law in `AGENTS.md`, local detail
in the `README.md` of the directory it governs, and the reasoning here. If you
find the same rule twice, delete one.

---

## The one idea

Data is separated by **how it moves**, not by which screen shows it. A quote
arriving 200 times a second and an options chain fetched once a minute are not
two features — they are two planes, and almost every design decision here falls
out of which plane something belongs to.

| Plane | Lives | Carries | Never |
|---|---|---|---|
| **Hot** — streaming | Browser | Quotes, trades, Greeks, tick candles | Touches the server per update |
| **Cold** — request/response | Server | Chain snapshots, historical flow, layouts | Handles per-tick data |
| **Pure** — computation | Anywhere | Black-Scholes, Greeks, GEX, expected move | Performs I/O |

```
   dxFeed WS ──▶ market-data/transport ──▶ store ──▶ hooks ──▶ widgets
                        (normalize)                    │
   CBOE REST ──▶ server/integrations ──▶ features/*/server ──▶ RSC
                                                       │
                                     lib/quant (pure) ──┘
```

The hot plane is browser-side by necessity, not preference. Next's own docs are
explicit that Route Handlers may deploy as lambdas, where *"WebSockets won't
work because the connection closes on timeout"* and *"long-running handlers may
be terminated"*. A server-side streaming relay is not an option this framework
offers.

---

## Dependency direction

```
app/ ──▶ widgets/ ──▶ features/ ──▶ market-data/ ──▶ lib/ + config/
                                ──▶ server/       ──▶ lib/ + config/
```

Arrows point one way. `lib/` and `config/` are leaves — everything imports them,
they import nothing back. `features/` are sealed vertical slices that never
import each other. `widgets/registry.ts` is the single module allowed to import
many features at once; that is its entire job, and it is what lets a feature
contribute a widget without any other feature knowing it exists.

**This is lint-enforced.** `npm run lint` fails on a violation with a message
naming the correct alternative. See `eslint.config.mjs`.

### Worked examples

| ✗ Wrong | ✓ Right | Why |
|---|---|---|
| `import { GexPanel } from "@/features/greeks-levels/components/gex-panel"` | `import { GexPanel } from "@/features/greeks-levels"` | Features are sealed. The barrel is the whole public API |
| `import { formatFlow } from "@/features/options-flow"` *(inside `features/charting/`)* | Hoist `formatFlow` to `lib/format.ts` | Features never import each other |
| `import { quoteStore } from "@/market-data/store/quotes"` | `import { useQuote } from "@/market-data/hooks/use-quote"` | `store/` and `transport/` are internal; hooks are the public surface |
| `import { useMemo } from "react"` *(inside `lib/quant/`)* | Take the value as a parameter | `lib/` is pure — same answer on server and client, forever |
| `import { cn } from "@/lib/utils"` *(inside `config/`)* | Inline it, or move the helper | `config/` is the deepest leaf; `lib/ → config/` only |
| `import { calculateGex } from "@/lib/quant/gex"` *(inside `app/`)* | Render the feature's widget | Pages compose; they do not calculate |
| `dynamic(() => import("@/features/options-flow/widgets/tape"))` | `dynamic(() => import("@/features/options-flow"))` | Sealing applies to dynamic imports too |
| `await fetch("/api/chains/SPX")` *(inside an RSC)* | Call the DAL function directly | Fails prerendering, and costs a wasted round trip at runtime |
| `getChain(symbol, new Date())` *(a `use cache` fn)* | `getChain(symbol, session)` | Arguments are cache keys — a `Date` means the cache never hits |

---

## Where does new code go?

```
Is it a pure calculation — same inputs, same answer, no clock, no network?
  └─ yes → lib/  (lib/quant/ if it is options maths)

Does it arrive over the websocket, tick by tick?
  └─ yes → market-data/  (widgets reach it only through hooks/)

Does it talk to dxFeed or CBOE over HTTP?
  └─ yes → server/integrations/<vendor>/  (vendor types stop here)

Is it cross-cutting server capability — HTTP, caching, errors, logging?
  └─ yes → server/

Is it a user-facing capability with its own UI, data access and domain logic?
  └─ yes → features/<name>/  (sealed; index.ts is the public API)

Does it compose features into a screen?
  └─ yes → widgets/registry.ts, then app/
```

If two features need the same thing, that thing was never feature code — hoist
it down to `lib/`, `market-data/`, or `server/`. Hoisting down is always correct;
a lateral import never is.

---

## Server/client boundary

Three mechanisms, in order of how much they are worth trusting:

1. **`import "server-only"`** at the top of every module under `server/` and in
   `config/env.ts`. Importing one from a Client Component is a **build error**,
   not a review catch. This is the boundary that actually holds.
2. **`import "client-only"`** in modules that touch `window` or a browser-only
   library — chart wrappers especially.
3. **`"use client"` as deep as possible** — on leaf interactive components, never
   on a page or layout. It is a bundling directive, not a security one.

There is no `*.server.ts` / `*.client.ts` convention here. That was a Next 12
RSC-alpha idea and it no longer exists; folder placement plus the two packages
above carry the same information and are enforced by the compiler.

Note that a page-level or `proxy.ts`-level auth check is **not** a security
boundary. A Server Function is a POST to the route where it is used, so a
matcher change or a refactor that moves it silently removes that coverage. The
check belongs inside the function.

---

## Testing

There is **no test runner yet**. This is the largest known gap and it is
concentrated in `lib/quant/`, where a wrong number looks entirely plausible and
nothing turns red. Until one exists, "I ran the tests" is never a true statement
about this repo.

When it arrives:

- **Colocated** — `black-scholes.test.ts` beside `black-scholes.ts`.
- **`lib/quant/` first.** It is pure, has no I/O to mock, and is the highest-risk
  directory in the codebase — the ideal unit-test target and the reason to
  bother at all.
- **E2E for anything rendering.** Every bundled Next testing guide says the same
  thing: async Server Components are not unit-testable in Vitest, Jest, or
  Cypress. Playwright against a real server is the supported path.
- Jest additionally needs `server-only` stubbed to an empty module.

`npm run build` is currently the only automated signal, and it proves exactly
one thing: that `cacheComponents` is satisfied. It is not evidence the maths is
right.

---

## Deliberately out of scope

Not oversights. Each has a trigger that would make it worth revisiting.

| Not built | Why | Revisit when |
|---|---|---|
| Database, repositories, ORM | Nothing needs durable storage. Widget layouts are the only persisted state and they are client-side | A second thing needs persisting, or layouts must sync across devices |
| Authorization — roles, policies, ownership | Single user. `AGENTS.md` covers authentication patterns; there is nothing yet to authorize *between* | A second user, or per-account entitlements |
| Background jobs, workers, cron | See the lambda constraint above. If scheduled work appears it runs **outside** Next, not in a Route Handler | Backfills or EOD aggregation appear |
| Feature flags | Zero features exist. A flag system with nothing to flag is furniture | Three or more features ship and need independent rollout |

---

## Known soft spots

Honest list, kept short:

- **dxFeed and CBOE integrations are unconfirmed.** dxFeed ships more than one JS
  client with different auth flows, and the entitlements on this account are
  unverified — the current subscription is understood to cover CME futures depth
  rather than the options data most of this app needs. Do not guess a package
  name into `package.json` or invent an endpoint shape.
- **`lib/market-hours.ts` holiday tables cover 2026–2027 only**, hand-maintained,
  with 2027 self-flagged as unverified. They expire.
- **No CSP.** `next.config.ts` sets the other security headers; a CSP needs
  per-request nonces via `proxy.ts`, which does not exist yet.
- **Most of the infrastructure has no call sites.** `fetchJson`, `cacheTags`,
  the cache profiles, `Result`, `AppError` and the formatters are all written and
  all unused — the features that will consume them are not built. Expect the
  first real caller to find something.
