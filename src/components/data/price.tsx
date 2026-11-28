import { formatPrice, formatPricePlain } from '@/lib/format';
import { cn } from '@/lib/utils';

type PriceProps = {
  value: number | null | undefined;
  className?: string;
};

export function Price({ value, className }: PriceProps) {
  const display = formatPrice(value);
  const plain = formatPricePlain(value);

  if (display === plain) {
    return <span className={cn('tabular', className)}>{display}</span>;
  }

  return (
    <span className={cn('tabular', className)} title={plain}>
      <span aria-hidden="true">{display}</span>

      <span className="sr-only">{plain}</span>
    </span>
  );
}
