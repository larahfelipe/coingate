import { type ConcentratedPoolState, type PoolPriceHistory } from '@/types';

const TICK_BASE = 1.0001;
const LOG_TICK_BASE = Math.log(TICK_BASE);
const MAX_TICK = 887_272;
const DAYS_PER_YEAR = 365;

export type PoolMath = Pick<
  ConcentratedPoolState,
  | 'baseDecimals'
  | 'quoteDecimals'
  | 'tickSpacing'
  | 'sqrtPrice'
  | 'liquidity'
  | 'feeRate'
  | 'protocolFeeShare'
>;

export type TickRange = {
  lowerTick: number;
  upperTick: number;
  lowerPrice: number;
  upperPrice: number;
  isFullRange: boolean;
};

export type PositionState = 'below' | 'in-range' | 'above';

type Amounts = { base: number; quote: number };

const priceShift = (pool: PoolMath) =>
  10 ** (pool.baseDecimals - pool.quoteDecimals);

const sqrtAtTick = (tick: number) => Math.sqrt(TICK_BASE ** tick);

export const currentPrice = (pool: PoolMath) =>
  pool.sqrtPrice ** 2 * priceShift(pool);

export const tickToPrice = (tick: number, pool: PoolMath) =>
  TICK_BASE ** tick * priceShift(pool);

export const usableTicks = (spacing: number) => {
  const max = Math.floor(MAX_TICK / spacing) * spacing;
  return { min: -max, max };
};

const toRange = (
  lowerTick: number,
  upperTick: number,
  pool: PoolMath,
): TickRange => {
  const usable = usableTicks(pool.tickSpacing);
  const cleanLower = lowerTick === 0 ? 0 : lowerTick;
  const cleanUpper = upperTick === 0 ? 0 : upperTick;
  return {
    lowerTick: cleanLower,
    upperTick: cleanUpper,
    lowerPrice: tickToPrice(cleanLower, pool),
    upperPrice: tickToPrice(cleanUpper, pool),
    isFullRange: cleanLower === usable.min && cleanUpper === usable.max,
  };
};

export const fullRange = (pool: PoolMath) => {
  const { min, max } = usableTicks(pool.tickSpacing);
  return toRange(min, max, pool);
};

export const stepPriceByTicks = (
  price: number,
  steps: number,
  pool: PoolMath,
): number | null => {
  if (!Number.isFinite(price) || price <= 0) return null;
  const spacing = pool.tickSpacing;
  const { min, max } = usableTicks(spacing);
  const currentTick =
    Math.round(Math.log(price / priceShift(pool)) / LOG_TICK_BASE / spacing) *
    spacing;
  const nextTick = Math.min(max, Math.max(min, currentTick + steps * spacing));
  return tickToPrice(nextTick, pool);
};

export const snapRange = (
  lowerPrice: number,
  upperPrice: number,
  pool: PoolMath,
): TickRange | null => {
  if (
    !Number.isFinite(lowerPrice) ||
    !Number.isFinite(upperPrice) ||
    lowerPrice <= 0 ||
    upperPrice <= lowerPrice
  )
    return null;

  const spacing = pool.tickSpacing;
  const { min, max } = usableTicks(spacing);
  const snap = (price: number) => {
    const tick = Math.log(price / priceShift(pool)) / LOG_TICK_BASE;
    return Math.min(max, Math.max(min, Math.round(tick / spacing) * spacing));
  };

  let lowerTick = snap(lowerPrice);
  let upperTick = snap(upperPrice);
  if (upperTick <= lowerTick) {
    upperTick = Math.min(max, lowerTick + spacing);
    lowerTick = upperTick - spacing;
  }

  return toRange(lowerTick, upperTick, pool);
};

const amountsForLiquidity = (
  liquidity: number,
  sqrtPrice: number,
  sqrtLower: number,
  sqrtUpper: number,
): Amounts => {
  if (sqrtPrice <= sqrtLower)
    return { base: liquidity * (1 / sqrtLower - 1 / sqrtUpper), quote: 0 };
  if (sqrtPrice >= sqrtUpper)
    return { base: 0, quote: liquidity * (sqrtUpper - sqrtLower) };
  return {
    base: liquidity * (1 / sqrtPrice - 1 / sqrtUpper),
    quote: liquidity * (sqrtPrice - sqrtLower),
  };
};

export const lpFeeRate = (pool: PoolMath) =>
  pool.feeRate *
  (1 - Math.max(pool.protocolFeeShare.base, pool.protocolFeeShare.quote));

export type PositionInput = {
  depositUsd: number;
  quoteUsd: number;
  dailyVolumeUsd: number | null;
  days: number;
};

export type PositionEstimate = {
  inRange: boolean;
  positionState: PositionState;
  liquidity: number;
  amounts: Amounts;
  valueUsd: Amounts;
  share: number | null;
  dailyFeesUsd: number | null;
  periodFeesUsd: number | null;
  feeApr: number | null;
};

export const estimatePosition = (
  pool: PoolMath,
  range: TickRange,
  { depositUsd, quoteUsd, dailyVolumeUsd, days }: PositionInput,
): PositionEstimate | null => {
  if (
    !Number.isFinite(depositUsd) ||
    !(depositUsd > 0) ||
    !Number.isFinite(quoteUsd) ||
    !(quoteUsd > 0) ||
    !Number.isFinite(days) ||
    !(days > 0)
  ) {
    return null;
  }

  const baseUsdPerUnit = currentPrice(pool) * quoteUsd;
  const baseUsdPerRaw = baseUsdPerUnit / 10 ** pool.baseDecimals;
  const quoteUsdPerRaw = quoteUsd / 10 ** pool.quoteDecimals;

  const sqrtLower = sqrtAtTick(range.lowerTick);
  const sqrtUpper = sqrtAtTick(range.upperTick);
  const perUnit = amountsForLiquidity(1, pool.sqrtPrice, sqrtLower, sqrtUpper);
  const usdPerUnit =
    perUnit.base * baseUsdPerRaw + perUnit.quote * quoteUsdPerRaw;
  if (!Number.isFinite(usdPerUnit) || !(usdPerUnit > 0)) return null;

  const liquidity = depositUsd / usdPerUnit;
  if (!Number.isFinite(liquidity) || !(liquidity > 0)) return null;

  const positionState: PositionState =
    pool.sqrtPrice <= sqrtLower
      ? 'below'
      : pool.sqrtPrice >= sqrtUpper
        ? 'above'
        : 'in-range';
  const inRange = positionState === 'in-range';
  const share =
    inRange && pool.liquidity > 0
      ? liquidity / (pool.liquidity + liquidity)
      : null;
  const validVolume =
    dailyVolumeUsd !== null &&
    Number.isFinite(dailyVolumeUsd) &&
    dailyVolumeUsd >= 0
      ? dailyVolumeUsd
      : null;
  const dailyFeesUsd =
    share !== null && validVolume !== null
      ? validVolume * lpFeeRate(pool) * share
      : null;

  const baseAmount = (perUnit.base * liquidity) / 10 ** pool.baseDecimals;
  const quoteAmount = (perUnit.quote * liquidity) / 10 ** pool.quoteDecimals;
  const baseValueUsd = perUnit.base * liquidity * baseUsdPerRaw;
  const quoteValueUsd = perUnit.quote * liquidity * quoteUsdPerRaw;
  const periodFeesUsd = dailyFeesUsd === null ? null : dailyFeesUsd * days;
  const feeApr =
    dailyFeesUsd === null
      ? null
      : ((dailyFeesUsd * DAYS_PER_YEAR) / depositUsd) * 100;

  if (
    !Number.isFinite(baseAmount) ||
    !Number.isFinite(quoteAmount) ||
    !Number.isFinite(baseValueUsd) ||
    !Number.isFinite(quoteValueUsd) ||
    (share !== null && !Number.isFinite(share)) ||
    (dailyFeesUsd !== null && !Number.isFinite(dailyFeesUsd)) ||
    (periodFeesUsd !== null && !Number.isFinite(periodFeesUsd)) ||
    (feeApr !== null && !Number.isFinite(feeApr))
  ) {
    return null;
  }

  return {
    inRange,
    positionState,
    liquidity,
    amounts: {
      base: baseAmount,
      quote: quoteAmount,
    },
    valueUsd: {
      base: baseValueUsd,
      quote: quoteValueUsd,
    },
    share,
    dailyFeesUsd,
    periodFeesUsd,
    feeApr,
  };
};

export type ValueScenario = {
  priceChange: number;
  price: number;
  inRange: boolean;
  positionValueUsd: number;
  holdValueUsd: number;
  versusHold: number;
};

export const valueScenarios = (
  pool: PoolMath,
  range: TickRange,
  liquidity: number,
  quoteUsd: number,
  priceChanges: number[],
): ValueScenario[] => {
  if (
    !Number.isFinite(liquidity) ||
    !(liquidity > 0) ||
    !Number.isFinite(quoteUsd) ||
    !(quoteUsd > 0)
  ) {
    return [];
  }

  const sqrtLower = sqrtAtTick(range.lowerTick);
  const sqrtUpper = sqrtAtTick(range.upperTick);
  const initial = amountsForLiquidity(
    liquidity,
    pool.sqrtPrice,
    sqrtLower,
    sqrtUpper,
  );
  const quoteUsdPerRaw = quoteUsd / 10 ** pool.quoteDecimals;
  const price = currentPrice(pool);

  return priceChanges.flatMap((change) => {
    const factor = 1 + change / 100;
    if (!Number.isFinite(factor) || !(factor > 0)) return [];

    const sqrtPrice = pool.sqrtPrice * Math.sqrt(factor);
    const rawPrice = sqrtPrice ** 2;
    const held = amountsForLiquidity(
      liquidity,
      sqrtPrice,
      sqrtLower,
      sqrtUpper,
    );
    const positionValue = held.base * rawPrice + held.quote;
    const holdValue = initial.base * rawPrice + initial.quote;
    if (!Number.isFinite(holdValue) || !(holdValue > 0)) return [];

    return [
      {
        priceChange: change,
        price: price * factor,
        inRange: sqrtPrice > sqrtLower && sqrtPrice < sqrtUpper,
        positionValueUsd: positionValue * quoteUsdPerRaw,
        holdValueUsd: holdValue * quoteUsdPerRaw,
        versusHold: (positionValue / holdValue - 1) * 100,
      },
    ];
  });
};

export const timeInRange = (
  { points, opening, from, to }: PoolPriceHistory,
  range: Pick<TickRange, 'lowerPrice' | 'upperPrice'>,
) => {
  if (points.length === 0) return null;

  const closes =
    opening === null ? points : [{ time: from, value: opening }, ...points];
  let inside = 0;
  let total = 0;

  // GeckoTerminal omits hours without trades, and the price only moves on
  // trades, so each close holds until the next candle or the end of the window.
  closes.forEach(({ time, value }, index) => {
    const start = Math.max(time, from);
    const end = Math.min(closes[index + 1]?.time ?? to, to);
    const held = Math.max(0, end - start);
    total += held;
    if (value >= range.lowerPrice && value <= range.upperPrice) inside += held;
  });

  return total > 0 ? (inside / total) * 100 : null;
};
