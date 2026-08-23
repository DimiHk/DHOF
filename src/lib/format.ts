import { siteConfig } from "@/config/site"

/**
 * Display formatters.
 *
 * Every `Intl` formatter is constructed once at module scope. Constructing one
 * is expensive, and an options chain renders thousands of cells per repaint —
 * a `new Intl.NumberFormat(...)` inside a cell component is a real frame-budget
 * problem, not a micro-optimisation.
 *
 * Formatting only. Nothing here rounds a value that will be calculated with:
 * do the maths in `lib/quant`, format at the very edge.
 */

const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

const usdCompact = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  notation: "compact",
  maximumFractionDigits: 1,
})

const integer = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 })

const percent = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

const greek = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 4,
  maximumFractionDigits: 4,
})

const timeEt = new Intl.DateTimeFormat("en-US", {
  timeZone: siteConfig.marketTimeZone,
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
})

/** Shown wherever a value is genuinely absent, so blanks are never ambiguous. */
export const EMPTY_VALUE = "—"

function isRenderable(value: number | null | undefined): value is number {
  return typeof value === "number" && Number.isFinite(value)
}

/** `$1,234.56`. Non-finite input renders as an em dash, never `NaN`. */
export function formatUsd(value: number | null | undefined): string {
  return isRenderable(value) ? usd.format(value) : EMPTY_VALUE
}

/**
 * Prices at instrument-appropriate precision. Index levels want 2 decimals,
 * sub-dollar option premiums want more, so the caller states what it needs.
 */
export function formatPrice(
  value: number | null | undefined,
  decimals = 2
): string {
  if (!isRenderable(value)) return EMPTY_VALUE
  return value.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })
}

/** `$1.2M`, `$3.4B` — for notional and premium totals. */
export function formatNotional(value: number | null | undefined): string {
  return isRenderable(value) ? usdCompact.format(value) : EMPTY_VALUE
}

/** `12,345` — volume, open interest, contract counts. */
export function formatInteger(value: number | null | undefined): string {
  return isRenderable(value) ? integer.format(value) : EMPTY_VALUE
}

/**
 * `18.50%`. Takes a PERCENT, not a decimal — pass `18.5`, not `0.185`.
 * See the `ivPercent` / `ivDecimal` naming rule in AGENTS.md.
 */
export function formatPercent(value: number | null | undefined): string {
  return isRenderable(value) ? `${percent.format(value)}%` : EMPTY_VALUE
}

/** `+1.24%` / `-0.87%` — an explicit sign, for changes where direction is the point. */
export function formatSignedPercent(value: number | null | undefined): string {
  if (!isRenderable(value)) return EMPTY_VALUE
  const sign = value > 0 ? "+" : ""
  return `${sign}${percent.format(value)}%`
}

/** `+12.50` / `-3.25` — signed absolute change. */
export function formatSignedPrice(
  value: number | null | undefined,
  decimals = 2
): string {
  if (!isRenderable(value)) return EMPTY_VALUE
  const sign = value > 0 ? "+" : ""
  return `${sign}${formatPrice(value, decimals)}`
}

/** `0.4213` — Greeks carry more precision than prices. */
export function formatGreek(value: number | null | undefined): string {
  return isRenderable(value) ? greek.format(value) : EMPTY_VALUE
}

/** `14:32:07` in Eastern Time — the tape is always ET, never browser-local. */
export function formatTimeEt(instant: Date | null | undefined): string {
  if (!instant || Number.isNaN(instant.getTime())) return EMPTY_VALUE
  return timeEt.format(instant)
}
