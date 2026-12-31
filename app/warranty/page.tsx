'use client'

import React, { useEffect, useState, useCallback } from 'react'
import Link from 'next/link'
import { Plus, Search, ExternalLink } from 'lucide-react'
import { ErpShell } from '@/components/erp/ErpShell'
import { PageHeader, LoadingState, EmptyState, StatusBadge, formatDateShort } from '@/components/erp/ui'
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
    if (res.ok) {
      const json = await res.json()
      setItems(json.data.items ?? [])
    }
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

  const transition = async (w: WRow, status: string) => {
    const res = await fetch(`/api/warranty/${w.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    })
    const json = await res.json()
    if (!res.ok) return toast(json.error || 'Lỗi chuyển trạng thái.', 'error')
    toast(`Đã chuyển sang ${WARRANTY_STATUS_LABEL[status] ?? status}`, 'success')
    load()
  }

  return (
    <ErpShell>
      <PageHeader
        title="Quản lý bảo hành"
        subtitle="Theo dõi bảo hành theo serial, đổi mới thiết bị, gửi bảo hành nhà cung cấp"
        actions={
          <div className="flex gap-2">
            <Link href="/warranty-lookup" className="erp-btn erp-btn-outline text-xs"><ExternalLink className="w-3.5 h-3.5" /> Trang tra cứu công khai</Link>
            <button type="button" onClick={() => setShowAdd(true)} className="erp-btn erp-btn-primary text-xs"><Plus className="w-3.5 h-3.5" /> Tiếp nhận bảo hành</button>
          </div>
        }
      />

      <div className="erp-card p-3 mb-4 flex items-center gap-2">
        <Search className="w-4 h-4 text-[var(--erp-muted)]" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm mã BH, số serial, SĐT, mã hóa đơn…" className="flex-1 bg-transparent outline-none text-xs" />
      </div>

      <div className="erp-card overflow-hidden">
        {loading ? <LoadingState /> : items.length === 0 ? <EmptyState /> : (
          <div className="overflow-x-auto">
            <table className="erp-table">
              <thead><tr><th>Mã BH</th><th>Thiết bị / Serial</th><th>Khách hàng</th><th>Hình thức</th><th>Hạn BH</th><th>Trạng thái</th><th className="text-right">Cập nhật</th></tr></thead>
              <tbody>
                {items.map((w) => (
                  <tr key={w.id}>
                    <td className="font-mono font-medium text-blue-600">{w.warrantyCode}</td>
                    <td>
                      <div className="font-medium text-xs">{w.productName}</div>
                      <div className="text-[11px] font-mono text-[var(--erp-muted)]">{w.serialNumber || '—'}{w.replacementSerialNumber ? ` → ${w.replacementSerialNumber}` : ''}</div>
                    </td>
                    <td><div className="text-xs">{w.customerName}</div><div className="text-[11px] text-[var(--erp-muted)]">{w.customerPhone}</div></td>
                    <td className="text-xs">{w.serviceType}</td>
                    <td className="text-xs">{formatDateShort(w.warrantyEndAt)}</td>
                    <td><StatusBadge label={WARRANTY_STATUS_LABEL[w.status] ?? w.status} tone={w.status === 'COMPLETED' || w.status === 'REPLACED' ? 'green' : w.status === 'REJECTED' ? 'red' : 'blue'} /></td>
                    <td className="text-right">
                      <select
                        value=""
                        onChange={(e) => { if (e.target.value) transition(w, e.target.value) }}
                        className="erp-input py-1 text-[11px]"
                      >
                        <option value="">Chuyển trạng thái…</option>
                        {(WARRANTY_TRANSITIONS[w.status as WarrantyStatus] ?? []).map((st) => (
                          <option key={st} value={st}>{WARRANTY_STATUS_LABEL[st]}</option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showAdd && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={() => setShowAdd(false)}>
          <form onSubmit={create} onClick={(e) => e.stopPropagation()} className="erp-card w-full max-w-md p-5 space-y-3 text-xs">
            <h3 className="text-sm font-semibold">Tiếp nhận bảo hành</h3>
            <label className="block">Khách hàng *<input required value={form.customerName} onChange={(e) => setForm({ ...form, customerName: e.target.value })} className="erp-input w-full mt-1" /></label>
            <label className="block">SĐT *<input required value={form.customerPhone} onChange={(e) => setForm({ ...form, customerPhone: e.target.value })} className="erp-input w-full mt-1" /></label>
            <label className="block">Sản phẩm *<input required value={form.productName} onChange={(e) => setForm({ ...form, productName: e.target.value })} className="erp-input w-full mt-1" /></label>
            <div className="grid grid-cols-2 gap-2">
              <label>Serial<input value={form.serialNumber} onChange={(e) => setForm({ ...form, serialNumber: e.target.value })} className="erp-input w-full mt-1 font-mono" /></label>
              <label>Hình thức<select value={form.serviceType} onChange={(e) => setForm({ ...form, serviceType: e.target.value })} className="erp-input w-full mt-1"><option value="STORE">Tại cửa hàng</option><option value="SUPPLIER">Gửi NCC</option><option value="PARTNER">Gửi đối tác</option></select></label>
            </div>
            <label className="block">Mô tả lỗi *<textarea required rows={2} value={form.issue} onChange={(e) => setForm({ ...form, issue: e.target.value })} className="erp-input w-full mt-1" /></label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowAdd(false)} className="erp-btn erp-btn-outline">Hủy</button>
              <button type="submit" className="erp-btn erp-btn-primary">Tạo phiếu BH</button>
            </div>
          </form>
        </div>
      )}
    </ErpShell>
  )
}
