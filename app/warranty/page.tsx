'use client'

import React, { useEffect, useState, useCallback, useMemo } from 'react'
import Link from 'next/link'
import { Plus, ExternalLink, X } from 'lucide-react'
import type { ColumnDef } from '@tanstack/react-table'
import { ErpShell } from '@/components/erp/ErpShell'
import { DataTable } from '@/components/erp/DataTable'
import { PageHeader, StatusBadge, formatDateShort } from '@/components/erp/ui'
import { WARRANTY_SERVICE_LABEL, viLabel } from '@/lib/vi-labels'
import { useErp } from '@/components/erp/ErpProvider'
import { WARRANTY_STATUS_LABEL, WARRANTY_TRANSITIONS, type WarrantyStatus } from '@/lib/state-machines'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type WRow = Record<string, any>

export default function WarrantyPage() {
  const { session, toast } = useErp()
  const [items, setItems] = useState<WRow[]>([])
  const [q, setQ] = useState('')
  const [loading, setLoading] = useState(true)
  const [showAdd, setShowAdd] = useState(false)
  const [form, setForm] = useState({ customerName: '', customerPhone: '', productName: '', serialNumber: '', invoiceCode: '', serviceType: 'STORE', issue: '' })

  const load = useCallback(async () => {
    setLoading(true)
    const res = await fetch(`/api/warranty?q=${encodeURIComponent(q)}`)
    if (res.ok) setItems((await res.json()).data.items ?? [])
    setLoading(false)
  }, [q, session?.company.id])

  useEffect(() => {
    if (session) load()
  }, [session, load])

  const create = async (e: React.FormEvent) => {
    e.preventDefault()
    const res = await fetch('/api/warranty', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    })
    const json = await res.json()
    if (!res.ok) return toast(json.error || 'Không tạo được phiếu BH.', 'error')
    toast(`Đã tạo phiếu ${json.data.warrantyCode}`, 'success')
    setShowAdd(false)
    load()
  }

  const transition = useCallback(async (w: WRow, status: string) => {
    const res = await fetch(`/api/warranty/${w.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    })
    const json = await res.json()
    if (!res.ok) return toast(json.error || 'Lỗi chuyển trạng thái.', 'error')
    toast(`Đã chuyển sang ${WARRANTY_STATUS_LABEL[status] ?? status}`, 'success')
    load()
  }, [load, toast])

  const columns = useMemo<ColumnDef<WRow>[]>(() => [
    { accessorKey: 'warrantyCode', header: 'Mã BH', cell: ({ row }) => <span className="font-mono font-semibold text-blue-600 dark:text-blue-400">{row.original.warrantyCode}</span> },
    {
      accessorKey: 'productName',
      header: 'Thiết bị / Serial',
      cell: ({ row }) => (
        <div>
          <div className="font-medium text-xs">{row.original.productName}</div>
          <div className="text-[11px] font-mono text-[var(--erp-muted)]">
            {row.original.serialNumber || '—'}{row.original.replacementSerialNumber ? ` → ${row.original.replacementSerialNumber}` : ''}
          </div>
        </div>
      ),
    },
    {
      accessorKey: 'customerName',
      header: 'Khách hàng',
      cell: ({ row }) => (
        <div>
          <div className="text-xs">{row.original.customerName}</div>
          <div className="text-[11px] text-[var(--erp-muted)]">{row.original.customerPhone}</div>
        </div>
      ),
    },
    { accessorKey: 'serviceType', header: 'Hình thức', cell: ({ row }) => <StatusBadge label={viLabel(WARRANTY_SERVICE_LABEL, row.original.serviceType)} tone="neutral" /> },
    { accessorKey: 'warrantyEndAt', header: 'Hạn BH', cell: ({ row }) => <span className="text-xs tabular-nums">{formatDateShort(row.original.warrantyEndAt)}</span> },
    {
      accessorKey: 'status',
      header: 'Trạng thái',
      cell: ({ row }) => <StatusBadge label={WARRANTY_STATUS_LABEL[row.original.status] ?? row.original.status} tone={row.original.status === 'COMPLETED' || row.original.status === 'REPLACED' ? 'green' : row.original.status === 'REJECTED' ? 'red' : 'blue'} dot />,
    },
    {
      id: 'actions',
      header: 'Chuyển trạng thái',
      enableSorting: false,
      meta: { align: 'right' },
      cell: ({ row }) => {
        const w = row.original
        const nexts = WARRANTY_TRANSITIONS[w.status as WarrantyStatus] ?? []
        if (!nexts.length) return <span className="text-[11px] text-[var(--erp-muted)]">Hoàn tất</span>
        return (
          <select value="" onChange={(e) => { if (e.target.value) transition(w, e.target.value) }} className="erp-input py-1 text-[11px]">
            <option value="">Cập nhật…</option>
            {nexts.map((st) => <option key={st} value={st}>{WARRANTY_STATUS_LABEL[st]}</option>)}
          </select>
        )
      },
    },
  ], [transition])

  return (
    <ErpShell>
      <PageHeader
        title="Quản lý bảo hành"
        subtitle="Theo dõi bảo hành theo serial, đổi mới thiết bị, gửi bảo hành nhà cung cấp"
        actions={
          <>
            <Link href="/warranty-lookup" className="erp-btn erp-btn-outline erp-btn-sm"><ExternalLink className="w-3.5 h-3.5" /> Tra cứu công khai</Link>
            <button type="button" onClick={() => setShowAdd(true)} className="erp-btn erp-btn-primary erp-btn-sm"><Plus className="w-3.5 h-3.5" /> Tiếp nhận bảo hành</button>
          </>
        }
      />

      <DataTable data={items} columns={columns} loading={loading} searchValue={q} onSearchChange={setQ} searchPlaceholder="Tìm mã BH, serial, SĐT, mã hóa đơn…" />

      {showAdd && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-[1px] flex items-center justify-center p-4" onClick={() => setShowAdd(false)}>
          <form onSubmit={create} onClick={(e) => e.stopPropagation()} className="erp-card w-full max-w-md p-5 space-y-3 text-xs shadow-xl">
            <div className="flex items-center justify-between border-b border-[var(--erp-border)] pb-2.5">
              <h3 className="text-sm font-semibold">Tiếp nhận bảo hành</h3>
              <button type="button" onClick={() => setShowAdd(false)} className="erp-btn erp-btn-ghost p-1"><X className="w-4 h-4" /></button>
            </div>
            <label className="block">Khách hàng *<input required value={form.customerName} onChange={(e) => setForm({ ...form, customerName: e.target.value })} className="erp-input w-full mt-1" /></label>
            <label className="block">SĐT *<input required value={form.customerPhone} onChange={(e) => setForm({ ...form, customerPhone: e.target.value })} className="erp-input w-full mt-1" /></label>
            <label className="block">Sản phẩm *<input required value={form.productName} onChange={(e) => setForm({ ...form, productName: e.target.value })} className="erp-input w-full mt-1" /></label>
            <div className="grid grid-cols-2 gap-2">
              <label>Serial<input value={form.serialNumber} onChange={(e) => setForm({ ...form, serialNumber: e.target.value })} className="erp-input w-full mt-1 font-mono" /></label>
              <label>Hình thức<select value={form.serviceType} onChange={(e) => setForm({ ...form, serviceType: e.target.value })} className="erp-input w-full mt-1"><option value="STORE">Tại cửa hàng</option><option value="SUPPLIER">Gửi NCC</option><option value="PARTNER">Gửi đối tác</option></select></label>
            </div>
            <label className="block">Mô tả lỗi *<textarea required rows={2} value={form.issue} onChange={(e) => setForm({ ...form, issue: e.target.value })} className="erp-input w-full mt-1" /></label>
            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--erp-border)]">
              <button type="button" onClick={() => setShowAdd(false)} className="erp-btn erp-btn-outline">Hủy</button>
              <button type="submit" className="erp-btn erp-btn-primary">Tạo phiếu BH</button>
            </div>
          </form>
        </div>
      )}
    </ErpShell>
  )
}
