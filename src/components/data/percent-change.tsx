import { formatPercent, isFiniteNumber } from '@/lib/format';
import { cn } from '@/lib/utils';

type PercentChangeProps = {
  value: number | null | undefined;
  className?: string;
};

export const trendClass = (value: number | null | undefined) =>
  !isFiniteNumber(value) || value === 0
    ? 'text-muted-foreground'
    : value > 0
      ? 'text-up'
      : 'text-down';

export function PercentChange({ value, className }: PercentChangeProps) {
  return (
    <span className={cn('tabular font-medium', trendClass(value), className)}>
      {formatPercent(value, { signed: true })}
    </span>
  );
}
