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
  type Volume7dStatus,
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
  usableTicks,
} from './liquidity-math';
import {
  RangeCalculatorForm,
  type StepPermissions,
} from './range-calculator-form';
import { RangeCalculatorSummary } from './range-calculator-summary';
import { ValueScenariosTable } from './value-scenarios-table';

type RangeCalculatorProps = {
  pool: PoolMath;
  baseSymbol: string;
  quoteSymbol: string;
  quoteUsd: number;
  volume24hUsd: number | null;
  volume7dAvgUsd: number | null;
  volume7dStatus: Volume7dStatus;
  history: PoolPriceHistory | null;
};

type Snapshot = {
  range: TickRange;
  estimate: PositionEstimate;
  rangeShare30d: number | null;
  horizon: Horizon;
};

export function RangeCalculator({
  pool,
  baseSymbol,
  quoteSymbol,
  quoteUsd,
  volume24hUsd,
  volume7dAvgUsd,
  volume7dStatus,
  history,
}: RangeCalculatorProps) {
  const spotPrice = currentPrice(pool);
  const defaultBasis: VolumeBasis = volume7dStatus === 'ok' ? '7d' : '24h';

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

  const effectiveBasis: VolumeBasis =
    volume7dStatus === 'ok' && volume7dAvgUsd !== null ? basis : '24h';
  const depositCheck = validateDeposit(deposit);
  const bounds = useMemo(
    () => validateRange(lowerText, upperText, preset, pool),
    [lowerText, upperText, preset, pool],
  );
  const dailyVolumeUsd =
    effectiveBasis === '7d' ? volume7dAvgUsd : volume24hUsd;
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

  // Retain the last valid snapshot atomically while the user edits invalid
  // intermediate text, so range, liquidity, fees, and horizon stay consistent.
  const validRange = bounds.range;
  const hasValidInputs = validRange !== null && estimate !== null;
  if (
    validRange &&
    estimate &&
    (!lastValid ||
      !Object.is(lastValid.range.lowerTick, validRange.lowerTick) ||
      !Object.is(lastValid.range.upperTick, validRange.upperTick) ||
      !Object.is(lastValid.estimate.liquidity, estimate.liquidity) ||
      !Object.is(lastValid.estimate.periodFeesUsd, estimate.periodFeesUsd) ||
      !Object.is(lastValid.horizon, horizon) ||
      !Object.is(lastValid.rangeShare30d, rangeShare30d))
  ) {
    setLastValid({
      range: validRange,
      estimate,
      rangeShare30d,
      horizon,
    });
  }

  const active = useMemo<Snapshot | null>(
    () =>
      validRange && estimate
        ? {
            range: validRange,
            estimate,
            rangeShare30d,
            horizon,
          }
        : lastValid,
    [validRange, estimate, rangeShare30d, horizon, lastValid],
  );

  const scenarios = useMemo(
    () =>
      active
        ? scenarioRows(pool, active.range, active.estimate.liquidity, quoteUsd)
        : [],
    [pool, active, quoteUsd],
  );

  const chartRange = useDeferredValue(active?.range ?? null);
  const usable = usableTicks(pool.tickSpacing);
  const currentRange = bounds.range;
  const hasGap =
    currentRange !== null &&
    currentRange.upperTick - currentRange.lowerTick > pool.tickSpacing;

  const stepPermissions: StepPermissions = currentRange
    ? {
        lowerDown: currentRange.lowerTick > usable.min,
        lowerUp: hasGap,
        upperDown: hasGap,
        upperUp: currentRange.upperTick < usable.max,
      }
    : {
        lowerDown: true,
        lowerUp: true,
        upperDown: true,
        upperUp: true,
      };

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
    const reference =
      bounds.range ?? active?.range ?? presetRange(DEFAULT_PRESET, pool);
    if (!reference) return;

    const current =
      side === 'lower' ? reference.lowerPrice : reference.upperPrice;
    const stepped = stepPriceByTicks(current, delta, pool);
    if (stepped === null) return;

    if (side === 'lower' && stepped >= reference.upperPrice) return;
    if (side === 'upper' && stepped <= reference.lowerPrice) return;

    setPreset('custom');
    if (side === 'lower') setLowerText(toInput(stepped));
    else setUpperText(toInput(stepped));
  };

  const syncBoundsOnBlur = () => {
    if (bounds.range && preset !== 'full') {
      setLowerText(toInput(bounds.range.lowerPrice));
      setUpperText(toInput(bounds.range.upperPrice));
    }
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
    effectiveBasis !== defaultBasis ||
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
          stepPermissions={stepPermissions}
          onLowerChange={handleLowerChange}
          onUpperChange={handleUpperChange}
          onStepLower={(delta) => stepBound('lower', delta)}
          onStepUpper={(delta) => stepBound('upper', delta)}
          onBlurBounds={syncBoundsOnBlur}
          onExitFullRange={exitFullRange}
          basis={effectiveBasis}
          onBasisChange={setBasis}
          volume24hUsd={volume24hUsd}
          volume7dStatus={volume7dStatus}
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
            horizon={active?.horizon ?? horizon}
            range={active?.range ?? null}
            estimate={active?.estimate ?? null}
            rangeShare30d={active?.rangeShare30d ?? null}
            stale={!hasValidInputs}
          />

          {history && history.points.length > 1 ? (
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
                fitKey={`${history.from}:${history.to}`}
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

      {active && scenarios.length > 0 && (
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
