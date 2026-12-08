import { formatPercent, isFiniteNumber } from '@/lib/format';
import { cn } from '@/lib/utils';

type PercentChangeProps = {
  value: number | null | undefined;
  period?: string;
  className?: string;
};

// Changes are shown with two decimals, so anything that rounds to 0.00% is
// coloured as flat rather than contradicting its unsigned label.
const FLAT_BELOW = 0.005;

export const trendClass = (value: number | null | undefined) =>
  !isFiniteNumber(value) || Math.abs(value) < FLAT_BELOW
    ? 'text-muted-foreground'
    : value > 0
      ? 'text-up'
      : 'text-down';

export function PercentChange({
  value,
  period,
  className,
}: PercentChangeProps) {
  return (
    <span className={cn('tabular font-medium', trendClass(value), className)}>
      {formatPercent(value, { signed: true })}

      {period && (
        <span className="ml-1 text-[0.85em] font-normal text-muted-foreground">
          {period}
        </span>
      )}
    </span>
  );
}
