/**
 * Named cache profiles, mirroring the `cacheLife` block in `next.config.ts`.
 *
 * `cacheLife()` takes a bare string, so a typo is invisible until the wrong TTL
 * shows up in production. Route every call through these constants instead:
 *
 *     cacheLife(cacheProfiles.chainRth)
 *
 * Adding a profile means adding it in BOTH places — Next reads the config, this
 * file only makes the name typo-proof.
 */
export const cacheProfiles = {
  /** Options chain during regular trading hours — stale within seconds. */
  chainRth: "chainRth",
  /** Options chain outside RTH — effectively frozen until the next open. */
  chainClosed: "chainClosed",
  /** Historical and aggregated options flow. */
  flow: "flow",
  /** Contract specs, symbol lists, holiday calendars. */
  reference: "reference",
} as const

export type CacheProfile = (typeof cacheProfiles)[keyof typeof cacheProfiles]
