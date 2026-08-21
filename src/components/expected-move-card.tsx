import { Activity } from "lucide-react"

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import {
  calculate0DTEExpectedMove,
  type DeviationRange,
} from "@/lib/iv-utils"

export interface ActualOutcome {
  date: string // YYYY-MM-DD
  close: number
  high: number
  low: number
}

export interface ExpectedMoveCardProps {
  symbol: string
  price: number
  ivPercent: number
  minutesRemaining: number
  isMarketOpen: boolean
  // When set, this is a backtest for a past basis date rather than a live
  // quote, and the description swaps the countdown for the basis date.
  basisDate?: string
  // The following trading day's realized close/high/low, when known.
  actual?: ActualOutcome | null
}

const currencyFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
})

function formatCurrency(value: number) {
  return currencyFormatter.format(value)
}

function formatSignedCurrency(value: number) {
  return `${value >= 0 ? "+" : "-"}${currencyFormatter.format(Math.abs(value))}`
}

function formatPercent(move: number, price: number) {
  return `${((move / price) * 100).toFixed(2)}%`
}

function formatSignedPercent(move: number, price: number) {
  return `${move >= 0 ? "+" : "-"}${formatPercent(Math.abs(move), price)}`
}

function formatDate(dateStr: string) {
  return new Date(`${dateStr}T00:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  })
}

function formatTimeRemaining(
  minutes: number,
  isMarketOpen: boolean,
  basisDate?: string,
) {
  if (basisDate) return `basis: ${formatDate(basisDate)} close`
  if (!isMarketOpen) return "next session · full day"
  const hours = Math.floor(minutes / 60)
  const mins = minutes % 60
  if (hours === 0) return `${mins}m to close`
  return `${hours}h ${mins}m to close`
}

// Each sigma level is an equal-width slice of the [-3σ, +3σ] range, since
// the 2σ/3σ moves are simple multiples of the 1σ move.
const TICKS: { pct: number; label: string }[] = [
  { pct: 0, label: "-3σ" },
  { pct: 100 / 6, label: "-2σ" },
  { pct: 200 / 6, label: "-1σ" },
  { pct: 50, label: "price" },
  { pct: 400 / 6, label: "+1σ" },
  { pct: 500 / 6, label: "+2σ" },
  { pct: 100, label: "+3σ" },
]

const TIERS: {
  key: "oneStandardDeviation" | "twoStandardDeviations" | "threeStandardDeviations"
  label: string
  probability: string
  weight: string
}[] = [
  {
    key: "oneStandardDeviation",
    label: "1σ",
    probability: "68.0%",
    weight: "bg-foreground/28",
  },
  {
    key: "twoStandardDeviations",
    label: "2σ",
    probability: "95.0%",
    weight: "bg-foreground/18",
  },
  {
    key: "threeStandardDeviations",
    label: "3σ",
    probability: "99.7%",
    weight: "bg-foreground/9",
  },
]

export function ExpectedMoveCard({
  symbol,
  price,
  ivPercent,
  minutesRemaining,
  isMarketOpen,
  basisDate,
  actual,
}: ExpectedMoveCardProps) {
  const { oneStandardDeviation, twoStandardDeviations, threeStandardDeviations } =
    calculate0DTEExpectedMove({ price, ivPercent, minutesRemaining })

  const ranges: Record<string, DeviationRange> = {
    oneStandardDeviation,
    twoStandardDeviations,
    threeStandardDeviations,
  }

  const tickValues = [
    threeStandardDeviations.lower,
    twoStandardDeviations.lower,
    oneStandardDeviation.lower,
    price,
    oneStandardDeviation.upper,
    twoStandardDeviations.upper,
    threeStandardDeviations.upper,
  ]

  const actualMove = actual ? actual.close - price : null
  const actualMovePct = actual ? formatSignedPercent(actual.close - price, price) : null
  const actualMarkerPct = actual
    ? Math.min(
        100,
        Math.max(
          0,
          ((actual.close - threeStandardDeviations.lower) /
            (threeStandardDeviations.upper - threeStandardDeviations.lower)) *
            100,
        ),
      )
    : null

  const actualBand = actual
    ? (() => {
        const absMove = Math.abs(actual.close - price)
        if (absMove <= oneStandardDeviation.move) return { label: "within 1σ", variant: "outline" as const }
        if (absMove <= twoStandardDeviations.move) return { label: "within 2σ", variant: "outline" as const }
        if (absMove <= threeStandardDeviations.move) return { label: "within 3σ", variant: "outline" as const }
        return { label: "outside 3σ", variant: "destructive" as const }
      })()
    : null

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <div className="flex items-center gap-2">
          <Activity className="size-4 text-muted-foreground" />
          <CardTitle>
            {symbol} · {isMarketOpen ? "0DTE" : "Next Session"} Expected Move
          </CardTitle>
        </div>
        <CardDescription>
          {formatCurrency(price)} · IV {ivPercent.toFixed(1)}% ·{" "}
          {formatTimeRemaining(minutesRemaining, isMarketOpen, basisDate)}
        </CardDescription>
      </CardHeader>

      <CardContent className="flex flex-col gap-6">
        <div>
          <div className="relative">
            <div className="flex h-7 w-full overflow-hidden rounded-full ring-1 ring-foreground/10">
              <div className="flex-1 bg-foreground/9" />
              <div className="flex-1 bg-foreground/18" />
              <div className="flex-1 bg-foreground/28" />
              <div className="flex-1 bg-foreground/28" />
              <div className="flex-1 bg-foreground/18" />
              <div className="flex-1 bg-foreground/9" />
            </div>
            <div className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-foreground" />
            {actualMarkerPct !== null && (
              <div
                className="absolute -top-1.5 size-2.5 -translate-x-1/2 rotate-45 bg-blue-500 ring-2 ring-background"
                style={{ left: `${actualMarkerPct}%` }}
                title={`Actual close: ${actual ? formatCurrency(actual.close) : ""}`}
              />
            )}
          </div>

          <div className="relative mt-1.5 h-8 text-[10px] text-muted-foreground">
            {TICKS.map((tick, i) => (
              <div
                key={tick.label}
                className="absolute top-0 flex flex-col items-center"
                style={{
                  left: `${tick.pct}%`,
                  transform:
                    i === 0
                      ? "translateX(0)"
                      : i === TICKS.length - 1
                        ? "translateX(-100%)"
                        : "translateX(-50%)",
                }}
              >
                <span className={tick.pct === 50 ? "font-medium text-foreground" : ""}>
                  {tick.label}
                </span>
                <span>{formatCurrency(tickValues[i])}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-2">
          {TIERS.map((tier) => {
            const range = ranges[tier.key]
            return (
              <div
                key={tier.key}
                className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2"
              >
                <div className="flex items-center gap-2">
                  <span className={`size-2.5 shrink-0 rounded-full ${tier.weight}`} />
                  <div className="flex flex-col">
                    <span className="text-sm font-medium">{tier.label} range</span>
                    <span className="text-xs text-muted-foreground">
                      {formatCurrency(range.lower)} – {formatCurrency(range.upper)}
                    </span>
                  </div>
                </div>
                <div className="flex flex-col items-end gap-0.5">
                  <Badge variant="outline">{tier.probability}</Badge>
                  <span className="text-xs text-muted-foreground">
                    {formatSignedCurrency(range.move)} ({formatPercent(range.move, price)})
                  </span>
                </div>
              </div>
            )
          })}
        </div>

        {actual && actualBand && (
          <div className="rounded-lg border border-border px-3 py-2">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="size-2.5 shrink-0 rotate-45 bg-blue-500" />
                <span className="text-sm font-medium">
                  Actual · {formatDate(actual.date)}
                </span>
              </div>
              <Badge variant={actualBand.variant}>{actualBand.label}</Badge>
            </div>
            <div className="mt-1.5 text-xs text-muted-foreground">
              close {formatCurrency(actual.close)} (
              {formatSignedCurrency(actualMove ?? 0)}, {actualMovePct}) · range{" "}
              {formatCurrency(actual.low)} – {formatCurrency(actual.high)}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
