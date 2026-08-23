import type { Instrumentation } from "next"

/**
 * Server instrumentation. Must live at the project root — not inside `src/app`.
 *
 * `register()` runs once per server instance, before the first request is
 * served. `onRequestError` is the only place where the opaque `error.digest`
 * shown to a user can be tied back to a real stack trace, which makes it the
 * difference between a debuggable production incident and a guess.
 */

export function register() {
  // Runs in every runtime, so branch before importing anything Node-specific.
  if (process.env.NEXT_RUNTIME !== "nodejs") return

  // OpenTelemetry registration belongs here once an exporter is chosen, e.g.
  //   const { registerOTel } = await import("@vercel/otel")
  //   registerOTel("dhof")
  // Import inside this function rather than at module scope: a top-level import
  // would load the SDK in every runtime, including ones that cannot run it.
}

export const onRequestError: Instrumentation.onRequestError = (
  error,
  request,
  context
) => {
  // `error` is `unknown` and may not be the instance that was thrown — React
  // can wrap it. `digest` is the stable handle that matches what the user sees.
  const digest =
    typeof error === "object" && error !== null && "digest" in error
      ? String((error as { digest?: unknown }).digest)
      : undefined

  const message =
    error instanceof Error ? error.message : String(error ?? "Unknown error")

  const stack = error instanceof Error ? error.stack : undefined

  // Structured single-line JSON so a log aggregator can index it. Swap this for
  // a real transport (Sentry, Axiom, OTel logs) when one is chosen.
  console.error(
    JSON.stringify({
      level: "error",
      source: "onRequestError",
      digest,
      message,
      stack,
      request: { path: request.path, method: request.method },
      // `routeType` is 'render' | 'route' | 'action' | 'proxy' — the fastest way
      // to tell a broken page from a broken API handler.
      routeType: context.routeType,
      routePath: context.routePath,
      routerKind: context.routerKind,
      revalidateReason: context.revalidateReason,
    })
  )
}
