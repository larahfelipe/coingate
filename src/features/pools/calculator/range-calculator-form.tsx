'use client';

import { useId } from 'react';

import { RotateCcw } from 'lucide-react';

import { SegmentedControl } from '@/components/data/segmented-control';
import { Button, Input } from '@/components/ui';
import { formatTokenPrice, formatUsd } from '@/lib/format';
import { cn } from '@/lib/utils';

import {
  type BoundsValidation,
  DEPOSIT_PRESETS,
  HORIZONS,
  type Horizon,
  RANGE_PRESETS,
  type RangePreset,
  VOLUME_BASIS_OPTIONS,
  type Volume7dStatus,
  type VolumeBasis,
} from './calculator-utils';
import { PriceBoundField } from './price-bound-field';

export type StepPermissions = {
  lowerDown: boolean;
  lowerUp: boolean;
  upperDown: boolean;
  upperUp: boolean;
};

type RangeCalculatorFormProps = {
  baseSymbol: string;
  quoteSymbol: string;
  spotPrice: number;
  tickSpacing: number;
  deposit: string;
  depositError: string | null;
  onDepositChange: (value: string) => void;
  preset: RangePreset;
  onPresetChange: (preset: RangePreset) => void;
  lowerText: string;
  upperText: string;
  bounds: BoundsValidation;
  stepPermissions: StepPermissions;
  onLowerChange: (value: string) => void;
  onUpperChange: (value: string) => void;
  onStepLower: (delta: -1 | 1) => void;
  onStepUpper: (delta: -1 | 1) => void;
  onBlurBounds: () => void;
  onExitFullRange: () => void;
  basis: VolumeBasis;
  onBasisChange: (basis: VolumeBasis) => void;
  volume24hUsd: number | null;
  volume7dStatus: Volume7dStatus;
  dailyVolumeUsd: number | null;
  horizon: Horizon;
  onHorizonChange: (horizon: Horizon) => void;
  isModified: boolean;
  onReset: () => void;
};

const percentDelta = (bound: number | undefined, spot: number) => {
  if (bound === undefined || !(spot > 0)) return null;
  return ((bound - spot) / spot) * 100;
};

export function RangeCalculatorForm({
  baseSymbol,
  quoteSymbol,
  spotPrice,
  tickSpacing,
  deposit,
  depositError,
  onDepositChange,
  preset,
  onPresetChange,
  lowerText,
  upperText,
  bounds,
  stepPermissions,
  onLowerChange,
  onUpperChange,
  onStepLower,
  onStepUpper,
  onBlurBounds,
  onExitFullRange,
  basis,
  onBasisChange,
  volume24hUsd,
  volume7dStatus,
  dailyVolumeUsd,
  horizon,
  onHorizonChange,
  isModified,
  onReset,
}: RangeCalculatorFormProps) {
  const ids = {
    deposit: useId(),
    depositError: useId(),
    rangeLabel: useId(),
    lower: useId(),
    upper: useId(),
    rangeHint: useId(),
    volumeLabel: useId(),
    horizonLabel: useId(),
  };

  const priceUnit = `${quoteSymbol} per ${baseSymbol}`;
  const lowerDelta =
    bounds.range && !bounds.range.isFullRange
      ? percentDelta(bounds.range.lowerPrice, spotPrice)
      : null;
  const upperDelta =
    bounds.range && !bounds.range.isFullRange
      ? percentDelta(bounds.range.upperPrice, spotPrice)
      : null;

  return (
    <form
      className="flex flex-col gap-5"
      noValidate
      onSubmit={(event) => event.preventDefault()}
    >
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            Position
          </h3>

          {isModified && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onReset}
              className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground max-sm:h-8"
            >
              <RotateCcw className="size-3" aria-hidden="true" />
              Reset
            </Button>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5">
            <label htmlFor={ids.deposit} className="text-xs font-medium">
              Deposit (USD)
            </label>

            <div
              role="group"
              aria-label="Deposit presets"
              className="flex flex-wrap items-center gap-1"
            >
              {DEPOSIT_PRESETS.map((item) => {
                const selected = deposit.replace(/[$,\s]/g, '') === item.value;

                return (
                  <button
                    key={item.value}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => onDepositChange(item.value)}
                    className={cn(
                      'inline-flex min-h-6 cursor-pointer items-center rounded-md border px-2 text-[0.7rem] font-medium tabular outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/50 max-sm:min-h-8',
                      selected
                        ? 'border-foreground bg-foreground text-background'
                        : 'bg-background text-muted-foreground hover:border-foreground/25 hover:text-foreground',
                    )}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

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
              maxLength={40}
              placeholder="1,000"
              value={deposit}
              onChange={(event) => onDepositChange(event.target.value)}
              aria-invalid={depositError ? true : undefined}
              aria-describedby={depositError ? ids.depositError : undefined}
              className="pl-7 tabular"
            />
          </div>

          {depositError && (
            <p
              id={ids.depositError}
              role="alert"
              className="text-xs font-medium text-down"
            >
              {depositError}
            </p>
          )}
        </div>

        <div
          role="group"
          aria-labelledby={ids.rangeLabel}
          className="flex flex-col gap-2.5"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
            <span id={ids.rangeLabel} className="text-xs font-medium">
              Price range
            </span>

            <span className="text-xs text-muted-foreground tabular">
              {`Current: ${formatTokenPrice(spotPrice)} ${quoteSymbol}`}
            </span>
          </div>

          <div
            role="group"
            aria-label="Range presets"
            className="grid grid-cols-3 gap-1 rounded-lg bg-secondary p-1 sm:grid-cols-6"
          >
            {RANGE_PRESETS.map((option) => (
              <button
                key={option.id}
                type="button"
                aria-pressed={preset === option.id}
                onClick={() => onPresetChange(option.id)}
                className={cn(
                  'h-7 cursor-pointer rounded-md px-1.5 text-xs font-medium whitespace-nowrap text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 max-sm:h-8',
                  preset === option.id && 'bg-card text-foreground shadow-xs',
                )}
              >
                {option.label}
              </button>
            ))}
          </div>

          {preset === 'full' ? (
            <div className="flex items-center justify-between gap-3 rounded-lg border border-dashed bg-secondary/40 px-3 py-2.5 text-xs">
              <div className="flex min-w-0 flex-col gap-0.5">
                <span className="font-medium text-foreground">
                  Full range (0 to ∞)
                </span>

                <span className="text-muted-foreground">
                  {`Active at every price in ${priceUnit}.`}
                </span>
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onExitFullRange}
                className="h-7 shrink-0 px-2.5 text-xs max-sm:h-8"
              >
                Customize
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1">
              <PriceBoundField
                id={ids.lower}
                label="Min price"
                value={lowerText}
                delta={lowerDelta}
                spotPrice={spotPrice}
                tickSpacing={tickSpacing}
                invalid={bounds.lowerInvalid}
                hintId={ids.rangeHint}
                canStepDown={stepPermissions.lowerDown}
                canStepUp={stepPermissions.lowerUp}
                onChange={onLowerChange}
                onStep={onStepLower}
                onBlur={onBlurBounds}
              />

              <PriceBoundField
                id={ids.upper}
                label="Max price"
                value={upperText}
                delta={upperDelta}
                spotPrice={spotPrice}
                tickSpacing={tickSpacing}
                invalid={bounds.upperInvalid}
                hintId={ids.rangeHint}
                canStepDown={stepPermissions.upperDown}
                canStepUp={stepPermissions.upperUp}
                onChange={onUpperChange}
                onStep={onStepUpper}
                onBlur={onBlurBounds}
              />
            </div>
          )}

          {bounds.error ? (
            <p
              id={ids.rangeHint}
              role="alert"
              className="text-xs leading-relaxed font-medium text-down"
            >
              {`${bounds.error} Prices in ${priceUnit}.`}
            </p>
          ) : (
            preset !== 'full' &&
            bounds.range && (
              <p
                id={ids.rangeHint}
                className="text-xs leading-relaxed text-muted-foreground tabular"
              >
                {`Snapped to tick spacing ${tickSpacing}: ${formatTokenPrice(bounds.range.lowerPrice)} – ${formatTokenPrice(bounds.range.upperPrice)} ${priceUnit}.`}
              </p>
            )
          )}
        </div>
      </div>

      <div className="flex flex-col gap-4 border-t pt-4">
        <h3 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
          Assumptions
        </h3>

        <div className="flex flex-col gap-1.5">
          <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
            <span id={ids.volumeLabel} className="text-xs font-medium">
              Daily volume
            </span>

            {dailyVolumeUsd !== null && (
              <span className="text-xs text-muted-foreground tabular">
                {`${formatUsd(dailyVolumeUsd)} / day`}
              </span>
            )}
          </div>

          {volume7dStatus !== 'ok' ? (
            <p className="text-xs text-muted-foreground">
              {volume7dStatus === 'too-new'
                ? `Using last 24h (${formatUsd(volume24hUsd)}). A 7-day average needs at least 7 full days of history.`
                : `Using last 24h (${formatUsd(volume24hUsd)}). The 7-day average is temporarily unavailable.`}
            </p>
          ) : (
            <SegmentedControl
              labelledBy={ids.volumeLabel}
              value={basis}
              onChange={onBasisChange}
              options={VOLUME_BASIS_OPTIONS}
              className="flex w-full [&>button]:flex-1"
            />
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <span id={ids.horizonLabel} className="text-xs font-medium">
            Time horizon
          </span>

          <SegmentedControl
            labelledBy={ids.horizonLabel}
            value={horizon}
            onChange={onHorizonChange}
            options={HORIZONS}
            className="flex w-full [&>button]:flex-1"
          />
        </div>
      </div>
    </form>
  );
}
