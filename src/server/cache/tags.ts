import "server-only"

/**
 * Typed cache-tag factory.
 *
 * `cacheTag()` and `revalidateTag()` both take bare strings, so a tag written
 * one way at the write site and another at the read site fails silently — the
 * cache simply never invalidates, and stale prices keep rendering. Building
 * every tag here makes that class of bug impossible.
 *
 * Next caps tags at 256 characters and 128 per `cacheTag()` call; normalising
 * symbols keeps us far inside both.
 */

function normalizeSymbol(symbol: string): string {
  return symbol.trim().toUpperCase()
}

export const cacheTags = {
  /** Every cached entry for one underlying — the blunt instrument. */
  symbol: (symbol: string) => `symbol:${normalizeSymbol(symbol)}`,

  /** An options chain snapshot for one underlying. */
  chain: (symbol: string) => `chain:${normalizeSymbol(symbol)}`,

  /** One expiry within a chain, for finer-grained invalidation. */
  chainExpiry: (symbol: string, expiryDateEt: string) =>
    `chain:${normalizeSymbol(symbol)}:${expiryDateEt}`,

  /** Aggregated options flow for one underlying. */
  flow: (symbol: string) => `flow:${normalizeSymbol(symbol)}`,

  /** Reference data: contract specs, symbol lists, calendars. */
  reference: (dataset: string) => `reference:${dataset}`,
} as const

export type CacheTag = ReturnType<(typeof cacheTags)[keyof typeof cacheTags]>
