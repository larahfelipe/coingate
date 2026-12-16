import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  decimalsFor,
  formatChartTime,
  MIN_SAFE_MOVE,
  minMoveFor,
  priceTicksFormatter,
} from '@/components/charts/chart-format';
import {
  EMPTY_VALUE,
  formatAge,
  formatBtcUsdEstimate,
  formatPercent,
  formatPrice,
  formatRatio,
  formatRelativeTime,
  formatTokenPrice,
  formatUsd,
  hostnameLabel,
  parseTimestamp,
  shortenAddress,
} from '@/lib/format';
import { circulatingShare } from '@/lib/supply';

describe('format utilities', () => {
  it('handles subscript price threshold without producing 0.0₃1 artifacts or -0', () => {
    assert.equal(formatPrice(0.000099999), formatPrice(0.0001));
    assert.equal(formatPrice(0.000099999), '$0.00010');
    assert.equal(formatPrice(0.00001234), '$0.0₄1234');
    assert.equal(formatPrice(-0), '$0.00');
    assert.equal(formatUsd(-0.001), '$0.00');
    assert.equal(formatPrice(Number.NaN), EMPTY_VALUE);
    assert.equal(formatTokenPrice(0.000099999), '0.000099999');
    assert.equal(formatTokenPrice(0.00009999999), '0.0001');
    assert.equal(formatTokenPrice(0.00001234), '0.0₄1234');
  });

  it('compacts both signed and unsigned percentages >= 10,000% and normalizes -0%', () => {
    assert.equal(formatPercent(25_000), '25K%');
    assert.equal(formatPercent(25_000, { signed: true }), '+25K%');
    assert.equal(formatPercent(-0.001, { signed: true }), '0.00%');
    assert.equal(formatRatio(50_000), '50K');
  });

  it('never formats relative time as 60 min. ago or 24 hr. ago', () => {
    const now = 1_700_000_000_000;
    assert.equal(formatRelativeTime(now - 3_599 * 1_000, now), '59 min. ago');
    assert.equal(formatRelativeTime(now - 3_600 * 1_000, now), '1 hr. ago');
    assert.equal(formatRelativeTime(now - 86_399 * 1_000, now), '23 hr. ago');
    assert.equal(formatAge(now - 3_599 * 1_000, now), '59m');
  });

  it('safely parses timestamps, shortens addresses, and extracts hostnames', () => {
    assert.equal(parseTimestamp('not-a-date'), undefined);
    assert.equal(parseTimestamp('2026-01-01T00:00:00Z'), 1_767_225_600_000);
    assert.equal(
      shortenAddress('0x1234567890abcdef1234567890abcdef12345678'),
      '0x1234…5678',
    );
    assert.equal(
      hostnameLabel('https://www.coingecko.com/en'),
      'coingecko.com',
    );
  });

  it('computes circulatingShare while respecting infinite max supply and clamping', () => {
    assert.equal(circulatingShare(50, 100, false), 50);
    assert.equal(circulatingShare(150, 100, false), 100);
    assert.equal(circulatingShare(50, 100, true), null);
    assert.equal(circulatingShare(-10, 100, false), null);
  });

  it('formats sub-microdollar chart axis ticks without collapsing to $0 and guards extremes', () => {
    assert.equal(decimalsFor(1e-6), 6);
    assert.equal(decimalsFor(2.5e-7), 8);
    assert.ok(minMoveFor([1e-15, 2e-15]) >= MIN_SAFE_MOVE);
    assert.equal(minMoveFor([1e-322]), MIN_SAFE_MOVE);
    assert.equal(formatChartTime(Number.NaN), EMPTY_VALUE);
    assert.equal(formatChartTime(1e15), EMPTY_VALUE);
    assert.equal(formatBtcUsdEstimate(2, 50_000), '≈ $100K');
    assert.equal(formatBtcUsdEstimate(null, 50_000), null);
    const formatter = priceTicksFormatter('$');
    const labels = formatter([0.000001, 0.0000015, 0.000002] as Parameters<
      typeof formatter
    >[0]);
    assert.deepEqual(labels, ['$0.0000010', '$0.0000015', '$0.0000020']);
  });
});
