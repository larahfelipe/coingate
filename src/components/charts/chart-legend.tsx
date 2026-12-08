import { useCallback, useRef } from 'react';

import { cn } from '@/lib/utils';

// The chart writes the hovered values into these spans directly, so moving
// the crosshair does not re-render React.
export function useChartLegend() {
  const valueRef = useRef<HTMLSpanElement>(null);
  const timeRef = useRef<HTMLSpanElement>(null);
  const extraRef = useRef<HTMLSpanElement>(null);

  const write = useCallback((value: string, time: string, extra = '') => {
    if (valueRef.current) valueRef.current.textContent = value;
    if (timeRef.current) timeRef.current.textContent = time;
    if (extraRef.current) extraRef.current.textContent = extra;
  }, []);

  return { valueRef, timeRef, extraRef, write };
}

type ChartLegendProps = {
  valueRef: React.Ref<HTMLSpanElement>;
  timeRef: React.Ref<HTMLSpanElement>;
  extraLabel?: string;
  extraRef?: React.Ref<HTMLSpanElement>;
  className?: string;
};

export function ChartLegend({
  valueRef,
  timeRef,
  extraLabel,
  extraRef,
  className,
}: ChartLegendProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'flex min-h-9 flex-wrap items-end justify-between gap-x-4 gap-y-1',
        className,
      )}
    >
      <div className="flex flex-col">
        <span ref={valueRef} className="text-sm font-semibold tabular" />

        <span
          ref={timeRef}
          className="text-[0.7rem] text-muted-foreground tabular"
        />
      </div>

      {extraLabel && (
        <div className="flex flex-col items-end">
          <span className="flex items-center gap-1.5 text-[0.7rem] text-muted-foreground">
            <span className="size-2 rounded-[2px] bg-muted-foreground/30" />

            {extraLabel}
          </span>

          <span ref={extraRef} className="text-xs font-medium tabular" />
        </div>
      )}
    </div>
  );
}
