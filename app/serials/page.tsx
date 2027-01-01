'use client'

import React, { useEffect, useState, useCallback, useMemo } from 'react'
import { History } from 'lucide-react'
import type { ColumnDef } from '@tanstack/react-table'
import { ErpShell } from '@/components/erp/ErpShell'
import { DataTable } from '@/components/erp/DataTable'
import { PageHeader, StatusBadge, formatMoney, formatDateShort, formatDateTimeShort } from '@/components/erp/ui'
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

const STATUS_LABEL: Record<string, string> = { IN_STOCK: 'Tồn kho', SOLD: 'Đã bán', IN_REPAIR: 'Đang sửa chữa', IN_WARRANTY: 'Đang bảo hành', DEFECTIVE: 'Hàng lỗi', RETURNED: 'Đã trả hàng' }
const EVENT_LABEL: Record<string, string> = { IMPORT: 'Nhập kho', SALE: 'Bán hàng', REPAIR: 'Sửa chữa', WARRANTY: 'Bảo hành', RETURN: 'Trả hàng', TRANSFER: 'Chuyển kho' }

const STATUS_TONE: Record<string, 'green' | 'blue' | 'amber' | 'red' | 'purple' | 'neutral'> = {
  IN_STOCK: 'green', SOLD: 'blue', IN_REPAIR: 'amber', IN_WARRANTY: 'purple', DEFECTIVE: 'red', RETURNED: 'neutral',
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
    const qs = new URLSearchParams({ pageSize: '100' })
    if (q) qs.set('q', q)
    if (status) qs.set('status', status)
    const res = await fetch(`/api/serials?${qs.toString()}`)
    if (res.ok) setItems((await res.json()).data.items ?? [])
    setLoading(false)
  }, [q, status, session?.company.id])

  useEffect(() => {
    if (session) load()
  }, [session, load])

  const canSeeCost = hasPerm('cost:view')

  const columns = useMemo<ColumnDef<SerialRow>[]>(() => [
    { accessorKey: 'serialNumber', header: 'Số sê-ri', cell: ({ row }) => <span className="font-mono text-xs font-semibold text-blue-600 dark:text-blue-400">{row.original.serialNumber}</span> },
    { id: 'product', accessorFn: (r) => r.product.name, header: 'Sản phẩm', cell: ({ row }) => <div className="text-xs"><div className="font-medium">{row.original.product.name}</div><div className="text-[11px] font-mono text-[var(--erp-muted)]">{row.original.product.sku}</div></div> },
    { id: 'warehouse', accessorFn: (r) => r.warehouse?.name ?? '—', header: 'Kho' },
    { accessorKey: 'status', header: 'Trạng thái', cell: ({ row }) => <StatusBadge label={STATUS_LABEL[row.original.status] ?? 'Chưa xác định'} tone={STATUS_TONE[row.original.status] ?? 'neutral'} dot /> },
    ...(canSeeCost ? [{
      accessorKey: 'costPrice',
      header: 'Giá vốn',
      meta: { align: 'right' as const },
      cell: ({ row }: { row: { original: SerialRow } }) => <span className="tabular-nums text-xs">{formatMoney(row.original.costPrice)}</span>,
    }] : []),
    { accessorKey: 'warrantyEndAt', header: 'Hạn BH', cell: ({ row }) => <span className="text-xs text-[var(--erp-muted)] tabular-nums">{formatDateShort(row.original.warrantyEndAt)}</span> },
  ], [canSeeCost])

  return (
    <ErpShell>
      <PageHeader title="Quản lý số sê-ri & Vòng đời thiết bị" subtitle="Tra cứu lịch sử nhập kho, bán hàng, sửa chữa, bảo hành và trả hàng theo từng thiết bị" />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-8">
          <DataTable
            data={items}
            columns={columns}
            loading={loading}
            searchValue={q}
            onSearchChange={setQ}
            searchPlaceholder="Quét số sê-ri, mã hàng, tên thiết bị…"
            toolbarLeft={
              <select value={status} onChange={(e) => setStatus(e.target.value)} className="erp-input py-1.5 text-xs">
                <option value="">Tất cả trạng thái</option>
                <option value="IN_STOCK">Tồn kho</option>
                <option value="SOLD">Đã bán</option>
                <option value="IN_REPAIR">Đang sửa chữa</option>
                <option value="IN_WARRANTY">Đang bảo hành</option>
                <option value="DEFECTIVE">Hàng lỗi</option>
                <option value="RETURNED">Đã trả hàng</option>
              </select>
            }
            onRowClick={(s) => setSelected(s)}
          />
        </div>

        <div className="lg:col-span-4 erp-card p-4 space-y-3 sticky top-16">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--erp-muted)] flex items-center gap-1.5">
            <History className="w-3.5 h-3.5" /> Vòng đời thiết bị
          </h3>
          {!selected ? (
            <p className="text-xs text-[var(--erp-muted)] py-8 text-center">Chọn một số sê-ri để xem lịch sử nhập / bán / sửa chữa / bảo hành.</p>
          ) : (
            <div className="space-y-3 text-xs">
              <div className="p-3 rounded-lg bg-[var(--erp-surface-subtle)] border border-[var(--erp-border)]">
                <div className="font-mono font-semibold text-blue-600 dark:text-blue-400">{selected.serialNumber}</div>
                <div className="mt-0.5 font-medium">{selected.product.name}</div>
                <div className="text-[11px] text-[var(--erp-muted)] mt-1 tabular-nums">
                  Nhập: {formatDateShort(selected.receivedAt)} · Bán: {formatDateShort(selected.soldAt)}
                </div>
              </div>
              <div className="space-y-2.5 border-l-2 border-[var(--erp-border)] pl-3">
                {selected.events.map((ev) => (
                  <div key={ev.id}>
                    <div className="font-medium">{EVENT_LABEL[ev.eventType] ?? 'Cập nhật thiết bị'}{ev.referenceCode ? ` · ${ev.referenceCode}` : ''}</div>
                    <div className="text-[11px] text-[var(--erp-muted)]">{ev.note}</div>
                    <div className="text-[10px] text-[var(--erp-muted)] tabular-nums">{formatDateTimeShort(ev.createdAt)}</div>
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
