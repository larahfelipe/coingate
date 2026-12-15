import { ChartSkeleton, StatRowsSkeleton } from '@/components/data/skeletons';
import { Skeleton } from '@/components/ui';

export default function CoinLoading() {
  return (
    <div
      role="status"
      aria-busy="true"
      className="flex flex-col gap-6 pt-6 pb-16"
    >
      <span className="sr-only">Loading coin</span>

      <Skeleton className="h-4 w-32" />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] xl:grid-cols-[minmax(0,24rem)_minmax(0,1fr)]">
        <div className="flex flex-col gap-5">
          <div className="flex items-center gap-3">
            <Skeleton className="size-9 rounded-full" />

            <Skeleton className="h-6 w-40" />
          </div>

          <Skeleton className="h-10 w-56" />

          <Skeleton className="h-2 w-full" />

          <StatRowsSkeleton rows={7} />
        </div>

        <ChartSkeleton />
      </div>
    </div>
  );
}
