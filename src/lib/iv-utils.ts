const TRADING_MINUTES_PER_DAY = 390; // 9:30am–4:00pm ET
const TRADING_DAYS_PER_YEAR = 252;

export interface ExpectedMoveParams {
  price: number; // current underlying price
  ivPercent: number; // implied volatility, e.g. 18 for 18%
  minutesRemaining: number; // minutes left until market close
}

export interface DeviationRange {
  move: number; // dollar amount price could move
  upper: number; // upper price bound
  lower: number; // lower price bound
}

export interface ExpectedMoveResult {
  oneStandardDeviation: DeviationRange; // ~68% probability
  twoStandardDeviations: DeviationRange; // ~95% probability
  threeStandardDeviations: DeviationRange; // ~99.7% probability
}

export function calculate0DTEExpectedMove({
  price,
  ivPercent,
  minutesRemaining,
}: ExpectedMoveParams): ExpectedMoveResult {
  const fractionOfTradingDayLeft = minutesRemaining / TRADING_MINUTES_PER_DAY;

  const expectedMovePercent =
    ivPercent * Math.sqrt(fractionOfTradingDayLeft / TRADING_DAYS_PER_YEAR);

  const oneStandardDeviationMove = price * (expectedMovePercent / 100);

  const buildRange = (numberOfDeviations: number): DeviationRange => {
    const move = oneStandardDeviationMove * numberOfDeviations;
    return {
      move,
      upper: price + move,
      lower: price - move,
    };
  };

  return {
    oneStandardDeviation: buildRange(1),
    twoStandardDeviations: buildRange(2),
    threeStandardDeviations: buildRange(3),
  };
}
