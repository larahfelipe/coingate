import {
  columnFilteringFeature,
  type ColumnHelper,
  columnVisibilityFeature,
  createColumnHelper,
  createFilteredRowModel,
  createSortedRowModel,
  filterFn_includesString,
  globalFilteringFeature,
  type RowData,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_basic,
  sortFn_datetime,
  sortFn_text,
  tableFeatures,
} from '@tanstack/react-table';

export type DataColumnMeta = {
  align?: 'left' | 'right';
  label?: string;
  hint?: string;
  className?: string;
  headerClassName?: string;
};

export const dataTableFeatures = tableFeatures({
  columnMeta: {} as DataColumnMeta,
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: {
    basic: sortFn_basic,
    alphanumeric: sortFn_alphanumeric,
    text: sortFn_text,
    datetime: sortFn_datetime,
  },
  columnFilteringFeature,
  globalFilteringFeature,
  filteredRowModel: createFilteredRowModel(),
  filterFns: { includesString: filterFn_includesString },
  columnVisibilityFeature,
});

export type DataTableFeatures = typeof dataTableFeatures;

export type DataColumns<TData extends RowData> = ReturnType<
  ColumnHelper<DataTableFeatures, TData>['columns']
>;

export const createDataColumnHelper = <TData extends RowData>() =>
  createColumnHelper<DataTableFeatures, TData>();

export const numericValue = (value: number | null | undefined) =>
  value ?? undefined;
