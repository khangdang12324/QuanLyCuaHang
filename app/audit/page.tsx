'use client'

import React, { useEffect, useState, useCallback } from 'react'
import { ErpShell } from '@/components/erp/ErpShell'
import { PageHeader, LoadingState, EmptyState, StatusBadge, formatDateTimeShort } from '@/components/erp/ui'
import { useErp } from '@/components/erp/ErpProvider'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AuditRow = Record<string, any>

export default function AuditPage() {
  const { session } = useErp()
  const [items, setItems] = useState<AuditRow[]>([])
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    const res = await fetch(`/api/audit?page=${page}&pageSize=30`)
    if (res.ok) {
      const json = await res.json()
      setItems(json.data ?? [])
      setTotalPages(json.meta?.totalPages ?? 1)
    }
    setLoading(false)
  }, [page, session?.company.id])

  useEffect(() => {
    if (session) load()
  }, [session, load])

  return (
    <ErpShell>
      <PageHeader title="Nhật ký hoạt động (Audit Log)" subtitle="Lưu vết không thể xóa đối với đăng nhập, thay đổi giá, duyệt đơn, điều chỉnh kho và xuất dữ liệu" />

      <div className="erp-card overflow-hidden">
        {loading ? <LoadingState /> : items.length === 0 ? <EmptyState /> : (
          <div className="overflow-x-auto">
            <table className="erp-table">
              <thead><tr><th>Thời gian</th><th>Người thực hiện</th><th>Hành động</th><th>Đối tượng</th><th>Lý do / Ghi chú</th><th>IP</th></tr></thead>
              <tbody>
                {items.map((a) => (
                  <tr key={a.id}>
                    <td className="text-xs whitespace-nowrap">{formatDateTimeShort(a.createdAt)}</td>
                    <td className="text-xs font-medium">{a.userName}</td>
                    <td><StatusBadge label={a.action} tone="blue" /></td>
                    <td className="text-xs font-mono">{a.entityType}{a.entityId ? ` · ${a.entityId.slice(0, 8)}` : ''}</td>
                    <td className="text-xs text-[var(--erp-muted)] max-w-xs truncate">{a.reason || a.afterJson || '—'}</td>
                    <td className="text-[11px] font-mono text-[var(--erp-muted)]">{a.ipAddress || '—'}</td>
                  </tr>
                ))}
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
