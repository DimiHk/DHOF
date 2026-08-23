import type { AppError } from "./errors"

/**
 * `Result<T, E>` for *expected* failures.
 *
 * The Next.js docs are explicit about this: expected errors — validation
 * failures, a vendor returning no data, a symbol that does not exist — should
 * be modelled as return values, not thrown. Throwing is reserved for genuinely
 * unexpected faults, which belong to an error boundary.
 *
 * The practical payoff is that the type system forces the caller to handle the
 * failure. A widget cannot silently render a missing price as `NaN`.
 */

export type Ok<T> = { readonly ok: true; readonly value: T }
export type Err<E> = { readonly ok: false; readonly error: E }

export type Result<T, E = AppError> = Ok<T> | Err<E>

export function ok<T>(value: T): Ok<T> {
  return { ok: true, value }
}

export function err<E>(error: E): Err<E> {
  return { ok: false, error }
}

export function isOk<T, E>(result: Result<T, E>): result is Ok<T> {
  return result.ok
}

export function isErr<T, E>(result: Result<T, E>): result is Err<E> {
  return !result.ok
}

/** Read the value or fall back — for display paths where a failure is not fatal. */
export function unwrapOr<T, E>(result: Result<T, E>, fallback: T): T {
  return result.ok ? result.value : fallback
}

/** Transform a success, leaving a failure untouched. */
export function mapResult<T, U, E>(
  result: Result<T, E>,
  transform: (value: T) => U
): Result<U, E> {
  return result.ok ? ok(transform(result.value)) : result
}
