import { formatPrice, isFiniteNumber } from '@/lib/format';
import { cn } from '@/lib/utils';

import { Price } from './price';

type RangeBarProps = {
  low: number | null;
  high: number | null;
  current: number | null;
  period: string;
  label: string;
  className?: string;
};

export function RangeBar({
  low,
  high,
  current,
  period,
  label,
  className,
}: RangeBarProps) {
  if (
    !isFiniteNumber(low) ||
    !isFiniteNumber(high) ||
    !isFiniteNumber(current) ||
    low > high
  ) {
    return null;
  }

  const span = high - low;
  const clampedCurrent = Math.min(Math.max(current, low), high);
  const ratio =
    Number.isFinite(span) && span > 0 ? (clampedCurrent - low) / span : 0.5;
  const position = Number.isFinite(ratio)
    ? Math.min(1, Math.max(0, ratio))
    : 0.5;

  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <div
        role="meter"
        aria-label={label}
        aria-valuemin={low}
        aria-valuemax={high}
        aria-valuenow={clampedCurrent}
        aria-valuetext={`${formatPrice(current)} (${period} range ${formatPrice(low)} to ${formatPrice(high)})`}
        className="relative h-1.5 rounded-full bg-gradient-to-r from-down/50 via-muted-foreground/30 to-up/50"
      >
        <span
          aria-hidden="true"
          style={{ left: `${position * 100}%` }}
          className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-background bg-foreground shadow-sm"
        />
      </div>

      <div className="flex flex-wrap justify-between gap-x-3 gap-y-1 text-xs text-muted-foreground">
        <span>
          {`${period} low `}

          <Price value={low} className="text-foreground" />
        </span>

        <span>
          {`${period} high `}

          <Price value={high} className="text-foreground" />
        </span>
      </div>
    </div>
  );
}
