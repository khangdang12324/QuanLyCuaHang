'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Plus, RefreshCw, Search, ChevronRight, X, Package } from 'lucide-react'
import { ErpShell } from '@/components/erp/ErpShell'
import { useErp } from '@/components/erp/ErpProvider'
import { PageHeader, formatMoney, LoadingState } from '@/components/erp/ui'
import { stages, stageNames, type DirectStage } from '@/lib/direct'

type Entry = { id: string; reference: string; branchId: string; customer: string; phone: string; name: string; qty: number; supplier: string; assignee: string; salePrice: number; costPrice?: number; status: DirectStage; note: string; version: number; historyJson: string; receiptRef: string; invoiceRef: string; paymentRef: string }
const actionNames: Partial<Record<DirectStage, string>> = { ORDERED: 'Xác nhận đã đặt NCC', RECEIVED: 'Xác nhận nhập trên KiotViet', INVOICED: 'Ghi nhận hóa đơn KiotViet', DONE: 'Xác nhận đã thanh toán', CANCELLED: 'Hủy / từ chối yêu cầu' }
const evidenceLabels: Partial<Record<DirectStage, string>> = { ORDERED: 'Mã đơn NCC hoặc ghi chú đặt hàng', RECEIVED: 'Mã phiếu nhập KiotViet', INVOICED: 'Mã hóa đơn KiotViet', DONE: 'Mã phiếu thu / tham chiếu thanh toán', CANCELLED: 'Lý do hủy / từ chối' }
const blank = { reference: '', customer: '', phone: '', name: '', qty: 1, supplier: '', assignee: '', salePrice: 0, costPrice: 0, note: '', branchId: '' }

export default function DirectPage() {
  const { session, hasPerm, toast } = useErp()
  const [items, setItems] = useState<Entry[]>([])
  const [counts, setCounts] = useState<Record<string, number>>({})
  const [total, setTotal] = useState(0)
  const [status, setStatus] = useState('NEEDED')
  const [query, setQuery] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [expanded, setExpanded] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [form, setForm] = useState(blank)
  const [action, setAction] = useState<{ item: Entry; status: DirectStage } | null>(null)
  const [evidence, setEvidence] = useState('')
  const [supplier, setSupplier] = useState('')
  const [busy, setBusy] = useState(false)
  const [formError, setFormError] = useState('')
  const dialog = useRef<HTMLDialogElement>(null)
  const request = useRef<AbortController | null>(null)
  const company = session?.company.id
  const branch = session?.activeBranchId
  useEffect(() => { const timer = setTimeout(() => { setSearch(query); setPage(1) }, 250); return () => clearTimeout(timer) }, [query])
  const load = useCallback(async () => {
    if (!company) return
    request.current?.abort()
    const controller = new AbortController(); request.current = controller
    setLoading(true); setError('')
    try {
      const res = await fetch(`/api/direct?${new URLSearchParams({ status, q: search, page: String(page), pageSize: '20' })}`, { signal: controller.signal })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error)
      setItems(json.data.items); setTotal(json.data.total); setCounts(json.data.counts)
    } catch (err) { if (!controller.signal.aborted) setError(err instanceof Error ? err.message : 'Không tải được dữ liệu.') }
    finally { if (!controller.signal.aborted) setLoading(false) }
  }, [company, branch, status, search, page])
  useEffect(() => { load(); return () => request.current?.abort() }, [load])
  useEffect(() => { setPage(1); setItems([]); setExpanded(null) }, [company, branch])
  const open = creating || action !== null
  useEffect(() => { if (open) dialog.current?.showModal(); else dialog.current?.close() }, [open])
  const dirty = creating ? JSON.stringify(form) !== JSON.stringify({ ...blank, branchId: session?.activeBranchId || session?.branches[0]?.id || '', assignee: session?.user.name || '' }) : Boolean(evidence)
  const close = () => { if (!busy && (!dirty || window.confirm('Bạn có dữ liệu chưa lưu. Đóng biểu mẫu?'))) { setCreating(false); setAction(null); setFormError('') } }
  const beginAction = (item: Entry, next: DirectStage) => { setAction({ item, status: next }); setEvidence(''); setSupplier(item.supplier); setFormError('') }
  async function submit(event: React.FormEvent) {
    event.preventDefault(); if (busy) return
    setBusy(true); setFormError('')
    try {
      const res = await fetch(action ? `/api/direct/${action.item.id}` : '/api/direct', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(action ? { version: action.item.version, status: action.status, evidence, ...(action.status === 'ORDERED' ? { supplier } : {}) } : form),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error)
      toast(action ? 'Đã lưu xác nhận thủ công.' : 'Đã tạo yêu cầu DIRECT.', 'success')
      setCreating(false); setAction(null); await load()
    } catch (err) { setFormError(err instanceof Error ? err.message : 'Không thể lưu. Vui lòng thử lại.') }
    finally { setBusy(false) }
  }
  const canAct = (next: DirectStage) => hasPerm(next === 'DONE' || next === 'INVOICED' ? 'finance:create' : next === 'CANCELLED' ? 'purchase:approve' : next === 'ORDERED' ? 'purchase:create' : 'purchase:receive')
  return <ErpShell>
    <PageHeader title="DIRECT · Theo dõi đặt hàng" subtitle="Từ yêu cầu của khách đến nhập hàng, hóa đơn và thanh toán" actions={<>
      <button className="erp-btn erp-btn-outline" disabled={loading} onClick={load}><RefreshCw size={15} /> Làm mới</button>
      {hasPerm(['purchase:create', 'repair:edit', 'sales:create']) && <button className="erp-btn erp-btn-primary" onClick={() => { setForm({ ...blank, branchId: branch || session?.branches[0]?.id || '', assignee: session?.user.name || '' }); setFormError(''); setCreating(true) }}><Plus size={16} /> Tạo yêu cầu</button>}
    </>} />
    <div className="mb-5 border-l-4 border-amber-500 bg-amber-50 dark:bg-amber-950/30 p-3 text-sm">
      <strong>Xác nhận thủ công · Chưa kết nối KiotViet.</strong> Nhập kho, xuất hóa đơn và thu tiền trên KiotViet trước, sau đó ghi mã chứng từ tại đây.
    </div>
    <div className="flex gap-2 overflow-x-auto pb-3" aria-label="Lọc theo tiến độ">
      {stages.map(s => <button key={s} aria-pressed={status === s} onClick={() => { setStatus(s); setPage(1) }} className={`erp-btn shrink-0 ${status === s ? 'erp-btn-primary' : 'erp-btn-outline'}`}>{stageNames[s]} <span className="font-mono">{counts[s] || 0}</span></button>)}
      <button aria-pressed={status === ''} className={`erp-btn ${status === '' ? 'erp-btn-primary' : 'erp-btn-outline'}`} onClick={() => { setStatus(''); setPage(1) }}>Tất cả</button>
    </div>
    <div className="flex items-center gap-3 mb-4">
      <label className="flex items-center gap-2 erp-input flex-1 max-w-xl"><Search size={16} /><input aria-label="Tìm yêu cầu DIRECT" className="bg-transparent outline-none w-full" value={query} onChange={e => setQuery(e.target.value)} placeholder="Tìm mã DH/YCSC, hàng, khách, NCC, người phụ trách…" /></label>
      <span className="text-sm text-[var(--erp-muted)]">{total} yêu cầu</span>
    </div>
    {error && <div role="alert" className="erp-card p-4 text-red-600 mb-3">{error} <button className="underline" onClick={load}>Thử lại</button></div>}
    {loading ? <LoadingState /> : !items.length ? <div className="erp-card py-16 text-center"><Package className="mx-auto mb-3 text-[var(--erp-muted)]" /><h2 className="font-semibold">Chưa có yêu cầu phù hợp</h2><p className="text-sm text-[var(--erp-muted)] mt-2">Tạo yêu cầu từ mã DH/YCSC trên KiotViet hoặc đổi bộ lọc.</p></div> :
      <div className="space-y-3">{items.map(item => {
        const next = stages[stages.indexOf(item.status) + 1]
        const ended = item.status === 'DONE' || item.status === 'CANCELLED'
        return <article key={item.id} className="erp-card overflow-hidden">
          <button className="w-full text-left p-4 flex items-start justify-between gap-3 hover:bg-[var(--erp-bg)]" aria-expanded={expanded === item.id} onClick={() => setExpanded(expanded === item.id ? null : item.id)}>
            <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><span className="font-mono text-blue-600 dark:text-blue-400">{item.reference}</span><span className="text-xs text-[var(--erp-muted)]">{stageNames[item.status]}</span></div><h2 className="font-semibold mt-1 break-words">{item.name}</h2><p className="text-xs text-[var(--erp-muted)] mt-1">{item.customer} · SL {item.qty} · Phụ trách: {item.assignee}</p></div>
            <div className="flex items-center gap-2 shrink-0"><span className="hidden sm:inline text-sm tabular-nums">{formatMoney(item.salePrice * item.qty)}</span><ChevronRight size={18} className={expanded === item.id ? 'rotate-90' : ''} /></div>
          </button>
          {expanded === item.id && <div className="border-t border-[var(--erp-border)] p-4 space-y-4">
            <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
              {[['Khách hàng', `${item.customer}${item.phone ? ' · ' + item.phone : ''}`], ['Nhà cung cấp', item.supplier || 'Chưa đặt'], ['Chi nhánh', session?.branches.find(b => b.id === item.branchId)?.name || '—'], ['Giá bán / đơn vị', formatMoney(item.salePrice)], ...(item.costPrice !== undefined ? [['Giá nhập / đơn vị', formatMoney(item.costPrice)]] : []), ['Phiếu nhập', item.receiptRef || 'Chưa xác nhận'], ['Hóa đơn', item.invoiceRef || 'Chưa xác nhận'], ['Thanh toán', item.paymentRef || 'Chưa xác nhận']].map(([label, value]) => <div key={label}><dt className="text-xs text-[var(--erp-muted)]">{label}</dt><dd className="mt-1 break-words">{value}</dd></div>)}
            </dl>
            {item.note && <p className="text-sm whitespace-pre-wrap">Ghi chú: {item.note}</p>}
            <div className="flex flex-wrap gap-2">{!ended && next && canAct(next) && <button className="erp-btn erp-btn-primary" onClick={() => beginAction(item, next)}>{actionNames[next]}</button>}{!ended && canAct('CANCELLED') && <button className="erp-btn erp-btn-outline text-red-600" onClick={() => beginAction(item, 'CANCELLED')}>Hủy / từ chối</button>}</div>
            <details><summary className="cursor-pointer text-sm font-medium">Lịch sử thao tác</summary><ol className="mt-3 space-y-3 border-l-2 border-[var(--erp-border)] pl-4">{(JSON.parse(item.historyJson) as Array<{ at: string; actor: string; status: DirectStage; evidence: string }>).map((h, i) => <li key={i} className="text-sm"><strong>{stageNames[h.status]}</strong> · {h.actor}<div className="text-xs text-[var(--erp-muted)]">{new Date(h.at).toLocaleString('vi-VN')} · Xác nhận thủ công</div><p className="break-words">{h.evidence}</p></li>)}</ol></details>
          </div>}
        </article>
      })}</div>}
    <div className="flex justify-end items-center gap-3 mt-4 text-sm"><button className="erp-btn erp-btn-outline" disabled={page <= 1 || loading} onClick={() => setPage(p => p - 1)}>Trang trước</button><span>{page} / {Math.max(1, Math.ceil(total / 20))}</span><button className="erp-btn erp-btn-outline" disabled={page * 20 >= total || loading} onClick={() => setPage(p => p + 1)}>Trang sau</button></div>
    <dialog ref={dialog} aria-labelledby="direct-dialog-title" onCancel={e => { e.preventDefault(); close() }} onClick={e => { if (e.target === e.currentTarget) close() }} className="m-auto w-[min(680px,94vw)] max-h-[90vh] rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface)] text-[var(--erp-ink)] backdrop:bg-black/40 backdrop:backdrop-blur-sm p-0">
      <form onSubmit={submit} className="p-5 space-y-4">
        <div className="flex items-center justify-between gap-2"><h2 id="direct-dialog-title" className="text-lg font-semibold">{action ? actionNames[action.status] : 'Tạo yêu cầu DIRECT'}</h2><button type="button" aria-label="Đóng biểu mẫu" disabled={busy} onClick={close}><X size={20} /></button></div>
        {formError && <p role="alert" className="text-red-600 text-sm">{formError}</p>}
        {action ? <>
          <p className="text-sm">{action.item.reference} · {action.item.name}</p>
          <p className="text-sm text-[var(--erp-muted)]">Đây là xác nhận thủ công. App không gửi dữ liệu hoặc cập nhật tồn kho trên KiotViet.</p>
          {action.status === 'ORDERED' && <label className="block text-sm">Nhà cung cấp *<input required maxLength={500} className="erp-input w-full mt-1" value={supplier} onChange={e => setSupplier(e.target.value)} /></label>}
          <label className="block text-sm">{evidenceLabels[action.status]} *<textarea required maxLength={500} className="erp-input w-full mt-1" rows={3} value={evidence} onChange={e => setEvidence(e.target.value)} /></label>
        </> : <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
          <label>Chi nhánh *<select className="erp-input w-full mt-1" required value={form.branchId} onChange={e => setForm({ ...form, branchId: e.target.value })}><option value="">Chọn chi nhánh</option>{session?.branches.filter(b => !branch || b.id === branch).map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
          {([['reference', 'Mã DH hoặc YCSC', true], ['customer', 'Tên khách hàng', true], ['phone', 'Số điện thoại', false], ['name', 'Tên hàng cần đặt', true], ['supplier', 'Nhà cung cấp', false], ['assignee', 'Người phụ trách', true]] as const).map(([key, label, required]) => <label key={key}>{label}{required ? ' *' : ''}<input required={required} maxLength={key === 'phone' ? 30 : 500} className="erp-input w-full mt-1" value={form[key]} onChange={e => setForm({ ...form, [key]: e.target.value })} /></label>)}
          {([['qty', 'Số lượng', 1], ['salePrice', 'Giá bán / đơn vị (₫)', 0], ...(hasPerm('cost:view') ? [['costPrice', 'Giá nhập / đơn vị (₫)', 0] as const] : [])] as const).map(([key, label, min]) => <label key={key}>{label} *<input type="number" required min={min} max={key === 'qty' ? 10000 : 1_000_000_000_000} step="1" className="erp-input w-full mt-1" value={form[key]} onChange={e => setForm({ ...form, [key]: Number(e.target.value) })} /></label>)}
          <label className="sm:col-span-2">Ghi chú<textarea maxLength={500} className="erp-input w-full mt-1" rows={2} value={form.note} onChange={e => setForm({ ...form, note: e.target.value })} /></label>
          <p className="sm:col-span-2 text-xs text-[var(--erp-muted)]">Mỗi yêu cầu theo dõi một món hàng. Nhiều món có thể dùng chung mã DH/YCSC.</p>
        </div>}
        <div className="flex justify-end gap-2"><button type="button" className="erp-btn erp-btn-outline" disabled={busy} onClick={close}>Đóng</button><button className="erp-btn erp-btn-primary" disabled={busy}>{busy ? 'Đang lưu…' : action ? 'Lưu xác nhận' : 'Tạo yêu cầu'}</button></div>
      </form>
    </dialog>
  </ErpShell>
}
