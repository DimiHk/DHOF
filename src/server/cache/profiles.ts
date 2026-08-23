import "server-only"

import { cacheProfiles, type CacheProfile } from "@/config/cache"
import type { MarketSession } from "@/lib/market-hours"

/**
 * Session-aware cache profile selection.
 *
 * Market data does not age by the clock, it ages by the session. The same
 * options chain is stale within seconds at 14:00 ET and frozen until the next
 * open at 18:00 ET. A single fixed TTL is therefore wrong for most of the day:
 * tuned for RTH it hammers the vendor all night, tuned for the close it serves
 * stale quotes during the session.
 *
 * These take a `MarketSession`, never a `Date`. Under `cacheComponents` every
 * argument to a `use cache` function is part of its cache key, so threading a
 * `Date` through makes each call a distinct entry and the cache never hits —
 * silently, with no error and no failing request. A `MarketSession` has four
 * possible values, which bounds the key at four entries per symbol.
 *
 * Read the clock OUTSIDE the cached scope and pass the session in. `cacheLife`
 * is still called at the cached call site, which is what the Next docs require
 * — this module only chooses the profile name, it never calls `cacheLife` for
 * you:
 *
 *     // uncached caller
 *     const chain = await getChain(symbol, getMarketSession(new Date()))
 *
 *     async function getChain(symbol: string, session: MarketSession) {
 *       "use cache"
 *       cacheLife(getChainCacheProfile(session))
 *       cacheTag(cacheTags.chain(symbol))
 *       ...
 *     }
 */

export function getChainCacheProfile(session: MarketSession): CacheProfile {
  return session === "rth" ? cacheProfiles.chainRth : cacheProfiles.chainClosed
}

export function getFlowCacheProfile(): CacheProfile {
  return cacheProfiles.flow
}

export function getReferenceCacheProfile(): CacheProfile {
  return cacheProfiles.reference
}
