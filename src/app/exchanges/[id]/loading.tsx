import {
  CardSkeleton,
  ChartSkeleton,
  StatsSkeleton,
  TableSkeleton,
} from '@/components/data/skeletons';
import { Skeleton } from '@/components/ui';

export default function ExchangeLoading() {
  return (
    <div
      role="status"
      aria-busy="true"
      className="flex flex-col gap-6 pt-6 pb-16"
    >
      <span className="sr-only">Loading exchange</span>

      <Skeleton className="h-4 w-36" />

      <div className="flex items-center gap-4">
        <Skeleton className="size-11 rounded-xl" />

        <div className="flex flex-col gap-2">
          <Skeleton className="h-7 w-44" />

          <Skeleton className="h-4 w-56" />
        </div>
      </div>

      <StatsSkeleton items={4} />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
        <ChartSkeleton />

        <CardSkeleton />
      </div>

      <TableSkeleton rows={8} />
    </div>
  );
}
