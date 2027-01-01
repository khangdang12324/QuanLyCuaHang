'use client'

import React, { useEffect, useState, useCallback, useMemo } from 'react'
import type { ColumnDef } from '@tanstack/react-table'
import { ErpShell } from '@/components/erp/ErpShell'
import { DataTable } from '@/components/erp/DataTable'
import { PageHeader, StatusBadge, formatDateTimeShort } from '@/components/erp/ui'
import { AUDIT_ACTION_LABEL, AUDIT_ENTITY_LABEL, viLabel } from '@/lib/vi-labels'
import { useErp } from '@/components/erp/ErpProvider'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AuditRow = Record<string, any>

export default function AuditPage() {
  const { session } = useErp()
  const [items, setItems] = useState<AuditRow[]>([])
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [totalItems, setTotalItems] = useState(0)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    const res = await fetch(`/api/audit?page=${page}&pageSize=30`)
    if (res.ok) {
      const json = await res.json()
      setItems(json.data ?? [])
      setTotalPages(json.meta?.totalPages ?? 1)
      setTotalItems(json.meta?.total ?? 0)
    }
    setLoading(false)
  }, [page, session?.company.id])

  useEffect(() => {
    if (session) load()
  }, [session, load])

  const columns = useMemo<ColumnDef<AuditRow>[]>(() => [
    { accessorKey: 'createdAt', header: 'Thời gian', cell: ({ row }) => <span className="text-xs tabular-nums whitespace-nowrap">{formatDateTimeShort(row.original.createdAt)}</span> },
    { accessorKey: 'userName', header: 'Người thực hiện', cell: ({ row }) => <span className="text-xs font-medium">{row.original.userName}</span> },
    { accessorKey: 'action', header: 'Hành động', cell: ({ row }) => <StatusBadge label={viLabel(AUDIT_ACTION_LABEL, row.original.action)} tone="blue" /> },
    { accessorKey: 'entityType', header: 'Đối tượng', cell: ({ row }) => <span className="text-xs">{viLabel(AUDIT_ENTITY_LABEL, row.original.entityType)}{row.original.entityId ? ` · ${row.original.entityId.slice(0, 8)}` : ''}</span> },
    { id: 'detail', header: 'Chi tiết', cell: ({ row }) => <span className="text-xs text-[var(--erp-muted)] block max-w-xs truncate">{row.original.reason || row.original.afterJson || '—'}</span> },
    { accessorKey: 'ipAddress', header: 'IP', cell: ({ row }) => <span className="text-[11px] font-mono text-[var(--erp-muted)]">{row.original.ipAddress || '—'}</span> },
  ], [])

  return (
    <ErpShell>
      <PageHeader title="Nhật ký hoạt động" subtitle="Lưu vết không thể xóa đối với đăng nhập, thay đổi giá, duyệt đơn, điều chỉnh kho và xuất dữ liệu" />
      <DataTable
        data={items}
        columns={columns}
        loading={loading}
        searchPlaceholder="Tìm hành động, người thực hiện…"
        serverPagination={{ page, totalPages, totalItems, onPageChange: setPage }}
      />
    </ErpShell>
  )
}
