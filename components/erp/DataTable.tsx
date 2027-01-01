'use client'

import { labelVi } from '@/lib/labels-vi'
import React, { useMemo, useState } from 'react'
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  getPaginationRowModel,
  getFilteredRowModel,
  flexRender,
  type ColumnDef,
  type SortingState,
  type VisibilityState,
} from '@tanstack/react-table'
import {
  Search,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Columns3,
  ChevronLeft,
  ChevronRight,
  Download,
} from 'lucide-react'
import { EmptyState, LoadingState, ErrorBanner } from './ui'

interface DataTableProps<TData> {
  data: TData[]
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  columns: ColumnDef<TData, any>[]
  loading?: boolean
  error?: string
  onRetry?: () => void
  searchPlaceholder?: string
  searchValue?: string
  onSearchChange?: (val: string) => void
  toolbarLeft?: React.ReactNode
  toolbarRight?: React.ReactNode
  onExport?: () => void
  exportLabel?: string
  onRowClick?: (row: TData) => void
  emptyTitle?: string
  emptyDescription?: string
  pageSize?: number
  // Optional server-side pagination
  serverPagination?: {
    page: number
    totalPages: number
    totalItems?: number
    onPageChange: (page: number) => void
  }
  maxHeightClass?: string
}

export function DataTable<TData>({
  data,
  columns,
  loading = false,
  error,
  onRetry,
  searchPlaceholder = 'Tìm kiếm…',
  searchValue,
  onSearchChange,
  toolbarLeft,
  toolbarRight,
  onExport,
  exportLabel = 'Xuất Excel',
  onRowClick,
  emptyTitle,
  emptyDescription,
  pageSize = 20,
  serverPagination,
  maxHeightClass = 'max-h-[calc(100dvh-290px)]',
}: DataTableProps<TData>) {
  const [sorting, setSorting] = useState<SortingState>([])
  const [localFilter, setLocalFilter] = useState('')
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({})
  const [colMenuOpen, setColMenuOpen] = useState(false)

  const isServerSearch = onSearchChange !== undefined
  const activeQuery = isServerSearch ? searchValue ?? '' : localFilter

  const table = useReactTable({
    defaultColumn: { cell: ({ getValue }) => { const value = getValue(); return typeof value === 'string' ? labelVi(value) : value == null ? '—' : String(value) } },
    data,
    columns,
    state: {
      sorting,
      columnVisibility,
      ...(!isServerSearch ? { globalFilter: localFilter } : {}),
    },
    onSortingChange: setSorting,
    onColumnVisibilityChange: setColumnVisibility,
    onGlobalFilterChange: setLocalFilter,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    ...(serverPagination ? {} : { getPaginationRowModel: getPaginationRowModel() }),
    initialState: {
      pagination: { pageSize },
    },
  })

  const toggleableCols = useMemo(
    () => table.getAllLeafColumns().filter((c) => c.getCanHide()),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [table, columns]
  )

  const rows = table.getRowModel().rows

  return (
    <div className="erp-card overflow-hidden">
      {/* Unified Toolbar */}
      <div className="flex flex-wrap items-center gap-2 px-3.5 py-2.5 border-b border-[var(--erp-border)] bg-[var(--erp-surface)]">
        <div className="relative flex-1 min-w-[180px] max-w-xs">
          <Search className="w-3.5 h-3.5 text-[var(--erp-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            value={activeQuery}
            onChange={(e) => {
              if (isServerSearch) onSearchChange(e.target.value)
              else setLocalFilter(e.target.value)
            }}
            placeholder={searchPlaceholder}
            className="erp-input w-full pl-8 py-1.5 text-xs"
          />
        </div>
        {toolbarLeft}
        <div className="flex-1" />
        {toolbarRight}

        {/* Column Visibility Picker */}
        {toggleableCols.length > 0 && (
          <div className="relative">
            <button
              type="button"
              onClick={() => setColMenuOpen((v) => !v)}
              className="erp-btn erp-btn-outline erp-btn-sm"
              aria-expanded={colMenuOpen}
            >
              <Columns3 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Cột</span>
            </button>
            {colMenuOpen && (
              <>
                <div className="fixed inset-0 z-20" onClick={() => setColMenuOpen(false)} />
                <div className="absolute right-0 mt-1.5 w-48 erp-card shadow-lg z-30 p-1.5 space-y-0.5">
                  <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--erp-muted)]">
                    Hiển thị cột
                  </div>
                  {toggleableCols.map((col) => (
                    <label
                      key={col.id}
                      className="flex items-center gap-2 px-2 py-1.5 rounded text-xs cursor-pointer hover:bg-[var(--erp-surface-hover)]"
                    >
                      <input
                        type="checkbox"
                        checked={col.getIsVisible()}
                        onChange={col.getToggleVisibilityHandler()}
                        className="rounded border-[var(--erp-border-strong)]"
                      />
                      <span className="truncate">
                        {typeof col.columnDef.header === 'string'
                          ? col.columnDef.header
                          : col.id}
                      </span>
                    </label>
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {onExport && (
          <button type="button" onClick={onExport} className="erp-btn erp-btn-outline erp-btn-sm">
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{exportLabel}</span>
          </button>
        )}
      </div>

      {/* Table Body */}
      {error ? (
        <div className="p-4">
          <ErrorBanner message={error} onRetry={onRetry} />
        </div>
      ) : loading ? (
        <LoadingState rows={6} />
      ) : rows.length === 0 ? (
        <EmptyState title={emptyTitle} description={emptyDescription} />
      ) : (
        <div className={`overflow-auto ${maxHeightClass}`}>
          <table className="erp-table">
            <thead>
              {table.getHeaderGroups().map((hg) => (
                <tr key={hg.id}>
                  {hg.headers.map((header) => {
                    const canSort = header.column.getCanSort()
                    const sortDir = header.column.getIsSorted()
                    const meta = header.column.columnDef.meta as { align?: 'left' | 'right' | 'center' } | undefined
                    const alignCls =
                      meta?.align === 'right'
                        ? 'text-right'
                        : meta?.align === 'center'
                          ? 'text-center'
                          : 'text-left'
                    return (
                      <th key={header.id} className={alignCls}>
                        {header.isPlaceholder ? null : canSort ? (
                          <button
                            type="button"
                            onClick={header.column.getToggleSortingHandler()}
                            className={`inline-flex items-center gap-1 hover:text-[var(--erp-ink)] transition-colors ${
                              meta?.align === 'right' ? 'flex-row-reverse' : ''
                            }`}
                          >
                            <span>{flexRender(header.column.columnDef.header, header.getContext())}</span>
                            {sortDir === 'asc' ? (
                              <ArrowUp className="w-3 h-3 text-[var(--erp-primary)]" />
                            ) : sortDir === 'desc' ? (
                              <ArrowDown className="w-3 h-3 text-[var(--erp-primary)]" />
                            ) : (
                              <ArrowUpDown className="w-3 h-3 opacity-40" />
                            )}
                          </button>
                        ) : (
                          flexRender(header.column.columnDef.header, header.getContext())
                        )}
                      </th>
                    )
                  })}
                </tr>
              ))}
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr
                  key={row.id}
                  onClick={onRowClick ? () => onRowClick(row.original) : undefined}
                  tabIndex={onRowClick ? 0 : undefined}
                  onKeyDown={
                    onRowClick
                      ? (e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault()
                            onRowClick(row.original)
                          }
                        }
                      : undefined
                  }
                  className={onRowClick ? 'cursor-pointer focus:outline-none focus:bg-[var(--erp-primary-soft)]' : undefined}
                >
                  {row.getVisibleCells().map((cell) => {
                    const meta = cell.column.columnDef.meta as { align?: 'left' | 'right' | 'center' } | undefined
                    const alignCls =
                      meta?.align === 'right'
                        ? 'text-right'
                        : meta?.align === 'center'
                          ? 'text-center'
                          : 'text-left'
                    return (
                      <td key={cell.id} className={alignCls}>
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Footer Pagination */}
      {!loading && !error && rows.length > 0 && (() => {
        const curPage = serverPagination
          ? serverPagination.page
          : table.getState().pagination.pageIndex + 1
        const maxPages = serverPagination
          ? Math.max(1, serverPagination.totalPages)
          : Math.max(1, table.getPageCount())
        const goToPage = (next: number) =>
          serverPagination
            ? serverPagination.onPageChange(next)
            : table.setPageIndex(next - 1)
        return (
          <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 border-t border-[var(--erp-border)] bg-[var(--erp-surface-subtle)] text-xs text-[var(--erp-muted)]">
            <span>
              {serverPagination
                ? serverPagination.totalItems !== undefined
                  ? `${serverPagination.totalItems.toLocaleString('vi-VN')} bản ghi`
                  : `Trang ${curPage} / ${maxPages}`
                : `${table.getFilteredRowModel().rows.length.toLocaleString('vi-VN')} bản ghi`}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={serverPagination ? serverPagination.page <= 1 : !table.getCanPreviousPage()}
                onClick={() =>
                  serverPagination
                    ? serverPagination.onPageChange(serverPagination.page - 1)
                    : table.previousPage()
                }
                aria-label="Trang trước"
                className="erp-btn erp-btn-outline erp-btn-sm px-2"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <select
                aria-label="Chọn trang"
                value={curPage}
                disabled={maxPages <= 1}
                onChange={(e) => goToPage(Number(e.target.value))}
                className="erp-input py-1 px-2 text-xs h-7 tabular-nums"
              >
                {Array.from({ length: maxPages }, (_, i) => i + 1).map((p) => (
                  <option key={p} value={p}>
                    Trang {p} / {maxPages}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={
                  serverPagination
                    ? serverPagination.page >= serverPagination.totalPages
                    : !table.getCanNextPage()
                }
                onClick={() =>
                  serverPagination
                    ? serverPagination.onPageChange(serverPagination.page + 1)
                    : table.nextPage()
                }
                aria-label="Trang sau"
                className="erp-btn erp-btn-outline erp-btn-sm px-2"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )
      })()}
    </div>
  )
}
