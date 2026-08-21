import Form from "next/form";
import Link from "next/link";

import { ExpectedMoveCard } from "@/components/expected-move-card";
import { getUsMarketStatus } from "@/lib/market-utils";
import { getHistoricalExpectedMove, getSpxQuote } from "@/lib/spx-quote";
import { todayDateString } from "@/lib/date-utils";

async function LiveCard() {
  let quote: Awaited<ReturnType<typeof getSpxQuote>> | null = null;

  try {
    quote = await getSpxQuote();
  } catch {
    // Yahoo's quote endpoint is unofficial and can hiccup; fail visibly
    // rather than silently showing a stale/fake number.
  }

  if (!quote) {
    return (
      <p className="text-sm text-muted-foreground">
        Couldn&apos;t fetch live SPX/VIX data.
      </p>
    );
  }

  const { isOpen, minutesRemaining } = getUsMarketStatus();

  return (
    <ExpectedMoveCard
      symbol="SPX"
      price={quote.price}
      ivPercent={quote.vixPercent}
      minutesRemaining={minutesRemaining}
      isMarketOpen={isOpen}
    />
  );
}

async function HistoricalCard({ date }: { date: string }) {
  let historical: Awaited<ReturnType<typeof getHistoricalExpectedMove>> | null =
    null;

  try {
    historical = await getHistoricalExpectedMove(date);
  } catch {
    // Yahoo's chart endpoint is unofficial and can hiccup, or the date has
    // no trading data; fail visibly rather than showing a fake number.
  }

  if (!historical) {
    return (
      <p className="text-sm text-muted-foreground">
        Couldn&apos;t fetch historical data for {date}.
      </p>
    );
  }

  return (
    <ExpectedMoveCard
      symbol="SPX"
      price={historical.price}
      ivPercent={historical.vixPercent}
      minutesRemaining={390}
      isMarketOpen={false}
      basisDate={historical.basisDate}
      actual={historical.actual}
    />
  );
}

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  const { date } = await searchParams;

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-6">
      <Form action="/" className="flex items-center gap-2">
        <input
          type="date"
          name="date"
          defaultValue={date}
          max={todayDateString()}
          className="rounded-md border border-border bg-background px-2 py-1 text-sm text-foreground"
        />
        <button
          type="submit"
          className="rounded-md border border-border px-3 py-1 text-sm hover:bg-muted"
        >
          Backtest
        </button>
        {date && (
          <Link
            href="/"
            className="text-sm text-muted-foreground hover:text-foreground"
          >
            Live
          </Link>
        )}
      </Form>

      {date ? <HistoricalCard date={date} /> : <LiveCard />}
    </div>
  );
}
