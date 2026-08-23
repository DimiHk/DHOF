import { z } from "zod"

/**
 * Public environment — safe to import from Client Components.
 *
 * Every value here is inlined into the client bundle at BUILD time, so it is
 * public forever once shipped. Never add a secret to this file; secrets belong
 * in `./env.ts`, which is `server-only`.
 *
 * `process.env.NEXT_PUBLIC_*` must be referenced by full literal member access
 * for Next to inline it — destructuring `process.env` or indexing it with a
 * variable silently yields `undefined` in the browser.
 */
const publicEnvSchema = z.object({
  NEXT_PUBLIC_SITE_URL: z.url().default("http://localhost:3000"),
})

const parsed = publicEnvSchema.safeParse({
  NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
})

if (!parsed.success) {
  const issues = parsed.error.issues
    .map((issue) => `  ${issue.path.join(".")}: ${issue.message}`)
    .join("\n")
  throw new Error(`Invalid public environment variables:\n${issues}`)
}

export const publicEnv = parsed.data

export type PublicEnv = typeof publicEnv
