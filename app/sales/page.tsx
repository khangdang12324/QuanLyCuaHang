'use client'

import React, { useEffect, useState, useCallback, useMemo } from 'react'
import Link from 'next/link'
import { Plus, RotateCcw, Wallet } from 'lucide-react'
import type { ColumnDef } from '@tanstack/react-table'
import { ErpShell } from '@/components/erp/ErpShell'
import { DataTable } from '@/components/erp/DataTable'
import { PageHeader, StatusBadge, formatMoney, formatDateTimeShort } from '@/components/erp/ui'
import { SALES_CHANNEL_LABEL, viLabel } from '@/lib/vi-labels'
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

const STATUS_MAP: Record<string, { label: string; tone: 'green' | 'amber' | 'red' | 'neutral' }> = {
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
  const [totalItems, setTotalItems] = useState(0)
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
      setTotalItems(json.data.meta.total ?? 0)
    }
    setLoading(false)
  }, [page, q, status, session?.company.id, session?.activeBranchId])

  useEffect(() => {
    if (session) load()
  }, [session, load])

  const collectDebt = useCallback(async (o: SaleOrder) => {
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
  }, [load, toast])

  const returnOrder = useCallback(async (o: SaleOrder) => {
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
  }, [load, toast])

  const columns = useMemo<ColumnDef<SaleOrder>[]>(() => [
    {
      accessorKey: 'orderCode',
      header: 'Mã đơn',
      cell: ({ row }) => <span className="font-mono font-semibold text-blue-600 dark:text-blue-400">{row.original.orderCode}</span>,
    },
    {
      accessorKey: 'orderedAt',
      header: 'Thời gian',
      cell: ({ row }) => <span className="text-xs text-[var(--erp-muted)] tabular-nums whitespace-nowrap">{formatDateTimeShort(row.original.orderedAt)}</span>,
    },
    {
      accessorKey: 'customerName',
      header: 'Khách hàng',
      cell: ({ row }) => (
        <div>
          <div className="font-medium text-xs">{row.original.customerName}</div>
          <div className="text-[11px] text-[var(--erp-muted)]">{row.original.customerPhone || '—'}</div>
        </div>
      ),
    },
    {
      accessorKey: 'channel',
      header: 'Kênh / CN',
      cell: ({ row }) => (
        <div>
          <div className="text-xs">{viLabel(SALES_CHANNEL_LABEL, row.original.channel)}</div>
          <div className="text-[11px] text-[var(--erp-muted)]">{row.original.branch.name}</div>
        </div>
      ),
    },
    {
      accessorKey: 'totalAmount',
      header: 'Tổng tiền',
      meta: { align: 'right' },
      cell: ({ row }) => <span className="tabular-nums font-medium">{formatMoney(row.original.totalAmount)}</span>,
    },
    {
      accessorKey: 'paidAmount',
      header: 'Đã thu',
      meta: { align: 'right' },
      cell: ({ row }) => <span className="tabular-nums text-emerald-600 dark:text-emerald-400">{formatMoney(row.original.paidAmount)}</span>,
    },
    {
      accessorKey: 'debtAmount',
      header: 'Còn nợ',
      meta: { align: 'right' },
      cell: ({ row }) => <span className="tabular-nums text-red-600 font-medium">{row.original.debtAmount > 0 ? formatMoney(row.original.debtAmount) : '—'}</span>,
    },
    {
      accessorKey: 'status',
      header: 'Trạng thái',
      cell: ({ row }) => {
        const st = STATUS_MAP[row.original.status] ?? { label: row.original.status, tone: 'neutral' as const }
        return <StatusBadge label={st.label} tone={st.tone} dot />
      },
    },
    {
      id: 'actions',
      header: 'Thao tác',
      enableSorting: false,
      enableHiding: false,
      meta: { align: 'right' },
      cell: ({ row }) => {
        const o = row.original
        return (
          <div className="inline-flex gap-1">
            {o.debtAmount > 0 && o.status === 'COMPLETED' && hasPerm('sales:create') && (
              <button type="button" onClick={() => collectDebt(o)} className="erp-btn erp-btn-outline erp-btn-sm">
                <Wallet className="w-3 h-3" /> Thu nợ
              </button>
            )}
            {o.status === 'COMPLETED' && hasPerm('sales:cancel') && (
              <button type="button" onClick={() => returnOrder(o)} className="erp-btn erp-btn-ghost erp-btn-sm text-amber-600">
                <RotateCcw className="w-3 h-3" /> Trả
              </button>
            )}
          </div>
        )
      },
    },
  ], [collectDebt, returnOrder, hasPerm])

  return (
    <ErpShell>
      <PageHeader
        title="Đơn bán hàng & Hóa đơn"
        subtitle="Quản lý doanh thu, thu nợ từng phần và nghiệp vụ trả hàng / hoàn tiền"
        actions={
          hasPerm('sales:create') && (
            <Link href="/pos" className="erp-btn erp-btn-primary erp-btn-sm">
              <Plus className="w-3.5 h-3.5" /> Bán hàng tại quầy
            </Link>
          )
        }
      />

      <DataTable
        data={items}
        columns={columns}
        loading={loading}
        searchValue={q}
        onSearchChange={(val) => { setQ(val); setPage(1) }}
        searchPlaceholder="Tìm mã đơn, tên khách, SĐT…"
        toolbarLeft={
          <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1) }} className="erp-input py-1.5 text-xs">
            <option value="">Tất cả trạng thái</option>
            <option value="COMPLETED">Hoàn tất</option>
            <option value="RETURNED">Đã trả hàng</option>
            <option value="CANCELLED">Đã hủy</option>
          </select>
        }
        onExport={hasPerm('reports:export') ? () => { window.location.href = '/api/reports?type=sales&format=xlsx' } : undefined}
        serverPagination={{ page, totalPages, totalItems, onPageChange: setPage }}
      />
    </ErpShell>
  )
}
