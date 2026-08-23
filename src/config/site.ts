/**
 * Static site-level configuration. No I/O, no env access — a leaf module that
 * anything may import.
 */
export const siteConfig = {
  name: "DHOF",
  description:
    "Real-time options flow, futures and Greeks-driven levels for day trading.",
  /** Eastern Time — all market data and session logic is anchored here. */
  marketTimeZone: "America/New_York",
} as const

export type SiteConfig = typeof siteConfig
