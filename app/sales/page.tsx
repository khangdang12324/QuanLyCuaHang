'use client'

import React, { useEffect, useState, useCallback } from 'react'
import Link from 'next/link'
import { Search, Plus, RotateCcw, Wallet } from 'lucide-react'
import { ErpShell } from '@/components/erp/ErpShell'
import { PageHeader, LoadingState, EmptyState, StatusBadge, formatMoney, formatDateTimeShort } from '@/components/erp/ui'
import { useErp } from '@/components/erp/ErpProvider'

interface SaleOrder {
  id: string
  orderCode: string
  channel: string
  customerName: string
  customerPhone: string | null
  status: string
  paymentStatus: string
  totalAmount: number
  totalCost: number | null
  paidAmount: number
  debtAmount: number
  orderedAt: string
  branch: { name: string }
  createdBy: { name: string } | null
}

const STATUS_MAP: Record<string, { label: string; tone: 'green' | 'amber' | 'red' | 'blue' | 'neutral' }> = {
  COMPLETED: { label: 'Hoàn tất', tone: 'green' },
  RETURNED: { label: 'Đã trả hàng', tone: 'amber' },
  CANCELLED: { label: 'Đã hủy', tone: 'red' },
  DRAFT: { label: 'Nháp', tone: 'neutral' },
}

export default function SalesPage() {
  const { session, hasPerm, toast } = useErp()
  const [items, setItems] = useState<SaleOrder[]>([])
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    const qs = new URLSearchParams({ page: String(page), pageSize: '20' })
    if (q) qs.set('q', q)
    if (status) qs.set('status', status)
    const res = await fetch(`/api/sales?${qs.toString()}`)
    if (res.ok) {
      const json = await res.json()
      setItems(json.data.items ?? [])
      setTotalPages(json.data.meta.totalPages ?? 1)
    }
    setLoading(false)
  }, [page, q, status, session?.company.id, session?.activeBranchId])

  useEffect(() => {
    if (session) load()
  }, [session, load])

  const collectDebt = async (o: SaleOrder) => {
    const raw = window.prompt(`Nhập số tiền thu thêm cho đơn ${o.orderCode} (còn nợ ${formatMoney(o.debtAmount)}):`, String(o.debtAmount))
    if (!raw) return
    const amt = Number(raw)
    if (!Number.isFinite(amt) || amt <= 0) return toast('Số tiền không hợp lệ.', 'error')
    const res = await fetch(`/api/sales/${o.id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'COLLECT_PAYMENT', method: 'BANK_TRANSFER', amount: amt }),
    })
    const json = await res.json()
    if (!res.ok) return toast(json.error || 'Lỗi thu tiền.', 'error')
    toast('Đã ghi nhận thanh toán.', 'success')
    load()
  }

  const returnOrder = async (o: SaleOrder) => {
    const reason = window.prompt(`Lý do trả hàng cho đơn ${o.orderCode}:`)
    if (!reason) return
    const res = await fetch(`/api/sales/${o.id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'RETURN', reason, restock: true }),
    })
    const json = await res.json()
    if (!res.ok) return toast(json.error || 'Lỗi trả hàng.', 'error')
    toast('Đã hoàn trả đơn hàng và nhập lại kho.', 'success')
    load()
  }

  return (
    <ErpShell>
      <PageHeader
        title="Đơn bán hàng & Hóa đơn"
        subtitle="Quản lý doanh thu, thu nợ từng phần và nghiệp vụ trả hàng / hoàn tiền"
        actions={
          hasPerm('sales:create') && (
            <Link href="/pos" className="erp-btn erp-btn-primary text-xs">
              <Plus className="w-3.5 h-3.5" /> Bán hàng POS
            </Link>
          )
        }
      />

      <div className="erp-card p-3 mb-4 flex flex-wrap gap-2 items-center">
        <div className="flex items-center gap-2 flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-[var(--erp-muted)]" />
          <input value={q} onChange={(e) => { setQ(e.target.value); setPage(1) }} placeholder="Tìm mã đơn, tên khách, SĐT…" className="erp-input flex-1 text-xs" />
        </div>
        <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1) }} className="erp-input text-xs">
          <option value="">Tất cả trạng thái</option>
          <option value="COMPLETED">Hoàn tất</option>
          <option value="RETURNED">Đã trả hàng</option>
          <option value="CANCELLED">Đã hủy</option>
        </select>
      </div>

      <div className="erp-card overflow-hidden">
        {loading ? <LoadingState /> : items.length === 0 ? <EmptyState /> : (
          <div className="overflow-x-auto">
            <table className="erp-table">
              <thead>
                <tr>
                  <th>Mã đơn</th>
                  <th>Ngày</th>
                  <th>Khách hàng</th>
                  <th>Kênh / Chi nhánh</th>
                  <th className="text-right">Tổng tiền</th>
                  <th className="text-right">Đã thu</th>
                  <th className="text-right">Còn nợ</th>
                  <th>Trạng thái</th>
                  <th className="text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {items.map((o) => {
                  const st = STATUS_MAP[o.status] ?? { label: o.status, tone: 'neutral' as const }
                  return (
                    <tr key={o.id}>
                      <td className="font-mono font-medium text-blue-600">{o.orderCode}</td>
                      <td className="text-xs text-[var(--erp-muted)] whitespace-nowrap">{formatDateTimeShort(o.orderedAt)}</td>
                      <td>
                        <div className="font-medium">{o.customerName}</div>
                        <div className="text-[11px] text-[var(--erp-muted)]">{o.customerPhone || '—'}</div>
                      </td>
                      <td>
                        <div className="text-xs">{o.channel}</div>
                        <div className="text-[11px] text-[var(--erp-muted)]">{o.branch.name}</div>
                      </td>
                      <td className="text-right tabular-nums font-medium">{formatMoney(o.totalAmount)}</td>
                      <td className="text-right tabular-nums text-emerald-600">{formatMoney(o.paidAmount)}</td>
                      <td className="text-right tabular-nums text-red-600 font-medium">{o.debtAmount > 0 ? formatMoney(o.debtAmount) : '—'}</td>
                      <td><StatusBadge label={st.label} tone={st.tone} /></td>
                      <td className="text-right whitespace-nowrap">
                        <div className="inline-flex gap-1">
                          {o.debtAmount > 0 && o.status === 'COMPLETED' && hasPerm('sales:create') && (
                            <button type="button" onClick={() => collectDebt(o)} className="erp-btn erp-btn-outline text-[11px] py-1 px-2">
                              <Wallet className="w-3 h-3" /> Thu nợ
                            </button>
                          )}
                          {o.status === 'COMPLETED' && hasPerm('sales:cancel') && (
                            <button type="button" onClick={() => returnOrder(o)} className="erp-btn erp-btn-ghost text-[11px] py-1 px-2 text-amber-600">
                              <RotateCcw className="w-3 h-3" /> Trả hàng
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
        <div className="flex items-center justify-between px-4 py-2.5 border-t border-[var(--erp-border)] text-xs text-[var(--erp-muted)]">
          <span>Trang {page} / {totalPages}</span>
          <div className="flex gap-1.5">
            <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="erp-btn erp-btn-outline py-1 px-2.5 text-xs">Trước</button>
            <button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="erp-btn erp-btn-outline py-1 px-2.5 text-xs">Sau</button>
          </div>
        </div>
      </div>
    </ErpShell>
  )
}
