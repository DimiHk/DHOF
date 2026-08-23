import { siteConfig } from "@/config/site"

/**
 * US equity/options market sessions, in Eastern Time.
 *
 * Pure and deterministic: every function takes the instant as an argument and
 * never reads the clock itself. That is what lets the same code decide a cache
 * profile on the server and label a widget in the browser without drifting, and
 * what makes the session maths auditable.
 *
 * All arithmetic goes through `Intl.DateTimeFormat` with an explicit time zone,
 * so DST transitions are handled by the platform rather than by a hand-rolled
 * offset that silently breaks twice a year.
 */

export type MarketSession = "pre" | "rth" | "post" | "closed"

/** Minutes since ET midnight for each session boundary. */
const PRE_MARKET_OPEN_MINUTE = 4 * 60 // 04:00 ET
const RTH_OPEN_MINUTE = 9 * 60 + 30 // 09:30 ET
const RTH_CLOSE_MINUTE = 16 * 60 // 16:00 ET
const RTH_EARLY_CLOSE_MINUTE = 13 * 60 // 13:00 ET
const POST_MARKET_CLOSE_MINUTE = 20 * 60 // 20:00 ET

/** A full regular session is 390 minutes. Early-close days are 210. */
export const RTH_FULL_SESSION_MINUTES = RTH_CLOSE_MINUTE - RTH_OPEN_MINUTE

/**
 * US market holidays, as ET calendar dates.
 *
 * MAINTENANCE: this table is hand-maintained and MUST be extended each year.
 * An expired table silently treats a holiday as a normal session, which makes
 * every time-to-expiry calculation on that day wrong. Verify against the CBOE
 * and NYSE published calendars before each new year.
 */
const MARKET_HOLIDAYS_ET: ReadonlySet<string> = new Set([
  // 2026
  "2026-01-01", // New Year's Day
  "2026-01-19", // Martin Luther King Jr. Day
  "2026-02-16", // Presidents' Day
  "2026-04-03", // Good Friday
  "2026-05-25", // Memorial Day
  "2026-06-19", // Juneteenth
  "2026-07-03", // Independence Day (observed)
  "2026-09-07", // Labor Day
  "2026-11-26", // Thanksgiving
  "2026-12-25", // Christmas Day

  // 2027 — verify against the official calendars before relying on these.
  "2027-01-01",
  "2027-01-18",
  "2027-02-15",
  "2027-03-26",
  "2027-05-31",
  "2027-06-18",
  "2027-07-05",
  "2027-09-06",
  "2027-11-25",
  "2027-12-24",
])

/**
 * Days the market closes at 13:00 ET. Same maintenance warning as above — an
 * unlisted early close overstates remaining session time by 180 minutes.
 */
const EARLY_CLOSE_DAYS_ET: ReadonlySet<string> = new Set([
  "2026-11-27", // Day after Thanksgiving
  "2026-12-24", // Christmas Eve
  "2027-11-26",
])

export type EtParts = {
  /** ET calendar date as `YYYY-MM-DD`. */
  dateEt: string
  /** 0 = Sunday … 6 = Saturday, in ET. */
  weekday: number
  /** Minutes elapsed since ET midnight. */
  minutesSinceMidnight: number
}

const etPartsFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: siteConfig.marketTimeZone,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  weekday: "short",
})

const WEEKDAY_INDEX: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
}

/** Decompose an instant into Eastern Time parts. */
export function getEtParts(instant: Date): EtParts {
  const parts = etPartsFormatter.formatToParts(instant)
  const lookup: Record<string, string> = {}
  for (const part of parts) {
    if (part.type !== "literal") lookup[part.type] = part.value
  }

  return {
    dateEt: `${lookup.year}-${lookup.month}-${lookup.day}`,
    weekday: WEEKDAY_INDEX[lookup.weekday] ?? 0,
    minutesSinceMidnight: Number(lookup.hour) * 60 + Number(lookup.minute),
  }
}

export function isWeekendEt(parts: EtParts): boolean {
  return parts.weekday === 0 || parts.weekday === 6
}

export function isMarketHolidayEt(parts: EtParts): boolean {
  return MARKET_HOLIDAYS_ET.has(parts.dateEt)
}

export function isEarlyCloseDayEt(parts: EtParts): boolean {
  return EARLY_CLOSE_DAYS_ET.has(parts.dateEt)
}

/** A day the market opens at all — excludes weekends and full holidays. */
export function isTradingDay(instant: Date): boolean {
  const parts = getEtParts(instant)
  return !isWeekendEt(parts) && !isMarketHolidayEt(parts)
}

/** The ET minute at which regular trading closes on this date. */
export function getRthCloseMinute(parts: EtParts): number {
  return isEarlyCloseDayEt(parts) ? RTH_EARLY_CLOSE_MINUTE : RTH_CLOSE_MINUTE
}

/** Total length of the regular session on this date, in minutes. */
export function getRthSessionMinutes(instant: Date): number {
  const parts = getEtParts(instant)
  return getRthCloseMinute(parts) - RTH_OPEN_MINUTE
}

export function getMarketSession(instant: Date): MarketSession {
  const parts = getEtParts(instant)

  if (isWeekendEt(parts) || isMarketHolidayEt(parts)) return "closed"

  const { minutesSinceMidnight: minute } = parts
  const rthClose = getRthCloseMinute(parts)

  if (minute >= PRE_MARKET_OPEN_MINUTE && minute < RTH_OPEN_MINUTE) return "pre"
  if (minute >= RTH_OPEN_MINUTE && minute < rthClose) return "rth"
  if (minute >= rthClose && minute < POST_MARKET_CLOSE_MINUTE) return "post"

  return "closed"
}

export function isRegularTradingHours(instant: Date): boolean {
  return getMarketSession(instant) === "rth"
}

/**
 * Minutes left in the regular session, or `0` outside it.
 *
 * This is the input to intraday time-to-expiry: 0DTE expected move scales with
 * the square root of the fraction of the session remaining, so an early-close
 * day that is treated as a full 390 minutes overstates the move by ~36%.
 */
export function getRthMinutesRemaining(instant: Date): number {
  const parts = getEtParts(instant)

  if (isWeekendEt(parts) || isMarketHolidayEt(parts)) return 0

  const { minutesSinceMidnight: minute } = parts
  const rthClose = getRthCloseMinute(parts)

  if (minute < RTH_OPEN_MINUTE || minute >= rthClose) return 0

  return rthClose - minute
}

/** Fraction of the regular session still ahead, in `[0, 1]`. */
export function getRthFractionRemaining(instant: Date): number {
  const sessionMinutes = getRthSessionMinutes(instant)
  if (sessionMinutes <= 0) return 0
  return getRthMinutesRemaining(instant) / sessionMinutes
}
