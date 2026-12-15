import { formatCompactUsd, formatUsd, isFiniteNumber } from '@/lib/format';
import { cn } from '@/lib/utils';

type CompactUsdProps = {
  value: number | null | undefined;
  className?: string;
};

export function CompactUsd({ value, className }: CompactUsdProps) {
  const compact = formatCompactUsd(value);
  const full = isFiniteNumber(value) ? formatUsd(value) : undefined;

  return (
    <span
      title={full && full !== compact ? full : undefined}
      className={cn('tabular', className)}
    >
      {compact}
    </span>
  );
}
