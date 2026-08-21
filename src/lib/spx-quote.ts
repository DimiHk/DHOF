const YAHOO_CHART_URL = "https://query1.finance.yahoo.com/v8/finance/chart";

export interface SpxQuote {
  price: number; // ^GSPC (S&P 500 index) last price
  vixPercent: number; // ^VIX level, used as the IV input for the Rule of 16
}

async function fetchRegularMarketPrice(symbol: string): Promise<number> {
  const res = await fetch(
    `${YAHOO_CHART_URL}/${encodeURIComponent(symbol)}?interval=1d&range=1d`,
    {
      headers: { "User-Agent": "Mozilla/5.0" },
      cache: "no-store",
    },
  );

  if (!res.ok) {
    throw new Error(`Failed to fetch quote for ${symbol}: ${res.status}`);
  }

  const data = await res.json();
  const price = data?.chart?.result?.[0]?.meta?.regularMarketPrice;

  if (typeof price !== "number") {
    throw new Error(`No regularMarketPrice in quote response for ${symbol}`);
  }

  return price;
}

export async function getSpxQuote(): Promise<SpxQuote> {
  const [price, vixPercent] = await Promise.all([
    fetchRegularMarketPrice("^GSPC"),
    fetchRegularMarketPrice("^VIX"),
  ]);

  return { price, vixPercent };
}

interface DailyBar {
  date: string; // YYYY-MM-DD, exchange-local trading date
  close: number;
  high: number;
  low: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;

async function fetchDailyBars(
  symbol: string,
  period1: number,
  period2: number,
): Promise<DailyBar[]> {
  const res = await fetch(
    `${YAHOO_CHART_URL}/${encodeURIComponent(symbol)}?period1=${period1}&period2=${period2}&interval=1d`,
    {
      headers: { "User-Agent": "Mozilla/5.0" },
      cache: "no-store",
    },
  );

  if (!res.ok) {
    throw new Error(`Failed to fetch history for ${symbol}: ${res.status}`);
  }

  const data = await res.json();
  const result = data?.chart?.result?.[0];
  const timestamps: unknown[] = result?.timestamp ?? [];
  const quote = result?.indicators?.quote?.[0] ?? {};
  const closes: unknown[] = quote.close ?? [];
  const highs: unknown[] = quote.high ?? [];
  const lows: unknown[] = quote.low ?? [];

  const bars: DailyBar[] = [];
  for (let i = 0; i < timestamps.length; i++) {
    const ts = timestamps[i];
    const close = closes[i];
    const high = highs[i];
    const low = lows[i];
    if (
      typeof ts !== "number" ||
      typeof close !== "number" ||
      typeof high !== "number" ||
      typeof low !== "number"
    ) {
      continue; // Yahoo returns nulls for the in-progress/current bar's gaps
    }
    bars.push({
      date: new Date(ts * 1000).toISOString().slice(0, 10),
      close,
      high,
      low,
    });
  }

  return bars;
}

export interface HistoricalExpectedMove {
  basisDate: string; // trading date whose close price/VIX the projection is based on
  price: number;
  vixPercent: number;
  actual: { date: string; close: number; high: number; low: number } | null;
}

/**
 * Reconstructs what a "next session expected move" projection would have
 * looked like as of `dateStr`'s close, plus what actually happened on the
 * following trading day (if it's already occurred).
 */
export async function getHistoricalExpectedMove(
  dateStr: string,
): Promise<HistoricalExpectedMove> {
  const target = new Date(`${dateStr}T12:00:00Z`).getTime();
  // Padding covers weekends/holidays around the target date on both sides.
  const period1 = Math.floor((target - 10 * DAY_MS) / 1000);
  const period2 = Math.floor((target + 10 * DAY_MS) / 1000);

  const [spxBars, vixBars] = await Promise.all([
    fetchDailyBars("^GSPC", period1, period2),
    fetchDailyBars("^VIX", period1, period2),
  ]);

  const basisBar = [...spxBars].reverse().find((bar) => bar.date <= dateStr);
  if (!basisBar) {
    throw new Error(`No SPX trading data on or before ${dateStr}`);
  }

  const vixBasisBar = vixBars.find((bar) => bar.date === basisBar.date);
  if (!vixBasisBar) {
    throw new Error(`No VIX trading data for ${basisBar.date}`);
  }

  const nextBar = spxBars.find((bar) => bar.date > basisBar.date) ?? null;

  return {
    basisDate: basisBar.date,
    price: basisBar.close,
    vixPercent: vixBasisBar.close,
    actual: nextBar,
  };
}
