'use client';

import { useDeferredValue, useId, useMemo, useState } from 'react';

import { RangeChart } from '@/components/charts/range-chart';
import { Callout } from '@/components/data/callout';
import { Section } from '@/components/data/section';
import { SegmentedControl } from '@/components/data/segmented-control';
import { Stat, StatList } from '@/components/data/stat';
import { Input } from '@/components/ui';
import {
  EMPTY_VALUE,
  formatFeeTier,
  formatPercent,
  formatTokenAmount,
  formatTokenPrice,
  formatUsd,
} from '@/lib/format';
import { type ConcentratedPoolState, type PoolPriceHistory } from '@/types';

import {
  currentPrice,
  estimatePosition,
  fullRange,
  lpFeeRate,
  snapRange,
  type TickRange,
  timeInRange,
  valueScenarios,
} from './liquidity-math';
import { type ScenarioRow, ValueScenariosTable } from './value-scenarios-table';

type RangePreset = '1' | '5' | '10' | '25' | '50' | 'full' | 'custom';
type VolumeBasis = '24h' | '7d';
type Horizon = '7' | '30' | '90' | '365';

const RANGE_PRESETS = [
  { id: '1', label: '±1%' },
  { id: '5', label: '±5%' },
  { id: '10', label: '±10%' },
  { id: '25', label: '±25%' },
  { id: '50', label: '±50%' },
  { id: 'full', label: 'Full' },
] as const satisfies readonly { id: RangePreset; label: string }[];

const HORIZONS = [
  { id: '7', label: '7d' },
  { id: '30', label: '30d' },
  { id: '90', label: '90d' },
  { id: '365', label: '1y' },
] as const satisfies readonly { id: Horizon; label: string }[];

const HORIZON_LABELS: Record<Horizon, string> = {
  '7': '7 days',
  '30': '30 days',
  '90': '90 days',
  '365': '1 year',
};

const PRICE_MOVES = [-50, -25, -10, 0, 10, 25, 50];
const DEFAULT_DEPOSIT = '1000';
const MAX_DEPOSIT = 1e12;
const LOW_TIME_IN_RANGE = 50;

export type RangeCalculatorProps = {
  state: ConcentratedPoolState;
  baseSymbol: string;
  quoteSymbol: string;
  quoteUsd: number;
  volume24hUsd: number | null;
  volume7dAvgUsd: number | null;
  history: PoolPriceHistory | null;
};

const parseNumber = (text: string) => {
  const trimmed = text.replace(/[,\s]/g, '');
  return trimmed === '' ? Number.NaN : Number(trimmed);
};

const toInput = (value: number) =>
  value.toLocaleString('en-US', {
    maximumSignificantDigits: 6,
    useGrouping: false,
  });

const presetRange = (
  preset: RangePreset,
  state: ConcentratedPoolState,
): TickRange | null => {
  if (preset === 'full') return fullRange(state);
  if (preset === 'custom') return null;
  const price = currentPrice(state);
  const width = Number(preset) / 100;
  return snapRange(price * (1 - width), price * (1 + width), state);
};

const scenarioRows = (
  state: ConcentratedPoolState,
  range: TickRange,
  liquidity: number,
  quoteUsd: number,
): ScenarioRow[] => {
  const price = currentPrice(state);
  const bounds = range.isFullRange
    ? []
    : [
        { label: 'Min price', change: (range.lowerPrice / price - 1) * 100 },
        { label: 'Max price', change: (range.upperPrice / price - 1) * 100 },
      ].filter(({ change }) => change > -99 && change < 1_000);

  const moves = PRICE_MOVES.filter((move) =>
    bounds.every(({ change }) => Math.abs(change - move) >= 0.5),
  );
  const labels = new Map(bounds.map(({ label, change }) => [change, label]));
  const changes = [...moves, ...labels.keys()].sort((a, b) => a - b);

  return valueScenarios(state, range, liquidity, quoteUsd, changes).map(
    (row) => ({ ...row, label: labels.get(row.priceChange) }),
  );
};

export function RangeCalculator({
  state,
  baseSymbol,
  quoteSymbol,
  quoteUsd,
  volume24hUsd,
  volume7dAvgUsd,
  history,
}: RangeCalculatorProps) {
  const ids = { deposit: useId(), lower: useId(), upper: useId() };
  const price = currentPrice(state);
  const initialRange = presetRange('10', state);

  const [deposit, setDeposit] = useState(DEFAULT_DEPOSIT);
  const [preset, setPreset] = useState<RangePreset>('10');
  const [lowerText, setLowerText] = useState(() =>
    initialRange ? toInput(initialRange.lowerPrice) : '',
  );
  const [upperText, setUpperText] = useState(() =>
    initialRange ? toInput(initialRange.upperPrice) : '',
  );
  const [basis, setBasis] = useState<VolumeBasis>(
    volume7dAvgUsd === null ? '24h' : '7d',
  );
  const [horizon, setHorizon] = useState<Horizon>('30');

  const range = useMemo(
    () =>
      preset === 'full'
        ? fullRange(state)
        : snapRange(parseNumber(lowerText), parseNumber(upperText), state),
    [preset, lowerText, upperText, state],
  );
  const depositUsd = parseNumber(deposit);
  const validDeposit = depositUsd > 0 && depositUsd <= MAX_DEPOSIT;
  const dailyVolumeUsd = basis === '7d' ? volume7dAvgUsd : volume24hUsd;
  const days = Number(horizon);

  const estimate = useMemo(
    () =>
      range && validDeposit
        ? estimatePosition(state, range, {
            depositUsd,
            quoteUsd,
            dailyVolumeUsd,
            days,
          })
        : null,
    [state, range, validDeposit, depositUsd, quoteUsd, dailyVolumeUsd, days],
  );
  const rangeShare30d = useMemo(
    () => (range && history ? timeInRange(history, range) : null),
    [history, range],
  );
  const scenarios = useMemo(
    () =>
      range && estimate
        ? scenarioRows(state, range, estimate.liquidity, quoteUsd)
        : [],
    [state, range, estimate, quoteUsd],
  );

  const chartRange = useDeferredValue(range);
  const priceUnit = `${quoteSymbol} per ${baseSymbol}`;

  const choosePreset = (next: RangePreset) => {
    setPreset(next);
    const snapped = presetRange(next, state);
    if (snapped && next !== 'full') {
      setLowerText(toInput(snapped.lowerPrice));
      setUpperText(toInput(snapped.upperPrice));
    }
  };

  const editBound = (setter: (value: string) => void) => (value: string) => {
    setPreset('custom');
    setter(value);
  };

  const normalizeBounds = () => {
    if (!range || preset === 'full') return;
    setLowerText(toInput(range.lowerPrice));
    setUpperText(toInput(range.upperPrice));
  };

  const belowRange = range !== null && price <= range.lowerPrice;

  return (
    <div className="flex flex-col gap-6">
      <Section
        title="Range calculator"
        description={`Estimate fees for a ${baseSymbol}/${quoteSymbol} position from on-chain liquidity and reported volume. Results are estimates, not expected or guaranteed returns.`}
        contentClassName="grid gap-6 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]"
      >
        <form
          className="flex flex-col gap-5"
          onSubmit={(event) => event.preventDefault()}
        >
          <div className="flex flex-col gap-1.5">
            <label htmlFor={ids.deposit} className="text-xs font-medium">
              Deposit (USD)
            </label>

            <div className="relative">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted-foreground"
              >
                $
              </span>

              <Input
                id={ids.deposit}
                inputMode="decimal"
                autoComplete="off"
                value={deposit}
                onChange={(event) => setDeposit(event.target.value)}
                aria-invalid={!validDeposit || undefined}
                className="pl-7 tabular"
              />
            </div>
          </div>

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1.5 text-xs font-medium">Price range</legend>

            <SegmentedControl
              label="Range presets"
              value={preset}
              onChange={choosePreset}
              options={RANGE_PRESETS}
              className="flex w-full [&>button]:flex-1"
            />

            <div className="grid grid-cols-2 gap-3">
              {(
                [
                  [ids.lower, 'Min price', lowerText, setLowerText],
                  [ids.upper, 'Max price', upperText, setUpperText],
                ] as const
              ).map(([id, label, value, setter]) => (
                <div key={id} className="flex flex-col gap-1.5">
                  <label htmlFor={id} className="text-xs text-muted-foreground">
                    {label}
                  </label>

                  <Input
                    id={id}
                    inputMode="decimal"
                    autoComplete="off"
                    value={
                      preset === 'full'
                        ? label === 'Min price'
                          ? '0'
                          : '∞'
                        : value
                    }
                    disabled={preset === 'full'}
                    onChange={(event) => editBound(setter)(event.target.value)}
                    onBlur={normalizeBounds}
                    aria-invalid={!range || undefined}
                    aria-describedby={`${ids.lower}-hint`}
                    className="tabular"
                  />
                </div>
              ))}
            </div>

            <p
              id={`${ids.lower}-hint`}
              className="text-xs leading-relaxed text-muted-foreground"
            >
              {range
                ? range.isFullRange
                  ? `Full range: the position stays active at every price. Prices in ${priceUnit}.`
                  : `Snapped to usable ticks (spacing ${state.tickSpacing}): ${formatTokenPrice(range.lowerPrice)} – ${formatTokenPrice(range.upperPrice)} ${priceUnit}.`
                : 'Enter a min price below the max price.'}
            </p>
          </fieldset>

          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium">Daily volume</span>

            {volume7dAvgUsd === null ? (
              <p className="text-xs text-muted-foreground">
                {`Last 24h: ${formatUsd(volume24hUsd)}. A 7-day average needs at least 7 full days of history.`}
              </p>
            ) : (
              <>
                <SegmentedControl
                  label="Daily volume basis"
                  value={basis}
                  onChange={setBasis}
                  options={[
                    { id: '7d', label: '7-day average' },
                    { id: '24h', label: 'Last 24h' },
                  ]}
                  className="flex w-full [&>button]:flex-1"
                />

                <p className="text-xs text-muted-foreground tabular">
                  {`${formatUsd(dailyVolumeUsd)} per day`}
                </p>
              </>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium">Time horizon</span>

            <SegmentedControl
              label="Time horizon"
              value={horizon}
              onChange={setHorizon}
              options={HORIZONS}
              className="flex w-full [&>button]:flex-1"
            />
          </div>
        </form>

        <div className="flex min-w-0 flex-col gap-5">
          {estimate && !estimate.inRange && range && (
            <Callout variant="warning">
              {`The current price (${formatTokenPrice(price)} ${quoteSymbol}) is ${belowRange ? 'below' : 'above'} this range. The position would hold only ${belowRange ? baseSymbol : quoteSymbol} and earn no fees until the price moves into the range, so no fee estimate is shown.`}
            </Callout>
          )}

          {estimate?.inRange &&
            rangeShare30d !== null &&
            rangeShare30d < LOW_TIME_IN_RANGE && (
              <Callout variant="warning">
                {`Over the last 30 days, or the pool's history if shorter, the price was inside this range ${formatPercent(rangeShare30d)} of the time. Out of range, a position earns nothing.`}
              </Callout>
            )}

          <StatList className="sm:grid-cols-3 lg:grid-cols-3">
            <Stat
              estimate
              label={`Fees over ${HORIZON_LABELS[horizon]}`}
              hint={`Daily fees × ${days} days, assuming today’s volume and liquidity hold and the price stays in range. Fees are not compounded.`}
              value={
                <span className="text-lg">
                  {formatUsd(estimate?.periodFeesUsd)}
                </span>
              }
            />

            <Stat
              estimate
              label="Daily fees"
              hint={`Daily volume × LP fee (${formatFeeTier(lpFeeRate(state) * 100)}) × your share of active liquidity.`}
              value={formatUsd(estimate?.dailyFeesUsd)}
            />

            <Stat
              estimate
              label="Fee APR"
              hint="Daily fees × 365 ÷ deposit. Not an APY: fees are not reinvested automatically."
              value={formatPercent(estimate?.feeApr)}
            />

            <Stat
              estimate
              label="Share of active liquidity"
              hint="Your liquidity as a share of the liquidity active at the current price, read from the pool contract."
              value={formatPercent(
                estimate && estimate.share !== null
                  ? estimate.share * 100
                  : null,
              )}
            />

            <Stat
              label="Time in range (30d)"
              hint="Share of the last 30 days, or of the pool's history if shorter, that the price spent inside the range. Uses GeckoTerminal hourly closes; hours without trades keep the previous close. Historical, not a forecast."
              value={formatPercent(rangeShare30d)}
            />

            <Stat
              label="Deposit split"
              hint="Token amounts the deposit would be converted into at the current on-chain price."
              value={
                estimate ? (
                  <span className="flex flex-col text-sm">
                    <span>{`${formatTokenAmount(estimate.amounts.base)} ${baseSymbol}`}</span>

                    <span>{`${formatTokenAmount(estimate.amounts.quote)} ${quoteSymbol}`}</span>
                  </span>
                ) : (
                  EMPTY_VALUE
                )
              }
            />
          </StatList>

          {history && history.points.length > 0 ? (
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
          ) : (
            <p className="text-xs text-muted-foreground">
              No price history is available to compare the range against.
            </p>
          )}
        </div>
      </Section>

      {range && estimate && scenarios.length > 0 && (
        <Section
          title="Value vs holding"
          description={`What the position would be worth if the price moved, compared with holding the deposited ${baseSymbol} and ${quoteSymbol}. The gap is impermanent loss; it excludes fees and assumes ${quoteSymbol} stays at ${formatUsd(quoteUsd)}.`}
        >
          <ValueScenariosTable rows={scenarios} quoteSymbol={quoteSymbol} />
        </Section>
      )}
    </div>
  );
}
