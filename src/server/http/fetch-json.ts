import "server-only"

import { UpstreamError } from "@/lib/errors"

/**
 * The single outbound HTTP path for vendor calls.
 *
 * Every request to dxFeed, CBOE, or any other upstream goes through here so
 * that three things are guaranteed rather than remembered:
 *
 * 1. A timeout. A market-data vendor that accepts the connection and then
 *    stalls will otherwise hang a request until the platform kills it.
 * 2. Bounded retries, only where retrying is safe.
 * 3. Failures surfaced as `UpstreamError`, whose public message never names
 *    the vendor, the URL, or the credential that failed.
 */

const DEFAULT_TIMEOUT_MS = 8_000
const DEFAULT_RETRIES = 2
const RETRY_BASE_DELAY_MS = 200

export type FetchJsonOptions = {
  /** Abort and fail after this long. Defaults to 8s. */
  timeoutMs?: number
  /** Retry attempts AFTER the first try. Defaults to 2. */
  retries?: number
  /** Label used in log messages, e.g. `"cboe:chain"`. */
  operation?: string
} & Omit<RequestInit, "signal">

/**
 * Retry only where a repeat is harmless and plausibly helpful: transport
 * failures, 5xx, and 429. A 4xx means we sent something wrong — retrying it
 * just burns rate limit against a request that will never succeed.
 */
function isRetryableStatus(status: number): boolean {
  return status >= 500 || status === 429
}

function isRetryableMethod(method: string): boolean {
  const normalized = method.toUpperCase()
  return normalized === "GET" || normalized === "HEAD"
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export async function fetchJson<T>(
  url: string,
  options: FetchJsonOptions = {}
): Promise<T> {
  const {
    timeoutMs = DEFAULT_TIMEOUT_MS,
    retries = DEFAULT_RETRIES,
    operation = "upstream",
    ...requestInit
  } = options

  const method = requestInit.method ?? "GET"
  const maxAttempts = isRetryableMethod(method) ? retries + 1 : 1

  let lastError: unknown

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const response = await fetch(url, {
        ...requestInit,
        // Vendor data is cached deliberately via `use cache`, never by fetch's
        // own heuristics — in Next 16 fetch is uncached by default anyway.
        cache: "no-store",
        signal: AbortSignal.timeout(timeoutMs),
      })

      if (!response.ok) {
        if (isRetryableStatus(response.status) && attempt < maxAttempts) {
          lastError = new Error(`${operation}: HTTP ${response.status}`)
          await delay(RETRY_BASE_DELAY_MS * 2 ** (attempt - 1))
          continue
        }

        // Body may carry vendor detail — useful in logs, never on the wire.
        const body = await response.text().catch(() => "")
        throw new UpstreamError(
          `${operation}: HTTP ${response.status} from ${url}${
            body ? ` — ${body.slice(0, 500)}` : ""
          }`
        )
      }

      return (await response.json()) as T
    } catch (cause) {
      // An UpstreamError is already final; anything else is a transport fault.
      if (cause instanceof UpstreamError) throw cause

      lastError = cause

      if (attempt < maxAttempts) {
        await delay(RETRY_BASE_DELAY_MS * 2 ** (attempt - 1))
        continue
      }
    }
  }

  const detail =
    lastError instanceof Error ? lastError.message : String(lastError)

  throw new UpstreamError(
    `${operation}: failed after ${maxAttempts} attempt(s) — ${detail}`,
    { cause: lastError }
  )
}
