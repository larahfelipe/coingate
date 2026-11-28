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
  className?: string;
};

export function Stat({
  label,
  value,
  hint,
  sub,
  estimate = false,
  className,
}: StatProps) {
  return (
    <div className={cn('flex min-w-0 flex-col gap-1', className)}>
      <dt className="flex items-center gap-1 text-xs text-muted-foreground">
        {label}

        {estimate && <EstimateTag />}

        {hint && <InfoTip label={label}>{hint}</InfoTip>}
      </dt>

      <dd className="truncate text-sm font-semibold tabular">{value}</dd>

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
  estimate = false,
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  estimate?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-2.5 text-sm">
      <dt className="flex items-center gap-1 text-muted-foreground">
        {label}

        {estimate && <EstimateTag />}

        {hint && <InfoTip label={label}>{hint}</InfoTip>}
      </dt>

      <dd className="text-right font-medium tabular">{value}</dd>
    </div>
  );
}
