import "server-only"

import {
  AppError,
  RateLimitError,
  ValidationError,
  isAppError,
} from "@/lib/errors"

/**
 * The single place an error becomes an HTTP response.
 *
 * Centralising it is what makes "never leak internals" auditable: there is one
 * function to review, and it can only ever send `publicMessage`. A handler that
 * builds its own error response is a bug — it will eventually echo a vendor
 * body or a stack trace to a client.
 */

export type ApiSuccess<T> = { ok: true; data: T }
export type ApiFailure = {
  ok: false
  error: { code: string; message: string; issues?: readonly string[] }
}

export function jsonOk<T>(data: T, init?: ResponseInit): Response {
  return Response.json({ ok: true, data } satisfies ApiSuccess<T>, {
    status: 200,
    ...init,
  })
}

/**
 * Convert any thrown value into a safe response.
 *
 * Known `AppError`s carry their own status and a message written for a client.
 * Everything else collapses to a generic 500: an unexpected error's message is
 * whatever the runtime happened to produce, which is exactly the kind of detail
 * that should stay in the logs.
 */
export function jsonError(error: unknown): Response {
  if (isAppError(error)) {
    const body: ApiFailure = {
      ok: false,
      error: {
        code: error.code,
        message: error.publicMessage,
        // Validation is the one case where echoing detail helps the caller fix
        // their request without revealing anything about our internals.
        ...(error instanceof ValidationError && error.issues
          ? { issues: error.issues }
          : {}),
      },
    }

    const headers = new Headers()
    if (error instanceof RateLimitError && error.retryAfterSeconds) {
      headers.set("Retry-After", String(error.retryAfterSeconds))
    }

    return Response.json(body, { status: error.status, headers })
  }

  return Response.json(
    {
      ok: false,
      error: { code: "internal", message: "Something went wrong." },
    } satisfies ApiFailure,
    { status: 500 }
  )
}

/**
 * Wrap a Route Handler so no unhandled throw can escape as an unshaped 500.
 *
 * Rethrowing is deliberate for non-`AppError`s only after logging is handled by
 * `onRequestError`; here we simply convert, because a Route Handler that throws
 * past this point produces a framework error page instead of JSON.
 */
export async function handleRoute(
  handler: () => Promise<Response>
): Promise<Response> {
  try {
    return await handler()
  } catch (error) {
    return jsonError(error)
  }
}

export { AppError }
