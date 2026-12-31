'use client'

import React, { useEffect, useState, useCallback } from 'react'
import { Plus, Search } from 'lucide-react'
import { ErpShell } from '@/components/erp/ErpShell'
import { PageHeader, LoadingState, EmptyState, StatusBadge, formatMoney } from '@/components/erp/ui'
import { useErp } from '@/components/erp/ErpProvider'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>

export default function CrmPage() {
  const { session, hasPerm, toast } = useErp()
  const [tab, setTab] = useState<'customers' | 'suppliers'>('customers')
  const [q, setQ] = useState('')
  const [customers, setCustomers] = useState<Row[]>([])
  const [suppliers, setSuppliers] = useState<Row[]>([])
  const [loading, setLoading] = useState(true)
  const [showAdd, setShowAdd] = useState(false)
  const [form, setForm] = useState({ name: '', phone: '', email: '', address: '', customerGroup: 'NEW', taxCode: '' })

  const load = useCallback(async () => {
    setLoading(true)
    if (tab === 'customers') {
      const res = await fetch(`/api/customers?pageSize=50&q=${encodeURIComponent(q)}`)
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

  return (
    <ErpShell>
      <PageHeader
        title="Khách hàng & Nhà cung cấp (CRM)"
        subtitle="Phân nhóm khách hàng, phát hiện trùng SĐT, theo dõi tổng chi tiêu và công nợ"
        actions={
          hasPerm('crm:manage') && (
            <button type="button" onClick={() => setShowAdd(true)} className="erp-btn erp-btn-primary text-xs">
              <Plus className="w-3.5 h-3.5" /> Thêm {tab === 'customers' ? 'khách hàng' : 'nhà cung cấp'}
            </button>
          )
        }
      />

      <div className="flex flex-wrap items-center gap-2 mb-4">
        <button type="button" onClick={() => setTab('customers')} className={`erp-btn text-xs ${tab === 'customers' ? 'erp-btn-primary' : 'erp-btn-outline'}`}>Khách hàng</button>
        <button type="button" onClick={() => setTab('suppliers')} className={`erp-btn text-xs ${tab === 'suppliers' ? 'erp-btn-primary' : 'erp-btn-outline'}`}>Nhà cung cấp</button>
        <div className="flex-1" />
        <div className="flex items-center gap-1.5 erp-card px-2.5 py-1">
          <Search className="w-3.5 h-3.5 text-[var(--erp-muted)]" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm tên, mã, SĐT…" className="bg-transparent outline-none text-xs w-48" />
        </div>
      </div>

      <div className="erp-card overflow-hidden">
        {loading ? <LoadingState /> : tab === 'customers' ? (
          customers.length === 0 ? <EmptyState /> : (
            <div className="overflow-x-auto">
              <table className="erp-table">
                <thead><tr><th>Mã</th><th>Khách hàng</th><th>Nhóm</th><th>Lịch sử</th><th className="text-right">Tổng chi tiêu</th><th className="text-right">Công nợ</th><th className="text-right">Điểm</th></tr></thead>
                <tbody>
                  {customers.map((c) => (
                    <tr key={c.id}>
                      <td className="font-mono text-xs">{c.code}</td>
                      <td>
                        <div className="font-medium text-xs">{c.name} {c.duplicatePhone && <StatusBadge label="Trùng SĐT" tone="amber" />}</div>
                        <div className="text-[11px] text-[var(--erp-muted)]">{c.phone}{c.email ? ` · ${c.email}` : ''}</div>
                      </td>
                      <td><StatusBadge label={c.customerGroup} tone={c.customerGroup === 'VIP' ? 'purple' : 'blue'} /></td>
                      <td className="text-[11px] text-[var(--erp-muted)]">{c._count.salesOrders} đơn · {c._count.repairTickets} SC · {c._count.warrantyJobs} BH</td>
                      <td className="text-right tabular-nums font-medium text-xs">{formatMoney(c.totalSpent)}</td>
                      <td className="text-right tabular-nums text-xs text-red-600">{c.debtBalance > 0 ? formatMoney(c.debtBalance) : '—'}</td>
                      <td className="text-right tabular-nums text-xs">{c.loyaltyPoints}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : suppliers.length === 0 ? <EmptyState /> : (
          <div className="overflow-x-auto">
            <table className="erp-table">
              <thead><tr><th>Mã NCC</th><th>Tên nhà cung cấp</th><th>Liên hệ</th><th>MST</th><th>Hạn thanh toán</th><th>Đơn mua</th></tr></thead>
              <tbody>
                {suppliers.map((s) => (
                  <tr key={s.id}>
                    <td className="font-mono text-xs">{s.code}</td>
                    <td className="font-medium text-xs">{s.name}</td>
                    <td className="text-xs text-[var(--erp-muted)]">{s.phone || '—'} · {s.email || '—'}</td>
                    <td className="font-mono text-xs">{s.taxCode || '—'}</td>
                    <td className="text-xs">{s.paymentTermDays} ngày</td>
                    <td className="text-xs">{s._count.purchaseOrders} PO</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showAdd && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={() => setShowAdd(false)}>
          <form onSubmit={submit} onClick={(e) => e.stopPropagation()} className="erp-card w-full max-w-md p-5 space-y-3 text-xs">
            <h3 className="text-sm font-semibold">Thêm {tab === 'customers' ? 'khách hàng' : 'nhà cung cấp'}</h3>
            <label className="block">Họ tên / Tên đơn vị *<input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="erp-input w-full mt-1" /></label>
            <label className="block">Số điện thoại *<input required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="erp-input w-full mt-1" /></label>
            <label className="block">Email<input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="erp-input w-full mt-1" /></label>
            <label className="block">Địa chỉ<input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="erp-input w-full mt-1" /></label>
            {tab === 'customers' && (
              <label className="block">Phân nhóm<select value={form.customerGroup} onChange={(e) => setForm({ ...form, customerGroup: e.target.value })} className="erp-input w-full mt-1"><option value="NEW">Khách mới</option><option value="LOYAL">Thân thiết</option><option value="VIP">VIP</option><option value="BUSINESS">Doanh nghiệp</option><option value="WHOLESALE">Khách sỉ</option></select></label>
            )}
            <label className="block">Mã số thuế<input value={form.taxCode} onChange={(e) => setForm({ ...form, taxCode: e.target.value })} className="erp-input w-full mt-1" /></label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowAdd(false)} className="erp-btn erp-btn-outline">Hủy</button>
              <button type="submit" className="erp-btn erp-btn-primary">Lưu</button>
            </div>
          </form>
        </div>
      )}
    </ErpShell>
  )
}
