# `src/market-data/` — the hot plane

Real-time streaming market data. A subsystem, not a feature: it has no UI and
belongs to no single screen.

```
market-data/
├── types.ts      OUR normalized events. No vendor shapes past this file.
├── transport/    dxFeed client: connection lifecycle, reconnect/backoff, auth
├── store/        External store: subscription registry, RAF-batched flush
└── hooks/        use-quote.ts, use-greeks.ts, use-candles.ts — the ONLY public surface
```

## Contract

- **Widgets call hooks. Nothing else.** `transport/` and `store/` are internal;
  a component importing either is a bug.
- **Normalize at the edge.** dxFeed event shapes stop at `transport/`. Vendor
  types are prefixed (`DxQuoteEvent`); ours are bare (`Quote`, `Greeks`).
  A `Dx*` type appearing in a feature is visibly wrong on sight.
- **Never server-cached.** Streaming data has no `use cache` profile and no
  cache tag. It does not belong in a server cache under any circumstance.

## Store requirements

These are not optimisations — the app is unusable without them:

1. **Reference-counted subscriptions** per symbol + event type. Ten widgets
   watching ES share one upstream subscription; the last unmount tears it down.
2. **RAF-batched flush.** Ticks mutate a staging buffer; one
   `requestAnimationFrame` coalesces and notifies. A symbol ticking 200×/sec
   must never cause 200 renders.
3. **Per-symbol notification.** A component watching SPX must not re-render
   when ES ticks.
4. **Stable `getSnapshot`.** It must return a cached reference.
   `useSyncExternalStore` loops forever otherwise — the easiest way to hang the
   app.

`reactCompiler` is enabled and auto-memoizes, but it rescues none of the above.

## Connection lifecycle

The store handles fan-out; `transport/` handles the socket. Both halves have to
be right or the app lies about prices.

1. **Connect and authenticate.** The token comes from
   `app/api/dxfeed/token/route.ts` and is short-TTL by design, so the transport
   must be able to re-mint mid-session rather than assuming one token per page
   load.
2. **Reconnect with exponential backoff and jitter**, capped. Without jitter, a
   vendor blip reconnects every open tab in lockstep and you DDoS yourself back
   into the outage.
3. **Re-establish subscriptions after reconnect.** The store is the source of
   truth for what is subscribed; the socket is disposable. A reconnect that
   comes back silent — connected, no data — is the worst failure mode here,
   because everything looks fine.
4. **Detect staleness, do not infer it.** Every event carries `receivedAt`.
   A symbol whose last event is older than its threshold is *stale*, and that is
   a distinct rendered state from *loading* and from *market closed*. This is
   what makes non-negotiable #3 real rather than aspirational.
5. **Backpressure: conflate, never queue.** If ticks outrun the flush, the newest
   quote replaces the pending one. A growing buffer of stale prices has negative
   value — nobody wants to trade on a quote from nine seconds ago that arrived
   in order.
6. **Teardown on the last unsubscribe.** Reference counts reaching zero closes
   the upstream subscription; the socket closes when nothing is subscribed at
   all.

**Navigation does not unmount widgets.** Under `cacheComponents`, Next keeps
routes mounted as `<Activity mode="hidden">`: effects clean up and re-run, but
component state survives. So subscription teardown must live in effect cleanup —
an unmount-based assumption is wrong — and anything holding a last price must
come back as *stale*, not as *live*, when the route is shown again.

## Build order (Step 4)

`types.ts` → `store/` → `transport/` → `hooks/` → `app/api/dxfeed/token/route.ts`.

Also add a `market-data/index.ts` barrel re-exporting `hooks/` and `types.ts`
when the hooks land — it is what makes `@/market-data` a usable public surface
rather than a folder people reach into.

Types and store are buildable and verifiable without a vendor connection, so
they come first.

**Blocked on:** confirming which dxFeed JS client (classic API vs dxLink) and
which token flow apply to this subscription.
