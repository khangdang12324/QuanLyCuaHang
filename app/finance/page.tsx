'use client'

import React, { useEffect, useState, useCallback } from 'react'
import { Plus, Wallet, Banknote, Ban } from 'lucide-react'
import { ErpShell } from '@/components/erp/ErpShell'
import { PageHeader, LoadingState, StatusBadge, formatMoney, formatDateShort, formatDateTimeShort } from '@/components/erp/ui'
import { useErp } from '@/components/erp/ErpProvider'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyRow = Record<string, any>

export default function FinancePage() {
  const { session, hasPerm, toast } = useErp()
  const [tab, setTab] = useState<'debts' | 'expenses' | 'cashbook'>('debts')
  const [data, setData] = useState<{ accounts: AnyRow[]; cashTransactions: AnyRow[]; expenses: AnyRow[]; debts: AnyRow[] } | null>(null)
  const [loading, setLoading] = useState(true)
  const [showExp, setShowExp] = useState(false)
  const [expForm, setExpForm] = useState({ category: 'RENT', title: '', amount: 0, note: '' })

  const load = useCallback(async () => {
    setLoading(true)
    const res = await fetch('/api/finance')
    if (res.ok) setData((await res.json()).data)
    setLoading(false)
  }, [session?.company.id, session?.activeBranchId])

  useEffect(() => {
    if (session) load()
  }, [session, load])

  const settleDebt = async (d: AnyRow) => {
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
  }

  const voidExpense = async (ex: AnyRow) => {
    const reason = window.prompt(`Lý do hủy chứng từ chi phí ${ex.code} (chứng từ được lưu vết, không xóa vật lý):`)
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
  }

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

  return (
    <ErpShell>
      <PageHeader
        title="Tài chính, Sổ quỹ & Công nợ"
        subtitle="Báo cáo quản trị nội bộ (chứng từ đã ghi nhận không bị xóa tùy ý, chỉ hủy có nhật ký)"
        actions={
          hasPerm('finance:create') && (
            <button type="button" onClick={() => setShowExp(true)} className="erp-btn erp-btn-primary text-xs">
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
              <StatusBadge label={acc.type} tone={acc.type === 'BANK' ? 'blue' : 'green'} />
            </div>
          ))}
        </div>
      )}

      <div className="flex gap-2 mb-4">
        <button type="button" onClick={() => setTab('debts')} className={`erp-btn text-xs ${tab === 'debts' ? 'erp-btn-primary' : 'erp-btn-outline'}`}>Công nợ phải thu / phải trả</button>
        <button type="button" onClick={() => setTab('expenses')} className={`erp-btn text-xs ${tab === 'expenses' ? 'erp-btn-primary' : 'erp-btn-outline'}`}>Chi phí vận hành</button>
        <button type="button" onClick={() => setTab('cashbook')} className={`erp-btn text-xs ${tab === 'cashbook' ? 'erp-btn-primary' : 'erp-btn-outline'}`}>Sổ quỹ thu / chi</button>
      </div>

      <div className="erp-card overflow-hidden">
        {loading || !data ? <LoadingState /> : tab === 'debts' ? (
          <div className="overflow-x-auto">
            <table className="erp-table">
              <thead><tr><th>Loại</th><th>Chứng từ</th><th>Đối tượng</th><th className="text-right">Gốc</th><th className="text-right">Đã TT</th><th className="text-right">Còn lại</th><th>Hạn</th><th>Trạng thái</th><th className="text-right">Thao tác</th></tr></thead>
              <tbody>
                {data.debts.map((d) => (
                  <tr key={d.id}>
                    <td><StatusBadge label={d.type === 'RECEIVABLE' ? 'Phải thu' : 'Phải trả'} tone={d.type === 'RECEIVABLE' ? 'amber' : 'purple'} /></td>
                    <td className="font-mono text-xs">{d.referenceCode}</td>
                    <td className="text-xs font-medium">{d.partyName}</td>
                    <td className="text-right tabular-nums text-xs">{formatMoney(d.originalAmount)}</td>
                    <td className="text-right tabular-nums text-xs text-emerald-600">{formatMoney(d.paidAmount)}</td>
                    <td className="text-right tabular-nums text-xs font-semibold text-red-600">{formatMoney(d.remainingAmount)}</td>
                    <td className="text-xs">{formatDateShort(d.dueDate)}{d.overdueDays > 0 && <div className="text-[10px] text-red-600">Quá hạn {d.overdueDays} ngày</div>}</td>
                    <td><StatusBadge label={d.status} tone={d.status === 'PAID' ? 'green' : d.status === 'OVERDUE' ? 'red' : 'amber'} /></td>
                    <td className="text-right">
                      {d.remainingAmount > 0 && d.status !== 'VOIDED' && hasPerm('debt:manage') && (
                        <button type="button" onClick={() => settleDebt(d)} className="erp-btn erp-btn-outline text-[11px] py-1 px-2">
                          {d.type === 'RECEIVABLE' ? 'Thu nợ' : 'Trả nợ'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : tab === 'expenses' ? (
          <div className="overflow-x-auto">
            <table className="erp-table">
              <thead><tr><th>Mã</th><th>Ngày</th><th>Hạng mục</th><th>Nội dung</th><th>Chi nhánh</th><th className="text-right">Số tiền</th><th>Trạng thái</th><th className="text-right">Thao tác</th></tr></thead>
              <tbody>
                {data.expenses.map((ex) => (
                  <tr key={ex.id}>
                    <td className="font-mono text-xs">{ex.code}</td>
                    <td className="text-xs">{formatDateShort(ex.incurredAt)}</td>
                    <td><StatusBadge label={ex.category} tone="neutral" /></td>
                    <td className="text-xs font-medium">{ex.title}</td>
                    <td className="text-xs text-[var(--erp-muted)]">{ex.branch?.name}</td>
                    <td className="text-right tabular-nums font-medium text-xs">{formatMoney(ex.amount)}</td>
                    <td><StatusBadge label={ex.status} tone={ex.status === 'VOIDED' ? 'red' : 'green'} /></td>
                    <td className="text-right">
                      {ex.status !== 'VOIDED' && hasPerm('finance:void') && (
                        <button type="button" onClick={() => voidExpense(ex)} className="erp-btn erp-btn-ghost text-[11px] text-red-600 py-1 px-2">
                          <Ban className="w-3 h-3" /> Hủy
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="erp-table">
              <thead><tr><th>Mã</th><th>Thời gian</th><th>Loại</th><th>Quỹ / TK</th><th>Đối tượng</th><th className="text-right">Số tiền</th><th>Ghi chú</th></tr></thead>
              <tbody>
                {data.cashTransactions.length === 0 ? (
                  <tr><td colSpan={7} className="text-center text-xs text-[var(--erp-muted)] py-8">Chưa có giao dịch sổ quỹ thủ công.</td></tr>
                ) : data.cashTransactions.map((tx) => (
                  <tr key={tx.id}>
                    <td className="font-mono text-xs">{tx.code}</td>
                    <td className="text-xs">{formatDateTimeShort(tx.transactedAt)}</td>
                    <td><StatusBadge label={tx.type === 'RECEIPT' ? 'Phiếu thu' : 'Phiếu chi'} tone={tx.type === 'RECEIPT' ? 'green' : 'red'} /></td>
                    <td className="text-xs">{tx.account?.name}</td>
                    <td className="text-xs">{tx.counterparty || '—'}</td>
                    <td className="text-right tabular-nums text-xs font-medium">{formatMoney(tx.amount)}</td>
                    <td className="text-xs text-[var(--erp-muted)]">{tx.note || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showExp && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={() => setShowExp(false)}>
          <form onSubmit={createExp} onClick={(e) => e.stopPropagation()} className="erp-card w-full max-w-md p-5 space-y-3 text-xs">
            <h3 className="text-sm font-semibold">Ghi nhận chi phí vận hành</h3>
            <label className="block">Hạng mục<select value={expForm.category} onChange={(e) => setExpForm({ ...expForm, category: e.target.value })} className="erp-input w-full mt-1"><option value="RENT">Thuê mặt bằng</option><option value="UTILITIES">Điện nước & Internet</option><option value="SALARY">Lương thưởng</option><option value="SHIPPING">Vận chuyển</option><option value="MARKETING">Marketing</option><option value="REPAIR">Chi phí sửa chữa</option><option value="OTHER">Khác</option></select></label>
            <label className="block">Nội dung chi *<input required value={expForm.title} onChange={(e) => setExpForm({ ...expForm, title: e.target.value })} className="erp-input w-full mt-1" /></label>
            <label className="block">Số tiền (₫) *<input type="number" min={1000} required value={expForm.amount} onChange={(e) => setExpForm({ ...expForm, amount: Number(e.target.value) })} className="erp-input w-full mt-1" /></label>
            <label className="block">Ghi chú<textarea rows={2} value={expForm.note} onChange={(e) => setExpForm({ ...expForm, note: e.target.value })} className="erp-input w-full mt-1" /></label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowExp(false)} className="erp-btn erp-btn-outline">Hủy</button>
              <button type="submit" className="erp-btn erp-btn-primary">Ghi nhận</button>
            </div>
          </form>
        </div>
      )}
    </ErpShell>
  )
}
