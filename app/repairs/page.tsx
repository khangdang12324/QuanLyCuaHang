'use client'

import { labelVi } from '@/lib/labels-vi'
import React, { useEffect, useState, useCallback, useMemo } from 'react'
import { Plus, List, Columns3, Wrench, X, AlertTriangle, Clock } from 'lucide-react'
import type { ColumnDef } from '@tanstack/react-table'
import { ErpShell } from '@/components/erp/ErpShell'
import { DataTable } from '@/components/erp/DataTable'
import { PageHeader, LoadingState, EmptyState, StatusBadge, StatChip, formatMoney, formatDateShort, formatDateTimeShort } from '@/components/erp/ui'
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
  const [view, setView] = useState<'kanban' | 'list'>('kanban')
  const [techFilter, setTechFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [q, setQ] = useState('')
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState<TicketRow | null>(null)
  const [drawerTab, setDrawerTab] = useState<'info' | 'logs' | 'cost'>('info')
  const [showAdd, setShowAdd] = useState(false)
  const [logText, setLogText] = useState('')
  const [dragId, setDragId] = useState<string | null>(null)
  const [dropCol, setDropCol] = useState<RepairStatus | null>(null)
  const [form, setForm] = useState({
    customerName: '', customerPhone: '', deviceType: 'Laptop', deviceName: '',
    serialNumber: '', issue: '', accessories: '', priority: 'NORMAL', laborFee: 0, technicianId: '', internalNote: '',
  })

  const load = useCallback(async () => {
    setLoading(true)
    const qs = new URLSearchParams()
    if (q) qs.set('q', q)
    if (techFilter) qs.set('technicianId', techFilter)
    if (statusFilter) qs.set('status', statusFilter)
    const res = await fetch(`/api/repairs?${qs.toString()}`)
    if (res.ok) {
      const json = await res.json()
      const list = json.data.items ?? []
      setItems(list)
      setTechs(json.data.technicians ?? [])
      setSelected((prev) => (prev ? list.find((x: TicketRow) => x.id === prev.id) ?? null : null))
    }
    setLoading(false)
  }, [q, techFilter, statusFilter, session?.company.id, session?.activeBranchId])

  useEffect(() => {
    if (session) load()
  }, [session, load])

  const isOverdue = (t: TicketRow) =>
    t.dueAt &&
    new Date(t.dueAt).getTime() < Date.now() &&
    !['COMPLETED', 'READY_PICKUP', 'DELIVERED', 'CANCELLED', 'UNREPAIRABLE'].includes(t.status)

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
    setForm({ customerName: '', customerPhone: '', deviceType: 'Laptop', deviceName: '', serialNumber: '', issue: '', accessories: '', priority: 'NORMAL', laborFee: 0, technicianId: '', internalNote: '' })
    load()
  }

  const updateTicket = useCallback(async (id: string, payload: Record<string, unknown>, msg = 'Đã cập nhật phiếu.') => {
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
  }, [load, toast])

  const handleDrop = async (targetStatus: RepairStatus) => {
    setDropCol(null)
    if (!dragId) return
    const ticket = items.find((x) => x.id === dragId)
    setDragId(null)
    if (!ticket || ticket.status === targetStatus) return
    if (!hasPerm('repair:edit')) return toast('Bạn không có quyền thay đổi trạng thái phiếu.', 'error')
    const allowed = REPAIR_TRANSITIONS[ticket.status as RepairStatus] ?? []
    if (!allowed.includes(targetStatus)) {
      return toast(
        `Không thể chuyển trực tiếp từ "${REPAIR_STATUS_LABEL[ticket.status]}" sang "${REPAIR_STATUS_LABEL[targetStatus]}".`,
        'warning'
      )
    }
    await updateTicket(ticket.id, { status: targetStatus }, `Đã chuyển ${ticket.ticketCode} → ${REPAIR_STATUS_LABEL[targetStatus]}`)
  }

  const columns = useMemo<ColumnDef<TicketRow>[]>(() => [
    {
      accessorKey: 'ticketCode',
      header: 'Mã phiếu',
      cell: ({ row }) => (
        <div className="flex items-center gap-1.5">
          <span className="font-mono font-semibold text-blue-600 dark:text-blue-400">{row.original.ticketCode}</span>
          {isOverdue(row.original) && (
            <span title="Trễ hẹn"><AlertTriangle className="w-3.5 h-3.5 text-red-500" /></span>
          )}
        </div>
      ),
    },
    {
      accessorKey: 'deviceName',
      header: 'Thiết bị / Lỗi',
      cell: ({ row }) => (
        <div>
          <div className="font-medium text-xs">{row.original.deviceName}</div>
          <div className="text-[11px] text-[var(--erp-muted)] line-clamp-1 max-w-[260px]">{row.original.issue}</div>
        </div>
      ),
    },
    {
      accessorKey: 'customerName',
      header: 'Khách hàng',
      cell: ({ row }) => (
        <div>
          <div className="text-xs">{row.original.customerName}</div>
          <div className="text-[11px] text-[var(--erp-muted)]">{row.original.customerPhone}</div>
        </div>
      ),
    },
    {
      id: 'technician',
      header: 'Kỹ thuật viên',
      cell: ({ row }) => <span className="text-xs">{row.original.technician?.name ?? 'Chưa phân công'}</span>,
    },
    {
      accessorKey: 'dueAt',
      header: 'Hẹn trả',
      cell: ({ row }) => (
        <span className={`text-xs tabular-nums ${isOverdue(row.original) ? 'text-red-600 font-semibold' : 'text-[var(--erp-muted)]'}`}>
          {formatDateShort(row.original.dueAt)}
        </span>
      ),
    },
    {
      accessorKey: 'totalAmount',
      header: 'Chi phí',
      meta: { align: 'right' },
      cell: ({ row }) => <span className="tabular-nums font-medium text-xs">{formatMoney(row.original.totalAmount)}</span>,
    },
    {
      accessorKey: 'status',
      header: 'Trạng thái',
      cell: ({ row }) => <StatusBadge label={REPAIR_STATUS_LABEL[row.original.status] ?? row.original.status} tone={row.original.status === 'DELIVERED' ? 'green' : row.original.status === 'CANCELLED' ? 'red' : 'blue'} dot />,
    },
  ], [])

  const overdueCount = items.filter(isOverdue).length
  const activeCount = items.filter((t) => !['DELIVERED', 'CANCELLED', 'UNREPAIRABLE'].includes(t.status)).length

  return (
    <ErpShell>
      <PageHeader
        title="Quản lý sửa chữa máy tính"
        subtitle="Theo dõi tiến độ sửa chữa, kiểm tra phần cứng và nhật ký kỹ thuật"
        actions={
          <>
            <div className="inline-flex border border-[var(--erp-border)] rounded-md overflow-hidden bg-[var(--erp-surface)]">
              <button type="button" onClick={() => setView('kanban')} className={`px-2.5 py-1.5 text-xs flex items-center gap-1 ${view === 'kanban' ? 'bg-[var(--erp-primary-soft)] text-blue-700 dark:text-blue-300 font-medium' : 'text-[var(--erp-muted)]'}`}><Columns3 className="w-3.5 h-3.5" /> Bảng tiến độ</button>
              <button type="button" onClick={() => setView('list')} className={`px-2.5 py-1.5 text-xs flex items-center gap-1 border-l border-[var(--erp-border)] ${view === 'list' ? 'bg-[var(--erp-primary-soft)] text-blue-700 dark:text-blue-300 font-medium' : 'text-[var(--erp-muted)]'}`}><List className="w-3.5 h-3.5" /> Danh sách</button>
            </div>
            {hasPerm('repair:create') && (
              <button type="button" onClick={() => setShowAdd(true)} className="erp-btn erp-btn-primary erp-btn-sm">
                <Plus className="w-3.5 h-3.5" /> Tiếp nhận máy
              </button>
            )}
          </>
        }
      />

      {/* Summary & Filters */}
      <div className="flex flex-wrap items-center gap-2 mb-3.5">
        <StatChip label="Đang xử lý" value={activeCount} tone="blue" />
        <StatChip label="Trễ hẹn" value={overdueCount} tone={overdueCount > 0 ? 'red' : 'green'} />
        <div className="flex-1" />
        <select value={techFilter} onChange={(e) => setTechFilter(e.target.value)} className="erp-input py-1 text-xs">
          <option value="">Mọi kỹ thuật viên</option>
          {techs.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="erp-input py-1 text-xs">
          <option value="">Mọi trạng thái</option>
          {Object.entries(REPAIR_STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>

      {view === 'list' ? (
        <DataTable
          data={items}
          columns={columns}
          loading={loading}
          searchValue={q}
          onSearchChange={setQ}
          searchPlaceholder="Tìm mã phiếu, khách, SĐT, serial…"
          onRowClick={(t) => { setSelected(t); setDrawerTab('info') }}
        />
      ) : loading ? (
        <div className="erp-card"><LoadingState rows={5} /></div>
      ) : items.length === 0 ? (
        <div className="erp-card"><EmptyState /></div>
      ) : (
        <div className="flex gap-3 overflow-x-auto pb-3 -mx-1 px-1">
          {KANBAN_COLS.map((st) => {
            const colItems = items.filter((i) => i.status === st)
            const isOver = dropCol === st
            return (
              <div
                key={st}
                onDragOver={(e) => { e.preventDefault(); setDropCol(st) }}
                onDragLeave={() => setDropCol(null)}
                onDrop={() => handleDrop(st)}
                className={`w-[258px] shrink-0 rounded-lg border p-2 space-y-2 max-h-[70vh] overflow-y-auto transition-colors ${
                  isOver
                    ? 'border-blue-500 bg-[var(--erp-primary-soft)]'
                    : 'border-[var(--erp-border)] bg-[var(--erp-surface-subtle)]'
                }`}
              >
                <div className="flex items-center justify-between px-1.5 py-1 sticky top-0 bg-inherit z-10">
                  <span className="text-[11.5px] font-semibold text-[var(--erp-ink)]">{REPAIR_STATUS_LABEL[st]}</span>
                  <span className="text-[10.5px] px-1.5 py-0.5 rounded-full bg-[var(--erp-surface)] border border-[var(--erp-border)] text-[var(--erp-muted)] tabular-nums">
                    {colItems.length}
                  </span>
                </div>
                {colItems.map((t) => {
                  const late = isOverdue(t)
                  return (
                    <button
                      key={t.id}
                      type="button"
                      draggable={hasPerm('repair:edit')}
                      onDragStart={() => setDragId(t.id)}
                      onDragEnd={() => { setDragId(null); setDropCol(null) }}
                      onClick={() => { setSelected(t); setDrawerTab('info') }}
                      className={`w-full text-left erp-card p-2.5 space-y-1.5 hover:border-blue-400 cursor-grab active:cursor-grabbing ${
                        late ? 'border-red-300 dark:border-red-800/80' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 text-[11px]">
                        <span className="font-mono font-semibold text-blue-600 dark:text-blue-400">{t.ticketCode}</span>
                        <StatusBadge
                          label={({ LOW: 'Thấp', NORMAL: 'Bình thường', HIGH: 'Cao', URGENT: 'Khẩn cấp' } as Record<string, string>)[t.priority] ?? 'Bình thường'}
                          tone={t.priority === 'URGENT' ? 'red' : t.priority === 'HIGH' ? 'amber' : 'neutral'}
                        />
                      </div>
                      <div className="text-xs font-medium text-[var(--erp-ink)] leading-snug">{t.deviceName}</div>
                      <div className="text-[11px] text-[var(--erp-muted)] line-clamp-2">{t.issue}</div>
                      <div className="flex items-center justify-between text-[10.5px] text-[var(--erp-muted)] pt-1.5 border-t border-[var(--erp-border)]">
                        <span className="truncate max-w-[130px]">{t.customerName}</span>
                        <span className={`inline-flex items-center gap-0.5 tabular-nums shrink-0 ${late ? 'text-red-600 font-semibold' : ''}`}>
                          <Clock className="w-2.5 h-2.5" /> {formatDateShort(t.dueAt)}
                        </span>
                      </div>
                    </button>
                  )
                })}
              </div>
            )
          })}
        </div>
      )}

      {/* Detail Slide-over Drawer */}
      {selected && (
        <div className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-[1px] flex justify-end" onClick={() => setSelected(null)}>
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-xl h-full bg-[var(--erp-surface)] border-l border-[var(--erp-border)] shadow-2xl flex flex-col">
            <div className="px-5 py-4 border-b border-[var(--erp-border)] flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <Wrench className="w-4 h-4 text-blue-600" />
                  <span className="font-mono font-semibold text-blue-600 dark:text-blue-400">{selected.ticketCode}</span>
                  <StatusBadge label={REPAIR_STATUS_LABEL[selected.status] ?? selected.status} tone="blue" dot />
                  {isOverdue(selected) && <StatusBadge label="Trễ hẹn" tone="red" />}
                </div>
                <h3 className="text-base font-semibold mt-1 truncate">{selected.deviceName}</h3>
                <div className="text-xs text-[var(--erp-muted)]">{selected.customerName} · {selected.customerPhone} · {selected.branch?.name}</div>
              </div>
              <button type="button" aria-label="Đóng" onClick={() => setSelected(null)} className="erp-btn erp-btn-ghost p-1"><X className="w-4 h-4" /></button>
            </div>

            <div className="erp-tabs px-5">
              <button type="button" onClick={() => setDrawerTab('info')} className={`erp-tab ${drawerTab === 'info' ? 'erp-tab-active' : ''}`}>Thông tin & Kiểm tra</button>
              <button type="button" onClick={() => setDrawerTab('logs')} className={`erp-tab ${drawerTab === 'logs' ? 'erp-tab-active' : ''}`}>Nhật ký ({selected.logs?.length ?? 0})</button>
              <button type="button" onClick={() => setDrawerTab('cost')} className={`erp-tab ${drawerTab === 'cost' ? 'erp-tab-active' : ''}`}>Chi phí & Linh kiện</button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {drawerTab === 'info' && (
                <>
                  <div className="p-3 rounded-lg bg-[var(--erp-surface-subtle)] border border-[var(--erp-border)] text-xs space-y-1">
                    <div><strong>Dịch vụ:</strong> {selected.deviceType === 'Laptop' ? 'Sửa chữa Laptop (Lần)' : selected.deviceType === 'Máy tính để bàn' ? 'Sửa chữa PC (Lần)' : `Sửa chữa ${selected.deviceType}`}</div>
                    <div className="whitespace-pre-wrap"><strong>Cấu hình / ghi chú:</strong> {selected.internalNote || '—'}</div>
                    <div><strong>Tình trạng máy:</strong> {selected.externalCondition || '—'}</div>
                    <div><strong>Người nhận:</strong> {selected.receiver?.name || '—'}</div>
                    <div><strong>Lỗi tiếp nhận:</strong> {selected.issue}</div>
                    <div><strong>Serial:</strong> <span className="font-mono">{selected.serialNumber || '—'}</span></div>
                    <div><strong>Phụ kiện kèm theo:</strong> {selected.accessories || '—'}</div>
                    <div><strong>Ngày hẹn trả:</strong> {formatDateShort(selected.dueAt)}</div>
                  </div>

                  {hasPerm('repair:edit') && (
                    <div className="space-y-3">
                      <label className="block text-xs">
                        <span className="font-medium">Kỹ thuật viên phụ trách</span>
                        <select
                          value={selected.technicianId ?? ''}
                          onChange={(e) => updateTicket(selected.id, { technicianId: e.target.value || null }, 'Đã phân công kỹ thuật viên.')}
                          className="erp-input w-full mt-1"
                        >
                          <option value="">Chưa phân công</option>
                          {techs.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                        </select>
                      </label>
                      <div>
                        <div className="text-xs font-medium mb-1.5">Chuyển trạng thái hợp lệ</div>
                        <div className="flex flex-wrap gap-1.5">
                          {(REPAIR_TRANSITIONS[selected.status as RepairStatus] ?? []).map((next) => (
                            <button
                              key={next}
                              type="button"
                              onClick={() => updateTicket(selected.id, { status: next }, `Đã chuyển sang ${REPAIR_STATUS_LABEL[next]}`)}
                              className={`erp-btn erp-btn-sm ${next === 'CANCELLED' ? 'erp-btn-danger' : 'erp-btn-primary'}`}
                            >
                              → {REPAIR_STATUS_LABEL[next]}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  <div>
                    <div className="text-xs font-semibold mb-2">Kiểm tra phần cứng</div>
                    <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5 text-[11px]">
                      {CHECKLIST_KEYS.map((k) => {
                        const parsed = (() => { try { return JSON.parse(selected.checklistJson || '{}') } catch { return {} } })()
                        const val = parsed[k] ?? 'OK'
                        return (
                          <div key={k} className={`px-2 py-1.5 rounded-md border text-center ${
                            val === 'FAIL' ? 'border-red-300 bg-[var(--erp-danger-soft)] text-red-700 dark:text-red-300' :
                            val === 'CHECK' || val === 'HIGH' ? 'border-amber-300 bg-[var(--erp-warning-soft)] text-amber-700 dark:text-amber-300' :
                            'border-[var(--erp-border)] bg-[var(--erp-surface-subtle)]'
                          }`}>
                            <div className="font-semibold">{k}</div>
                            <div className="text-[10px] opacity-80">{labelVi(val)}</div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                </>
              )}

              {drawerTab === 'logs' && (
                <div className="space-y-3">
                  <div className="flex gap-2">
                    <input value={logText} onChange={(e) => setLogText(e.target.value)} placeholder="Ghi kết quả kiểm tra, chẩn đoán, linh kiện đã thử…" className="erp-input flex-1 text-xs" />
                    <button type="button" onClick={() => { if (logText.trim()) { updateTicket(selected.id, { logContent: logText }, 'Đã thêm nhật ký kỹ thuật.'); setLogText('') } }} className="erp-btn erp-btn-primary erp-btn-sm">Lưu</button>
                  </div>
                  <div className="border-l-2 border-[var(--erp-border)] pl-3.5 space-y-3">
                    {(selected.logs ?? []).map((l: TicketRow) => (
                      <div key={l.id} className="text-xs">
                        <div className="flex justify-between text-[10.5px] text-[var(--erp-muted)]">
                          <span className="font-medium text-[var(--erp-ink)]">{l.authorName}</span>
                          <span className="tabular-nums">{formatDateTimeShort(l.createdAt)}</span>
                        </div>
                        <div className="mt-0.5 text-[var(--erp-ink-secondary)]">{l.content}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {drawerTab === 'cost' && (
                <div className="space-y-2.5 text-xs">
                  <div className="erp-panel p-3.5 space-y-2">
                    <div className="flex justify-between"><span className="text-[var(--erp-muted)]">Tiền công</span><span className="tabular-nums font-medium">{formatMoney(selected.laborFee)}</span></div>
                    <div className="flex justify-between"><span className="text-[var(--erp-muted)]">Linh kiện thay thế</span><span className="tabular-nums font-medium">{formatMoney(selected.partsFee)}</span></div>
                    <div className="flex justify-between"><span className="text-[var(--erp-muted)]">Đã thanh toán / cọc</span><span className="tabular-nums text-emerald-600">{formatMoney(selected.paidAmount)}</span></div>
                    <div className="flex justify-between text-sm font-semibold pt-2 border-t border-[var(--erp-border)]">
                      <span>Tổng chi phí</span>
                      <span className="tabular-nums text-blue-600">{formatMoney(selected.totalAmount)}</span>
                    </div>
                  </div>
                  <p className="text-[11px] text-[var(--erp-muted)]">
                    Lưu ý: Tải ảnh trước/sau sửa chữa chưa bật lưu trữ file server trong bản này; không giả lập upload thành công.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Create Ticket Modal */}
      {showAdd && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-[1px] flex items-center justify-center p-4" onClick={() => setShowAdd(false)}>
          <form onSubmit={createTicket} onClick={(e) => e.stopPropagation()} className="erp-card w-full max-w-lg p-5 space-y-3 text-xs shadow-xl">
            <div className="flex items-center justify-between border-b border-[var(--erp-border)] pb-2.5">
              <h3 className="text-sm font-semibold">Tiếp nhận thiết bị sửa chữa</h3>
              <button type="button" onClick={() => setShowAdd(false)} className="erp-btn erp-btn-ghost p-1"><X className="w-4 h-4" /></button>
            </div>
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
              <label className="col-span-2">Ghi chú (có thể ghi cấu hình, tình trạng, mật khẩu mở máy…)<textarea rows={2} value={form.internalNote} onChange={(e) => setForm({ ...form, internalNote: e.target.value })} placeholder="Ghi chú nội bộ khi tiếp nhận…" className="erp-input w-full mt-1" /></label>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--erp-border)]">
              <button type="button" onClick={() => setShowAdd(false)} className="erp-btn erp-btn-outline">Hủy</button>
              <button type="submit" className="erp-btn erp-btn-primary">Tạo phiếu</button>
            </div>
          </form>
        </div>
      )}
    </ErpShell>
  )
}
