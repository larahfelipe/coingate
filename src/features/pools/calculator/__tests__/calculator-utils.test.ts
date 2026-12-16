import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  parseNumericInput,
  presetRange,
  scenarioRows,
  validateDeposit,
  validateRange,
} from '../calculator-utils';
import { estimatePosition, type PoolMath, snapRange } from '../liquidity-math';

const STABLE_POOL: PoolMath = {
  baseDecimals: 6,
  quoteDecimals: 6,
  tickSpacing: 1,
  sqrtPrice: 1,
  liquidity: 1e14,
  feeRate: 0.0001,
  protocolFeeShare: { base: 0, quote: 0 },
};

describe('calculator-utils', () => {
  it('parses valid numeric inputs and rejects European comma-decimals', () => {
    assert.deepEqual(parseNumericInput('1000'), { ok: true, value: 1_000 });
    assert.deepEqual(parseNumericInput('$1,000.50'), {
      ok: true,
      value: 1_000.5,
    });
    assert.deepEqual(parseNumericInput('1,234,567'), {
      ok: true,
      value: 1_234_567,
    });
    assert.deepEqual(parseNumericInput('0.0005'), { ok: true, value: 0.0005 });

    // Critical regression: "0,500" must NOT parse as 500
    assert.deepEqual(parseNumericInput('0,500'), {
      ok: false,
      reason: 'comma-decimal',
    });
    assert.deepEqual(parseNumericInput('0,0005'), {
      ok: false,
      reason: 'comma-decimal',
    });
    assert.deepEqual(parseNumericInput('1000,50'), {
      ok: false,
      reason: 'comma-decimal',
    });
    assert.deepEqual(parseNumericInput(''), { ok: false, reason: 'empty' });
    assert.deepEqual(parseNumericInput('abc'), {
      ok: false,
      reason: 'invalid',
    });
  });

  it('validates deposits across boundary conditions', () => {
    assert.equal(validateDeposit('500').value, 500);
    assert.equal(validateDeposit('0').value, null);
    assert.match(validateDeposit('0.001').error ?? '', /\$0\.01/);
    assert.match(validateDeposit('0,500').error ?? '', /dot \(\.\)/);
    assert.match(validateDeposit('2e12').error ?? '', /\$1T/);
  });

  it('validates custom and full price ranges', () => {
    const full = validateRange('', '', 'full', STABLE_POOL);
    assert.equal(full.error, null);
    assert.equal(full.range?.isFullRange, true);

    const inverted = validateRange('1.05', '0.95', 'custom', STABLE_POOL);
    assert.equal(inverted.range, null);
    assert.equal(inverted.lowerInvalid, true);
    assert.equal(inverted.upperInvalid, true);

    const comma = validateRange('0,995', '1.005', 'custom', STABLE_POOL);
    assert.equal(comma.range, null);
    assert.equal(comma.lowerInvalid, true);
    assert.equal(comma.upperInvalid, false);
    assert.match(comma.error ?? '', /dot \(\.\)/);
  });

  it('preserves the 0% current-price baseline row even on narrow stablecoin ranges', () => {
    const narrow = snapRange(0.999, 1.001, STABLE_POOL)!;
    const est = estimatePosition(STABLE_POOL, narrow, {
      depositUsd: 1_000,
      quoteUsd: 1,
      dailyVolumeUsd: 1_000_000,
      days: 30,
    })!;
    const rows = scenarioRows(STABLE_POOL, narrow, est.liquidity, 1);
    assert.ok(rows.some((row) => row.priceChange === 0));
  });

  it('computes preset ranges around current price', () => {
    const range = presetRange('10', STABLE_POOL);
    assert.ok(range);
    assert.ok(range.lowerPrice < 1 && range.upperPrice > 1);
    assert.equal(presetRange('custom', STABLE_POOL), null);
  });
});
