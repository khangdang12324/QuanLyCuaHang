'use client'

import React, { useEffect, useState, useCallback, useMemo } from 'react'
import { Plus, Check, X, PackageCheck } from 'lucide-react'
import type { ColumnDef } from '@tanstack/react-table'
import { ErpShell } from '@/components/erp/ErpShell'
import { DataTable } from '@/components/erp/DataTable'
import { PageHeader, StatusBadge, formatMoney, formatDateShort } from '@/components/erp/ui'
import { useErp } from '@/components/erp/ErpProvider'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type PORow = Record<string, any>

const STATUS_TONE: Record<string, 'green' | 'blue' | 'amber' | 'red' | 'purple' | 'neutral'> = {
  DRAFT: 'neutral', PENDING_APPROVAL: 'amber', APPROVED: 'blue', ORDERED: 'purple', RECEIVED: 'green', COMPLETED: 'green', REJECTED: 'red',
}

export default function PurchasesPage() {
  const { session, hasPerm, toast } = useErp()
  const [items, setItems] = useState<PORow[]>([])
  const [suppliers, setSuppliers] = useState<PORow[]>([])
  const [status, setStatus] = useState('')
  const [loading, setLoading] = useState(true)
  const [showCreate, setShowCreate] = useState(false)
  const [form, setForm] = useState({ supplierId: '', supplierName: '', warehouseId: '', name: '', qty: 1, unitCost: 0, note: '' })

  const load = useCallback(async () => {
    setLoading(true)
    const qs = new URLSearchParams({ pageSize: '80' })
    if (status) qs.set('status', status)
    const res = await fetch(`/api/purchases?${qs.toString()}`)
    if (res.ok) {
      const json = await res.json()
      setItems(json.data.items ?? [])
      setSuppliers(json.data.suppliers ?? [])
    }
    setLoading(false)
  }, [status, session?.company.id])

  useEffect(() => {
    if (session) load()
  }, [session, load])

  const act = useCallback(async (id: string, action: 'APPROVE' | 'REJECT' | 'ORDER' | 'RECEIVE', po: PORow) => {
    let payload: Record<string, unknown> = { action }
    if (action === 'REJECT') {
      const reason = window.prompt('Lý do từ chối đơn mua hàng:')
      if (!reason) return
      payload = { action, reason }
    }
    if (action === 'RECEIVE') {
      const raw = window.prompt(`Nhập số tiền thanh toán ngay cho ${po.poCode} (tổng ${formatMoney(po.totalAmount)}, còn lại ghi công nợ phải trả):`, '0')
      if (raw === null) return
      payload = { action, paidAmount: Number(raw) || 0 }
    }
    const res = await fetch(`/api/purchases/${id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    const json = await res.json()
    if (!res.ok) return toast(json.error || 'Thao tác thất bại.', 'error')
    toast('Đã cập nhật đơn mua hàng.', 'success')
    load()
  }, [load, toast])

  const createPO = async (e: React.FormEvent) => {
    e.preventDefault()
    const sup = suppliers.find((s) => s.id === form.supplierId)
    const res = await fetch('/api/purchases', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        supplierId: form.supplierId || null,
        supplierName: sup?.name || form.supplierName,
        warehouseId: form.warehouseId || session?.warehouses[0]?.id,
        note: form.note,
        items: [{ name: form.name, qty: form.qty, unitCost: form.unitCost }],
      }),
    })
    const json = await res.json()
    if (!res.ok) return toast(json.error || 'Không tạo được đơn mua.', 'error')
    toast('Đã tạo đơn mua hàng.', 'success')
    setShowCreate(false)
    load()
  }

  const columns = useMemo<ColumnDef<PORow>[]>(() => [
    { accessorKey: 'poCode', header: 'Mã PO', cell: ({ row }) => <span className="font-mono font-semibold text-blue-600 dark:text-blue-400">{row.original.poCode}</span> },
    { accessorKey: 'supplierName', header: 'Nhà cung cấp', cell: ({ row }) => <span className="font-medium text-xs">{row.original.supplierName}</span> },
    { id: 'warehouse', accessorFn: (r) => r.warehouse?.name ?? '—', header: 'Kho nhận' },
    { accessorKey: 'totalAmount', header: 'Tổng tiền', meta: { align: 'right' }, cell: ({ row }) => <span className="tabular-nums font-medium">{formatMoney(row.original.totalAmount)}</span> },
    { accessorKey: 'debtAmount', header: 'Công nợ', meta: { align: 'right' }, cell: ({ row }) => <span className="tabular-nums text-red-600 text-xs">{row.original.debtAmount > 0 ? formatMoney(row.original.debtAmount) : '—'}</span> },
    { accessorKey: 'orderedAt', header: 'Ngày đặt', cell: ({ row }) => <span className="text-xs text-[var(--erp-muted)] tabular-nums">{formatDateShort(row.original.orderedAt)}</span> },
    { accessorKey: 'status', header: 'Trạng thái', cell: ({ row }) => <StatusBadge label={row.original.status} tone={STATUS_TONE[row.original.status] ?? 'neutral'} dot /> },
    {
      id: 'actions',
      header: 'Thao tác',
      enableSorting: false,
      meta: { align: 'right' },
      cell: ({ row }) => {
        const po = row.original
        return (
          <div className="inline-flex gap-1">
            {po.status === 'PENDING_APPROVAL' && hasPerm('purchase:approve') && (
              <>
                <button type="button" onClick={() => act(po.id, 'APPROVE', po)} className="erp-btn erp-btn-primary erp-btn-sm"><Check className="w-3 h-3" /> Duyệt</button>
                <button type="button" onClick={() => act(po.id, 'REJECT', po)} className="erp-btn erp-btn-outline erp-btn-sm text-red-600"><X className="w-3 h-3" /></button>
              </>
            )}
            {['APPROVED', 'ORDERED'].includes(po.status) && hasPerm('purchase:receive') && (
              <button type="button" onClick={() => act(po.id, 'RECEIVE', po)} className="erp-btn erp-btn-outline erp-btn-sm"><PackageCheck className="w-3 h-3" /> Nhập kho</button>
            )}
          </div>
        )
      },
    },
  ], [act, hasPerm])

  return (
    <ErpShell>
      <PageHeader
        title="Mua hàng & Nhập kho"
        subtitle="Quy trình tạo yêu cầu → phê duyệt → đặt nhà cung cấp → nhập kho & ghi nhận công nợ phải trả"
        actions={
          hasPerm('purchase:create') && (
            <button type="button" onClick={() => setShowCreate(true)} className="erp-btn erp-btn-primary erp-btn-sm">
              <Plus className="w-3.5 h-3.5" /> Tạo đơn mua hàng
            </button>
          )
        }
      />

      <DataTable
        data={items}
        columns={columns}
        loading={loading}
        searchPlaceholder="Tìm mã PO, nhà cung cấp…"
        toolbarLeft={
          <select value={status} onChange={(e) => setStatus(e.target.value)} className="erp-input py-1.5 text-xs">
            <option value="">Tất cả trạng thái</option>
            {['PENDING_APPROVAL', 'APPROVED', 'ORDERED', 'RECEIVED', 'COMPLETED', 'REJECTED'].map((st) => <option key={st} value={st}>{st}</option>)}
          </select>
        }
      />

      {showCreate && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-[1px] flex items-center justify-center p-4" onClick={() => setShowCreate(false)}>
          <form onSubmit={createPO} onClick={(e) => e.stopPropagation()} className="erp-card w-full max-w-md p-5 space-y-3 text-xs shadow-xl">
            <div className="flex items-center justify-between border-b border-[var(--erp-border)] pb-2.5">
              <h3 className="text-sm font-semibold">Tạo đơn mua hàng (PO)</h3>
              <button type="button" onClick={() => setShowCreate(false)} className="erp-btn erp-btn-ghost p-1"><X className="w-4 h-4" /></button>
            </div>
            <label className="block">Nhà cung cấp<select value={form.supplierId} onChange={(e) => setForm({ ...form, supplierId: e.target.value })} className="erp-input w-full mt-1"><option value="">Chọn NCC hoặc nhập tên bên dưới</option>{suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
            {!form.supplierId && <label className="block">Tên nhà cung cấp *<input required value={form.supplierName} onChange={(e) => setForm({ ...form, supplierName: e.target.value })} className="erp-input w-full mt-1" /></label>}
            <label className="block">Kho nhận<select value={form.warehouseId} onChange={(e) => setForm({ ...form, warehouseId: e.target.value })} className="erp-input w-full mt-1">{session?.warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select></label>
            <label className="block">Tên hàng hóa *<input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="erp-input w-full mt-1" /></label>
            <div className="grid grid-cols-2 gap-2">
              <label>Số lượng<input type="number" min={1} required value={form.qty} onChange={(e) => setForm({ ...form, qty: Number(e.target.value) })} className="erp-input w-full mt-1" /></label>
              <label>Đơn giá nhập (₫)<input type="number" min={0} required value={form.unitCost} onChange={(e) => setForm({ ...form, unitCost: Number(e.target.value) })} className="erp-input w-full mt-1" /></label>
            </div>
            <label className="block">Ghi chú<input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} className="erp-input w-full mt-1" /></label>
            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--erp-border)]">
              <button type="button" onClick={() => setShowCreate(false)} className="erp-btn erp-btn-outline">Hủy</button>
              <button type="submit" className="erp-btn erp-btn-primary">Gửi duyệt</button>
            </div>
          </form>
        </div>
      )}
    </ErpShell>
  )
}
