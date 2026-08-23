# DHOF

A day-trading decision-support platform: real-time options flow and futures,
charts with Greeks-derived levels plotted on them, and a workspace of composable
widgets fed by **dxFeed** streaming data and **CBOE** options data.

Next.js 16.3.1 (App Router, `cacheComponents`, React Compiler) · React 19 ·
TypeScript · Tailwind v4 · shadcn `base-nova` on Base UI.

## Getting started

```bash
npm install
cp .env.example .env.local   # vendor credentials are optional; the build works without them
npm run dev
```

## Commands

```bash
npm run dev           # dev server (Turbopack is the Next 16 default)
npm run build         # also the real test that cacheComponents is satisfied
npm run typecheck     # tsc --noEmit
npm run lint          # eslint . — includes the architecture boundary rules
npm run format        # prettier --write .
```

There is **no test runner yet**. `npm run build` is the only automated signal,
and it proves only that `cacheComponents` is satisfied — not that any of the
options maths is correct. See [ARCHITECTURE.md](ARCHITECTURE.md#testing).

## Where things are

| | |
|---|---|
| `src/market-data/` | The hot plane — streaming quotes, the batched store, the hooks widgets use |
| `src/features/` | Sealed vertical slices, each with its own model, data access, UI and widgets |
| `src/widgets/` | `registry.ts`, the one module that composes many features |
| `src/server/` | HTTP, caching, error responses, vendor integrations |
| `src/lib/` | The pure plane — options maths, market hours, `Result`, formatters |
| `src/config/` | Validated env (server-only), public env, cache profiles |

## Before you write code

- **[ARCHITECTURE.md](ARCHITECTURE.md)** — the three planes, the dependency
  rules with worked import examples, and what is deliberately out of scope.
- **[AGENTS.md](AGENTS.md)** — project law. Terse and normative; this is what
  both humans and coding agents are held to.
- **`node_modules/next/dist/docs/`** — the version-matched Next docs. Several
  patterns you remember from Next 14/15 are wrong here. Read these rather than
  fetching docs from the network.

The dependency rules are enforced by `npm run lint`, not by review — see
`eslint.config.mjs`.
