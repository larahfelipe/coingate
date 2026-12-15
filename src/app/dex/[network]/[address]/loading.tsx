import {
  CardSkeleton,
  ChartSkeleton,
  StatsSkeleton,
  TableSkeleton,
} from '@/components/data/skeletons';
import { Skeleton } from '@/components/ui';

export default function PoolLoading() {
  return (
    <div
      className="flex flex-col gap-6 pt-6 pb-16"
      aria-busy="true"
      aria-label="Loading pool"
    >
      <Skeleton className="h-4 w-48" />

      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-3">
          <Skeleton className="size-8 rounded-full" />

          <Skeleton className="h-7 w-48" />
        </div>

        <Skeleton className="h-9 w-40" />

        <Skeleton className="h-4 w-56" />
      </div>

      <StatsSkeleton items={6} className="lg:grid-cols-6" />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <ChartSkeleton />

        <div className="flex flex-col gap-6">
          <CardSkeleton />

          <CardSkeleton />
        </div>
      </div>

      <TableSkeleton rows={8} />
    </div>
  );
}
