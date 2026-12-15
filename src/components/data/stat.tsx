import { type ReactNode } from 'react';

import { cn } from '@/lib/utils';

import { EstimateTag } from './estimate-tag';
import { InfoTip } from './info-tip';

type StatProps = {
  label: string;
  value: ReactNode;
  hint?: string;
  sub?: ReactNode;
  estimate?: boolean;
  truncate?: boolean;
  className?: string;
};

export function Stat({
  label,
  value,
  hint,
  sub,
  estimate = false,
  truncate = true,
  className,
}: StatProps) {
  return (
    <div className={cn('flex min-w-0 flex-col gap-1', className)}>
      <dt className="flex min-w-0 flex-wrap items-center gap-1 text-xs text-muted-foreground">
        <span>{label}</span>

        {estimate && <EstimateTag />}

        {hint && <InfoTip label={label}>{hint}</InfoTip>}
      </dt>

      <dd
        className={cn('text-sm font-semibold tabular', truncate && 'truncate')}
      >
        {value}
      </dd>

      {sub && <dd className="text-xs tabular">{sub}</dd>}
    </div>
  );
}

export function StatList({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <dl
      className={cn(
        'grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-3 lg:grid-cols-4',
        className,
      )}
    >
      {children}
    </dl>
  );
}

export function StatRow({
  label,
  value,
  hint,
  footer,
  estimate = false,
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  footer?: ReactNode;
  estimate?: boolean;
}) {
  // Single wrapper div inside <dl> keeps valid HTML5 <dt>/<dd> grouping.
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 py-2.5 text-sm">
      <dt className="flex min-w-0 flex-wrap items-center gap-1 text-muted-foreground">
        <span>{label}</span>

        {estimate && <EstimateTag />}

        {hint && <InfoTip label={label}>{hint}</InfoTip>}
      </dt>

      <dd className="min-w-0 text-right font-medium tabular">{value}</dd>

      {footer && <dd className="col-span-2 min-w-0">{footer}</dd>}
    </div>
  );
}
