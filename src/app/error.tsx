"use client"

import { Button } from "@/components/ui/button"

/**
 * Route-level error boundary.
 *
 * Uses `retry()`, not `reset()`: `reset()` only clears the boundary's error
 * state, so it cannot recover from a Server Component failure — the same render
 * would fail again. `retry()` re-fetches and re-renders the children.
 *
 * Server Component error messages are replaced with a generic string before
 * they reach the browser; `digest` is the handle that matches the entry logged
 * by `onRequestError` in `instrumentation.ts`. Surfacing it is what makes a
 * user-reported error findable in the logs.
 */
export default function Error({
  error,
  retry,
}: {
  error: Error & { digest?: string }
  retry: () => void
}) {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 p-8 text-center">
      <div className="space-y-2">
        <h2 className="text-lg font-semibold">Something went wrong</h2>
        <p className="max-w-md text-sm text-muted-foreground">
          This view failed to load. Market data may be unavailable — do not
          treat any values still on screen as current.
        </p>
      </div>

      <Button onClick={() => retry()}>Try again</Button>

      {error.digest ? (
        <p className="font-mono text-xs text-muted-foreground">
          Reference: {error.digest}
        </p>
      ) : null}
    </div>
  )
}
