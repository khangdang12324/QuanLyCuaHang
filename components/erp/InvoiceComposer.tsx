'use client'

import { useEffect, useRef, useState } from 'react'
import { Plus, Trash2, Printer } from 'lucide-react'
import { useErp } from './ErpProvider'
import { formatMoney } from './ui'

type Line = { id: string; name: string; note: string; qty: number; price: number }
type Draft = { lines: Line[]; customer: string; phone: string; discount: number; paid: number; method: 'CASH' | 'BANK_TRANSFER' | 'CARD'; note: string; key: string }
const newLine = (): Line => ({ id: crypto.randomUUID(), name: '', note: '', qty: 1, price: 0 })
const newDraft = (): Draft => ({ lines: [newLine()], customer: '', phone: '', discount: 0, paid: 0, method: 'CASH', note: '', key: crypto.randomUUID() })

export function InvoiceComposer() {
  const { session, toast } = useErp()
  const [draft, setDraft] = useState<Draft | null>(null)
  const [busy, setBusy] = useState(false)
  const pending = useRef(false)
  const [invoice, setInvoice] = useState<{ code: string; total: number; paid: number } | null>(null)
  const storageKey = `pos-invoice:${session?.company.id}:${session?.activeBranchId}:${session?.user.id}`
  useEffect(() => {
    if (!session) return
    try {
      const stored = localStorage.getItem(storageKey)
      const data = stored ? JSON.parse(stored) : null
      if (data && Array.isArray(data.lines) && data.lines.length && typeof data.key === 'string') setDraft(data)
      else setDraft(newDraft())
    } catch { setDraft(newDraft()) }
  }, [storageKey, !!session])
  if (!draft) return <p>Đang mở phiếu…</p>
  const subtotal = draft.lines.reduce((sum, line) => sum + line.qty * line.price, 0)
  const total = Math.max(0, subtotal - draft.discount)
  const debt = Math.max(0, total - draft.paid)
  const edit = (values: Partial<Draft>) => setDraft({ ...draft, ...values })
  const editLine = (id: string, values: Partial<Line>) => edit({ lines: draft.lines.map(line => line.id === id ? { ...line, ...values } : line) })
  const saveDraft = () => {
    try { localStorage.setItem(storageKey, JSON.stringify(draft)); toast('Đã lưu nháp trên trình duyệt này.', 'success') }
    catch { toast('Trình duyệt không lưu được bản nháp.', 'error') }
  }
  async function issue(event: React.FormEvent) {
    event.preventDefault()
    if (!draft || pending.current || invoice) return
    if (draft.discount > subtotal) return toast('Giảm giá không được vượt tổng tiền hàng.', 'error')
    pending.current = true; setBusy(true)
    try {
      // Keep this key for retries when the connection drops after the server commits.
      localStorage.setItem(storageKey, JSON.stringify(draft))
      const response = await fetch('/api/sales', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({
        channel: 'POS', customerName: draft.customer.trim() || 'Khách lẻ', customerPhone: draft.phone,
        discountAmount: draft.discount, idempotencyKey: draft.key,
        note: [draft.note, ...draft.lines.filter(l => l.note).map(l => `${l.name}: ${l.note}`)].filter(Boolean).join('\n'),
        items: draft.lines.map(line => ({ name: line.name.trim(), qty: line.qty, unitPrice: line.price })),
        payments: draft.paid > 0 ? [{ method: draft.method, amount: Math.min(total, draft.paid), confirmed: true }] : [],
      }) })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Không tạo được hóa đơn.')
      if (!result.data.invoice) throw new Error('Chưa lấy được hóa đơn. Hãy thử lại để kiểm tra.')
      setInvoice({ code: result.data.invoice.invoiceCode, total: Number(result.data.invoice.totalAmount), paid: Number(result.data.invoice.paidAmount) })
      localStorage.removeItem(storageKey)
      toast(`Đã tạo hóa đơn ${result.data.invoice.invoiceCode} trong ứng dụng.`, 'success')
    } catch (error) { toast(error instanceof Error ? error.message : 'Lỗi kết nối. Vui lòng thử lại.', 'error') }
    finally { pending.current = false; setBusy(false) }
  }
  return <>
    <form onSubmit={issue} className="space-y-3 no-print">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-blue-600 p-3 text-white">
        <strong>{invoice ? `Hóa đơn ${invoice.code}` : 'Hóa đơn mới'}</strong>
        <span className="text-xs">{session?.user.name} · {new Date().toLocaleDateString('vi-VN')}</span>
      </div>
      <p className="text-xs text-[var(--erp-muted)]">Hóa đơn nội bộ ứng dụng · Chưa đồng bộ KiotViet. Hàng tự nhập không làm thay đổi tồn kho.</p>
      <fieldset disabled={busy || !!invoice} className="grid lg:grid-cols-[minmax(0,1fr)_340px] gap-3 items-stretch">
        <div className="flex flex-col min-h-[62vh] gap-3 min-w-0">
          {draft.lines.map((line, index) => <div key={line.id} className="erp-card p-3 space-y-2">
            <div className="grid grid-cols-[64px_minmax(0,1fr)_90px] sm:grid-cols-[24px_minmax(0,1fr)_64px_110px_110px_32px] gap-2 items-center">
              <span className="text-xs">{index + 1}</span>
              <input aria-label={`Tên hàng ${index + 1}`} required maxLength={300} value={line.name} onChange={e => editLine(line.id, { name: e.target.value })} placeholder="Tự nhập tên hàng / dịch vụ" className="erp-input min-w-0" />
              <button type="button" aria-label={`Xóa dòng ${index + 1}`} disabled={draft.lines.length === 1} onClick={() => edit({ lines: draft.lines.filter(l => l.id !== line.id) })} className="erp-btn erp-btn-ghost p-1 sm:order-last"><Trash2 size={15} /></button>
              <label className="col-span-1 text-[10px] text-[var(--erp-muted)]">SL<input aria-label={`Số lượng ${index + 1}`} type="number" required min={1} max={10000} step={1} value={line.qty} onChange={e => editLine(line.id, { qty: Number(e.target.value) })} className="erp-input w-full px-1 text-right" /></label>
              <label className="text-[10px] text-[var(--erp-muted)]">Đơn giá<input aria-label={`Đơn giá ${index + 1}`} type="number" required min={0} max={1000000000} step={1} value={line.price} onChange={e => editLine(line.id, { price: Number(e.target.value) })} className="erp-input w-full text-right" /></label>
              <strong className="text-xs text-right tabular-nums">{formatMoney(line.qty * line.price)}</strong>
            </div>
            <input aria-label={`Ghi chú hàng ${index + 1}`} maxLength={1000} value={line.note} onChange={e => editLine(line.id, { note: e.target.value })} placeholder="Ghi chú hàng: thông số, loại mực, cấu hình…" className="erp-input w-full text-xs" />
          </div>)}
          <button type="button" onClick={() => edit({ lines: [...draft.lines, newLine()] })} className="erp-btn erp-btn-outline self-start"><Plus size={16} /> Thêm hàng</button>
          <textarea aria-label="Ghi chú phiếu" value={draft.note} onChange={e => edit({ note: e.target.value })} placeholder="Ghi chú phiếu…" maxLength={2000} className="erp-input w-full mt-auto" rows={2} />
        </div>
        <aside className="erp-card p-4 flex flex-col gap-4 text-sm">
          <div className="space-y-2"><label className="block">Khách hàng<input aria-label="Khách hàng hóa đơn" value={draft.customer} onChange={e => edit({ customer: e.target.value })} placeholder="Khách lẻ" maxLength={200} className="erp-input w-full mt-1" /></label>
          <input aria-label="Điện thoại khách hàng" value={draft.phone} onChange={e => edit({ phone: e.target.value })} placeholder="Số điện thoại" maxLength={30} className="erp-input w-full" /></div>
          <div className="flex justify-between"><span>Tổng tiền hàng ({draft.lines.reduce((s,l)=>s+l.qty,0)})</span><strong>{formatMoney(subtotal)}</strong></div>
          <label className="flex items-center justify-between gap-3">Giảm giá<input aria-label="Giảm giá hóa đơn" type="number" min={0} max={subtotal} step={1} required value={draft.discount} onChange={e => edit({ discount: Number(e.target.value) })} className="erp-input w-32 text-right" /></label>
          <div className="flex justify-between font-semibold"><span>Khách cần trả</span><strong className="text-blue-600 text-lg">{formatMoney(total)}</strong></div>
          <label className="flex items-center justify-between gap-3 font-semibold">Khách thanh toán<input aria-label="Khách thanh toán" type="number" min={0} max={1000000000000} step={1} required value={draft.paid} onChange={e => edit({ paid: Number(e.target.value) })} className="erp-input w-32 text-right" /></label>
          <div className="flex flex-wrap gap-3 text-xs">{([['CASH','Tiền mặt'],['BANK_TRANSFER','Chuyển khoản'],['CARD','Thẻ']] as const).map(([value,label]) => <label key={value} className="flex gap-1 items-center"><input type="radio" name="invoice-payment" checked={draft.method===value} onChange={()=>edit({method:value})} />{label}</label>)}</div>
          <div className="flex flex-wrap gap-2">{Array.from(new Set([total, Math.ceil(total/100000)*100000, Math.ceil(total/500000)*500000])).map(amount=><button type="button" key={amount} onClick={()=>edit({paid:amount})} className="erp-btn erp-btn-outline erp-btn-sm">{formatMoney(amount)}</button>)}</div>
          <div className="flex justify-between border-t border-[var(--erp-border)] pt-4"><span>Còn nợ</span><strong>{formatMoney(debt)}</strong></div>
          {draft.paid>total && <div className="flex justify-between"><span>Tiền thừa trả khách</span><strong>{formatMoney(draft.paid-total)}</strong></div>}
          <div className="mt-auto flex gap-2 pt-6"><button type="button" onClick={()=>window.print()} className="erp-btn erp-btn-outline"><Printer size={15} /> In</button><button type="submit" className="erp-btn erp-btn-primary flex-1">{busy?'Đang tạo…':'Tạo hóa đơn'}</button><button type="button" onClick={saveDraft} className="erp-btn bg-emerald-600 text-white">Lưu</button></div>
        </aside>
      </fieldset>
      {invoice && <div role="status" className="erp-card p-4 flex flex-wrap gap-3 items-center"><span>Đã tạo <strong>{invoice.code}</strong> · {formatMoney(invoice.total)}</span><button type="button" onClick={()=>window.print()} className="erp-btn erp-btn-outline">In hóa đơn</button><button type="button" className="erp-btn erp-btn-primary" onClick={()=>{setInvoice(null);setDraft(newDraft())}}>Hóa đơn mới</button></div>}
    </form>
    <section id="pos-print-receipt" className="hidden print:block">
      <h1>{session?.company.name}</h1><h2>{invoice ? `HÓA ĐƠN ${invoice.code}` : 'PHIẾU NHÁP — CHƯA TẠO HÓA ĐƠN'}</h2>
      <p>Khách hàng: {draft.customer || 'Khách lẻ'} · {draft.phone}</p>
      <table className="w-full"><thead><tr><th>Tên hàng</th><th>SL</th><th>Đơn giá</th><th>Thành tiền</th></tr></thead><tbody>{draft.lines.map(l=><tr key={l.id}><td>{l.name}<br/><small>{l.note}</small></td><td>{l.qty}</td><td>{formatMoney(l.price)}</td><td>{formatMoney(l.qty*l.price)}</td></tr>)}</tbody></table>
      <p>Giảm giá: {formatMoney(draft.discount)}</p><p>Tổng: {formatMoney(invoice?.total ?? total)}</p><p>Đã thanh toán: {formatMoney(invoice?.paid ?? Math.min(total,draft.paid))}</p><p>Còn nợ: {formatMoney(invoice ? invoice.total-invoice.paid : debt)}</p><p>{draft.note}</p><small>Chứng từ nội bộ ứng dụng — chưa đồng bộ KiotViet.</small>
    </section>
  </>
}
