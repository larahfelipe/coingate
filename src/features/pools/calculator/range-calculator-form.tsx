'use client';

import { useId } from 'react';

import { Minus, Plus, RotateCcw } from 'lucide-react';

import { SegmentedControl } from '@/components/data/segmented-control';
import { Button, Hint, Input } from '@/components/ui';
import { formatPercent, formatTokenPrice, formatUsd } from '@/lib/format';
import { cn } from '@/lib/utils';

import {
  type BoundsValidation,
  DEPOSIT_PRESETS,
  HORIZONS,
  type Horizon,
  RANGE_PRESETS,
  type RangePreset,
  VOLUME_BASIS_OPTIONS,
  type VolumeBasis,
} from './calculator-utils';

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
  onLowerChange: (value: string) => void;
  onUpperChange: (value: string) => void;
  onStepLower: (delta: -1 | 1) => void;
  onStepUpper: (delta: -1 | 1) => void;
  onBlurLower: () => void;
  onBlurUpper: () => void;
  onExitFullRange: () => void;
  basis: VolumeBasis;
  onBasisChange: (basis: VolumeBasis) => void;
  volume24hUsd: number | null;
  volume7dAvgUsd: number | null;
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
  onLowerChange,
  onUpperChange,
  onStepLower,
  onStepUpper,
  onBlurLower,
  onBlurUpper,
  onExitFullRange,
  basis,
  onBasisChange,
  volume24hUsd,
  volume7dAvgUsd,
  dailyVolumeUsd,
  horizon,
  onHorizonChange,
  isModified,
  onReset,
}: RangeCalculatorFormProps) {
  const ids = {
    deposit: useId(),
    depositError: useId(),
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
              className="h-6 px-2 text-xs text-muted-foreground hover:text-foreground"
            >
              <RotateCcw className="size-3" aria-hidden="true" />
              Reset
            </Button>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor={ids.deposit} className="text-xs font-medium">
              Deposit (USD)
            </label>

            <div className="flex items-center gap-1">
              {DEPOSIT_PRESETS.map((item) => {
                const selected = deposit.replace(/[$,\s]/g, '') === item.value;

                return (
                  <button
                    key={item.value}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => onDepositChange(item.value)}
                    className={cn(
                      'cursor-pointer rounded-md border px-1.5 py-0.5 text-[0.7rem] font-medium tabular outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/50',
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

        <fieldset className="flex flex-col gap-2.5">
          <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
            <legend className="text-xs font-medium">Price range</legend>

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
                  'h-7 cursor-pointer rounded-md px-1.5 text-xs font-medium whitespace-nowrap text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50',
                  preset === option.id && 'bg-card text-foreground shadow-xs',
                )}
              >
                {option.label}
              </button>
            ))}
          </div>

          {preset === 'full' ? (
            <div className="flex items-center justify-between gap-3 rounded-lg border border-dashed bg-secondary/40 px-3 py-2.5 text-xs">
              <div className="flex flex-col gap-0.5">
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
                className="h-7 shrink-0 px-2.5 text-xs"
              >
                Customize
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {(
                [
                  {
                    id: ids.lower,
                    label: 'Min price',
                    value: lowerText,
                    delta: lowerDelta,
                    invalid: bounds.lowerInvalid,
                    onChange: onLowerChange,
                    onStep: onStepLower,
                    onBlur: onBlurLower,
                  },
                  {
                    id: ids.upper,
                    label: 'Max price',
                    value: upperText,
                    delta: upperDelta,
                    invalid: bounds.upperInvalid,
                    onChange: onUpperChange,
                    onStep: onStepUpper,
                    onBlur: onBlurUpper,
                  },
                ] as const
              ).map((field) => (
                <div key={field.id} className="flex flex-col gap-1.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <label
                      htmlFor={field.id}
                      className="text-xs text-muted-foreground"
                    >
                      {field.label}
                    </label>

                    {field.delta !== null && (
                      <span className="text-[0.7rem] text-muted-foreground tabular">
                        {formatPercent(field.delta, { signed: true })}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    <Hint
                      label={`Decrease ${field.label.toLowerCase()} by 1 tick`}
                    >
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        onClick={() => field.onStep(-1)}
                        aria-label={`Decrease ${field.label.toLowerCase()} by 1 tick`}
                        className="size-9 shrink-0 max-sm:size-10"
                      >
                        <Minus className="size-3.5" aria-hidden="true" />
                      </Button>
                    </Hint>

                    <Input
                      id={field.id}
                      inputMode="decimal"
                      autoComplete="off"
                      placeholder={formatTokenPrice(spotPrice)}
                      value={field.value}
                      onChange={(event) => field.onChange(event.target.value)}
                      onBlur={field.onBlur}
                      aria-invalid={field.invalid || undefined}
                      aria-describedby={ids.rangeHint}
                      className="min-w-0 flex-1 px-2 text-center tabular"
                    />

                    <Hint
                      label={`Increase ${field.label.toLowerCase()} by 1 tick`}
                    >
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        onClick={() => field.onStep(1)}
                        aria-label={`Increase ${field.label.toLowerCase()} by 1 tick`}
                        className="size-9 shrink-0 max-sm:size-10"
                      >
                        <Plus className="size-3.5" aria-hidden="true" />
                      </Button>
                    </Hint>
                  </div>
                </div>
              ))}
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
        </fieldset>
      </div>

      <div className="flex flex-col gap-4 border-t pt-4">
        <h3 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
          Assumptions
        </h3>

        <div className="flex flex-col gap-1.5">
          <div className="flex items-baseline justify-between gap-2">
            <span id={ids.volumeLabel} className="text-xs font-medium">
              Daily volume
            </span>

            {dailyVolumeUsd !== null && (
              <span className="text-xs text-muted-foreground tabular">
                {`${formatUsd(dailyVolumeUsd)} / day`}
              </span>
            )}
          </div>

          {volume7dAvgUsd === null ? (
            <p className="text-xs text-muted-foreground">
              {`Using last 24h (${formatUsd(volume24hUsd)}). A 7-day average needs at least 7 full days of history.`}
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
