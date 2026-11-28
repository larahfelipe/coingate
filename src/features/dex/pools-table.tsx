'use client';

import {
  type ColumnVisibilityState,
  type SortingState,
} from '@tanstack/react-table';
import { Droplets } from 'lucide-react';

import { DataTable } from '@/components/data-table/data-table';
import { EmptyState } from '@/components/data/states';
import { type Pool } from '@/types';

import { POOL_COLUMNS } from './pool-columns';

type PoolsTableProps = {
  pools: Pool[];
  label: string;
  compact?: boolean;
  initialSorting?: SortingState;
  emptyTitle?: string;
};

const COMPACT_HIDDEN: ColumnVisibilityState = {
  change_m5: false,
  change_h6: false,
  fdvUsd: false,
};
const DEFAULT_HIDDEN: ColumnVisibilityState = { change_m5: false };

export function PoolsTable({
  pools,
  label,
  compact = false,
  initialSorting,
  emptyTitle = 'No pools found',
}: PoolsTableProps) {
  return (
    <DataTable
      data={pools}
      columns={POOL_COLUMNS}
      label={label}
      getRowId={(pool) => pool.id}
      initialSorting={initialSorting}
      initialColumnVisibility={compact ? COMPACT_HIDDEN : DEFAULT_HIDDEN}
      empty={<EmptyState icon={Droplets} title={emptyTitle} />}
    />
  );
}
