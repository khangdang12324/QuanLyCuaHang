'use client'

import React, { useEffect, useState, useCallback } from 'react'
import { Search, History } from 'lucide-react'
import { ErpShell } from '@/components/erp/ErpShell'
import { PageHeader, LoadingState, EmptyState, StatusBadge, formatMoney, formatDateShort, formatDateTimeShort } from '@/components/erp/ui'
import { useErp } from '@/components/erp/ErpProvider'

interface SerialRow {
  id: string
  serialNumber: string
  status: string
  costPrice: number | null
  receivedAt: string
  soldAt: string | null
  warrantyEndAt: string | null
  product: { sku: string; name: string; warrantyMonths: number }
  warehouse: { name: string } | null
  customer: { name: string; phone: string } | null
  events: Array<{ id: string; eventType: string; fromStatus: string | null; toStatus: string | null; referenceCode: string | null; note: string | null; createdAt: string }>
}

const STATUS_TONE: Record<string, 'green' | 'blue' | 'amber' | 'red' | 'purple' | 'neutral'> = {
  IN_STOCK: 'green',
  SOLD: 'blue',
  IN_REPAIR: 'amber',
  IN_WARRANTY: 'purple',
  DEFECTIVE: 'red',
  RETURNED: 'neutral',
}

export default function SerialsPage() {
  const { session, hasPerm } = useErp()
  const [items, setItems] = useState<SerialRow[]>([])
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [selected, setSelected] = useState<SerialRow | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    const qs = new URLSearchParams({ pageSize: '50' })
    if (q) qs.set('q', q)
    if (status) qs.set('status', status)
    const res = await fetch(`/api/serials?${qs.toString()}`)
    if (res.ok) {
      const json = await res.json()
      setItems(json.data.items ?? [])
    }
    setLoading(false)
  }, [q, status, session?.company.id])

  useEffect(() => {
    if (session) load()
  }, [session, load])

  return (
    <ErpShell>
      <PageHeader title="Quản lý Serial & Vòng đời thiết bị" subtitle="Tra cứu lịch sử nhập kho, bán hàng, sửa chữa, bảo hành và trả hàng của từng thiết bị" />

      <div className="erp-card p-3 mb-4 flex flex-wrap gap-2 items-center">
        <div className="flex items-center gap-2 flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-[var(--erp-muted)]" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Quét hoặc nhập số serial, SKU, tên thiết bị…" className="erp-input flex-1 text-xs font-mono" />
        </div>
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="erp-input text-xs">
          <option value="">Tất cả trạng thái</option>
          <option value="IN_STOCK">Tồn kho</option>
          <option value="SOLD">Đã bán</option>
          <option value="IN_REPAIR">Đang sửa chữa</option>
          <option value="IN_WARRANTY">Đang bảo hành</option>
          <option value="RETURNED">Đã trả hàng</option>
        </select>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-8 erp-card overflow-hidden">
          {loading ? <LoadingState /> : items.length === 0 ? <EmptyState /> : (
            <div className="overflow-x-auto">
              <table className="erp-table">
                <thead><tr><th>Số Serial</th><th>Sản phẩm</th><th>Kho</th><th>Trạng thái</th>{hasPerm('cost:view') && <th className="text-right">Giá vốn</th>}<th>Hạn BH</th></tr></thead>
                <tbody>
                  {items.map((s) => (
                    <tr key={s.id} onClick={() => setSelected(s)} className={`cursor-pointer ${selected?.id === s.id ? 'bg-blue-50 dark:bg-blue-950/30' : ''}`}>
                      <td className="font-mono text-xs font-medium text-blue-600">{s.serialNumber}</td>
                      <td><div className="text-xs font-medium">{s.product.name}</div><div className="text-[11px] text-[var(--erp-muted)]">{s.product.sku}</div></td>
                      <td className="text-xs">{s.warehouse?.name ?? '—'}</td>
                      <td><StatusBadge label={s.status} tone={STATUS_TONE[s.status] ?? 'neutral'} /></td>
                      {hasPerm('cost:view') && <td className="text-right tabular-nums text-xs">{formatMoney(s.costPrice)}</td>}
                      <td className="text-xs text-[var(--erp-muted)]">{formatDateShort(s.warrantyEndAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="lg:col-span-4 erp-card p-4 space-y-3">
          <h3 className="text-sm font-semibold flex items-center gap-1.5"><History className="w-4 h-4" /> Vòng đời thiết bị</h3>
          {!selected ? (
            <p className="text-xs text-[var(--erp-muted)] py-6 text-center">Chọn một serial trong bảng để xem lịch sử chi tiết.</p>
          ) : (
            <div className="space-y-3 text-xs">
              <div className="p-2.5 rounded bg-[var(--erp-surface-muted)]">
                <div className="font-mono font-semibold text-blue-600">{selected.serialNumber}</div>
                <div className="mt-0.5 font-medium">{selected.product.name}</div>
                <div className="text-[11px] text-[var(--erp-muted)] mt-1">Nhập: {formatDateShort(selected.receivedAt)} · Bán: {formatDateShort(selected.soldAt)}</div>
              </div>
              <div className="space-y-2 border-l-2 border-[var(--erp-border)] pl-3">
                {selected.events.map((ev) => (
                  <div key={ev.id} className="space-y-0.5">
                    <div className="font-medium">{ev.eventType} {ev.referenceCode ? `· ${ev.referenceCode}` : ''}</div>
                    <div className="text-[11px] text-[var(--erp-muted)]">{ev.note}</div>
                    <div className="text-[10px] text-[var(--erp-muted)]">{formatDateTimeShort(ev.createdAt)}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </ErpShell>
  )
}
