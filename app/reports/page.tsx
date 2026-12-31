'use client'

import React, { useEffect, useState, useCallback } from 'react'
import { useSearchParams } from 'next/navigation'
import { FileSpreadsheet, Printer } from 'lucide-react'
import { ErpShell } from '@/components/erp/ErpShell'
import { PageHeader, LoadingState, EmptyState, formatMoney } from '@/components/erp/ui'
import { useErp } from '@/components/erp/ErpProvider'

const REPORT_TYPES = [
  { key: 'revenue', label: 'Doanh thu & Bán hàng' },
  { key: 'profit', label: 'Lợi nhuận theo đơn' },
  { key: 'inventory', label: 'Tồn kho & Giá trị tồn' },
  { key: 'repairs', label: 'Dịch vụ sửa chữa' },
  { key: 'debt', label: 'Công nợ phải thu / trả' },
  { key: 'expenses', label: 'Chi phí vận hành' },
]

function ReportsInner() {
  const { session, hasPerm } = useErp()
  const sp = useSearchParams()
  const [type, setType] = useState(sp.get('type') || 'revenue')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [headers, setHeaders] = useState<string[]>([])
  const [rows, setRows] = useState<Array<Array<string | number>>>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const t = sp.get('type')
    if (t) setType(t)
  }, [sp])

  const load = useCallback(async () => {
    setLoading(true)
    const qs = new URLSearchParams({ type })
    if (from) qs.set('from', from)
    if (to) qs.set('to', to)
    const res = await fetch(`/api/reports?${qs.toString()}`)
    if (res.ok) {
      const json = await res.json()
      setHeaders(json.data.headers ?? [])
      setRows(json.data.rows ?? [])
    }
    setLoading(false)
  }, [type, from, to, session?.company.id, session?.activeBranchId])

  useEffect(() => {
    if (session) load()
  }, [session, load])

  const exportExcel = () => {
    const qs = new URLSearchParams({ type, format: 'xlsx' })
    if (from) qs.set('from', from)
    if (to) qs.set('to', to)
    window.location.href = `/api/reports?${qs.toString()}`
  }

  return (
    <ErpShell>
      <PageHeader
        title="Báo cáo nâng cao & Xuất Excel"
        subtitle="Mọi báo cáo đều được lọc theo doanh nghiệp, chi nhánh và quyền xem giá vốn / lợi nhuận phía server"
        actions={
          <div className="flex gap-2 no-print">
            <button type="button" onClick={() => window.print()} className="erp-btn erp-btn-outline erp-btn-sm"><Printer className="w-3.5 h-3.5" /> In / PDF</button>
            {hasPerm('reports:export') && (
              <button type="button" onClick={exportExcel} className="erp-btn erp-btn-primary erp-btn-sm"><FileSpreadsheet className="w-3.5 h-3.5" /> Xuất Excel (.xlsx)</button>
            )}
          </div>
        }
      />

      <div className="erp-tabs mb-4 no-print">
        {REPORT_TYPES.map((rt) => (
          <button key={rt.key} type="button" onClick={() => setType(rt.key)} className={`erp-tab ${type === rt.key ? 'erp-tab-active' : ''}`}>
            {rt.label}
          </button>
        ))}
      </div>

      <div className="erp-card overflow-hidden">
        <div className="px-3.5 py-2.5 border-b border-[var(--erp-border)] flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-medium text-[var(--erp-muted)]">
            {REPORT_TYPES.find((x) => x.key === type)?.label} · <strong className="text-[var(--erp-ink)] tabular-nums">{rows.length}</strong> dòng
          </span>
          <div className="flex items-center gap-1.5 no-print">
            <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="erp-input py-1 text-xs" />
            <span className="text-[var(--erp-muted)]">→</span>
            <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="erp-input py-1 text-xs" />
          </div>
        </div>
        {loading ? <LoadingState rows={6} /> : rows.length === 0 ? <EmptyState /> : (
          <div className="overflow-auto max-h-[66vh]">
            <table className="erp-table">
              <thead><tr>{headers.map((h) => <th key={h}>{h}</th>)}</tr></thead>
              <tbody>
                {rows.slice(0, 250).map((r, i) => (
                  <tr key={i}>
                    {r.map((cell, ci) => (
                      <td key={ci} className={typeof cell === 'number' && cell >= 1000 ? 'tabular-nums font-medium' : ''}>
                        {typeof cell === 'number' && cell >= 1000 ? formatMoney(cell) : String(cell ?? '')}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </ErpShell>
  )
}

export default function ReportsPage() {
  return <React.Suspense fallback={null}><ReportsInner /></React.Suspense>
}
