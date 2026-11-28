'use client';

import { type ReactNode, useState } from 'react';

import {
  type ColumnVisibilityState,
  type Header,
  type ReactTable,
  type Row,
  type RowData,
  type SortingState,
  useTable,
} from '@tanstack/react-table';
import { ArrowDown, ArrowUp, ChevronsUpDown } from 'lucide-react';

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui';
import { cn } from '@/lib/utils';

import {
  type DataColumns,
  dataTableFeatures,
  type DataTableFeatures,
} from './features';

type TableInstance<TData extends RowData> = ReactTable<
  DataTableFeatures,
  TData
>;

const ARIA_SORT = { asc: 'ascending', desc: 'descending' } as const;

export function DataTableHeaderCell<TData extends RowData>({
  header,
  table,
}: {
  header: Header<DataTableFeatures, TData, unknown>;
  table: TableInstance<TData>;
}) {
  const { column } = header;
  const meta = column.columnDef.meta;
  const canSort = column.getCanSort();
  const sorted = column.getIsSorted();
  const SortIcon =
    sorted === 'asc' ? ArrowUp : sorted === 'desc' ? ArrowDown : ChevronsUpDown;

  return (
    <TableHead
      scope="col"
      aria-sort={sorted ? ARIA_SORT[sorted] : canSort ? 'none' : undefined}
      className={cn(
        meta?.align === 'right' && 'text-right',
        meta?.className,
        meta?.headerClassName,
      )}
    >
      {header.isPlaceholder ? null : canSort ? (
        <button
          type="button"
          onClick={column.getToggleSortingHandler()}
          className={cn(
            'group inline-flex cursor-pointer items-center gap-1 rounded-sm transition-colors hover:text-foreground',
            meta?.align === 'right' && 'flex-row-reverse',
            sorted && 'text-foreground',
          )}
        >
          <table.FlexRender header={header} />

          <SortIcon
            aria-hidden="true"
            className={cn(
              'size-3 shrink-0',
              !sorted && 'opacity-0 transition-opacity group-hover:opacity-60',
            )}
          />
        </button>
      ) : (
        <table.FlexRender header={header} />
      )}
    </TableHead>
  );
}

export function DataTableHeader<TData extends RowData>({
  table,
  className,
}: {
  table: TableInstance<TData>;
  className?: string;
}) {
  return (
    <TableHeader className={className}>
      {table.getHeaderGroups().map((group) => (
        <TableRow key={group.id} className="hover:bg-transparent">
          {group.headers.map((header) => (
            <DataTableHeaderCell
              key={header.id}
              header={header}
              table={table}
            />
          ))}
        </TableRow>
      ))}
    </TableHeader>
  );
}

export function DataTableRow<TData extends RowData>({
  row,
  table,
  className,
  ...props
}: {
  row: Row<DataTableFeatures, TData>;
  table: TableInstance<TData>;
  className?: string;
} & Omit<React.ComponentProps<'tr'>, 'children'>) {
  return (
    <TableRow className={cn('group/row', className)} {...props}>
      {row.getVisibleCells().map((cell) => {
        const meta = cell.column.columnDef.meta;
        return (
          <TableCell
            key={cell.id}
            className={cn(
              meta?.align === 'right' && 'text-right tabular',
              meta?.className,
            )}
          >
            <table.FlexRender cell={cell} />
          </TableCell>
        );
      })}
    </TableRow>
  );
}

type DataTableProps<TData extends RowData> = {
  data: TData[];
  columns: DataColumns<TData>;
  label: string;
  getRowId?: (row: TData, index: number) => string;
  initialSorting?: SortingState;
  initialColumnVisibility?: ColumnVisibilityState;
  globalFilter?: string;
  searchColumns?: readonly string[];
  empty?: ReactNode;
  className?: string;
};

const NO_SORTING: SortingState = [];
const ALL_VISIBLE: ColumnVisibilityState = {};

export function DataTable<TData extends RowData>({
  data,
  columns,
  label,
  getRowId,
  initialSorting = NO_SORTING,
  initialColumnVisibility = ALL_VISIBLE,
  globalFilter = '',
  searchColumns,
  empty,
  className,
}: DataTableProps<TData>) {
  const [sorting, setSorting] = useState(initialSorting);
  const [columnVisibility, setColumnVisibility] = useState(
    initialColumnVisibility,
  );

  const table = useTable({
    features: dataTableFeatures,
    columns,
    data,
    getRowId: getRowId ? (row, index) => getRowId(row, index) : undefined,
    state: { sorting, globalFilter, columnVisibility },
    onSortingChange: setSorting,
    onColumnVisibilityChange: setColumnVisibility,
    globalFilterFn: 'includesString',
    getColumnCanGlobalFilter: (column) =>
      searchColumns?.includes(column.id) ?? false,
    enableSortingRemoval: initialSorting.length === 0,
  });

  const rows = table.getRowModel().rows;

  return (
    <Table aria-label={label} className={className}>
      <DataTableHeader table={table} />

      <TableBody>
        {rows.length ? (
          rows.map((row) => (
            <DataTableRow
              key={row.id}
              row={row}
              table={table}
              className="relative"
            />
          ))
        ) : (
          <TableRow className="hover:bg-transparent">
            <TableCell
              colSpan={table.getVisibleLeafColumns().length}
              className="p-0"
            >
              {empty}
            </TableCell>
          </TableRow>
        )}
      </TableBody>
    </Table>
  );
}
