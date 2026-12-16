'use client';

import { Minus, Plus } from 'lucide-react';

import { Button, Hint, Input } from '@/components/ui';
import { formatPercent, formatTokenPrice } from '@/lib/format';

type PriceBoundFieldProps = {
  id: string;
  label: string;
  value: string;
  delta: number | null;
  spotPrice: number;
  tickSpacing: number;
  invalid: boolean;
  hintId: string;
  canStepDown: boolean;
  canStepUp: boolean;
  onChange: (value: string) => void;
  onStep: (delta: -1 | 1) => void;
  onBlur: () => void;
};

export function PriceBoundField({
  id,
  label,
  value,
  delta,
  spotPrice,
  tickSpacing,
  invalid,
  hintId,
  canStepDown,
  canStepUp,
  onChange,
  onStep,
  onBlur,
}: PriceBoundFieldProps) {
  const stepUnit =
    tickSpacing === 1 ? '1 tick' : `1 tick step (${tickSpacing} ticks)`;
  const lowerLabel = label.toLowerCase();

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="text-xs text-muted-foreground">
          {label}
        </label>

        {delta !== null && (
          <span className="text-[0.7rem] text-muted-foreground tabular">
            {formatPercent(delta, { signed: true })}
          </span>
        )}
      </div>

      <div className="flex items-center gap-1.5">
        <Hint
          label={`Decrease ${lowerLabel} by ${stepUnit}`}
          disabled={!canStepDown}
        >
          <Button
            type="button"
            variant="outline"
            size="icon"
            disabled={!canStepDown}
            onClick={() => onStep(-1)}
            aria-label={`Decrease ${lowerLabel} by ${stepUnit}`}
            className="size-9 shrink-0 max-sm:size-10"
          >
            <Minus className="size-3.5" aria-hidden="true" />
          </Button>
        </Hint>

        <Input
          id={id}
          inputMode="decimal"
          autoComplete="off"
          maxLength={40}
          placeholder={formatTokenPrice(spotPrice)}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onBlur={onBlur}
          aria-invalid={invalid || undefined}
          aria-describedby={hintId}
          className="min-w-0 flex-1 px-2.5 text-center tabular"
        />

        <Hint
          label={`Increase ${lowerLabel} by ${stepUnit}`}
          disabled={!canStepUp}
        >
          <Button
            type="button"
            variant="outline"
            size="icon"
            disabled={!canStepUp}
            onClick={() => onStep(1)}
            aria-label={`Increase ${lowerLabel} by ${stepUnit}`}
            className="size-9 shrink-0 max-sm:size-10"
          >
            <Plus className="size-3.5" aria-hidden="true" />
          </Button>
        </Hint>
      </div>
    </div>
  );
}
