import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  currentPrice,
  estimatePosition,
  fullRange,
  lpFeeRate,
  type PoolMath,
  snapRange,
  stepPriceByTicks,
  tickToPrice,
  timeInRange,
  usableTicks,
  valueScenarios,
} from '../liquidity-math';

// WETH (18 decimals) / USDC (6 decimals) pool at ~$2,000, fee 0.05%, spacing 10
const ETH_USDC_POOL: PoolMath = {
  baseDecimals: 18,
  quoteDecimals: 6,
  tickSpacing: 10,
  sqrtPrice: Math.sqrt(2_000 / 1e12),
  liquidity: 1e18,
  feeRate: 0.0005,
  protocolFeeShare: { base: 0, quote: 0 },
};

describe('liquidity-math', () => {
  it('computes current spot price and tick conversions consistently', () => {
    const spot = currentPrice(ETH_USDC_POOL);
    assert.ok(Math.abs(spot - 2_000) < 1e-6);

    const priceAt0 = tickToPrice(0, ETH_USDC_POOL);
    assert.equal(priceAt0, 1e12);
  });

  it('snaps bounds to tick spacing and preserves minimum 1-spacing width', () => {
    const range = snapRange(1_800, 2_200, ETH_USDC_POOL);
    assert.ok(range);
    assert.equal(Math.abs(range.lowerTick) % 10, 0);
    assert.equal(Math.abs(range.upperTick) % 10, 0);
    assert.ok(range.lowerTick < range.upperTick);
    assert.equal(range.isFullRange, false);

    // Nearly equal bounds still produce at least 1 tick spacing apart
    const narrow = snapRange(2_000, 2_000.0001, ETH_USDC_POOL);
    assert.ok(narrow);
    assert.equal(narrow.upperTick - narrow.lowerTick, 10);

    assert.equal(snapRange(2_200, 1_800, ETH_USDC_POOL), null);
    assert.equal(snapRange(0, 2_200, ETH_USDC_POOL), null);
  });

  it('computes full range and tick stepping within usable bounds', () => {
    const full = fullRange(ETH_USDC_POOL);
    const usable = usableTicks(10);
    assert.equal(full.lowerTick, usable.min);
    assert.equal(full.upperTick, usable.max);
    assert.equal(full.isFullRange, true);

    const up = stepPriceByTicks(2_000, 1, ETH_USDC_POOL);
    const down = stepPriceByTicks(2_000, -1, ETH_USDC_POOL);
    assert.ok(up !== null && up > 2_000);
    assert.ok(down !== null && down < 2_000);
    assert.equal(stepPriceByTicks(0, 1, ETH_USDC_POOL), null);
  });

  it('applies worst-case protocol fee share in lpFeeRate', () => {
    const pool: PoolMath = {
      ...ETH_USDC_POOL,
      feeRate: 0.003,
      protocolFeeShare: { base: 0.1, quote: 0.25 },
    };
    assert.ok(Math.abs(lpFeeRate(pool) - 0.00225) < 1e-12);
  });

  it('estimates in-range, below-range, and above-range positions accurately', () => {
    const inRangeBounds = snapRange(1_800, 2_200, ETH_USDC_POOL)!;
    const est = estimatePosition(ETH_USDC_POOL, inRangeBounds, {
      depositUsd: 1_000,
      quoteUsd: 1,
      dailyVolumeUsd: 10_000_000,
      days: 30,
    });
    assert.ok(est);
    assert.equal(est.inRange, true);
    assert.equal(est.positionState, 'in-range');
    assert.ok(Math.abs(est.valueUsd.base + est.valueUsd.quote - 1_000) < 1e-6);
    assert.ok(est.dailyFeesUsd !== null && est.dailyFeesUsd > 0);
    assert.ok(
      est.periodFeesUsd !== null &&
        Math.abs(est.periodFeesUsd - est.dailyFeesUsd * 30) < 1e-6,
    );

    const aboveBounds = snapRange(2_500, 3_000, ETH_USDC_POOL)!;
    const below = estimatePosition(ETH_USDC_POOL, aboveBounds, {
      depositUsd: 1_000,
      quoteUsd: 1,
      dailyVolumeUsd: 10_000_000,
      days: 30,
    });
    assert.ok(below);
    assert.equal(below.inRange, false);
    assert.equal(below.positionState, 'below');
    assert.equal(below.amounts.quote, 0);
    assert.equal(below.dailyFeesUsd, null);

    const belowBounds = snapRange(1_000, 1_500, ETH_USDC_POOL)!;
    const above = estimatePosition(ETH_USDC_POOL, belowBounds, {
      depositUsd: 1_000,
      quoteUsd: 1,
      dailyVolumeUsd: 10_000_000,
      days: 30,
    });
    assert.ok(above);
    assert.equal(above.inRange, false);
    assert.equal(above.positionState, 'above');
    assert.equal(above.amounts.base, 0);
  });

  it('rejects non-finite and invalid deposit inputs', () => {
    const range = snapRange(1_800, 2_200, ETH_USDC_POOL)!;
    assert.equal(
      estimatePosition(ETH_USDC_POOL, range, {
        depositUsd: Number.POSITIVE_INFINITY,
        quoteUsd: 1,
        dailyVolumeUsd: 100_000,
        days: 30,
      }),
      null,
    );
    const negVol = estimatePosition(ETH_USDC_POOL, range, {
      depositUsd: 1_000,
      quoteUsd: 1,
      dailyVolumeUsd: -500,
      days: 30,
    });
    assert.ok(negVol);
    assert.equal(negVol.dailyFeesUsd, null);
  });

  it('computes value scenarios and skips invalid <= -100% price moves', () => {
    const range = snapRange(1_800, 2_200, ETH_USDC_POOL)!;
    const est = estimatePosition(ETH_USDC_POOL, range, {
      depositUsd: 1_000,
      quoteUsd: 1,
      dailyVolumeUsd: null,
      days: 30,
    })!;
    const rows = valueScenarios(
      ETH_USDC_POOL,
      range,
      est.liquidity,
      1,
      [-100, -150, -25, 0, 25],
    );
    assert.equal(rows.length, 3);
    const current = rows.find((row) => row.priceChange === 0)!;
    assert.ok(Math.abs(current.positionValueUsd - 1_000) < 1e-6);
    assert.ok(Math.abs(current.versusHold) < 1e-6);
    // Impermanent loss must be strictly negative on price moves
    assert.ok(rows[0]!.versusHold < 0);
    assert.ok(rows[2]!.versusHold < 0);
  });

  it('computes timeInRange cleanly and guards empty points and clock skew', () => {
    assert.equal(
      timeInRange(
        { points: [], opening: 2_000, from: 0, to: 100 },
        { lowerPrice: 1_800, upperPrice: 2_200 },
      ),
      null,
    );

    // 50s inside (opening=2000 from t=0..50), 50s outside (t=50..100, price=2500)
    const share = timeInRange(
      {
        points: [{ time: 50, value: 2_500 }],
        opening: 2_000,
        from: 0,
        to: 100,
      },
      { lowerPrice: 1_800, upperPrice: 2_200 },
    );
    assert.equal(share, 50);

    // Clock skew where last candle timestamp > to must never exceed 100% or go negative
    const skewed = timeInRange(
      {
        points: [
          { time: 10, value: 2_000 },
          { time: 150, value: 3_000 },
        ],
        opening: null,
        from: 0,
        to: 100,
      },
      { lowerPrice: 1_800, upperPrice: 2_200 },
    );
    assert.equal(skewed, 100);
  });
});
