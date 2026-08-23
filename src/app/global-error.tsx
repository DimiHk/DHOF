"use client"

/**
 * Last-resort boundary for failures in the root layout itself.
 *
 * This replaces the entire document, so it must render its own `<html>` and
 * `<body>`. It also renders WITHOUT `globals.css`, which means no Tailwind, no
 * theme variables, and no component kit — hence the inline styles. Anything
 * imported from `@/components/ui` here would render unstyled.
 */
export default function GlobalError({
  error,
  retry,
}: {
  error: Error & { digest?: string }
  retry: () => void
}) {
  return (
    <html lang="en">
      <body
        style={{
          fontFamily:
            "ui-sans-serif, system-ui, -apple-system, Segoe UI, sans-serif",
          display: "flex",
          minHeight: "100vh",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: "1rem",
          margin: 0,
          padding: "2rem",
          textAlign: "center",
          backgroundColor: "#0a0a0a",
          color: "#fafafa",
        }}
      >
        <h2 style={{ fontSize: "1.125rem", fontWeight: 600, margin: 0 }}>
          The application failed to load
        </h2>
        <p style={{ maxWidth: "28rem", fontSize: "0.875rem", opacity: 0.7 }}>
          Nothing on screen should be treated as live market data.
        </p>

        <button
          onClick={() => retry()}
          style={{
            cursor: "pointer",
            borderRadius: "0.5rem",
            border: "1px solid #333",
            backgroundColor: "#fafafa",
            color: "#0a0a0a",
            padding: "0.5rem 1rem",
            fontSize: "0.875rem",
            fontWeight: 500,
          }}
        >
          Try again
        </button>

        {error.digest ? (
          <p
            style={{
              fontFamily: "ui-monospace, monospace",
              fontSize: "0.75rem",
              opacity: 0.5,
            }}
          >
            Reference: {error.digest}
          </p>
        ) : null}
      </body>
    </html>
  )
}
