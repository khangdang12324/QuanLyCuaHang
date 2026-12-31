'use client'

import React, { useEffect, useState, useCallback } from 'react'
import { Plus, List, Columns3, Search, Wrench, X } from 'lucide-react'
import { ErpShell } from '@/components/erp/ErpShell'
import { PageHeader, LoadingState, EmptyState, StatusBadge, formatMoney, formatDateShort, formatDateTimeShort } from '@/components/erp/ui'
import { useErp } from '@/components/erp/ErpProvider'
import { REPAIR_STATUS_LABEL, REPAIR_TRANSITIONS, type RepairStatus } from '@/lib/state-machines'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type TicketRow = Record<string, any>

const KANBAN_COLS: RepairStatus[] = ['NEW', 'INSPECTING', 'WAITING_QUOTE', 'WAITING_PARTS', 'REPAIRING', 'TESTING', 'READY_PICKUP', 'DELIVERED']
const CHECKLIST_KEYS = ['CPU', 'RAM', 'GPU', 'SSD', 'PSU', 'MAINBOARD', 'TEMP', 'SCREEN', 'KEYBOARD', 'BATTERY', 'WIFI', 'PORTS', 'OS']

export default function RepairsPage() {
  const { session, hasPerm, toast } = useErp()
  const [items, setItems] = useState<TicketRow[]>([])
  const [techs, setTechs] = useState<Array<{ id: string; name: string }>>([])
  const [view, setView] = useState<'list' | 'kanban'>('kanban')
  const [q, setQ] = useState('')
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState<TicketRow | null>(null)
  const [showAdd, setShowAdd] = useState(false)
  const [logText, setLogText] = useState('')
  const [form, setForm] = useState({
    customerName: '', customerPhone: '', deviceType: 'Laptop', deviceName: '',
    serialNumber: '', issue: '', accessories: '', priority: 'NORMAL', laborFee: 0, technicianId: '',
  })

  const load = useCallback(async () => {
    setLoading(true)
    const res = await fetch(`/api/repairs?q=${encodeURIComponent(q)}`)
    if (res.ok) {
      const json = await res.json()
      setItems(json.data.items ?? [])
      setTechs(json.data.technicians ?? [])
      if (selected) {
        const ref = (json.data.items ?? []).find((x: TicketRow) => x.id === selected.id)
        setSelected(ref ?? null)
      }
    }
    setLoading(false)
  }, [q, session?.company.id, session?.activeBranchId])

  useEffect(() => {
    if (session) load()
  }, [session, load])

  const createTicket = async (e: React.FormEvent) => {
    e.preventDefault()
    const res = await fetch('/api/repairs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...form, technicianId: form.technicianId || null }),
    })
    const json = await res.json()
    if (!res.ok) return toast(json.error || 'Không tạo được phiếu sửa chữa.', 'error')
    toast(`Đã tiếp nhận phiếu ${json.data.ticketCode}.`, 'success')
    setShowAdd(false)
    setForm({ customerName: '', customerPhone: '', deviceType: 'Laptop', deviceName: '', serialNumber: '', issue: '', accessories: '', priority: 'NORMAL', laborFee: 0, technicianId: '' })
    load()
  }

  const updateTicket = async (id: string, payload: Record<string, unknown>, msg = 'Đã cập nhật phiếu.') => {
    const res = await fetch(`/api/repairs/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    const json = await res.json()
    if (!res.ok) return toast(json.error || 'Cập nhật thất bại.', 'error')
    toast(msg, 'success')
    setSelected(json.data)
    load()
  }

  return (
    <ErpShell>
      <PageHeader
        title="Quản lý sửa chữa máy tính"
        subtitle="Tiếp nhận thiết bị, bảng Kanban, phân công kỹ thuật viên, checklist chẩn đoán và nhật ký kỹ thuật"
        actions={
          <div className="flex items-center gap-2">
            <div className="flex border border-[var(--erp-border)] rounded-md overflow-hidden">
              <button type="button" onClick={() => setView('kanban')} className={`px-2.5 py-1.5 text-xs flex items-center gap-1 ${view === 'kanban' ? 'bg-blue-600 text-white' : 'bg-[var(--erp-surface)]'}`}><Columns3 className="w-3.5 h-3.5" /> Kanban</button>
              <button type="button" onClick={() => setView('list')} className={`px-2.5 py-1.5 text-xs flex items-center gap-1 ${view === 'list' ? 'bg-blue-600 text-white' : 'bg-[var(--erp-surface)]'}`}><List className="w-3.5 h-3.5" /> Danh sách</button>
            </div>
            {hasPerm('repair:create') && (
              <button type="button" onClick={() => setShowAdd(true)} className="erp-btn erp-btn-primary text-xs">
                <Plus className="w-3.5 h-3.5" /> Tiếp nhận máy
              </button>
            )}
          </div>
        }
      />

      <div className="erp-card p-3 mb-4 flex items-center gap-2">
        <Search className="w-4 h-4 text-[var(--erp-muted)]" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm mã phiếu, tên khách, SĐT, thiết bị, serial…" className="flex-1 bg-transparent outline-none text-xs" />
      </div>

      {loading ? <LoadingState /> : items.length === 0 ? <EmptyState /> : view === 'kanban' ? (
        <div className="flex gap-3 overflow-x-auto pb-3">
          {KANBAN_COLS.map((st) => {
            const colItems = items.filter((i) => i.status === st)
            return (
              <div key={st} className="w-[260px] shrink-0 erp-card bg-[var(--erp-surface-muted)] p-2.5 space-y-2 max-h-[72vh] overflow-y-auto">
                <div className="flex items-center justify-between px-1">
                  <span className="text-xs font-semibold">{REPAIR_STATUS_LABEL[st]}</span>
                  <span className="text-[11px] text-[var(--erp-muted)] font-medium">{colItems.length}</span>
                </div>
                {colItems.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelected(t)}
                    className="w-full text-left erp-card p-2.5 hover:border-blue-400 space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-mono font-semibold text-blue-600">{t.ticketCode}</span>
                      <StatusBadge label={t.priority} tone={t.priority === 'URGENT' ? 'red' : t.priority === 'HIGH' ? 'amber' : 'neutral'} />
                    </div>
                    <div className="text-xs font-medium">{t.deviceName}</div>
                    <div className="text-[11px] text-[var(--erp-muted)] line-clamp-2">{t.issue}</div>
                    <div className="flex items-center justify-between text-[10px] text-[var(--erp-muted)] pt-1 border-t border-[var(--erp-border)]">
                      <span>{t.customerName}</span>
                      <span>{formatDateShort(t.dueAt)}</span>
                    </div>
                  </button>
                ))}
              </div>
            )
          })}
        </div>
      ) : (
        <div className="erp-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="erp-table">
              <thead><tr><th>Mã phiếu</th><th>Thiết bị</th><th>Khách hàng</th><th>Kỹ thuật viên</th><th>Hẹn trả</th><th className="text-right">Tổng tiền</th><th>Trạng thái</th></tr></thead>
              <tbody>
                {items.map((t) => (
                  <tr key={t.id} onClick={() => setSelected(t)} className="cursor-pointer">
                    <td className="font-mono font-medium text-blue-600">{t.ticketCode}</td>
                    <td><div className="font-medium text-xs">{t.deviceName}</div><div className="text-[11px] text-[var(--erp-muted)] line-clamp-1">{t.issue}</div></td>
                    <td><div className="text-xs">{t.customerName}</div><div className="text-[11px] text-[var(--erp-muted)]">{t.customerPhone}</div></td>
                    <td className="text-xs">{t.technician?.name ?? 'Chưa phân công'}</td>
                    <td className="text-xs">{formatDateShort(t.dueAt)}</td>
                    <td className="text-right tabular-nums text-xs font-medium">{formatMoney(t.totalAmount)}</td>
                    <td><StatusBadge label={REPAIR_STATUS_LABEL[t.status] ?? t.status} tone="blue" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Detail Drawer */}
      {selected && (
        <div className="fixed inset-0 z-50 bg-black/50 flex justify-end" onClick={() => setSelected(null)}>
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-xl h-full bg-[var(--erp-surface)] border-l border-[var(--erp-border)] p-5 overflow-y-auto space-y-4">
            <div className="flex items-start justify-between border-b border-[var(--erp-border)] pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <Wrench className="w-4 h-4 text-blue-600" />
                  <span className="font-mono font-semibold text-blue-600">{selected.ticketCode}</span>
                  <StatusBadge label={REPAIR_STATUS_LABEL[selected.status] ?? selected.status} tone="blue" />
                </div>
                <h3 className="text-base font-semibold mt-1">{selected.deviceName}</h3>
                <div className="text-xs text-[var(--erp-muted)]">{selected.customerName} · {selected.customerPhone} · {selected.branch?.name}</div>
              </div>
              <button type="button" onClick={() => setSelected(null)}><X className="w-5 h-5" /></button>
            </div>

            <div className="text-xs space-y-1 bg-[var(--erp-surface-muted)] p-3 rounded-md">
              <div><strong>Lỗi mô tả:</strong> {selected.issue}</div>
              <div><strong>Serial:</strong> <span className="font-mono">{selected.serialNumber || '—'}</span> · <strong>Phụ kiện:</strong> {selected.accessories || '—'}</div>
              <div><strong>Tổng chi phí:</strong> {formatMoney(selected.totalAmount)} (Công: {formatMoney(selected.laborFee)} · Linh kiện: {formatMoney(selected.partsFee)})</div>
            </div>

            {/* Assign Technician & Transition */}
            {hasPerm('repair:edit') && (
              <div className="space-y-2.5">
                <label className="block text-xs">
                  Phân công kỹ thuật viên
                  <select
                    value={selected.technicianId ?? ''}
                    onChange={(e) => updateTicket(selected.id, { technicianId: e.target.value || null }, 'Đã phân công kỹ thuật viên.')}
                    className="erp-input w-full mt-1 text-xs"
                  >
                    <option value="">Chưa phân công</option>
                    {techs.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                  </select>
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {(REPAIR_TRANSITIONS[selected.status as RepairStatus] ?? []).map((next) => (
                    <button
                      key={next}
                      type="button"
                      onClick={() => updateTicket(selected.id, { status: next }, `Đã chuyển sang ${REPAIR_STATUS_LABEL[next]}`)}
                      className={`erp-btn text-[11px] py-1 px-2.5 ${next === 'CANCELLED' ? 'erp-btn-danger' : 'erp-btn-primary'}`}
                    >
                      → {REPAIR_STATUS_LABEL[next]}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Diagnostic Checklist */}
            <div className="space-y-2">
              <div className="text-xs font-semibold">Checklist kiểm tra phần cứng</div>
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5 text-[11px]">
                {CHECKLIST_KEYS.map((k) => {
                  const parsed = (() => { try { return JSON.parse(selected.checklistJson || '{}') } catch { return {} } })()
                  const val = parsed[k] ?? 'OK'
                  return (
                    <div key={k} className={`px-2 py-1 rounded border text-center ${val === 'FAIL' ? 'border-red-400 bg-red-50 text-red-700 dark:bg-red-950/30 dark:text-red-300' : val === 'CHECK' || val === 'HIGH' ? 'border-amber-400 bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:text-amber-300' : 'border-[var(--erp-border)]'}`}>
                      <div className="font-medium">{k}</div>
                      <div className="text-[10px]">{val}</div>
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Technical Logs */}
            <div className="space-y-2 border-t border-[var(--erp-border)] pt-3">
              <div className="text-xs font-semibold">Nhật ký kỹ thuật</div>
              <div className="flex gap-2">
                <input value={logText} onChange={(e) => setLogText(e.target.value)} placeholder="Ghi kết quả chẩn đoán, linh kiện đã thử…" className="erp-input flex-1 text-xs" />
                <button type="button" onClick={() => { if (logText.trim()) { updateTicket(selected.id, { logContent: logText }, 'Đã thêm nhật ký kỹ thuật.'); setLogText('') } }} className="erp-btn erp-btn-primary text-xs">Lưu</button>
              </div>
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {(selected.logs ?? []).map((l: TicketRow) => (
                  <div key={l.id} className="p-2 rounded bg-[var(--erp-surface-muted)] text-xs">
                    <div className="flex justify-between text-[10px] text-[var(--erp-muted)]">
                      <span className="font-medium text-[var(--erp-ink)]">{l.authorName}</span>
                      <span>{formatDateTimeShort(l.createdAt)}</span>
                    </div>
                    <div className="mt-0.5">{l.content}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Modal */}
      {showAdd && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={() => setShowAdd(false)}>
          <form onSubmit={createTicket} onClick={(e) => e.stopPropagation()} className="erp-card w-full max-w-lg p-5 space-y-3 text-xs">
            <h3 className="text-sm font-semibold">Tiếp nhận thiết bị sửa chữa</h3>
            <p className="text-[11px] text-amber-700 bg-amber-50 dark:bg-amber-950/30 dark:text-amber-300 px-2.5 py-1.5 rounded">
              Lưu ý bảo mật: Không thu thập hoặc lưu mật khẩu đăng nhập máy tính của khách dưới dạng văn bản thuần.
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <label>Tên khách hàng *<input required value={form.customerName} onChange={(e) => setForm({ ...form, customerName: e.target.value })} className="erp-input w-full mt-1" /></label>
              <label>Số điện thoại *<input required value={form.customerPhone} onChange={(e) => setForm({ ...form, customerPhone: e.target.value })} className="erp-input w-full mt-1" /></label>
              <label>Loại thiết bị<select value={form.deviceType} onChange={(e) => setForm({ ...form, deviceType: e.target.value })} className="erp-input w-full mt-1"><option>Laptop</option><option>Máy tính để bàn</option><option>Màn hình</option><option>Máy in</option><option>Khác</option></select></label>
              <label>Tên máy / Model *<input required value={form.deviceName} onChange={(e) => setForm({ ...form, deviceName: e.target.value })} className="erp-input w-full mt-1" /></label>
              <label>Số serial<input value={form.serialNumber} onChange={(e) => setForm({ ...form, serialNumber: e.target.value })} className="erp-input w-full mt-1 font-mono" /></label>
              <label>Kỹ thuật viên<select value={form.technicianId} onChange={(e) => setForm({ ...form, technicianId: e.target.value })} className="erp-input w-full mt-1"><option value="">Chưa phân công</option>{techs.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
              <label className="col-span-2">Lỗi khách mô tả *<textarea required rows={2} value={form.issue} onChange={(e) => setForm({ ...form, issue: e.target.value })} className="erp-input w-full mt-1" /></label>
              <label>Phụ kiện kèm theo<input value={form.accessories} onChange={(e) => setForm({ ...form, accessories: e.target.value })} className="erp-input w-full mt-1" /></label>
              <label>Tiền công dự kiến (₫)<input type="number" min={0} value={form.laborFee} onChange={(e) => setForm({ ...form, laborFee: Number(e.target.value) })} className="erp-input w-full mt-1" /></label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowAdd(false)} className="erp-btn erp-btn-outline">Hủy</button>
              <button type="submit" className="erp-btn erp-btn-primary">Tạo phiếu</button>
            </div>
          </form>
        </div>
      )}
    </ErpShell>
  )
}
