'use client';

import { Callout } from '@/components/data/callout';
import { Stat, StatList } from '@/components/data/stat';
import { Badge } from '@/components/ui';
import {
  EMPTY_VALUE,
  formatFeeTier,
  formatPercent,
  formatTokenAmount,
  formatTokenPrice,
  formatUsd,
} from '@/lib/format';
import { cn } from '@/lib/utils';

import {
  HORIZON_LABELS,
  type Horizon,
  LOW_TIME_IN_RANGE,
} from './calculator-utils';
import { type PositionEstimate, type TickRange } from './liquidity-math';

type RangeCalculatorSummaryProps = {
  baseSymbol: string;
  quoteSymbol: string;
  spotPrice: number;
  lpFeePercent: number;
  horizon: Horizon;
  range: TickRange | null;
  estimate: PositionEstimate | null;
  rangeShare30d: number | null;
  stale: boolean;
};

const formatActiveShare = (share: number | null) => {
  if (share === null) return EMPTY_VALUE;
  const pct = share * 100;
  if (pct > 0 && pct < 0.01) return '<0.01%';
  return formatPercent(pct);
};

export function RangeCalculatorSummary({
  baseSymbol,
  quoteSymbol,
  spotPrice,
  lpFeePercent,
  horizon,
  range,
  estimate,
  rangeShare30d,
  stale,
}: RangeCalculatorSummaryProps) {
  const days = Number(horizon);
  const belowRange = estimate?.positionState === 'below';
  const totalValue = estimate
    ? estimate.valueUsd.base + estimate.valueUsd.quote
    : 0;
  const baseShare =
    estimate && totalValue > 0
      ? (estimate.valueUsd.base / totalValue) * 100
      : 0;
  const quoteShare =
    estimate && totalValue > 0
      ? (estimate.valueUsd.quote / totalValue) * 100
      : 0;
  const basePct = Math.round(baseShare);
  const quotePct = totalValue > 0 ? 100 - basePct : 0;

  return (
    <div
      className={cn(
        'flex min-w-0 flex-col gap-5 transition-opacity',
        stale && 'opacity-50',
      )}
    >
      {estimate && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-secondary/40 px-3.5 py-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={estimate.inRange ? 'up' : 'warning'}>
              {estimate.inRange ? 'In range' : 'Out of range'}
            </Badge>

            <span className="text-muted-foreground">
              {estimate.inRange
                ? 'Active at current on-chain price'
                : `Price is ${belowRange ? 'below min' : 'above max'} bound`}
            </span>
          </div>

          {stale && (
            <span className="text-muted-foreground">
              Fix inputs to update estimate
            </span>
          )}
        </div>
      )}

      {estimate && !estimate.inRange && range && (
        <Callout variant="warning">
          {`The current price (${formatTokenPrice(spotPrice)} ${quoteSymbol}) is ${belowRange ? 'below' : 'above'} this range. The position would hold only ${belowRange ? baseSymbol : quoteSymbol} and earn no fees until the price moves into the range, so no fee estimate is shown.`}
        </Callout>
      )}

      {estimate?.inRange &&
        rangeShare30d !== null &&
        rangeShare30d < LOW_TIME_IN_RANGE && (
          <Callout variant="warning">
            {`Over the last 30 days, or the pool's history if shorter, the price was inside this range ${formatPercent(rangeShare30d)} of the time. Out of range, a position earns nothing.`}
          </Callout>
        )}

      <StatList className="sm:grid-cols-2 xl:grid-cols-3">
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
          hint={`Daily volume × LP fee (${formatFeeTier(lpFeePercent)}) × your share of active liquidity.`}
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
          value={formatActiveShare(estimate?.share ?? null)}
        />

        <Stat
          label="Time in range (30d)"
          hint="Share of the last 30 days, or of the pool's history if shorter, that the price spent inside the range. Uses GeckoTerminal hourly closes; hours without trades keep the previous close. Historical, not a forecast."
          value={formatPercent(rangeShare30d)}
        />

        <Stat
          label="Deposit split"
          truncate={false}
          hint="Token amounts and value split the deposit would be converted into at the current on-chain price."
          value={
            estimate ? (
              <div className="flex flex-col gap-1.5 text-sm">
                <div className="flex flex-col gap-0.5 font-semibold">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="min-w-0 truncate">
                      {`${formatTokenAmount(estimate.amounts.base)} ${baseSymbol}`}
                    </span>

                    <span className="shrink-0 text-xs font-normal text-muted-foreground">
                      {`${basePct}%`}
                    </span>
                  </span>

                  <span className="flex items-baseline justify-between gap-2">
                    <span className="min-w-0 truncate">
                      {`${formatTokenAmount(estimate.amounts.quote)} ${quoteSymbol}`}
                    </span>

                    <span className="shrink-0 text-xs font-normal text-muted-foreground">
                      {`${quotePct}%`}
                    </span>
                  </span>
                </div>

                {totalValue > 0 && (
                  <div
                    aria-hidden="true"
                    className="flex h-1.5 w-full overflow-hidden rounded-full bg-muted"
                  >
                    {baseShare > 0 && (
                      <div
                        className="bg-chart-1"
                        style={{ flexGrow: baseShare }}
                      />
                    )}

                    {quoteShare > 0 && (
                      <div
                        className="bg-chart-2"
                        style={{ flexGrow: quoteShare }}
                      />
                    )}
                  </div>
                )}
              </div>
            ) : (
              EMPTY_VALUE
            )
          }
        />
      </StatList>
    </div>
  );
}
