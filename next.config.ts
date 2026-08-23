import type { NextConfig } from "next"

/**
 * Baseline security headers applied to every route.
 *
 * A Content-Security-Policy is deliberately absent: a useful CSP for the App
 * Router needs per-request nonces via `proxy.ts`, and we have no proxy yet.
 * Adding a permissive `unsafe-inline` policy now would be security theatre.
 */
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=()",
  },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
]

const nextConfig: NextConfig = {
  reactCompiler: true,

  // Component-level caching + Partial Prerendering. Uncached runtime data is a
  // build error unless wrapped in <Suspense> — that strictness is the point.
  cacheComponents: true,

  /**
   * Named cache profiles for the cold plane. The hot plane (streaming quotes)
   * is never server-cached, so it has no profile here.
   *
   * `stale` is the client router window, `revalidate` the background refresh,
   * `expire` the hard ceiling. Next requires expire > revalidate. Note two
   * prerender thresholds: `stale` under 30s drops the route from prefetches,
   * and `expire` under 5min drops it from the static shell.
   *
   * Market data ages by session, not by clock — `src/lib/market-hours.ts`
   * decides which profile applies. Tune these against real vendor latency.
   */
  cacheLife: {
    // Options chain during regular trading hours: stale within seconds.
    chainRth: { stale: 30, revalidate: 5, expire: 600 },
    // Same data once the session closes: effectively frozen until the next open.
    chainClosed: { stale: 300, revalidate: 900, expire: 86400 },
    // Historical/aggregated flow — tolerates more lag than a live chain.
    flow: { stale: 30, revalidate: 15, expire: 600 },
    // Contract specs, symbol lists, holiday calendars: changes are rare.
    reference: { stale: 3600, revalidate: 86400, expire: 604800 },
  },

  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }]
  },
}

export default nextConfig
