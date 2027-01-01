'use client'

import React, { useEffect, useState, useCallback } from 'react'
import { useSearchParams } from 'next/navigation'
import { Inbox, Send, Clock, FileText, CheckCircle2, XCircle, Plus, MessageSquare } from 'lucide-react'
import { ErpShell } from '@/components/erp/ErpShell'
import { PageHeader, LoadingState, EmptyState, StatusBadge, formatMoney, formatDateTimeShort } from '@/components/erp/ui'
import { useErp } from '@/components/erp/ErpProvider'
import { B2B_STATUS_LABEL, B2B_TYPE_LABEL } from '@/lib/state-machines'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type TxRow = Record<string, any>

function B2BInner() {
  const { session, hasPerm, toast, refreshSession } = useErp()
  const sp = useSearchParams()
  const [box, setBox] = useState(sp.get('box') || 'inbox')
  useEffect(() => {
    const b = sp.get('box')
    if (b) setBox(b)
  }, [sp])
  const [items, setItems] = useState<TxRow[]>([])
  const [partners, setPartners] = useState<TxRow[]>([])
  const [counts, setCounts] = useState({ inbox: 0, outbox: 0, unread: 0, pending: 0 })
  const [selected, setSelected] = useState<TxRow | null>(null)
  const [loading, setLoading] = useState(true)
  const [msgText, setMsgText] = useState('')
  const [isInternal, setIsInternal] = useState(false)
  const [showCreate, setShowCreate] = useState(false)
  const [form, setForm] = useState({ receiverCompanyId: '', type: 'PURCHASE_ORDER', subject: '', itemName: '', qty: 5, unitPrice: 1000000, partnerNote: '' })

  const load = useCallback(async () => {
    setLoading(true)
    const res = await fetch(`/api/b2b?box=${box}`)
    if (res.ok) {
      const json = await res.json()
      setItems(json.data.items ?? [])
      setPartners(json.data.partners ?? [])
      setCounts(json.data.counts ?? { inbox: 0, outbox: 0, unread: 0, pending: 0 })
      if (selected) {
        const refreshed = (json.data.items ?? []).find((x: TxRow) => x.id === selected.id)
        setSelected(refreshed ?? null)
      }
    }
    setLoading(false)
  }, [box, session?.company.id])

  useEffect(() => {
    if (session) load()
  }, [session, load])

  const transition = async (tx: TxRow, toStatus: string) => {
    let reason = ''
    if (['REJECTED', 'REVISION_REQUESTED', 'CANCELLED'].includes(toStatus)) {
      const r = window.prompt(`Nhập lý do (${B2B_STATUS_LABEL[toStatus]}):`)
      if (!r) return
      reason = r
    }
    const res = await fetch(`/api/b2b/${tx.id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'TRANSITION', toStatus, reason, expectedVersion: tx.version }),
    })
    const json = await res.json()
    if (!res.ok) return toast(json.error || 'Không thể chuyển trạng thái.', 'error')
    toast(`Đã chuyển sang ${B2B_STATUS_LABEL[toStatus] ?? toStatus}.`, 'success')
    await refreshSession()
    load()
  }

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selected || !msgText.trim()) return
    const res = await fetch(`/api/b2b/${selected.id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'MESSAGE', body: msgText.trim(), isInternal }),
    })
    if (!res.ok) return toast('Không gửi được tin nhắn.', 'error')
    setMsgText('')
    toast('Đã gửi bình luận.', 'success')
    load()
  }

  const createTx = async (e: React.FormEvent) => {
    e.preventDefault()
    const res = await fetch('/api/b2b', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        receiverCompanyId: form.receiverCompanyId,
        type: form.type,
        subject: form.subject,
        partnerNote: form.partnerNote,
        items: [{ name: form.itemName, qty: form.qty, unitPrice: form.unitPrice }],
      }),
    })
    const json = await res.json()
    if (!res.ok) return toast(json.error || 'Không gửi được giao dịch.', 'error')
    toast(`Đã gửi đơn ${json.data.txCode} tới đối tác.`, 'success')
    setShowCreate(false)
    setBox('outbox')
    load()
  }

  const boxes = [
    { k: 'inbox', l: 'Đơn đến', icon: Inbox, count: counts.inbox },
    { k: 'outbox', l: 'Đơn đi', icon: Send, count: counts.outbox },
    { k: 'unread', l: 'Chưa đọc', icon: Clock, count: counts.unread },
    { k: 'pending', l: 'Chờ duyệt', icon: Clock, count: counts.pending },
    { k: 'draft', l: 'Đơn nháp', icon: FileText, count: 0 },
    { k: 'processing', l: 'Đang xử lý', icon: CheckCircle2, count: 0 },
    { k: 'completed', l: 'Hoàn thành', icon: CheckCircle2, count: 0 },
    { k: 'rejected', l: 'Từ chối / Hủy', icon: XCircle, count: 0 },
  ]

  return (
    <ErpShell>
      <PageHeader
        title="Hộp thư giao dịch B2B"
        subtitle="Giao dịch hai chiều giữa các doanh nghiệp với state machine kiểm soát trạng thái & bảo mật giá vốn nội bộ"
        actions={
          hasPerm('b2b:create') && (
            <button type="button" onClick={() => setShowCreate(true)} className="erp-btn erp-btn-primary text-xs">
              <Plus className="w-3.5 h-3.5" /> Gửi đơn B2B mới
            </button>
          )
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left folders */}
        <div className="lg:col-span-2 erp-card p-2 space-y-0.5">
          {boxes.map((b) => {
            const Icon = b.icon
            return (
              <button
                key={b.k}
                type="button"
                onClick={() => { setBox(b.k); setSelected(null) }}
                className={`w-full flex items-center justify-between px-2.5 py-2 rounded-md text-xs ${box === b.k ? 'bg-blue-600 text-white font-medium' : 'hover:bg-[var(--erp-surface-muted)] text-[var(--erp-ink)]'}`}
              >
                <span className="flex items-center gap-2"><Icon className="w-3.5 h-3.5" /> {b.l}</span>
                {b.count > 0 && <span className={`text-[10px] px-1.5 rounded ${box === b.k ? 'bg-white/20' : 'bg-[var(--erp-surface-muted)]'}`}>{b.count}</span>}
              </button>
            )
          })}
        </div>

        {/* Middle list */}
        <div className="lg:col-span-4 erp-card overflow-hidden">
          {loading ? <LoadingState /> : items.length === 0 ? <EmptyState title="Hộp thư trống" /> : (
            <div className="divide-y divide-[var(--erp-border)] max-h-[72vh] overflow-y-auto">
              {items.map((tx) => (
                <button
                  key={tx.id}
                  type="button"
                  onClick={() => setSelected(tx)}
                  className={`w-full text-left p-3 hover:bg-[var(--erp-surface-muted)] space-y-1 ${selected?.id === tx.id ? 'bg-blue-50 dark:bg-blue-950/30 border-l-2 border-blue-600' : ''}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-mono font-semibold text-blue-600">{tx.txCode}</span>
                    <StatusBadge label={B2B_STATUS_LABEL[tx.status] ?? tx.status} tone={tx.status === 'COMPLETED' || tx.status === 'APPROVED' ? 'green' : tx.status === 'REJECTED' ? 'red' : 'amber'} />
                  </div>
                  <div className="text-xs font-medium line-clamp-1">{tx.subject}</div>
                  <div className="text-[11px] text-[var(--erp-muted)]">
                    {tx.direction === 'IN' ? `Từ: ${tx.senderCompany.name}` : `Tới: ${tx.receiverCompany.name}`} · {B2B_TYPE_LABEL[tx.type] ?? tx.type}
                  </div>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold tabular-nums">{formatMoney(tx.totalAmount)}</span>
                    <span className="text-[var(--erp-muted)]">{formatDateTimeShort(tx.updatedAt)}</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right detail pane */}
        <div className="lg:col-span-6 erp-card p-4 space-y-4">
          {!selected ? (
            <EmptyState title="Chọn giao dịch để xem chi tiết" description="Xem danh sách mặt hàng, trao đổi bình luận và thực hiện duyệt / từ chối / giao nhận." />
          ) : (
            <>
              <div className="border-b border-[var(--erp-border)] pb-3 space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-xs text-blue-600 font-semibold">{selected.txCode} · Ref: {selected.sharedRef}</span>
                  <StatusBadge label={B2B_STATUS_LABEL[selected.status] ?? selected.status} tone="blue" />
                </div>
                <h3 className="text-base font-semibold">{selected.subject}</h3>
                <div className="text-xs text-[var(--erp-muted)]">
                  {selected.senderCompany.name} → {selected.receiverCompany.name} · Ưu tiên: {selected.priority}
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="erp-table">
                  <thead><tr><th>Mặt hàng</th><th className="text-right">SL YC</th><th className="text-right">SL Duyệt</th><th className="text-right">Đơn giá</th><th className="text-right">Thành tiền</th></tr></thead>
                  <tbody>
                    {selected.items.map((it: TxRow) => (
                      <tr key={it.id}>
                        <td className="text-xs font-medium">{it.name}</td>
                        <td className="text-right tabular-nums text-xs">{it.qtyRequested}</td>
                        <td className="text-right tabular-nums text-xs">{it.qtyApproved}</td>
                        <td className="text-right tabular-nums text-xs">{formatMoney(it.unitPrice)}</td>
                        <td className="text-right tabular-nums text-xs font-medium">{formatMoney(it.lineTotal)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {selected.rejectReason && (
                <div className="p-2.5 rounded bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
                  Lý do: {selected.rejectReason}
                </div>
              )}

              {/* State machine action buttons */}
              {hasPerm('b2b:approve') && (
                <div className="flex flex-wrap gap-2">
                  {selected.direction === 'IN' && ['SUBMITTED', 'PENDING_APPROVAL'].includes(selected.status) && (
                    <>
                      <button type="button" onClick={() => transition(selected, 'APPROVED')} className="erp-btn erp-btn-primary text-xs">Chấp nhận đơn</button>
                      <button type="button" onClick={() => transition(selected, 'REVISION_REQUESTED')} className="erp-btn erp-btn-outline text-xs">Yêu cầu sửa</button>
                      <button type="button" onClick={() => transition(selected, 'REJECTED')} className="erp-btn erp-btn-danger text-xs">Từ chối</button>
                    </>
                  )}
                  {selected.direction === 'IN' && ['APPROVED', 'PROCESSING'].includes(selected.status) && (
                    <button type="button" onClick={() => transition(selected, 'SHIPPED')} className="erp-btn erp-btn-primary text-xs">Xác nhận xuất giao</button>
                  )}
                  {selected.direction === 'OUT' && selected.status === 'SHIPPED' && (
                    <button type="button" onClick={() => transition(selected, 'RECEIVED')} className="erp-btn erp-btn-primary text-xs">Xác nhận đã nhận hàng</button>
                  )}
                  {selected.status === 'RECEIVED' && (
                    <button type="button" onClick={() => transition(selected, 'COMPLETED')} className="erp-btn erp-btn-primary text-xs">Hoàn tất đối soát</button>
                  )}
                </div>
              )}

              {/* Messages */}
              <div className="border-t border-[var(--erp-border)] pt-3 space-y-2">
                <div className="text-xs font-semibold flex items-center gap-1.5"><MessageSquare className="w-3.5 h-3.5" /> Trao đổi</div>
                <div className="max-h-40 overflow-y-auto space-y-2">
                  {selected.messages.map((m: TxRow) => (
                    <div key={m.id} className={`p-2 rounded text-xs ${m.isInternal ? 'bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800' : 'bg-[var(--erp-surface-muted)]'}`}>
                      <div className="flex justify-between text-[11px] text-[var(--erp-muted)]">
                        <span className="font-medium text-[var(--erp-ink)]">{m.authorName} {m.isInternal ? '(Nội bộ)' : ''}</span>
                        <span>{formatDateTimeShort(m.createdAt)}</span>
                      </div>
                      <div className="mt-1">{m.body}</div>
                    </div>
                  ))}
                </div>
                <form onSubmit={sendMessage} className="space-y-2">
                  <div className="flex gap-2">
                    <input value={msgText} onChange={(e) => setMsgText(e.target.value)} placeholder="Nhập nội dung trao đổi…" className="erp-input flex-1 text-xs" />
                    <button type="submit" className="erp-btn erp-btn-primary text-xs">Gửi</button>
                  </div>
                  <label className="inline-flex items-center gap-1.5 text-[11px] text-[var(--erp-muted)]">
                    <input type="checkbox" checked={isInternal} onChange={(e) => setIsInternal(e.target.checked)} /> Ghi chú nội bộ (ẩn với đối tác)
                  </label>
                </form>
              </div>
            </>
          )}
        </div>
      </div>

      {showCreate && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={() => setShowCreate(false)}>
          <form onSubmit={createTx} onClick={(e) => e.stopPropagation()} className="erp-card w-full max-w-md p-5 space-y-3 text-xs">
            <h3 className="text-sm font-semibold">Gửi giao dịch B2B mới</h3>
            <label className="block">Doanh nghiệp nhận *<select required value={form.receiverCompanyId} onChange={(e) => setForm({ ...form, receiverCompanyId: e.target.value })} className="erp-input w-full mt-1"><option value="">Chọn doanh nghiệp</option>{partners.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.companyCode})</option>)}</select></label>
            <label className="block">Loại giao dịch<select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className="erp-input w-full mt-1">{Object.entries(B2B_TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
            <label className="block">Tiêu đề *<input required value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} className="erp-input w-full mt-1" /></label>
            <label className="block">Tên hàng hóa / dịch vụ *<input required value={form.itemName} onChange={(e) => setForm({ ...form, itemName: e.target.value })} className="erp-input w-full mt-1" /></label>
            <div className="grid grid-cols-2 gap-2">
              <label>Số lượng<input type="number" min={1} required value={form.qty} onChange={(e) => setForm({ ...form, qty: Number(e.target.value) })} className="erp-input w-full mt-1" /></label>
              <label>Đơn giá đề xuất (₫)<input type="number" min={0} required value={form.unitPrice} onChange={(e) => setForm({ ...form, unitPrice: Number(e.target.value) })} className="erp-input w-full mt-1" /></label>
            </div>
            <label className="block">Ghi chú gửi đối tác<textarea value={form.partnerNote} onChange={(e) => setForm({ ...form, partnerNote: e.target.value })} className="erp-input w-full mt-1" rows={2} /></label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowCreate(false)} className="erp-btn erp-btn-outline">Hủy</button>
              <button type="submit" className="erp-btn erp-btn-primary">Gửi giao dịch</button>
            </div>
          </form>
        </div>
      )}
    </ErpShell>
  )
}

export default function B2BPage() {
  return <React.Suspense fallback={null}><B2BInner /></React.Suspense>
}
