/**
 * Application error taxonomy.
 *
 * Every error carries two messages on purpose:
 *
 * - `message`   — for logs. May name the upstream vendor, the failing URL, the
 *                 row that was missing. Never sent to a client.
 * - `publicMessage` — for the wire. Assume an attacker reads it.
 *
 * `src/server/api/` owns the single mapping from these to HTTP responses, so
 * status codes are decided in exactly one place.
 */

export type ErrorCode =
  | "validation"
  | "not_found"
  | "unauthorized"
  | "forbidden"
  | "upstream"
  | "rate_limit"
  | "stale_data"
  | "internal"

export class AppError extends Error {
  readonly code: ErrorCode
  readonly status: number
  readonly publicMessage: string

  constructor(
    code: ErrorCode,
    status: number,
    publicMessage: string,
    /** Log-only detail. Defaults to the public message when there is nothing to hide. */
    message?: string,
    options?: { cause?: unknown }
  ) {
    super(message ?? publicMessage, options)
    this.name = new.target.name
    this.code = code
    this.status = status
    this.publicMessage = publicMessage
  }
}

/** Input failed schema validation. The only error type safe to echo details for. */
export class ValidationError extends AppError {
  readonly issues?: readonly string[]

  constructor(publicMessage = "Invalid request.", issues?: readonly string[]) {
    super("validation", 400, publicMessage)
    this.issues = issues
  }
}

export class NotFoundError extends AppError {
  constructor(publicMessage = "Not found.", message?: string) {
    super("not_found", 404, publicMessage, message)
  }
}

export class UnauthorizedError extends AppError {
  constructor(publicMessage = "Authentication required.", message?: string) {
    super("unauthorized", 401, publicMessage, message)
  }
}

/** Authenticated, but not allowed to touch this resource. */
export class ForbiddenError extends AppError {
  constructor(publicMessage = "Not permitted.", message?: string) {
    super("forbidden", 403, publicMessage, message)
  }
}

/**
 * A market-data vendor failed us. The public message stays generic — vendor
 * names, endpoints and entitlement details are ours, not the client's.
 */
export class UpstreamError extends AppError {
  constructor(message: string, options?: { cause?: unknown }) {
    super(
      "upstream",
      502,
      "Market data is temporarily unavailable.",
      message,
      options
    )
  }
}

export class RateLimitError extends AppError {
  readonly retryAfterSeconds?: number

  constructor(retryAfterSeconds?: number) {
    super("rate_limit", 429, "Too many requests.")
    this.retryAfterSeconds = retryAfterSeconds
  }
}

/**
 * Data arrived, but is too old to trade on. Distinct from an outright failure:
 * a stale price rendered as if it were live is worse than no price at all.
 */
export class StaleDataError extends AppError {
  constructor(message: string) {
    super("stale_data", 503, "Market data is stale.", message)
  }
}

export function isAppError(value: unknown): value is AppError {
  return value instanceof AppError
}

/**
 * Narrow an unknown thrown value to something loggable without assuming it is
 * an Error — `catch` binds anything, including strings and undefined.
 */
export function toLoggableError(value: unknown): Error {
  if (value instanceof Error) return value
  return new Error(typeof value === "string" ? value : JSON.stringify(value))
}
