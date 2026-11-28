import { ChartSkeleton, StatsSkeleton } from '@/components/data/skeletons';
import { Skeleton } from '@/components/ui';

export default function ExchangeLoading() {
  return (
    <div
      className="flex flex-col gap-6 pt-6 pb-16"
      aria-busy="true"
      aria-label="Loading exchange"
    >
      <Skeleton className="h-3 w-32" />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] xl:grid-cols-[minmax(0,24rem)_minmax(0,1fr)]">
        <div className="flex flex-col gap-5">
          <div className="flex items-center gap-3">
            <Skeleton className="size-9 rounded-full" />

            <Skeleton className="h-6 w-40" />
          </div>

          <Skeleton className="h-10 w-56" />

          <Skeleton className="h-2 w-full" />

          <StatsSkeleton items={6} className="grid-cols-1 sm:grid-cols-1" />
        </div>

        <ChartSkeleton />
      </div>
    </div>
  );
}
