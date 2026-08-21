const MARKET_OPEN_HOUR_ET = 9;
const MARKET_OPEN_MINUTE_ET = 30;
const MARKET_CLOSE_HOUR_ET = 16; // 4:00pm
const MARKET_CLOSE_MINUTE_ET = 0;
const TRADING_MINUTES_PER_DAY = 390; // 9:30am-4:00pm ET

export interface MarketSession {
  isOpen: boolean;
  // Minutes remaining until close if the market is open (today's 0DTE
  // window), otherwise a full trading day, representing the next
  // session's expected move.
  minutesRemaining: number;
}

/**
 * Determines whether US markets are currently in their regular trading
 * session (Mon-Fri, 9:30am-4:00pm ET) and how much of that window is left.
 * Does not account for market holidays.
 */
export function getUsMarketStatus(): MarketSession {
  const nowInEasternTime = new Date(
    new Date().toLocaleString("en-US", { timeZone: "America/New_York" }),
  );

  const marketOpenToday = new Date(nowInEasternTime);
  marketOpenToday.setHours(MARKET_OPEN_HOUR_ET, MARKET_OPEN_MINUTE_ET, 0, 0);

  const marketCloseToday = new Date(nowInEasternTime);
  marketCloseToday.setHours(MARKET_CLOSE_HOUR_ET, MARKET_CLOSE_MINUTE_ET, 0, 0);

  const dayOfWeek = nowInEasternTime.getDay(); // 0 = Sunday, 6 = Saturday
  const isWeekday = dayOfWeek >= 1 && dayOfWeek <= 5;

  const isOpen =
    isWeekday &&
    nowInEasternTime >= marketOpenToday &&
    nowInEasternTime < marketCloseToday;

  if (!isOpen) {
    return { isOpen: false, minutesRemaining: TRADING_MINUTES_PER_DAY };
  }

  const minutesRemaining = Math.floor(
    (marketCloseToday.getTime() - nowInEasternTime.getTime()) / (1000 * 60),
  );

  return { isOpen: true, minutesRemaining };
}
