'use client'

import React, { useEffect, useState, useCallback } from 'react'
import { Download, FileSpreadsheet, Printer } from 'lucide-react'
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

export default function ReportsPage() {
  const { session, hasPerm } = useErp()
  const [type, setType] = useState('revenue')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [headers, setHeaders] = useState<string[]>([])
  const [rows, setRows] = useState<Array<Array<string | number>>>([])
  const [loading, setLoading] = useState(true)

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
        subtitle="Mọi báo cáo đều được lọc theo công ty, chi nhánh và quyền xem giá vốn / lợi nhuận phía server"
        actions={
          <div className="flex gap-2 no-print">
            <button type="button" onClick={() => window.print()} className="erp-btn erp-btn-outline text-xs"><Printer className="w-3.5 h-3.5" /> In / Lưu PDF</button>
            {hasPerm('reports:export') && (
              <button type="button" onClick={exportExcel} className="erp-btn erp-btn-primary text-xs"><FileSpreadsheet className="w-3.5 h-3.5" /> Xuất Excel (.xlsx)</button>
            )}
          </div>
        }
      />

      <div className="erp-card p-3 mb-4 flex flex-wrap items-center gap-2 no-print">
        {REPORT_TYPES.map((rt) => (
          <button key={rt.key} type="button" onClick={() => setType(rt.key)} className={`erp-btn text-xs ${type === rt.key ? 'erp-btn-primary' : 'erp-btn-outline'}`}>
            {rt.label}
          </button>
        ))}
        <div className="flex-1" />
        <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="erp-input py-1 text-xs" />
        <span className="text-xs text-[var(--erp-muted)]">→</span>
        <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="erp-input py-1 text-xs" />
      </div>

      <div className="erp-card overflow-hidden">
        <div className="px-4 py-2.5 border-b border-[var(--erp-border)] flex items-center justify-between text-xs">
          <span className="font-medium">{REPORT_TYPES.find((x) => x.key === type)?.label} ({rows.length} dòng)</span>
          {hasPerm('reports:export') && (
            <button type="button" onClick={exportExcel} className="text-blue-600 hover:underline flex items-center gap-1 no-print">
              <Download className="w-3 h-3" /> Tải file .xlsx
            </button>
          )}
        </div>
        {loading ? <LoadingState /> : rows.length === 0 ? <EmptyState /> : (
          <div className="overflow-x-auto max-h-[65vh]">
            <table className="erp-table">
              <thead>
                <tr>{headers.map((h) => <th key={h}>{h}</th>)}</tr>
              </thead>
              <tbody>
                {rows.slice(0, 200).map((r, i) => (
                  <tr key={i}>
                    {r.map((cell, ci) => (
                      <td key={ci} className={typeof cell === 'number' && cell >= 1000 ? 'tabular-nums' : ''}>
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
