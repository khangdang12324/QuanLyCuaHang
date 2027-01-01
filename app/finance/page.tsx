'use client'

import React, { useEffect, useState, useCallback, useMemo } from 'react'
import { useSearchParams } from 'next/navigation'
import { Plus, Wallet, Banknote, Ban, X } from 'lucide-react'
import type { ColumnDef } from '@tanstack/react-table'
import { ErpShell } from '@/components/erp/ErpShell'
import { DataTable } from '@/components/erp/DataTable'
import { PageHeader, StatusBadge, formatMoney, formatDateShort, formatDateTimeShort } from '@/components/erp/ui'
import { DEBT_STATUS_LABEL, EXPENSE_CATEGORY_LABEL, EXPENSE_STATUS_LABEL, ACCOUNT_TYPE_LABEL, viLabel } from '@/lib/vi-labels'
import { useErp } from '@/components/erp/ErpProvider'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyRow = Record<string, any>

function FinanceInner() {
  const { session, hasPerm, toast } = useErp()
  const sp = useSearchParams()
  const initialTab = (sp.get('tab') as 'debts' | 'expenses' | 'cashbook') || 'debts'
  const [tab, setTab] = useState<'debts' | 'expenses' | 'cashbook'>(initialTab)
  const [data, setData] = useState<{ accounts: AnyRow[]; cashTransactions: AnyRow[]; expenses: AnyRow[]; debts: AnyRow[] } | null>(null)
  const [loading, setLoading] = useState(true)
  const [showExp, setShowExp] = useState(false)
  const [expForm, setExpForm] = useState({ category: 'RENT', title: '', amount: 0, note: '' })

  useEffect(() => {
    const t = sp.get('tab')
    if (t === 'debts' || t === 'expenses' || t === 'cashbook') setTab(t)
  }, [sp])

  const load = useCallback(async () => {
    setLoading(true)
    const res = await fetch('/api/finance')
    if (res.ok) setData((await res.json()).data)
    setLoading(false)
  }, [session?.company.id, session?.activeBranchId])

  useEffect(() => {
    if (session) load()
  }, [session, load])

  const settleDebt = useCallback(async (d: AnyRow) => {
    const raw = window.prompt(`Nhập số tiền ${d.type === 'RECEIVABLE' ? 'thu' : 'trả'} cho ${d.referenceCode} (còn lại ${formatMoney(d.remainingAmount)}):`, String(d.remainingAmount))
    if (!raw) return
    const res = await fetch('/api/finance', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'SETTLE_DEBT', debtId: d.id, amount: Number(raw) }),
    })
    const json = await res.json()
    if (!res.ok) return toast(json.error || 'Thao tác thất bại.', 'error')
    toast('Đã cập nhật công nợ.', 'success')
    load()
  }, [load, toast])

  const voidExpense = useCallback(async (ex: AnyRow) => {
    const reason = window.prompt(`Lý do hủy chứng từ chi phí ${ex.code} (chỉ hủy lưu vết, không xóa vật lý):`)
    if (!reason) return
    const res = await fetch('/api/finance', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'VOID_EXPENSE', expenseId: ex.id, reason }),
    })
    const json = await res.json()
    if (!res.ok) return toast(json.error || 'Không hủy được chứng từ.', 'error')
    toast('Đã hủy chứng từ chi phí và ghi nhật ký.', 'success')
    load()
  }, [load, toast])

  const createExp = async (e: React.FormEvent) => {
    e.preventDefault()
    const res = await fetch('/api/finance', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'EXPENSE', ...expForm }),
    })
    const json = await res.json()
    if (!res.ok) return toast(json.error || 'Không lưu được chi phí.', 'error')
    toast('Đã ghi nhận chi phí vận hành.', 'success')
    setShowExp(false)
    setExpForm({ category: 'RENT', title: '', amount: 0, note: '' })
    load()
  }

  const canManageDebt = hasPerm('debt:manage')
  const canVoid = hasPerm('finance:void')

  const debtCols = useMemo<ColumnDef<AnyRow>[]>(() => [
    { accessorKey: 'type', header: 'Loại', cell: ({ row }) => <StatusBadge label={row.original.type === 'RECEIVABLE' ? 'Phải thu' : 'Phải trả'} tone={row.original.type === 'RECEIVABLE' ? 'amber' : 'purple'} dot /> },
    { accessorKey: 'referenceCode', header: 'Chứng từ', cell: ({ row }) => <span className="font-mono text-xs">{row.original.referenceCode}</span> },
    { accessorKey: 'partyName', header: 'Đối tượng', cell: ({ row }) => <span className="text-xs font-medium">{row.original.partyName}</span> },
    { accessorKey: 'originalAmount', header: 'Gốc', meta: { align: 'right' }, cell: ({ row }) => <span className="tabular-nums text-xs">{formatMoney(row.original.originalAmount)}</span> },
    { accessorKey: 'paidAmount', header: 'Đã TT', meta: { align: 'right' }, cell: ({ row }) => <span className="tabular-nums text-xs text-emerald-600">{formatMoney(row.original.paidAmount)}</span> },
    { accessorKey: 'remainingAmount', header: 'Còn lại', meta: { align: 'right' }, cell: ({ row }) => <span className="tabular-nums text-xs font-semibold text-red-600">{formatMoney(row.original.remainingAmount)}</span> },
    { accessorKey: 'dueDate', header: 'Hạn TT', cell: ({ row }) => <div className="text-xs tabular-nums">{formatDateShort(row.original.dueDate)}{row.original.overdueDays > 0 && <div className="text-[10px] text-red-600 font-medium">Quá hạn {row.original.overdueDays} ngày</div>}</div> },
    { accessorKey: 'status', header: 'Trạng thái', cell: ({ row }) => <StatusBadge label={viLabel(DEBT_STATUS_LABEL, row.original.status)} tone={row.original.status === 'PAID' ? 'green' : row.original.status === 'OVERDUE' ? 'red' : 'amber'} dot /> },
    ...(canManageDebt ? [{
      id: 'actions',
      header: 'Thao tác',
      enableSorting: false,
      meta: { align: 'right' as const },
      cell: ({ row }: { row: { original: AnyRow } }) => row.original.remainingAmount > 0 && row.original.status !== 'VOIDED' ? (
        <button type="button" onClick={() => settleDebt(row.original)} className="erp-btn erp-btn-outline erp-btn-sm">
          {row.original.type === 'RECEIVABLE' ? 'Thu nợ' : 'Trả nợ'}
        </button>
      ) : null,
    }] : []),
  ], [canManageDebt, settleDebt])

  const expCols = useMemo<ColumnDef<AnyRow>[]>(() => [
    { accessorKey: 'code', header: 'Mã', cell: ({ row }) => <span className="font-mono text-xs">{row.original.code}</span> },
    { accessorKey: 'incurredAt', header: 'Ngày', cell: ({ row }) => <span className="text-xs tabular-nums">{formatDateShort(row.original.incurredAt)}</span> },
    { accessorKey: 'category', header: 'Hạng mục', cell: ({ row }) => <StatusBadge label={viLabel(EXPENSE_CATEGORY_LABEL, row.original.category)} tone="neutral" /> },
    { accessorKey: 'title', header: 'Nội dung', cell: ({ row }) => <span className="text-xs font-medium">{row.original.title}</span> },
    { id: 'branch', accessorFn: (r) => r.branch?.name ?? '—', header: 'Chi nhánh' },
    { accessorKey: 'amount', header: 'Số tiền', meta: { align: 'right' }, cell: ({ row }) => <span className="tabular-nums font-medium text-xs">{formatMoney(row.original.amount)}</span> },
    { accessorKey: 'status', header: 'Trạng thái', cell: ({ row }) => <StatusBadge label={viLabel(EXPENSE_STATUS_LABEL, row.original.status)} tone={row.original.status === 'VOIDED' ? 'red' : 'green'} dot /> },
    ...(canVoid ? [{
      id: 'actions',
      header: 'Thao tác',
      enableSorting: false,
      meta: { align: 'right' as const },
      cell: ({ row }: { row: { original: AnyRow } }) => row.original.status !== 'VOIDED' ? (
        <button type="button" onClick={() => voidExpense(row.original)} className="erp-btn erp-btn-ghost erp-btn-sm text-red-600"><Ban className="w-3 h-3" /> Hủy</button>
      ) : null,
    }] : []),
  ], [canVoid, voidExpense])

  const cashCols = useMemo<ColumnDef<AnyRow>[]>(() => [
    { accessorKey: 'code', header: 'Mã', cell: ({ row }) => <span className="font-mono text-xs">{row.original.code}</span> },
    { accessorKey: 'transactedAt', header: 'Thời gian', cell: ({ row }) => <span className="text-xs tabular-nums">{formatDateTimeShort(row.original.transactedAt)}</span> },
    { accessorKey: 'type', header: 'Loại', cell: ({ row }) => <StatusBadge label={row.original.type === 'RECEIPT' ? 'Phiếu thu' : 'Phiếu chi'} tone={row.original.type === 'RECEIPT' ? 'green' : 'red'} dot /> },
    { id: 'account', accessorFn: (r) => r.account?.name ?? '—', header: 'Quỹ / TK' },
    { accessorKey: 'counterparty', header: 'Đối tượng', cell: ({ row }) => <span className="text-xs">{row.original.counterparty || '—'}</span> },
    { accessorKey: 'amount', header: 'Số tiền', meta: { align: 'right' }, cell: ({ row }) => <span className="tabular-nums font-medium text-xs">{formatMoney(row.original.amount)}</span> },
    { accessorKey: 'note', header: 'Ghi chú', cell: ({ row }) => <span className="text-xs text-[var(--erp-muted)]">{row.original.note || '—'}</span> },
  ], [])

  return (
    <ErpShell>
      <PageHeader
        title="Tài chính, Sổ quỹ & Công nợ"
        subtitle="Báo cáo quản trị nội bộ • Chứng từ đã ghi nhận không bị xóa vật lý, chỉ hủy có lưu vết"
        actions={
          hasPerm('finance:create') && (
            <button type="button" onClick={() => setShowExp(true)} className="erp-btn erp-btn-primary erp-btn-sm">
              <Plus className="w-3.5 h-3.5" /> Ghi nhận chi phí
            </button>
          )
        }
      />

      {data && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 mb-4">
          {data.accounts.map((acc) => (
            <div key={acc.id} className="erp-card p-3.5 flex items-center justify-between">
              <div>
                <div className="text-[11px] text-[var(--erp-muted)] flex items-center gap-1.5">
                  {acc.type === 'BANK' ? <Banknote className="w-3.5 h-3.5" /> : <Wallet className="w-3.5 h-3.5" />}
                  {acc.name}
                </div>
                <div className="text-lg font-semibold tabular-nums mt-1">{formatMoney(acc.balance)}</div>
              </div>
              <StatusBadge label={viLabel(ACCOUNT_TYPE_LABEL, acc.type)} tone={acc.type === 'BANK' ? 'blue' : 'green'} />
            </div>
          ))}
        </div>
      )}

      <div className="erp-tabs mb-4">
        <button type="button" onClick={() => setTab('debts')} className={`erp-tab ${tab === 'debts' ? 'erp-tab-active' : ''}`}>Công nợ</button>
        <button type="button" onClick={() => setTab('expenses')} className={`erp-tab ${tab === 'expenses' ? 'erp-tab-active' : ''}`}>Thu chi / Chi phí</button>
        <button type="button" onClick={() => setTab('cashbook')} className={`erp-tab ${tab === 'cashbook' ? 'erp-tab-active' : ''}`}>Sổ quỹ</button>
      </div>

      {tab === 'debts' && (
        <DataTable data={data?.debts ?? []} columns={debtCols} loading={loading} searchPlaceholder="Tìm mã chứng từ, đối tượng…" onExport={hasPerm('reports:export') ? () => { window.location.href = '/api/reports?type=debt&format=xlsx' } : undefined} />
      )}
      {tab === 'expenses' && (
        <DataTable data={data?.expenses ?? []} columns={expCols} loading={loading} searchPlaceholder="Tìm mã chi phí, nội dung…" onExport={hasPerm('reports:export') ? () => { window.location.href = '/api/reports?type=expenses&format=xlsx' } : undefined} />
      )}
      {tab === 'cashbook' && (
        <DataTable data={data?.cashTransactions ?? []} columns={cashCols} loading={loading} searchPlaceholder="Tìm phiếu thu / chi…" />
      )}

      {showExp && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-[1px] flex items-center justify-center p-4" onClick={() => setShowExp(false)}>
          <form onSubmit={createExp} onClick={(e) => e.stopPropagation()} className="erp-card w-full max-w-md p-5 space-y-3 text-xs shadow-xl">
            <div className="flex items-center justify-between border-b border-[var(--erp-border)] pb-2.5">
              <h3 className="text-sm font-semibold">Ghi nhận chi phí vận hành</h3>
              <button type="button" onClick={() => setShowExp(false)} className="erp-btn erp-btn-ghost p-1"><X className="w-4 h-4" /></button>
            </div>
            <label className="block">Hạng mục<select value={expForm.category} onChange={(e) => setExpForm({ ...expForm, category: e.target.value })} className="erp-input w-full mt-1"><option value="RENT">Thuê mặt bằng</option><option value="UTILITIES">Điện nước & Internet</option><option value="SALARY">Lương thưởng</option><option value="SHIPPING">Vận chuyển</option><option value="MARKETING">Marketing</option><option value="REPAIR">Chi phí sửa chữa</option><option value="OTHER">Khác</option></select></label>
            <label className="block">Nội dung chi *<input required value={expForm.title} onChange={(e) => setExpForm({ ...expForm, title: e.target.value })} className="erp-input w-full mt-1" /></label>
            <label className="block">Số tiền (₫) *<input type="number" min={1000} required value={expForm.amount} onChange={(e) => setExpForm({ ...expForm, amount: Number(e.target.value) })} className="erp-input w-full mt-1" /></label>
            <label className="block">Ghi chú<textarea rows={2} value={expForm.note} onChange={(e) => setExpForm({ ...expForm, note: e.target.value })} className="erp-input w-full mt-1" /></label>
            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--erp-border)]">
              <button type="button" onClick={() => setShowExp(false)} className="erp-btn erp-btn-outline">Hủy</button>
              <button type="submit" className="erp-btn erp-btn-primary">Ghi nhận</button>
            </div>
          </form>
        </div>
      )}
    </ErpShell>
  )
}

export default function FinancePage() {
  return <React.Suspense fallback={null}><FinanceInner /></React.Suspense>
}
