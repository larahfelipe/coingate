'use client';

import { useDeferredValue, useMemo, useState } from 'react';

import { RangeChart } from '@/components/charts/range-chart';
import { Section } from '@/components/data/section';
import { formatUsd } from '@/lib/format';
import { type PoolPriceHistory } from '@/types';

import {
  DEFAULT_DEPOSIT,
  DEFAULT_HORIZON,
  DEFAULT_PRESET,
  type Horizon,
  presetRange,
  type RangePreset,
  scenarioRows,
  toInput,
  validateDeposit,
  validateRange,
  type VolumeBasis,
} from './calculator-utils';
import {
  currentPrice,
  estimatePosition,
  lpFeeRate,
  type PoolMath,
  type PositionEstimate,
  stepPriceByTicks,
  type TickRange,
  timeInRange,
} from './liquidity-math';
import { RangeCalculatorForm } from './range-calculator-form';
import { RangeCalculatorSummary } from './range-calculator-summary';
import { ValueScenariosTable } from './value-scenarios-table';

export type RangeCalculatorProps = {
  pool: PoolMath;
  baseSymbol: string;
  quoteSymbol: string;
  quoteUsd: number;
  volume24hUsd: number | null;
  volume7dAvgUsd: number | null;
  history: PoolPriceHistory | null;
};

type Snapshot = {
  range: TickRange;
  estimate: PositionEstimate;
  rangeShare30d: number | null;
};

export function RangeCalculator({
  pool,
  baseSymbol,
  quoteSymbol,
  quoteUsd,
  volume24hUsd,
  volume7dAvgUsd,
  history,
}: RangeCalculatorProps) {
  const spotPrice = currentPrice(pool);
  const defaultBasis: VolumeBasis = volume7dAvgUsd === null ? '24h' : '7d';

  const [deposit, setDeposit] = useState(DEFAULT_DEPOSIT);
  const [preset, setPreset] = useState<RangePreset>(DEFAULT_PRESET);
  const [lowerText, setLowerText] = useState(() => {
    const initial = presetRange(DEFAULT_PRESET, pool);
    return initial ? toInput(initial.lowerPrice) : '';
  });
  const [upperText, setUpperText] = useState(() => {
    const initial = presetRange(DEFAULT_PRESET, pool);
    return initial ? toInput(initial.upperPrice) : '';
  });
  const [basis, setBasis] = useState<VolumeBasis>(defaultBasis);
  const [horizon, setHorizon] = useState<Horizon>(DEFAULT_HORIZON);
  const [lastValid, setLastValid] = useState<Snapshot | null>(null);

  const depositCheck = validateDeposit(deposit);
  const bounds = useMemo(
    () => validateRange(lowerText, upperText, preset, pool),
    [lowerText, upperText, preset, pool],
  );
  const dailyVolumeUsd = basis === '7d' ? volume7dAvgUsd : volume24hUsd;
  const days = Number(horizon);

  const estimate = useMemo(
    () =>
      bounds.range && depositCheck.value !== null
        ? estimatePosition(pool, bounds.range, {
            depositUsd: depositCheck.value,
            quoteUsd,
            dailyVolumeUsd,
            days,
          })
        : null,
    [pool, bounds.range, depositCheck.value, quoteUsd, dailyVolumeUsd, days],
  );

  const rangeShare30d = useMemo(
    () => (bounds.range && history ? timeInRange(history, bounds.range) : null),
    [history, bounds.range],
  );

  // Retain the last valid snapshot while the user is mid-edit so the results
  // panel and scenarios table don't violently collapse between keystrokes.
  if (
    bounds.range &&
    estimate &&
    (lastValid?.range !== bounds.range ||
      lastValid?.estimate !== estimate ||
      lastValid?.rangeShare30d !== rangeShare30d)
  ) {
    setLastValid({ range: bounds.range, estimate, rangeShare30d });
  }

  const hasValidInputs = bounds.range !== null && estimate !== null;
  const activeRange = bounds.range ?? lastValid?.range ?? null;
  const activeEstimate = estimate ?? lastValid?.estimate ?? null;
  const activeShare = hasValidInputs
    ? rangeShare30d
    : (lastValid?.rangeShare30d ?? null);

  const scenarios = useMemo(
    () =>
      activeRange && activeEstimate
        ? scenarioRows(pool, activeRange, activeEstimate.liquidity, quoteUsd)
        : [],
    [pool, activeRange, activeEstimate, quoteUsd],
  );

  const chartRange = useDeferredValue(activeRange);

  const choosePreset = (next: RangePreset) => {
    setPreset(next);
    const snapped = presetRange(next, pool);
    if (snapped && next !== 'full') {
      setLowerText(toInput(snapped.lowerPrice));
      setUpperText(toInput(snapped.upperPrice));
    }
  };

  const exitFullRange = () => {
    const fallback = presetRange(DEFAULT_PRESET, pool);
    setPreset('custom');
    if (fallback) {
      setLowerText(toInput(fallback.lowerPrice));
      setUpperText(toInput(fallback.upperPrice));
    }
  };

  const handleLowerChange = (value: string) => {
    setPreset('custom');
    setLowerText(value);
  };

  const handleUpperChange = (value: string) => {
    setPreset('custom');
    setUpperText(value);
  };

  const stepBound = (side: 'lower' | 'upper', delta: -1 | 1) => {
    const fallback = activeRange ?? presetRange(DEFAULT_PRESET, pool);
    const current =
      side === 'lower'
        ? (bounds.range?.lowerPrice ?? fallback?.lowerPrice)
        : (bounds.range?.upperPrice ?? fallback?.upperPrice);
    if (current === undefined) return;
    const stepped = stepPriceByTicks(current, delta, pool);
    if (stepped === null) return;
    setPreset('custom');
    if (side === 'lower') setLowerText(toInput(stepped));
    else setUpperText(toInput(stepped));
  };

  const resetDefaults = () => {
    setDeposit(DEFAULT_DEPOSIT);
    choosePreset(DEFAULT_PRESET);
    setBasis(defaultBasis);
    setHorizon(DEFAULT_HORIZON);
  };

  const isModified =
    deposit !== DEFAULT_DEPOSIT ||
    preset !== DEFAULT_PRESET ||
    basis !== defaultBasis ||
    horizon !== DEFAULT_HORIZON;

  return (
    <div className="flex flex-col gap-6">
      <Section
        title="Range calculator"
        description={`Estimate fees for a ${baseSymbol}/${quoteSymbol} position from on-chain liquidity and reported volume. Results are estimates, not expected or guaranteed returns.`}
        contentClassName="grid gap-6 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]"
      >
        <RangeCalculatorForm
          baseSymbol={baseSymbol}
          quoteSymbol={quoteSymbol}
          spotPrice={spotPrice}
          tickSpacing={pool.tickSpacing}
          deposit={deposit}
          depositError={depositCheck.error}
          onDepositChange={setDeposit}
          preset={preset}
          onPresetChange={choosePreset}
          lowerText={lowerText}
          upperText={upperText}
          bounds={bounds}
          onLowerChange={handleLowerChange}
          onUpperChange={handleUpperChange}
          onStepLower={(delta) => stepBound('lower', delta)}
          onStepUpper={(delta) => stepBound('upper', delta)}
          onBlurLower={() => {
            if (bounds.range && preset !== 'full') {
              setLowerText(toInput(bounds.range.lowerPrice));
            }
          }}
          onBlurUpper={() => {
            if (bounds.range && preset !== 'full') {
              setUpperText(toInput(bounds.range.upperPrice));
            }
          }}
          onExitFullRange={exitFullRange}
          basis={basis}
          onBasisChange={setBasis}
          volume24hUsd={volume24hUsd}
          volume7dAvgUsd={volume7dAvgUsd}
          dailyVolumeUsd={dailyVolumeUsd}
          horizon={horizon}
          onHorizonChange={setHorizon}
          isModified={isModified}
          onReset={resetDefaults}
        />

        <div className="flex min-w-0 flex-col gap-5">
          <RangeCalculatorSummary
            baseSymbol={baseSymbol}
            quoteSymbol={quoteSymbol}
            spotPrice={spotPrice}
            lpFeePercent={lpFeeRate(pool) * 100}
            horizon={horizon}
            range={activeRange}
            estimate={activeEstimate}
            rangeShare30d={activeShare}
            stale={!hasValidInputs}
          />

          {history && history.points.length > 0 ? (
            <div className="flex flex-col gap-1.5 border-t pt-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs text-muted-foreground">
                <span className="font-medium text-foreground">
                  30-day price history vs selected range
                </span>

                <span>{`${quoteSymbol} per ${baseSymbol}`}</span>
              </div>

              <RangeChart
                data={history.points}
                lower={
                  chartRange && !chartRange.isFullRange
                    ? chartRange.lowerPrice
                    : null
                }
                upper={
                  chartRange && !chartRange.isFullRange
                    ? chartRange.upperPrice
                    : null
                }
                unit={quoteSymbol}
                label={`${baseSymbol} price in ${quoteSymbol}, hourly closes over the last 30 days`}
                height={240}
              />
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">
              No price history is available to compare the range against.
            </p>
          )}
        </div>
      </Section>

      {activeRange && activeEstimate && scenarios.length > 0 && (
        <Section
          title="Value vs holding"
          description={`What the position would be worth if the price moved, compared with holding the deposited ${baseSymbol} and ${quoteSymbol}. The gap is impermanent loss; it excludes fees and assumes ${quoteSymbol} stays at ${formatUsd(quoteUsd)}.`}
          className={
            !hasValidInputs ? 'opacity-60 transition-opacity' : undefined
          }
        >
          <ValueScenariosTable rows={scenarios} quoteSymbol={quoteSymbol} />
        </Section>
      )}
    </div>
  );
}
