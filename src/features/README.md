# `src/features/`

A feature is a vertical slice: its own domain logic, data access, UI, and widgets.

## Template

```
src/features/<feature-name>/
├── model/          Pure domain logic, types, zod schemas. No React, no I/O, no clock.
├── server/         queries.ts (`import "server-only"`), actions.ts (`"use server"`)
├── components/     Feature UI
├── widgets/        Widget definitions this feature contributes to the workspace
├── hooks/          Client hooks
├── constants.ts
└── index.ts        PUBLIC API — the only legal import surface
```

## Rules

1. **Sealed.** Import a feature only through `@/features/<name>`. A deep import
   from outside the feature (`@/features/x/model/y`) is a bug.
2. **No lateral imports.** Features never import each other. Shared logic is
   hoisted to `lib/`, `market-data/`, or `server/` instead.
3. **Barrel at the root only.** No `index.ts` inside `model/`, `server/`, or
   `components/` — nested barrels defeat tree-shaking and create import cycles.
4. **`model/` is pure.** No `fetch`, no `Date.now()`, no React. Time, prices and
   rates arrive as arguments, which is what makes the maths testable and gives
   identical results on the server and in the browser.

Rules 1–3 are lint-enforced, including relative-path escapes
(`../../other-feature`) and dynamic `import()`. See `eslint.config.mjs`.

## Server and client inside one feature

A feature holds both. The split is by folder plus a directive — there is **no
`*.server.ts` / `*.client.ts` convention**; that was a Next 12 RSC-alpha idea
that no longer exists.

| Folder | Directive | Runs |
|---|---|---|
| `model/` | none | Both. Pure, so it does not matter |
| `server/` | `import "server-only"` in `queries.ts`; `"use server"` in `actions.ts` | Server. Importing it from a client module is a **build error** |
| `hooks/`, `components/` | `"use client"` on leaf interactive components only | Client |

Add `import "client-only"` to anything that touches `window` or a browser-only
library — chart wrappers especially. Both packages ship Next's own type
declarations; the npm contents are unused.

`"use client"` goes as deep as possible. A feature's `index.ts` must stay
directive-free, or importing one component pulls the whole feature into the
client bundle.

## Schemas

Beside the boundary each one guards, never in a shared pile:

- **Domain shapes** → `model/`. Zod convention: `chainRowSchema` +
  `type ChainRow = z.infer<typeof chainRowSchema>`.
- **Server Action input** → `server/actions.ts`. Untrusted: a Server Action is
  reachable by direct POST regardless of what the UI renders. Validating shape
  is not authorizing — take IDs and check ownership.
- **Persisted state** (widget layouts, saved settings) → `model/`. A stored
  layout is untrusted input; a stale or hand-edited one must degrade, not crash.

## May import

`@/market-data`, `@/server/*`, `@/lib/*`, `@/config/*`, `@/components/ui/*`.

Never another feature, and never `@/widgets/*` or `@/app/*` — those import you.

## Planned features

`options-chain`, `options-flow`, `futures`, `charting`, `greeks-levels`,
`workspace`. Each is created when it is built — see Steps 4–6 of the plan.
