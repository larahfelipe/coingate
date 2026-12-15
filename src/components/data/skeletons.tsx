import { Skeleton } from '@/components/ui';
import { cn } from '@/lib/utils';

export function TableSkeleton({
  rows = 10,
  className,
}: {
  rows?: number;
  className?: string;
}) {
  return (
    <div
      role="status"
      aria-busy="true"
      className={cn(
        'flex flex-col divide-y rounded-xl border bg-card',
        className,
      )}
    >
      <span className="sr-only">Loading table</span>

      <div className="flex h-10 items-center gap-4 px-4">
        <Skeleton className="h-3 w-24" />

        <Skeleton className="ml-auto h-3 w-16" />

        <Skeleton className="h-3 w-16" />
      </div>

      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="flex h-14 items-center gap-4 px-4">
          <Skeleton className="size-6 rounded-full" />

          <Skeleton className="h-3.5 w-32" />

          <Skeleton className="ml-auto h-3.5 w-20" />

          <Skeleton className="h-3.5 w-14 max-sm:hidden" />

          <Skeleton className="h-3.5 w-24 max-md:hidden" />
        </div>
      ))}
    </div>
  );
}

export function CardSkeleton({ className }: { className?: string }) {
  return (
    <div
      role="status"
      aria-busy="true"
      className={cn(
        'flex flex-col gap-4 rounded-xl border bg-card p-5',
        className,
      )}
    >
      <span className="sr-only">Loading card</span>

      <Skeleton className="h-3.5 w-28" />

      <div className="flex flex-col gap-3">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="flex items-center gap-3">
            <Skeleton className="size-6 rounded-full" />

            <Skeleton className="h-3.5 flex-1" />

            <Skeleton className="h-3.5 w-14" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function ChartSkeleton({ className }: { className?: string }) {
  return (
    <div
      role="status"
      aria-busy="true"
      className={cn(
        'flex flex-col gap-4 rounded-xl border bg-card p-5',
        className,
      )}
    >
      <span className="sr-only">Loading chart</span>

      <div className="flex justify-between gap-3">
        <Skeleton className="h-3.5 w-24" />

        <Skeleton className="h-7 w-40 sm:w-48" />
      </div>

      <Skeleton className="h-80 w-full" />
    </div>
  );
}

export function StatsSkeleton({
  items = 8,
  className,
}: {
  items?: number;
  className?: string;
}) {
  return (
    <div
      role="status"
      aria-busy="true"
      className={cn(
        'grid grid-cols-2 gap-5 rounded-xl border bg-card p-5 sm:grid-cols-2 lg:grid-cols-4',
        className,
      )}
    >
      <span className="sr-only">Loading statistics</span>

      {Array.from({ length: items }, (_, index) => (
        <div key={index} className="flex flex-col gap-2">
          <Skeleton className="h-3 w-16" />

          <Skeleton className="h-4 w-24" />
        </div>
      ))}
    </div>
  );
}

export function StatRowsSkeleton({
  rows = 6,
  className,
}: {
  rows?: number;
  className?: string;
}) {
  return (
    <div
      role="status"
      aria-busy="true"
      className={cn('divide-y rounded-xl border bg-card px-5 py-2', className)}
    >
      <span className="sr-only">Loading statistics</span>

      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="flex items-center justify-between py-3">
          <Skeleton className="h-3.5 w-28" />

          <Skeleton className="h-3.5 w-20" />
        </div>
      ))}
    </div>
  );
}

export function CalculatorSkeleton({ className }: { className?: string }) {
  return (
    <div
      role="status"
      aria-busy="true"
      className={cn(
        'grid gap-6 rounded-xl border bg-card p-5 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]',
        className,
      )}
    >
      <span className="sr-only">Loading range calculator</span>

      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-3.5 w-24" />

          <Skeleton className="h-9 w-full" />
        </div>

        <div className="flex flex-col gap-2">
          <Skeleton className="h-3.5 w-24" />

          <Skeleton className="h-8 w-full" />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1">
            <Skeleton className="h-9 w-full" />

            <Skeleton className="h-9 w-full" />
          </div>
        </div>

        <Skeleton className="h-8 w-full" />

        <Skeleton className="h-8 w-full" />
      </div>

      <div className="flex flex-col gap-5">
        <div className="grid grid-cols-2 gap-4 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, index) => (
            <div key={index} className="flex flex-col gap-2">
              <Skeleton className="h-3 w-20" />

              <Skeleton className="h-5 w-24" />
            </div>
          ))}
        </div>

        <Skeleton className="h-60 w-full" />
      </div>
    </div>
  );
}
