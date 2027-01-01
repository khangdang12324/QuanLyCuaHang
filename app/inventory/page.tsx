'use client'

import React, { useEffect, useState, useCallback, useMemo } from 'react'
import { useSearchParams } from 'next/navigation'
import { ArrowLeftRight, SlidersHorizontal, History, X } from 'lucide-react'
import type { ColumnDef } from '@tanstack/react-table'
import { ErpShell } from '@/components/erp/ErpShell'
import { DataTable } from '@/components/erp/DataTable'
import { PageHeader, StatusBadge, formatMoney, formatDateTimeShort } from '@/components/erp/ui'
import { MOVEMENT_TYPE_LABEL, TRANSFER_STATUS_LABEL, viLabel } from '@/lib/vi-labels'
import { useErp } from '@/components/erp/ErpProvider'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyRow = Record<string, any>

function InventoryInner() {
  const { session, hasPerm, toast } = useErp()
  const sp = useSearchParams()
  const initialTab = (sp.get('tab') as 'balances' | 'movements' | 'transfers') || 'balances'
  const [tab, setTab] = useState<'balances' | 'movements' | 'transfers'>(initialTab)
  const [data, setData] = useState<{ balances: AnyRow[]; movements: AnyRow[]; transfers: AnyRow[]; warehouses: AnyRow[] } | null>(null)
  const [loading, setLoading] = useState(true)
  const [q, setQ] = useState('')
  const [transferForm, setTransferForm] = useState({ fromWarehouseId: '', toWarehouseId: '', productId: '', qty: 1, note: '' })
  const [showTransfer, setShowTransfer] = useState(false)

  useEffect(() => {
    const t = sp.get('tab')
    if (t === 'balances' || t === 'movements' || t === 'transfers') setTab(t)
  }, [sp])

  const load = useCallback(async () => {
    setLoading(true)
    const res = await fetch(`/api/inventory?q=${encodeURIComponent(q)}`)
    if (res.ok) setData((await res.json()).data)
    setLoading(false)
  }, [q, session?.company.id, session?.activeBranchId])

  useEffect(() => {
    if (session) load()
  }, [session, load])

  const submitTransfer = async (e: React.FormEvent) => {
    e.preventDefault()
    const res = await fetch('/api/inventory', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'TRANSFER', ...transferForm }),
    })
    const json = await res.json()
    if (!res.ok) return toast(json.error || 'Lỗi chuyển kho.', 'error')
    toast('Đã chuyển kho thành công.', 'success')
    setShowTransfer(false)
    load()
  }

  const adjust = useCallback(async (bal: AnyRow) => {
    const raw = window.prompt(`Nhập chênh lệch tồn kho cho ${bal.product.name} (vd: +5 hoặc -2):`)
    if (!raw) return
    const delta = Number(raw)
    if (!Number.isInteger(delta) || delta === 0) return toast('Phải là số nguyên khác 0.', 'error')
    const note = window.prompt('Lý do điều chỉnh kho:')
    if (!note) return
    const res = await fetch('/api/inventory', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'ADJUST', warehouseId: bal.warehouseId, productId: bal.productId, qtyDelta: delta, note }),
    })
    const json = await res.json()
    if (!res.ok) return toast(json.error || 'Điều chỉnh thất bại.', 'error')
    toast('Đã cập nhật sổ cái kho.', 'success')
    load()
  }, [load, toast])

  const canSeeCost = hasPerm('cost:view')
  const canAdjust = hasPerm('inventory:adjust')

  const balanceCols = useMemo<ColumnDef<AnyRow>[]>(() => [
    {
      id: 'product',
      accessorFn: (r) => r.product.name,
      header: 'Sản phẩm',
      cell: ({ row }) => (
        <div>
          <div className="font-medium text-xs">{row.original.product.name}</div>
          <div className="text-[11px] font-mono text-[var(--erp-muted)]">{row.original.product.sku}</div>
        </div>
      ),
    },
    {
      id: 'warehouse',
      accessorFn: (r) => r.warehouse.name,
      header: 'Kho / Chi nhánh',
      cell: ({ row }) => (
        <div>
          <div className="text-xs">{row.original.warehouse.name}</div>
          <div className="text-[11px] text-[var(--erp-muted)]">{row.original.branch.name}</div>
        </div>
      ),
    },
    { accessorKey: 'onHand', header: 'Thực tế', meta: { align: 'right' }, cell: ({ row }) => <span className="tabular-nums font-semibold">{row.original.onHand}</span> },
    { accessorKey: 'reserved', header: 'Đã giữ', meta: { align: 'right' }, cell: ({ row }) => <span className="tabular-nums text-[var(--erp-muted)]">{row.original.reserved}</span> },
    { accessorKey: 'available', header: 'Khả dụng', meta: { align: 'right' }, cell: ({ row }) => <span className="tabular-nums text-blue-600 font-semibold">{row.original.available}</span> },
    ...(canSeeCost ? [{
      accessorKey: 'avgCost',
      header: 'Giá vốn BQ',
      meta: { align: 'right' as const },
      cell: ({ row }: { row: { original: AnyRow } }) => <span className="tabular-nums text-xs">{formatMoney(row.original.avgCost)}</span>,
    }] : []),
    {
      id: 'status',
      header: 'Tình trạng',
      cell: ({ row }) => row.original.onHand <= 0
        ? <StatusBadge label="Hết hàng" tone="red" dot />
        : row.original.lowStock
          ? <StatusBadge label="Sắp hết" tone="amber" dot />
          : <StatusBadge label="Ổn định" tone="green" dot />,
    },
    ...(canAdjust ? [{
      id: 'actions',
      header: 'Thao tác',
      enableSorting: false,
      meta: { align: 'right' as const },
      cell: ({ row }: { row: { original: AnyRow } }) => (
        <button type="button" onClick={() => adjust(row.original)} className="erp-btn erp-btn-outline erp-btn-sm">
          <SlidersHorizontal className="w-3 h-3" /> Điều chỉnh
        </button>
      ),
    }] : []),
  ], [canSeeCost, canAdjust, adjust])

  const movementCols = useMemo<ColumnDef<AnyRow>[]>(() => [
    { accessorKey: 'createdAt', header: 'Thời gian', cell: ({ row }) => <span className="text-xs tabular-nums whitespace-nowrap">{formatDateTimeShort(row.original.createdAt)}</span> },
    { accessorKey: 'movementType', header: 'Loại', cell: ({ row }) => <StatusBadge label={viLabel(MOVEMENT_TYPE_LABEL, row.original.movementType)} tone={row.original.qtyDelta > 0 ? 'green' : 'amber'} /> },
    { id: 'product', accessorFn: (r) => r.product.name, header: 'Sản phẩm', cell: ({ row }) => <div className="text-xs"><div className="font-medium">{row.original.product.name}</div><div className="text-[11px] font-mono text-[var(--erp-muted)]">{row.original.product.sku}</div></div> },
    { id: 'warehouse', accessorFn: (r) => r.warehouse.name, header: 'Kho' },
    { accessorKey: 'qtyDelta', header: 'Biến động', meta: { align: 'right' }, cell: ({ row }) => <span className={`tabular-nums font-semibold ${row.original.qtyDelta > 0 ? 'text-emerald-600' : 'text-red-600'}`}>{row.original.qtyDelta > 0 ? `+${row.original.qtyDelta}` : row.original.qtyDelta}</span> },
    { accessorKey: 'balanceAfter', header: 'Tồn sau', meta: { align: 'right' }, cell: ({ row }) => <span className="tabular-nums">{row.original.balanceAfter}</span> },
    { id: 'note', header: 'Chứng từ / Ghi chú', cell: ({ row }) => <span className="text-xs text-[var(--erp-muted)]">{row.original.referenceCode ? `${row.original.referenceCode} · ` : ''}{row.original.note}</span> },
  ], [])

  const transferCols = useMemo<ColumnDef<AnyRow>[]>(() => [
    { accessorKey: 'transferCode', header: 'Mã phiếu', cell: ({ row }) => <span className="font-mono font-semibold text-blue-600">{row.original.transferCode}</span> },
    { id: 'route', header: 'Kho xuất → Kho nhận', cell: ({ row }) => <span className="text-xs">{row.original.fromWarehouse.name} → {row.original.toWarehouse.name}</span> },
    { id: 'items', header: 'Mặt hàng', cell: ({ row }) => <span className="text-xs">{row.original.items.map((it: AnyRow) => `${it.product.name} (×${it.qty})`).join(', ')}</span> },
    { accessorKey: 'createdAt', header: 'Ngày chuyển', cell: ({ row }) => <span className="text-xs tabular-nums">{formatDateTimeShort(row.original.createdAt)}</span> },
    { accessorKey: 'status', header: 'Trạng thái', cell: ({ row }) => <StatusBadge label={viLabel(TRANSFER_STATUS_LABEL, row.original.status)} tone="green" dot /> },
  ], [])

  return (
    <ErpShell>
      <PageHeader
        title="Tồn kho & Sổ cái kho"
        subtitle="Theo dõi tồn thực tế, khả dụng, đã giữ, chuyển kho nội bộ và lịch sử biến động kho"
        actions={
          hasPerm('inventory:manage') && (
            <button type="button" onClick={() => setShowTransfer(true)} className="erp-btn erp-btn-primary erp-btn-sm">
              <ArrowLeftRight className="w-3.5 h-3.5" /> Chuyển kho nội bộ
            </button>
          )
        }
      />

      <div className="erp-tabs mb-4">
        <button type="button" onClick={() => setTab('balances')} className={`erp-tab ${tab === 'balances' ? 'erp-tab-active' : ''}`}>Tồn kho hiện tại</button>
        <button type="button" onClick={() => setTab('movements')} className={`erp-tab ${tab === 'movements' ? 'erp-tab-active' : ''}`}><History className="w-3.5 h-3.5" /> Biến động kho</button>
        <button type="button" onClick={() => setTab('transfers')} className={`erp-tab ${tab === 'transfers' ? 'erp-tab-active' : ''}`}><ArrowLeftRight className="w-3.5 h-3.5" /> Chuyển kho</button>
      </div>

      {tab === 'balances' && (
        <DataTable
          data={data?.balances ?? []}
          columns={balanceCols}
          loading={loading}
          searchValue={q}
          onSearchChange={setQ}
          searchPlaceholder="Lọc SKU / sản phẩm…"
          onExport={hasPerm('reports:export') ? () => { window.location.href = '/api/reports?type=inventory&format=xlsx' } : undefined}
        />
      )}
      {tab === 'movements' && (
        <DataTable data={data?.movements ?? []} columns={movementCols} loading={loading} searchPlaceholder="Tìm loại biến động, mã phiếu…" />
      )}
      {tab === 'transfers' && (
        <DataTable data={data?.transfers ?? []} columns={transferCols} loading={loading} searchPlaceholder="Tìm mã phiếu chuyển kho…" />
      )}

      {showTransfer && data && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-[1px] flex items-center justify-center p-4" onClick={() => setShowTransfer(false)}>
          <form onSubmit={submitTransfer} onClick={(e) => e.stopPropagation()} className="erp-card w-full max-w-md p-5 space-y-3 text-xs shadow-xl">
            <div className="flex items-center justify-between border-b border-[var(--erp-border)] pb-2.5">
              <h3 className="text-sm font-semibold">Chuyển kho nội bộ</h3>
              <button type="button" onClick={() => setShowTransfer(false)} className="erp-btn erp-btn-ghost p-1"><X className="w-4 h-4" /></button>
            </div>
            <label className="block">Kho xuất<select required value={transferForm.fromWarehouseId} onChange={(e) => setTransferForm({ ...transferForm, fromWarehouseId: e.target.value })} className="erp-input w-full mt-1"><option value="">Chọn kho xuất</option>{data.warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select></label>
            <label className="block">Kho nhận<select required value={transferForm.toWarehouseId} onChange={(e) => setTransferForm({ ...transferForm, toWarehouseId: e.target.value })} className="erp-input w-full mt-1"><option value="">Chọn kho nhận</option>{data.warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select></label>
            <label className="block">Sản phẩm<select required value={transferForm.productId} onChange={(e) => setTransferForm({ ...transferForm, productId: e.target.value })} className="erp-input w-full mt-1"><option value="">Chọn sản phẩm</option>{[...new Map(data.balances.map((b) => [b.productId, b.product])).values()].map((p: AnyRow) => <option key={p.id} value={p.id}>{p.sku} · {p.name}</option>)}</select></label>
            <label className="block">Số lượng<input type="number" min={1} required value={transferForm.qty} onChange={(e) => setTransferForm({ ...transferForm, qty: Number(e.target.value) })} className="erp-input w-full mt-1" /></label>
            <label className="block">Ghi chú<input value={transferForm.note} onChange={(e) => setTransferForm({ ...transferForm, note: e.target.value })} className="erp-input w-full mt-1" /></label>
            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--erp-border)]">
              <button type="button" onClick={() => setShowTransfer(false)} className="erp-btn erp-btn-outline">Hủy</button>
              <button type="submit" className="erp-btn erp-btn-primary">Chuyển kho</button>
            </div>
          </form>
        </div>
      )}
    </ErpShell>
  )
}

export default function InventoryPage() {
  return <React.Suspense fallback={null}><InventoryInner /></React.Suspense>
}
