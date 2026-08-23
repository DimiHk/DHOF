# `src/widgets/` — the composition root

`registry.ts` is the one module that imports from many features at once. That is
its job: it collects the widget definitions each feature exports and registers
them, which keeps `features/workspace/` generic and keeps features from having
to know about each other.

```ts
type WidgetDefinition = {
  id: string                  // "<feature>.<widget>" — PERMANENTLY stable
  title: string
  defaultLayout: { w: number; h: number; minW?: number; minH?: number }
  settingsSchema: ZodSchema   // persisted layouts are untrusted input
  Component: LazyComponent
}
```

## Rules

- **Widget ids never change.** Saved workspace layouts reference them by string,
  so a rename silently breaks every persisted layout. Renaming requires a
  migration map from old id to new.
- **Widgets are lazy-loaded** via `next/dynamic`. Lightweight Charts is
  browser-only and must never be pulled into a Server Component; charts load
  through a client wrapper.
- **Validate persisted layouts with zod on load.** A stale or hand-edited
  layout must degrade, not crash the workspace.
- **Every widget handles three states explicitly:** loading, no data / market
  closed, and stale connection. A widget rendering a confidently wrong stale
  price is worse than one rendering nothing.
- **Each widget sits behind its own error boundary.** One broken widget must not
  take down the workspace. Use `catchError` from `next/error` rather than a
  hand-rolled React boundary — it handles `redirect()`/`notFound()` correctly and
  its `retry()` runs inside a Transition, preserving client state outside the
  boundary.
- **Lazy-load the feature barrel, not a path inside it.**
  `dynamic(() => import("@/features/<name>"))`. Sealing applies to dynamic
  imports, and this is lint-enforced.

Built in Step 6, after the market-data and quant layers exist.
