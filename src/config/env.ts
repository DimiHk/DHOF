import "server-only"

import { z } from "zod"

/**
 * Server-side environment. Importing this from a Client Component is a build
 * error, courtesy of `server-only` — which is the entire point: these values
 * include vendor credentials that must never reach a browser bundle.
 *
 * Public values live in `./public-env.ts` and are safe to import anywhere.
 */

/**
 * A var set to `""` in a `.env` file is present-but-empty, which would satisfy
 * `z.string().optional()` and hand downstream code a useless empty credential.
 * Strip those to `undefined` so "unset" and "set to nothing" mean the same thing.
 */
function withoutEmptyValues(source: NodeJS.ProcessEnv) {
  return Object.fromEntries(
    Object.entries(source).filter(([, value]) => value !== "")
  )
}

/**
 * Vendor credentials are optional today and required in Step 4. Marking them
 * optional keeps `next build` green in CI without secrets; `requireDxFeedEnv()`
 * and `requireCboeEnv()` below turn a missing value into a loud, specific error
 * at the point of use rather than a silent `undefined` in an auth header.
 */
const serverEnvSchema = z.object({
  NODE_ENV: z
    .enum(["development", "production", "test"])
    .default("development"),

  DXFEED_AUTH_URL: z.url().optional(),
  DXFEED_CLIENT_ID: z.string().min(1).optional(),
  DXFEED_CLIENT_SECRET: z.string().min(1).optional(),

  CBOE_API_BASE_URL: z.url().optional(),
  CBOE_API_KEY: z.string().min(1).optional(),
})

const parsed = serverEnvSchema.safeParse(withoutEmptyValues(process.env))

if (!parsed.success) {
  // Fail loudly at startup rather than at the first request that needs a var.
  const issues = parsed.error.issues
    .map((issue) => `  ${issue.path.join(".")}: ${issue.message}`)
    .join("\n")
  throw new Error(`Invalid server environment variables:\n${issues}`)
}

export const env = parsed.data

export type ServerEnv = typeof env

/** Credentials for the dxFeed token broker. Throws if the vendor is unconfigured. */
export function requireDxFeedEnv() {
  const { DXFEED_AUTH_URL, DXFEED_CLIENT_ID, DXFEED_CLIENT_SECRET } = env

  if (!DXFEED_AUTH_URL || !DXFEED_CLIENT_ID || !DXFEED_CLIENT_SECRET) {
    throw new Error(
      "dxFeed is not configured. Set DXFEED_AUTH_URL, DXFEED_CLIENT_ID and " +
        "DXFEED_CLIENT_SECRET in .env.local — see .env.example."
    )
  }

  return {
    authUrl: DXFEED_AUTH_URL,
    clientId: DXFEED_CLIENT_ID,
    clientSecret: DXFEED_CLIENT_SECRET,
  }
}

/** Credentials for CBOE data access. Throws if the vendor is unconfigured. */
export function requireCboeEnv() {
  const { CBOE_API_BASE_URL, CBOE_API_KEY } = env

  if (!CBOE_API_BASE_URL || !CBOE_API_KEY) {
    throw new Error(
      "CBOE is not configured. Set CBOE_API_BASE_URL and CBOE_API_KEY in " +
        ".env.local — see .env.example."
    )
  }

  return { baseUrl: CBOE_API_BASE_URL, apiKey: CBOE_API_KEY }
}
