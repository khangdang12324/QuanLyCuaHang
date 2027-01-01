'use client'

import React, { useEffect, useState, useCallback, useMemo } from 'react'
import { useSearchParams } from 'next/navigation'
import { Plus, Search } from 'lucide-react'
import type { ColumnDef } from '@tanstack/react-table'
import { ErpShell } from '@/components/erp/ErpShell'
import { DataTable } from '@/components/erp/DataTable'
import { PageHeader, StatusBadge, formatMoney, formatDateShort } from '@/components/erp/ui'
import { CUSTOMER_GROUP_LABEL, viLabel } from '@/lib/vi-labels'
import { useErp } from '@/components/erp/ErpProvider'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>

function CrmInner() {
  const { session, hasPerm, toast } = useErp()
  const sp = useSearchParams()
  const [tab, setTab] = useState<'customers' | 'suppliers'>(sp.get('tab') === 'suppliers' ? 'suppliers' : 'customers')
  const [q, setQ] = useState('')
  const [customers, setCustomers] = useState<Row[]>([])
  const [suppliers, setSuppliers] = useState<Row[]>([])
  const [loading, setLoading] = useState(true)
  const [showAdd, setShowAdd] = useState(false)
  const [form, setForm] = useState({ name: '', phone: '', email: '', address: '', customerGroup: 'NEW', taxCode: '' })

  useEffect(() => {
    const t = sp.get('tab')
    if (t === 'suppliers' || t === 'customers') setTab(t)
  }, [sp])

  const load = useCallback(async () => {
    setLoading(true)
    if (tab === 'customers') {
      const res = await fetch(`/api/customers?pageSize=100&q=${encodeURIComponent(q)}`)
      if (res.ok) setCustomers((await res.json()).data.items ?? [])
    } else {
      const res = await fetch(`/api/suppliers?q=${encodeURIComponent(q)}`)
      if (res.ok) setSuppliers((await res.json()).data.items ?? [])
    }
    setLoading(false)
  }, [tab, q, session?.company.id])

  useEffect(() => {
    if (session) load()
  }, [session, load])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const url = tab === 'customers' ? '/api/customers' : '/api/suppliers'
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    })
    const json = await res.json()
    if (!res.ok) return toast(json.error || 'Lưu thất bại.', 'error')
    toast(`Đã thêm ${tab === 'customers' ? 'khách hàng' : 'nhà cung cấp'}.`, 'success')
    setShowAdd(false)
    setForm({ name: '', phone: '', email: '', address: '', customerGroup: 'NEW', taxCode: '' })
    load()
  }

  const custCols = useMemo<ColumnDef<Row>[]>(() => [
    { accessorKey: 'code', header: 'Mã KH', cell: ({ row }) => <span className="font-mono text-xs font-medium text-blue-600 dark:text-blue-400">{row.original.code}</span> },
    {
      accessorKey: 'name',
      header: 'Khách hàng',
      cell: ({ row }) => (
        <div>
          <div className="font-medium text-xs flex items-center gap-1.5">
            {row.original.name}
            {row.original.duplicatePhone && <StatusBadge label="Trùng SĐT" tone="amber" />}
          </div>
          <div className="text-[11px] text-[var(--erp-muted)]">{row.original.phone}{row.original.email ? ` · ${row.original.email}` : ''}</div>
        </div>
      ),
    },
    { accessorKey: 'customerGroup', header: 'Nhóm', cell: ({ row }) => <StatusBadge label={viLabel(CUSTOMER_GROUP_LABEL, row.original.customerGroup)} tone={row.original.customerGroup === 'VIP' ? 'purple' : 'blue'} /> },
    { id: 'history', header: 'Hoạt động', cell: ({ row }) => <span className="text-[11px] text-[var(--erp-muted)] tabular-nums">{row.original._count.salesOrders} đơn · {row.original._count.repairTickets} SC · {row.original._count.warrantyJobs} BH</span> },
    { accessorKey: 'totalSpent', header: 'Tổng chi tiêu', meta: { align: 'right' }, cell: ({ row }) => <span className="tabular-nums font-medium text-xs">{formatMoney(row.original.totalSpent)}</span> },
    { accessorKey: 'debtBalance', header: 'Công nợ', meta: { align: 'right' }, cell: ({ row }) => <span className="tabular-nums text-xs text-red-600 font-medium">{row.original.debtBalance > 0 ? formatMoney(row.original.debtBalance) : '—'}</span> },
    { accessorKey: 'loyaltyPoints', header: 'Điểm', meta: { align: 'right' }, cell: ({ row }) => <span className="tabular-nums text-xs">{row.original.loyaltyPoints}</span> },
  ], [])

  const supCols = useMemo<ColumnDef<Row>[]>(() => [
    { accessorKey: 'code', header: 'Mã NCC', cell: ({ row }) => <span className="font-mono text-xs font-medium text-blue-600 dark:text-blue-400">{row.original.code}</span> },
    { accessorKey: 'name', header: 'Tên nhà cung cấp', cell: ({ row }) => <span className="font-medium text-xs">{row.original.name}</span> },
    { id: 'contact', header: 'Liên hệ', cell: ({ row }) => <span className="text-xs text-[var(--erp-muted)]">{row.original.phone || '—'} · {row.original.email || '—'}</span> },
    { accessorKey: 'taxCode', header: 'MST', cell: ({ row }) => <span className="font-mono text-xs">{row.original.taxCode || '—'}</span> },
    { accessorKey: 'paymentTermDays', header: 'Hạn TT', cell: ({ row }) => <span className="text-xs tabular-nums">{row.original.paymentTermDays} ngày</span> },
    { id: 'pos', header: 'Số PO', meta: { align: 'right' }, cell: ({ row }) => <span className="text-xs tabular-nums">{row.original._count.purchaseOrders}</span> },
    { accessorKey: 'createdAt', header: 'Ngày tạo', cell: ({ row }) => <span className="text-xs text-[var(--erp-muted)] tabular-nums">{formatDateShort(row.original.createdAt)}</span> },
  ], [])

  void Search

  return (
    <ErpShell>
      <PageHeader
        title="Khách hàng & Nhà cung cấp"
        subtitle="Phân nhóm khách hàng, cảnh báo trùng SĐT, theo dõi chi tiêu và công nợ"
        actions={
          hasPerm('crm:manage') && (
            <button type="button" onClick={() => setShowAdd(true)} className="erp-btn erp-btn-primary erp-btn-sm">
              <Plus className="w-3.5 h-3.5" /> Thêm {tab === 'customers' ? 'khách hàng' : 'nhà cung cấp'}
            </button>
          )
        }
      />

      <div className="erp-tabs mb-4">
        <button type="button" onClick={() => setTab('customers')} className={`erp-tab ${tab === 'customers' ? 'erp-tab-active' : ''}`}>Khách hàng</button>
        <button type="button" onClick={() => setTab('suppliers')} className={`erp-tab ${tab === 'suppliers' ? 'erp-tab-active' : ''}`}>Nhà cung cấp</button>
      </div>

      {tab === 'customers' ? (
        <DataTable data={customers} columns={custCols} loading={loading} searchValue={q} onSearchChange={setQ} searchPlaceholder="Tìm tên, mã, SĐT, email…" />
      ) : (
        <DataTable data={suppliers} columns={supCols} loading={loading} searchValue={q} onSearchChange={setQ} searchPlaceholder="Tìm tên NCC, mã, MST…" />
      )}

      {showAdd && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-[1px] flex items-center justify-center p-4" onClick={() => setShowAdd(false)}>
          <form onSubmit={submit} onClick={(e) => e.stopPropagation()} className="erp-card w-full max-w-md p-5 space-y-3 text-xs shadow-xl">
            <h3 className="text-sm font-semibold">Thêm {tab === 'customers' ? 'khách hàng' : 'nhà cung cấp'}</h3>
            <label className="block">Họ tên / Tên đơn vị *<input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="erp-input w-full mt-1" /></label>
            <label className="block">Số điện thoại *<input required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="erp-input w-full mt-1" /></label>
            <label className="block">Email<input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="erp-input w-full mt-1" /></label>
            <label className="block">Địa chỉ<input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="erp-input w-full mt-1" /></label>
            {tab === 'customers' && (
              <label className="block">Phân nhóm<select value={form.customerGroup} onChange={(e) => setForm({ ...form, customerGroup: e.target.value })} className="erp-input w-full mt-1"><option value="NEW">Khách mới</option><option value="LOYAL">Thân thiết</option><option value="VIP">VIP</option><option value="BUSINESS">Doanh nghiệp</option><option value="WHOLESALE">Khách sỉ</option></select></label>
            )}
            <label className="block">Mã số thuế<input value={form.taxCode} onChange={(e) => setForm({ ...form, taxCode: e.target.value })} className="erp-input w-full mt-1" /></label>
            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--erp-border)]">
              <button type="button" onClick={() => setShowAdd(false)} className="erp-btn erp-btn-outline">Hủy</button>
              <button type="submit" className="erp-btn erp-btn-primary">Lưu</button>
            </div>
          </form>
        </div>
      )}
    </ErpShell>
  )
}

export default function CrmPage() {
  return <React.Suspense fallback={null}><CrmInner /></React.Suspense>
}
