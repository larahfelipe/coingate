'use client';

import { type ReactNode, useId, useState } from 'react';

import {
  type ColumnVisibilityState,
  type Header,
  type ReactTable,
  type Row,
  type RowData,
  type SortingState,
  useTable,
} from '@tanstack/react-table';
import { ArrowDown, ArrowUp, ChevronDown, ChevronsUpDown } from 'lucide-react';

import { InfoTip } from '@/components/data/info-tip';
import {
  Button,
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

function DataTableHeaderCell<TData extends RowData>({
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
  const title =
    typeof column.columnDef.header === 'string'
      ? column.columnDef.header
      : column.id;
  const accessibleLabel =
    meta?.label && meta.label !== title ? meta.label : undefined;

  const content = header.isPlaceholder ? null : canSort ? (
    <button
      type="button"
      aria-label={accessibleLabel}
      onClick={column.getToggleSortingHandler()}
      className={cn(
        'group -my-2 inline-flex cursor-pointer items-center gap-1 rounded-sm py-2 outline-none transition-colors hover:text-foreground focus-visible:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50',
        meta?.align === 'right' && 'flex-row-reverse',
        sorted && 'text-foreground',
      )}
    >
      <table.FlexRender header={header} />

      <SortIcon
        aria-hidden="true"
        className={cn(
          'size-3 shrink-0',
          !sorted &&
            'opacity-65 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100',
        )}
      />
    </button>
  ) : accessibleLabel ? (
    <>
      <span aria-hidden="true">
        <table.FlexRender header={header} />
      </span>

      <span className="sr-only">{accessibleLabel}</span>
    </>
  ) : (
    <table.FlexRender header={header} />
  );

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
      {meta?.hint && !header.isPlaceholder ? (
        <span
          className={cn(
            'inline-flex items-center gap-1.5',
            meta.align === 'right' && 'justify-end',
          )}
        >
          {content}

          <InfoTip label={meta.label ?? title}>{meta.hint}</InfoTip>
        </span>
      ) : (
        content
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
    <TableRow
      className={cn('group/row [transform:translateZ(0)]', className)}
      {...props}
    >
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
  empty?: ReactNode;
  collapsedRows?: number;
  rowNoun?: string;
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
  empty,
  collapsedRows,
  rowNoun = 'rows',
  className,
}: DataTableProps<TData>) {
  const tableId = useId();
  const [expanded, setExpanded] = useState(false);
  const [sorting, setSorting] = useState(initialSorting);

  const table = useTable({
    features: dataTableFeatures,
    columns,
    data,
    getRowId: getRowId ? (row, index) => getRowId(row, index) : undefined,
    state: { sorting, columnVisibility: initialColumnVisibility },
    onSortingChange: setSorting,
    enableMultiSort: false,
    enableSortingRemoval: initialSorting.length === 0,
  });

  const allRows = table.getRowModel().rows;
  const collapsible =
    collapsedRows !== undefined && allRows.length > collapsedRows;
  const rows =
    collapsible && !expanded ? allRows.slice(0, collapsedRows) : allRows;

  return (
    <>
      <Table id={tableId} aria-label={label} className={className}>
        <DataTableHeader table={table} />

        {rows.length > 0 && (
          <TableBody>
            {rows.map((row) => (
              <DataTableRow
                key={row.id}
                row={row}
                table={table}
                className="relative"
              />
            ))}
          </TableBody>
        )}
      </Table>

      {rows.length === 0 && empty && <div className="border-t">{empty}</div>}

      {collapsible && (
        <div className="flex justify-center border-t p-2">
          <Button
            variant="ghost"
            size="sm"
            aria-expanded={expanded}
            aria-controls={tableId}
            onClick={() => setExpanded((current) => !current)}
            className="text-muted-foreground"
          >
            {expanded
              ? `Show first ${collapsedRows} ${rowNoun}`
              : `Show all ${allRows.length} ${rowNoun}`}

            <ChevronDown
              aria-hidden="true"
              className={cn('transition-transform', expanded && 'rotate-180')}
            />
          </Button>
        </div>
      )}
    </>
  );
}
