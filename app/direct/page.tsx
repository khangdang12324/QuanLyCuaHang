'use client'

import React, { useCallback, useEffect, useRef, useState } from 'react'
import {
  Plus,
  RefreshCw,
  Search,
  X,
  Package,
  Download,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Truck,
  FileText,
  CreditCard,
  Ban,
  Trash2,
  Eye,
  ShieldAlert,
} from 'lucide-react'
import { ErpShell } from '@/components/erp/ErpShell'
import { useErp } from '@/components/erp/ErpProvider'
import { PageHeader, StatusBadge, LoadingState, EmptyState, formatMoney, formatDateShort, formatDateTimeShort, type BadgeTone } from '@/components/erp/ui'
import { ProductPhotoPicker } from '@/components/erp/ProductPhotoPicker'
import { ProductDetailDrawer } from '@/components/erp/ProductDetailDrawer'
import { Portal, useBodyScrollLock, useEscapeKey } from '@/components/erp/Portal'
import { stages, stageNames, syncStatusNames, type DirectStage } from '@/lib/direct'

type DirectEntry = {
  id: string
  reference: string
  branchId: string
  customer: string
  phone: string
  productId: string
  sku: string
  name: string
  qty: number
  receivedQty: number
  supplier: string
  assignee: string
  warehouseId: string
  salePrice: number
  costPrice?: number
  paidAmount: number
  paymentMethod: string
  serialNumbers: string
  warrantyMonths: number
  expectedAt: string | null
  note: string
  images: string[]
  status: DirectStage
  cancelReason: string
  cancelledFrom: string
  receiptRef: string
  invoiceRef: string
  paymentRef: string
  syncStatus: string
  syncError: string
  syncRetries: number
  lastSyncAt: string | null
  historyJson: string
  version: number
  createdAt: string
  updatedAt: string
}

type HistoryEntry = { at: string; actor: string; status: DirectStage; evidence: string }

interface CatalogProd {
  id: string
  sku: string
  name: string
  costPrice: number | null
  retailPrice: number
  warrantyMonths: number
  imageUrl: string | null
}

interface DraftLine {
  productId: string
  sku: string
  name: string
  qty: number
  supplier: string
  salePrice: number
  costPrice: number
  warrantyMonths: number
  serialNumbers: string
  note: string
  images: string[]
}

const emptyLine = (): DraftLine => ({
  productId: '',
  sku: '',
  name: '',
  qty: 1,
  supplier: '',
  salePrice: 0,
  costPrice: 0,
  warrantyMonths: 12,
  serialNumbers: '',
  note: '',
  images: [],
})

const STAGE_TONE: Record<DirectStage, BadgeTone> = {
  NEEDED: 'amber',
  ORDERED: 'blue',
  RECEIVED: 'blue',
  INVOICED: 'purple',
  DONE: 'green',
  CANCELLED: 'red',
}

const ACTION_LABEL: Partial<Record<DirectStage, string>> = {
  ORDERED: 'Đã đặt nhà cung cấp',
  RECEIVED: 'Nhập hàng',
  INVOICED: 'Chuyển hóa đơn',
  DONE: 'Thanh toán & Hoàn tất',
  CANCELLED: 'Từ chối / Hủy',
}

const EVIDENCE_LABEL: Partial<Record<DirectStage, string>> = {
  ORDERED: 'Mã đơn NCC hoặc ghi chú đặt hàng',
  RECEIVED: 'Mã phiếu nhập kho',
  INVOICED: 'Mã hóa đơn bán / mua',
  DONE: 'Mã phiếu thu / tham chiếu thanh toán',
  CANCELLED: 'Lý do từ chối / hủy',
}

const TIMELINE_STEPS: Array<{ key: DirectStage; label: string }> = [
  { key: 'NEEDED', label: 'Cần đặt hàng' },
  { key: 'ORDERED', label: 'Đã đặt NCC' },
  { key: 'RECEIVED', label: 'Nhập hàng' },
  { key: 'INVOICED', label: 'Chuyển hóa đơn' },
  { key: 'DONE', label: 'Thanh toán & Hoàn tất' },
]

export default function DirectPage() {
  const { session, hasPerm, toast } = useErp()
  const [items, setItems] = useState<DirectEntry[]>([])
  const [counts, setCounts] = useState<Record<string, number>>({})
  const [total, setTotal] = useState(0)
  const [filterMeta, setFilterMeta] = useState<{ suppliers: string[]; assignees: string[] }>({ suppliers: [], assignees: [] })
  const [kvStatus, setKvStatus] = useState<{ configured: boolean; reason?: string }>({ configured: false })

  const [statusFilter, setStatusFilter] = useState<string>('ACTIVE')
  const [typeFilter, setTypeFilter] = useState('')
  const [supplierFilter, setSupplierFilter] = useState('')
  const [assigneeFilter, setAssigneeFilter] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [query, setQuery] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(25)

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState<DirectEntry | null>(null)
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [detailProductId, setDetailProductId] = useState<string | null>(null)

  // Create modal
  const [creating, setCreating] = useState(false)
  const [catalog, setCatalog] = useState<CatalogProd[]>([])
  const [createHeader, setCreateHeader] = useState({ branchId: '', reference: '', customer: '', phone: '', assignee: '', warehouseId: '', expectedAt: '' })
  const [draftLines, setDraftLines] = useState<DraftLine[]>([emptyLine()])

  // Action modal
  const [action, setAction] = useState<{ item: DirectEntry; status: DirectStage } | null>(null)
  const [evidence, setEvidence] = useState('')
  const [supplierInput, setSupplierInput] = useState('')
  const [costInput, setCostInput] = useState<number>(0)
  const [receivedQtyInput, setReceivedQtyInput] = useState<number>(1)
  const [paidAmountInput, setPaidAmountInput] = useState<number>(0)
  const [paymentMethodInput, setPaymentMethodInput] = useState('BANK_TRANSFER')
  const [serialInput, setSerialInput] = useState('')
  const [warrantyInput, setWarrantyInput] = useState(0)
  const [warehouseInput, setWarehouseInput] = useState('')
  const [syncToStock, setSyncToStock] = useState(false)
  const [busy, setBusy] = useState(false)
  const [formError, setFormError] = useState('')

  const reqIdRef = useRef(0)
  const companyId = session?.company.id
  const activeBranchId = session?.activeBranchId
  const canSeeCost = hasPerm('cost:view')

  useEffect(() => {
    const t = setTimeout(() => { setSearch(query); setPage(1) }, 250)
    return () => clearTimeout(t)
  }, [query])

  const load = useCallback(async () => {
    if (!companyId) return
    const reqId = ++reqIdRef.current
    setLoading(true)
    setError('')
    try {
      const qs = new URLSearchParams({
        status: statusFilter,
        q: search,
        page: String(page),
        pageSize: String(pageSize),
      })
      if (typeFilter) qs.set('type', typeFilter)
      if (supplierFilter) qs.set('supplier', supplierFilter)
      if (assigneeFilter) qs.set('assignee', assigneeFilter)
      if (from) qs.set('from', from)
      if (to) qs.set('to', to)

      const res = await fetch(`/api/direct?${qs.toString()}`)
      const json = await res.json()
      if (reqId !== reqIdRef.current) return
      if (!res.ok) throw new Error(json.error || 'Không tải được dữ liệu.')
      const list: DirectEntry[] = json.data.items ?? []
      setItems(list)
      setTotal(json.data.total ?? 0)
      setCounts(json.data.counts ?? {})
      setFilterMeta(json.data.filters ?? { suppliers: [], assignees: [] })
      if (json.data.kiotviet) setKvStatus(json.data.kiotviet)
      setSelected((prev) => (prev ? list.find((x) => x.id === prev.id) ?? null : null))
    } catch (err) {
      if (reqId === reqIdRef.current) {
        setError(err instanceof Error ? err.message : 'Không tải được dữ liệu.')
      }
    } finally {
      if (reqId === reqIdRef.current) setLoading(false)
    }
  }, [companyId, activeBranchId, statusFilter, typeFilter, supplierFilter, assigneeFilter, from, to, search, page, pageSize])

  useEffect(() => {
    void load()
    return () => { reqIdRef.current += 1 }
  }, [load])

  useBodyScrollLock(Boolean(selected || creating || action))
  useEscapeKey(Boolean(action) && !busy, () => setAction(null))
  useEscapeKey(Boolean(creating) && !busy && !action, () => setCreating(false))
  useEscapeKey(Boolean(selected) && !action && !creating && !detailProductId, () => setSelected(null))

  useEffect(() => {
    if (!creating || !session) return
    fetch('/api/products?pageSize=100')
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => { if (json?.data?.items) setCatalog(json.data.items) })
  }, [creating, session])

  const openCreate = () => {
    setCreateHeader({
      branchId: activeBranchId || session?.branches[0]?.id || '',
      reference: '',
      customer: '',
      phone: '',
      assignee: session?.user.name || '',
      warehouseId: session?.warehouses[0]?.id || '',
      expectedAt: '',
    })
    setDraftLines([emptyLine()])
    setFormError('')
    setCreating(true)
  }

  const beginAction = (item: DirectEntry, next: DirectStage) => {
    setAction({ item, status: next })
    setEvidence('')
    setSupplierInput(item.supplier)
    setCostInput(item.costPrice ?? 0)
    setReceivedQtyInput(item.qty)
    setPaidAmountInput(Math.max(0, item.salePrice * item.qty - item.paidAmount))
    setPaymentMethodInput(item.paymentMethod || 'BANK_TRANSFER')
    setSerialInput(item.serialNumbers || '')
    setWarrantyInput(item.warrantyMonths || 0)
    setWarehouseInput(item.warehouseId || session?.warehouses[0]?.id || '')
    setSyncToStock(false)
    setFormError('')
  }

  const submitCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setFormError('')
    try {
      const res = await fetch('/api/direct', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...createHeader,
          expectedAt: createHeader.expectedAt || null,
          items: draftLines.map((l) => ({
            ...l,
            qty: Number(l.qty) || 1,
            salePrice: Number(l.salePrice) || 0,
            costPrice: canSeeCost ? Number(l.costPrice) || 0 : 0,
            warrantyMonths: Number(l.warrantyMonths) || 0,
          })),
        }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Không tạo được yêu cầu.')
      toast(`Đã tạo ${json.data.count ?? 1} dòng hàng DIRECT cho ${createHeader.reference.toUpperCase()}.`, 'success')
      setCreating(false)
      await load()
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Lỗi khi lưu yêu cầu.')
    } finally {
      setBusy(false)
    }
  }

  const submitAction = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!action || busy) return
    setBusy(true)
    setFormError('')
    try {
      const res = await fetch(`/api/direct/${action.item.id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          version: action.item.version,
          status: action.status,
          evidence,
          ...(action.status === 'ORDERED' ? { supplier: supplierInput, ...(canSeeCost ? { costPrice: costInput } : {}) } : {}),
          ...(action.status === 'RECEIVED' ? {
            receivedQty: receivedQtyInput,
            ...(canSeeCost ? { costPrice: costInput } : {}),
            serialNumbers: serialInput,
            warrantyMonths: warrantyInput,
            warehouseId: warehouseInput,
            syncToStock,
          } : {}),
          ...(action.status === 'DONE' ? { paidAmount: paidAmountInput, paymentMethod: paymentMethodInput } : {}),
        }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Cập nhật thất bại.')
      toast(`Đã cập nhật ${action.item.reference} → ${stageNames[action.status]}.`, 'success')
      setAction(null)
      await load()
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Không thể lưu xác nhận.')
    } finally {
      setBusy(false)
    }
  }

  const triggerSync = async (item: DirectEntry, syncAction: 'RETRY' | 'QUARANTINE' | 'CLEAR_ERROR') => {
    const res = await fetch(`/api/direct/${item.id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ version: item.version, syncAction }),
    })
    const json = await res.json()
    if (!res.ok) return toast(json.error || 'Lỗi đồng bộ.', 'error')
    toast(json.data.sync?.message || 'Đã cập nhật trạng thái đồng bộ.', json.data.sync?.status === 'SYNCED' ? 'success' : 'warning')
    load()
  }

  const canAct = (next: DirectStage) =>
    hasPerm(
      next === 'DONE' || next === 'INVOICED'
        ? 'finance:create'
        : next === 'CANCELLED'
          ? 'purchase:approve'
          : next === 'ORDERED'
            ? 'purchase:create'
            : 'purchase:receive'
    )

  const exportExcel = () => {
    const qs = new URLSearchParams()
    if (statusFilter) qs.set('status', statusFilter)
    if (search) qs.set('q', search)
    window.location.href = `/api/direct/export?${qs.toString()}`
  }

  const statCards: Array<{ key: string; label: string; count: number; color: string }> = [
    { key: 'ACTIVE', label: 'Đang xử lý', count: counts.ACTIVE ?? 0, color: 'text-blue-600 dark:text-blue-400' },
    { key: 'NEEDED', label: 'Chờ xử lý', count: counts.NEEDED ?? 0, color: 'text-amber-600 dark:text-amber-400' },
    { key: 'ORDERED', label: 'Chờ nhập', count: counts.ORDERED ?? 0, color: 'text-sky-600 dark:text-sky-400' },
    { key: 'RECEIVED', label: 'Chờ hóa đơn', count: counts.RECEIVED ?? 0, color: 'text-cyan-600 dark:text-cyan-400' },
    { key: 'INVOICED', label: 'Chờ thanh toán', count: counts.INVOICED ?? 0, color: 'text-violet-600 dark:text-violet-400' },
    { key: 'DONE', label: 'Hoàn tất', count: counts.DONE ?? 0, color: 'text-emerald-600 dark:text-emerald-400' },
    { key: 'CANCELLED', label: 'Từ chối / Hủy', count: counts.CANCELLED ?? 0, color: 'text-red-600 dark:text-red-400' },
    { key: 'SYNC_ERROR', label: 'Lỗi / Cách ly', count: counts.SYNC_ERROR ?? 0, color: 'text-rose-600 dark:text-rose-400' },
  ]

  const allChecked = items.length > 0 && items.every((it) => selectedIds.includes(it.id))
  const totalPages = Math.max(1, Math.ceil(total / pageSize))

  return (
    <ErpShell>
      <PageHeader
        title="Hàng DIRECT"
        subtitle="Xử lý độc lập từng dòng sản phẩm đặt nhà cung cấp và linh kiện sửa chữa (DH / YCSC)"
        actions={
          <>
            <button type="button" onClick={load} disabled={loading} className="erp-btn erp-btn-outline erp-btn-sm">
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Làm mới
            </button>
            {hasPerm('reports:export') && (
              <button type="button" onClick={exportExcel} className="erp-btn erp-btn-outline erp-btn-sm">
                <Download className="w-3.5 h-3.5" /> Xuất Excel
              </button>
            )}
            {hasPerm(['purchase:create', 'repair:edit', 'sales:create']) && (
              <button type="button" onClick={openCreate} className="erp-btn erp-btn-primary erp-btn-sm">
                <Plus className="w-3.5 h-3.5" /> Tạo yêu cầu DIRECT
              </button>
            )}
          </>
        }
      />

      {!kvStatus.configured && (
        <div className="mb-3.5 px-3.5 py-2 rounded-lg border border-amber-300/70 bg-[var(--erp-warning-soft)] text-xs text-amber-800 dark:text-amber-300 flex items-center gap-2">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          <span>
            <strong>Chế độ nội bộ · Chưa kết nối API KiotViet.</strong> Các bước xác nhận lưu trực tiếp vào cơ sở dữ liệu cửa hàng; không giả lập đồng bộ ra ngoài.
          </span>
        </div>
      )}

      {/* 8 Clickable Status KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-2 mb-3.5">
        {statCards.map((c) => {
          const active = statusFilter === c.key
          return (
            <button
              key={c.key}
              type="button"
              aria-pressed={active}
              onClick={() => { setStatusFilter(c.key); setPage(1) }}
              className={`erp-card px-3 py-2.5 text-left transition-all ${
                active ? 'border-blue-500 ring-1 ring-blue-500/25 bg-[var(--erp-primary-soft)]/50' : 'hover:border-[var(--erp-border-strong)]'
              }`}
            >
              <div className="text-[11px] font-medium text-[var(--erp-muted)] truncate">{c.label}</div>
              <div className={`text-[20px] font-semibold tabular-nums mt-0.5 leading-tight ${c.color}`}>
                {c.count}
              </div>
            </button>
          )
        })}
      </div>

      {/* Unified Filter Toolbar */}
      <div className="erp-card overflow-hidden">
        <div className="px-3.5 py-2.5 border-b border-[var(--erp-border)] flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="w-3.5 h-3.5 text-[var(--erp-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm mã DH/YCSC, tên hàng, mã hàng, sê-ri, NCC…"
              className="erp-input w-full pl-8 py-1.5 text-xs"
            />
          </div>
          <select value={typeFilter} onChange={(e) => { setTypeFilter(e.target.value); setPage(1) }} className="erp-input py-1.5 text-xs">
            <option value="">Mọi loại phiếu</option>
            <option value="DH">Đặt hàng (DH)</option>
            <option value="YCSC">Sửa chữa (YCSC)</option>
          </select>
          <select value={supplierFilter} onChange={(e) => { setSupplierFilter(e.target.value); setPage(1) }} className="erp-input py-1.5 text-xs max-w-[160px]">
            <option value="">Mọi nhà cung cấp</option>
            {filterMeta.suppliers.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <select value={assigneeFilter} onChange={(e) => { setAssigneeFilter(e.target.value); setPage(1) }} className="erp-input py-1.5 text-xs max-w-[150px]">
            <option value="">Mọi nhân viên</option>
            {filterMeta.assignees.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
          <input type="date" value={from} onChange={(e) => { setFrom(e.target.value); setPage(1) }} className="erp-input py-1 text-xs" aria-label="Từ ngày" />
          <input type="date" value={to} onChange={(e) => { setTo(e.target.value); setPage(1) }} className="erp-input py-1 text-xs" aria-label="Đến ngày" />
          {statusFilter !== '' && (
            <button type="button" onClick={() => { setStatusFilter(''); setTypeFilter(''); setSupplierFilter(''); setAssigneeFilter(''); setFrom(''); setTo(''); setQuery(''); setPage(1) }} className="erp-btn erp-btn-ghost erp-btn-sm">
              Xem tất cả
            </button>
          )}
        </div>

        {error && (
          <div role="alert" className="p-3 text-xs text-red-600 bg-[var(--erp-danger-soft)] border-b border-[var(--erp-border)]">
            {error} <button type="button" className="underline ml-2" onClick={load}>Thử lại</button>
          </div>
        )}

        {loading ? (
          <LoadingState rows={6} />
        ) : items.length === 0 ? (
          <EmptyState
            title="Chưa có dòng hàng DIRECT phù hợp"
            description="Tạo yêu cầu DIRECT mới (hỗ trợ nhiều sản phẩm trên cùng một mã DH hoặc YCSC) hoặc thay đổi bộ lọc."
          />
        ) : (
          <div
            className="overflow-auto w-full"
            style={{ maxHeight: 'clamp(260px, calc(100dvh - 340px), 680px)' }}
          >
            <table className="erp-table w-full">
              <thead>
                <tr>
                  <th className="w-8">
                    <input
                      type="checkbox"
                      aria-label="Chọn tất cả trang"
                      checked={allChecked}
                      onChange={() =>
                        setSelectedIds(allChecked ? [] : items.map((i) => i.id))
                      }
                    />
                  </th>
                  <th>Mã phiếu</th>
                  <th>Sản phẩm</th>
                  <th>Loại</th>
                  <th>Chi nhánh</th>
                  <th>Nhà cung cấp</th>
                  <th className="text-right">SL / Nhập</th>
                  {canSeeCost && <th className="text-right">Giá nhập</th>}
                  <th className="text-right">Giá bán</th>
                  <th>Trạng thái</th>
                  <th>Phụ trách</th>
                  <th>Cập nhật</th>
                  <th className="text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => {
                  const isYcsc = item.reference.startsWith('YCSC')
                  const next = stages[stages.indexOf(item.status) + 1]
                  const ended = item.status === 'DONE' || item.status === 'CANCELLED'
                  const branchName = session?.branches.find((b) => b.id === item.branchId)?.name ?? '—'
                  return (
                    <tr
                      key={item.id}
                      onClick={() => setSelected(item)}
                      className={`cursor-pointer transition-colors ${selected?.id === item.id ? 'erp-row-selected' : ''}`}
                    >
                      <td onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(item.id)}
                          onChange={() =>
                            setSelectedIds((prev) =>
                              prev.includes(item.id) ? prev.filter((x) => x !== item.id) : [...prev, item.id]
                            )
                          }
                        />
                      </td>
                      <td className="font-mono font-semibold text-blue-600 dark:text-blue-400 whitespace-nowrap">
                        {item.reference}
                      </td>
                      <td>
                        <div className="flex items-center gap-2 min-w-[180px] max-w-[260px]">
                          {item.images[0] ? (
                            <img src={item.images[0]} alt="" className="w-8 h-8 rounded object-cover border border-[var(--erp-border)] shrink-0" />
                          ) : (
                            <div className="w-8 h-8 rounded bg-[var(--erp-surface-muted)] flex items-center justify-center shrink-0 text-[var(--erp-muted)]">
                              <Package className="w-3.5 h-3.5" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="font-medium text-xs truncate">{item.name}</div>
                            <div className="text-[10.5px] text-[var(--erp-muted)] truncate">
                              {item.sku ? `${item.sku} · ` : ''}{item.customer}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <StatusBadge label={isYcsc ? 'YCSC' : 'Đặt hàng'} tone={isYcsc ? 'purple' : 'neutral'} />
                      </td>
                      <td className="text-xs whitespace-nowrap">{branchName}</td>
                      <td className="text-xs">{item.supplier || <span className="text-[var(--erp-muted)]">Chưa chọn</span>}</td>
                      <td className="text-right tabular-nums text-xs whitespace-nowrap">
                        <span className="font-semibold">{item.qty}</span>
                        <span className="text-[var(--erp-muted)]"> / {item.receivedQty}</span>
                      </td>
                      {canSeeCost && (
                        <td className="text-right tabular-nums text-xs text-[var(--erp-muted)] whitespace-nowrap">
                          {formatMoney(item.costPrice)}
                        </td>
                      )}
                      <td className="text-right tabular-nums text-xs font-semibold whitespace-nowrap">
                        {formatMoney(item.salePrice)}
                      </td>
                      <td>
                        <div className="flex flex-col items-start gap-1">
                          <StatusBadge label={stageNames[item.status]} tone={STAGE_TONE[item.status]} dot />
                          {(item.syncStatus === 'ERROR' || item.syncStatus === 'QUARANTINE') && (
                            <StatusBadge label={syncStatusNames[item.syncStatus] ?? item.syncStatus} tone="red" />
                          )}
                        </div>
                      </td>
                      <td className="text-xs whitespace-nowrap">{item.assignee}</td>
                      <td className="text-[11px] text-[var(--erp-muted)] tabular-nums whitespace-nowrap">
                        {formatDateTimeShort(item.updatedAt)}
                      </td>
                      <td className="text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                        <div className="inline-flex gap-1">
                          <button type="button" title="Xem chi tiết" onClick={() => setSelected(item)} className="erp-btn erp-btn-ghost erp-btn-sm px-1.5">
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          {!ended && next && canAct(next) && (
                            <button type="button" onClick={() => beginAction(item, next)} className="erp-btn erp-btn-primary erp-btn-sm">
                              {next === 'ORDERED' ? 'Đặt NCC' : next === 'RECEIVED' ? 'Nhập hàng' : next === 'INVOICED' ? 'Hóa đơn' : 'Thanh toán'}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 border-t border-[var(--erp-border)] bg-[var(--erp-surface-subtle)] text-xs text-[var(--erp-muted)]">
          <div className="flex flex-wrap items-center gap-2">
            <span>
              {selectedIds.length > 0 ? `Đã chọn ${selectedIds.length} dòng · ` : ''}
              {total.toLocaleString('vi-VN')} dòng hàng
            </span>
            <select
              aria-label="Số dòng mỗi trang"
              value={pageSize}
              disabled={loading}
              onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1) }}
              className="erp-input py-1 px-2 text-xs h-7"
            >
              <option value={25}>25 / trang</option>
              <option value={50}>50 / trang</option>
              <option value={100}>100 / trang</option>
            </select>
          </div>
          <div className="flex items-center gap-1.5">
            <button type="button" disabled={page <= 1 || loading} onClick={() => setPage((p) => p - 1)} className="erp-btn erp-btn-outline erp-btn-sm">Trước</button>
            <select
              aria-label="Chọn trang"
              value={page}
              disabled={loading || totalPages <= 1}
              onChange={(e) => setPage(Number(e.target.value))}
              className="erp-input py-1 px-2 text-xs h-7 tabular-nums"
            >
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                <option key={p} value={p}>
                  Trang {p} / {totalPages}
                </option>
              ))}
            </select>
            <button type="button" disabled={page >= totalPages || loading} onClick={() => setPage((p) => p + 1)} className="erp-btn erp-btn-outline erp-btn-sm">Sau</button>
          </div>
        </div>
      </div>

      {/* Right Slide-over Detail Drawer */}
      {selected && (
        <Portal>
        <div
          className="fixed inset-0 z-[100] bg-slate-950/35 backdrop-blur-[1.5px] flex justify-end erp-overlay-fade"
          style={{ position: 'fixed', inset: 0, zIndex: 100, display: 'flex', justifyContent: 'flex-end', backgroundColor: 'rgba(15, 23, 42, 0.35)' }}
          onClick={() => setSelected(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Chi tiết ${selected.reference}`}
            onClick={(e) => e.stopPropagation()}
            style={{ zIndex: 110, width: 'min(100vw, 560px)', maxWidth: '560px', height: '100dvh', maxHeight: '100dvh' }}
            className="relative z-[110] min-w-0 min-h-0 bg-[var(--erp-surface)] border-l border-[var(--erp-border)] shadow-2xl flex flex-col overflow-hidden erp-drawer-slide"
          >
            <div className="px-4 sm:px-5 py-3.5 border-b border-[var(--erp-border)] flex items-start justify-between gap-3 shrink-0 bg-[var(--erp-surface)]">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono font-semibold text-blue-600 dark:text-blue-400">{selected.reference}</span>
                  <StatusBadge label={stageNames[selected.status]} tone={STAGE_TONE[selected.status]} dot />
                  {(selected.syncStatus === 'ERROR' || selected.syncStatus === 'QUARANTINE') && (
                    <StatusBadge label={syncStatusNames[selected.syncStatus] ?? selected.syncStatus} tone="red" />
                  )}
                </div>
                <h3 className="text-sm sm:text-base font-semibold mt-1 break-words leading-snug">{selected.name}</h3>
                <div className="text-xs text-[var(--erp-muted)] break-words">
                  Khách: {selected.customer}{selected.phone ? ` · ${selected.phone}` : ''} · Phụ trách: {selected.assignee}
                </div>
              </div>
              <button type="button" aria-label="Đóng" onClick={() => setSelected(null)} className="erp-btn erp-btn-ghost p-1.5 shrink-0"><X className="w-4 h-4" /></button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-4 sm:p-5 space-y-5 text-xs">
              {/* Product Images */}
              {selected.images.length > 0 && (
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {selected.images.map((src, i) => (
                    <img key={i} src={src} alt={`Ảnh ${i + 1}`} className="w-24 h-24 rounded-lg object-cover border border-[var(--erp-border)] shrink-0" />
                  ))}
                </div>
              )}

              {/* Financial Summary */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                <div className="erp-panel p-2.5">
                  <div className="text-[10.5px] text-[var(--erp-muted)]">Giá bán × SL</div>
                  <div className="text-sm font-semibold text-blue-600 dark:text-blue-400 tabular-nums mt-0.5">
                    {formatMoney(selected.salePrice * selected.qty)}
                  </div>
                </div>
                {canSeeCost && (
                  <>
                    <div className="erp-panel p-2.5">
                      <div className="text-[10.5px] text-[var(--erp-muted)]">Giá vốn dự kiến</div>
                      <div className="text-sm font-semibold tabular-nums mt-0.5">
                        {formatMoney((selected.costPrice ?? 0) * selected.qty)}
                      </div>
                    </div>
                    <div className="erp-panel p-2.5">
                      <div className="text-[10.5px] text-[var(--erp-muted)]">Lợi nhuận dự kiến</div>
                      <div className="text-sm font-semibold text-emerald-600 tabular-nums mt-0.5">
                        {formatMoney((selected.salePrice - (selected.costPrice ?? 0)) * selected.qty)}
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* Metadata Grid */}
              <dl className="erp-panel p-3.5 grid grid-cols-2 gap-3">
                <div><dt className="text-[var(--erp-muted)]">Mã hàng</dt><dd className="font-mono font-medium mt-0.5">{selected.sku || '—'}</dd></div>
                <div><dt className="text-[var(--erp-muted)]">Chi nhánh</dt><dd className="font-medium mt-0.5">{session?.branches.find((b) => b.id === selected.branchId)?.name ?? '—'}</dd></div>
                <div><dt className="text-[var(--erp-muted)]">Nhà cung cấp</dt><dd className="font-medium mt-0.5">{selected.supplier || 'Chưa chọn'}</dd></div>
                <div><dt className="text-[var(--erp-muted)]">SL đặt / Đã nhập</dt><dd className="font-medium tabular-nums mt-0.5">{selected.qty} / {selected.receivedQty} (thiếu: {Math.max(0, selected.qty - selected.receivedQty)})</dd></div>
                <div><dt className="text-[var(--erp-muted)]">Số sê-ri</dt><dd className="font-mono mt-0.5">{selected.serialNumbers || '—'}</dd></div>
                <div><dt className="text-[var(--erp-muted)]">Bảo hành</dt><dd className="mt-0.5">{selected.warrantyMonths ? `${selected.warrantyMonths} tháng` : '—'}</dd></div>
                <div><dt className="text-[var(--erp-muted)]">Phiếu nhập</dt><dd className="font-mono mt-0.5">{selected.receiptRef || 'Chưa nhập'}</dd></div>
                <div><dt className="text-[var(--erp-muted)]">Hóa đơn</dt><dd className="font-mono mt-0.5">{selected.invoiceRef || 'Chưa có'}</dd></div>
                <div><dt className="text-[var(--erp-muted)]">Thanh toán</dt><dd className="font-mono mt-0.5">{selected.paymentRef || 'Chưa TT'}</dd></div>
                <div><dt className="text-[var(--erp-muted)]">Đã thanh toán</dt><dd className="tabular-nums font-medium text-emerald-600 mt-0.5">{formatMoney(selected.paidAmount)}</dd></div>
                {selected.productId && (
                  <div className="col-span-2 pt-2 border-t border-[var(--erp-border)]">
                    <button type="button" onClick={() => setDetailProductId(selected.productId)} className="text-blue-600 hover:underline flex items-center gap-1 font-medium">
                      <Eye className="w-3.5 h-3.5" /> Mở hồ sơ chi tiết sản phẩm trong kho
                    </button>
                  </div>
                )}
              </dl>

              {selected.cancelReason && (
                <div className="p-3 rounded-lg bg-[var(--erp-danger-soft)] border border-[var(--erp-danger-border)] text-red-700 dark:text-red-300">
                  <div className="font-semibold">Đã hủy / từ chối từ bước: {stageNames[selected.cancelledFrom as DirectStage] ?? selected.cancelledFrom}</div>
                  <div className="mt-0.5">Lý do: {selected.cancelReason}</div>
                </div>
              )}

              {/* Context Actions */}
              <div className="flex flex-wrap gap-2">
                {selected.status !== 'DONE' && selected.status !== 'CANCELLED' && (() => {
                  const next = stages[stages.indexOf(selected.status) + 1]
                  return (
                    <>
                      {next && canAct(next) && (
                        <button type="button" onClick={() => beginAction(selected, next)} className="erp-btn erp-btn-primary erp-btn-sm">
                          {next === 'ORDERED' ? <Truck className="w-3.5 h-3.5" /> : next === 'RECEIVED' ? <Package className="w-3.5 h-3.5" /> : next === 'INVOICED' ? <FileText className="w-3.5 h-3.5" /> : <CreditCard className="w-3.5 h-3.5" />}
                          {ACTION_LABEL[next]}
                        </button>
                      )}
                      {canAct('CANCELLED') && (
                        <button type="button" onClick={() => beginAction(selected, 'CANCELLED')} className="erp-btn erp-btn-outline erp-btn-sm text-red-600">
                          <Ban className="w-3.5 h-3.5" /> Từ chối / Hủy
                        </button>
                      )}
                    </>
                  )
                })()}
                <button type="button" onClick={() => triggerSync(selected, 'RETRY')} className="erp-btn erp-btn-outline erp-btn-sm">
                  <RefreshCw className="w-3.5 h-3.5" /> Đồng bộ KiotViet
                </button>
                {selected.syncStatus !== 'QUARANTINE' && (
                  <button type="button" onClick={() => triggerSync(selected, 'QUARANTINE')} className="erp-btn erp-btn-ghost erp-btn-sm text-rose-600">
                    <ShieldAlert className="w-3.5 h-3.5" /> Cách ly
                  </button>
                )}
              </div>

              {/* 6-step Progress Timeline */}
              <div className="space-y-2.5">
                <div className="font-semibold text-[var(--erp-ink)]">Tiến độ xử lý</div>
                <ol className="space-y-2.5 border-l-2 border-[var(--erp-border)] pl-4">
                  {TIMELINE_STEPS.map((st, idx) => {
                    const currentIdx = stages.indexOf(selected.status)
                    const isCancelled = selected.status === 'CANCELLED'
                    const done = !isCancelled && currentIdx > idx
                    const active = !isCancelled && currentIdx === idx
                    return (
                      <li key={st.key} className="flex items-center justify-between gap-3 min-w-0">
                        <div className="flex items-center gap-2 min-w-0">
                          {done ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                          ) : active ? (
                            <Clock className="w-4 h-4 text-blue-600 shrink-0" />
                          ) : (
                            <span className="w-3.5 h-3.5 rounded-full border border-[var(--erp-border-strong)] shrink-0 inline-block" />
                          )}
                          <span className={`truncate ${done ? 'text-emerald-700 dark:text-emerald-400 font-medium' : active ? 'text-blue-600 font-semibold' : 'text-[var(--erp-muted)]'}`}>
                            {st.label}
                          </span>
                        </div>
                        <span className="text-[11px] text-[var(--erp-muted)] shrink-0 whitespace-nowrap">
                          {done ? 'Hoàn thành' : active ? 'Đang xử lý' : isCancelled ? 'Đã dừng' : 'Chưa tới bước'}
                        </span>
                      </li>
                    )
                  })}
                </ol>
              </div>

              {/* Audit History */}
              <div className="space-y-2 border-t border-[var(--erp-border)] pt-3">
                <div className="font-semibold">Lịch sử thao tác</div>
                <div className="space-y-2.5 max-h-52 overflow-y-auto">
                  {((() => { try { return JSON.parse(selected.historyJson) as HistoryEntry[] } catch { return [] } })()).slice().reverse().map((h, i) => (
                    <div key={i} className="p-2.5 rounded-md bg-[var(--erp-surface-subtle)] border border-[var(--erp-border)]">
                      <div className="flex justify-between text-[11px]">
                        <span className="font-semibold">{stageNames[h.status] ?? h.status} · {h.actor}</span>
                        <span className="text-[var(--erp-muted)] tabular-nums">{formatDateTimeShort(h.at)}</span>
                      </div>
                      <div className="text-[11px] text-[var(--erp-muted)] mt-0.5 break-words">{h.evidence}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
        </Portal>
      )}

      {/* Multi-item Create Modal */}
      {creating && (
        <Portal>
        <div
          className="fixed inset-0 z-[120] bg-slate-950/50 backdrop-blur-[1px] flex items-center justify-center p-3 sm:p-5"
          style={{ position: 'fixed', inset: 0, zIndex: 120, display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(15, 23, 42, 0.5)' }}
          onClick={() => !busy && setCreating(false)}
        >
          <form
            onSubmit={submitCreate}
            onClick={(e) => e.stopPropagation()}
            style={{ zIndex: 130, width: 'min(96vw, 768px)', maxHeight: '92dvh' }}
            className="relative z-[130] erp-card w-full max-w-3xl max-h-[92dvh] flex flex-col shadow-2xl overflow-hidden text-xs"
          >
            <div className="px-5 py-3.5 border-b border-[var(--erp-border)] flex items-center justify-between shrink-0">
              <div>
                <h3 className="text-sm font-semibold">Tạo yêu cầu Hàng DIRECT</h3>
                <p className="text-[11px] text-[var(--erp-muted)]">Mỗi dòng sản phẩm sẽ được xử lý và theo dõi trạng thái độc lập</p>
              </div>
              <button type="button" disabled={busy} onClick={() => setCreating(false)} className="erp-btn erp-btn-ghost p-1"><X className="w-4 h-4" /></button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {formError && <p role="alert" className="text-red-600 bg-[var(--erp-danger-soft)] p-2.5 rounded">{formError}</p>}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <label className="block">Chi nhánh *
                  <select required value={createHeader.branchId} onChange={(e) => setCreateHeader({ ...createHeader, branchId: e.target.value })} className="erp-input w-full mt-1">
                    <option value="">Chọn chi nhánh</option>
                    {session?.branches.filter((b) => !activeBranchId || b.id === activeBranchId).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                  </select>
                </label>
                <label className="block">Mã DH hoặc YCSC *
                  <input required placeholder="VD: DH00123 hoặc YCSC00456" value={createHeader.reference} onChange={(e) => setCreateHeader({ ...createHeader, reference: e.target.value })} className="erp-input w-full mt-1 font-mono" />
                </label>
                <label className="block">Nhân viên phụ trách *
                  <input required value={createHeader.assignee} onChange={(e) => setCreateHeader({ ...createHeader, assignee: e.target.value })} className="erp-input w-full mt-1" />
                </label>
                <label className="block">Tên khách hàng *
                  <input required value={createHeader.customer} onChange={(e) => setCreateHeader({ ...createHeader, customer: e.target.value })} className="erp-input w-full mt-1" />
                </label>
                <label className="block">Số điện thoại
                  <input value={createHeader.phone} onChange={(e) => setCreateHeader({ ...createHeader, phone: e.target.value })} className="erp-input w-full mt-1" />
                </label>
                <label className="block">Ngày dự kiến nhận
                  <input type="date" value={createHeader.expectedAt} onChange={(e) => setCreateHeader({ ...createHeader, expectedAt: e.target.value })} className="erp-input w-full mt-1" />
                </label>
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">Dòng sản phẩm cần đặt ({draftLines.length})</span>
                  <button type="button" onClick={() => setDraftLines((p) => [...p, emptyLine()])} className="erp-btn erp-btn-outline erp-btn-sm">
                    <Plus className="w-3.5 h-3.5" /> Thêm sản phẩm
                  </button>
                </div>

                {draftLines.map((line, idx) => (
                  <div key={idx} className="erp-panel p-3.5 space-y-2.5 bg-[var(--erp-surface-subtle)]">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-blue-600">Sản phẩm {idx + 1}</span>
                      <button type="button" disabled={draftLines.length === 1} onClick={() => setDraftLines((p) => p.filter((_, i) => i !== idx))} className="erp-btn erp-btn-ghost erp-btn-sm text-red-600 px-1.5">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <label className="block">Chọn từ danh mục kho
                        <select
                          value={line.productId}
                          onChange={(e) => {
                            const prod = catalog.find((c) => c.id === e.target.value)
                            setDraftLines((prev) => prev.map((x, i) => i !== idx ? x : prod ? {
                              ...x, productId: prod.id, sku: prod.sku, name: prod.name,
                              salePrice: prod.retailPrice, costPrice: prod.costPrice ?? 0,
                              warrantyMonths: prod.warrantyMonths ?? 12,
                              images: prod.imageUrl ? [prod.imageUrl] : [],
                            } : { ...x, productId: '' }))
                          }}
                          className="erp-input w-full mt-1"
                        >
                          <option value="">— Nhập hàng ngoài danh mục —</option>
                          {catalog.map((p) => <option key={p.id} value={p.id}>{p.sku} · {p.name}</option>)}
                        </select>
                      </label>
                      <label className="block">Nhà cung cấp
                        <input value={line.supplier} onChange={(e) => setDraftLines((p) => p.map((x, i) => i === idx ? { ...x, supplier: e.target.value } : x))} className="erp-input w-full mt-1" />
                      </label>
                      <label className="block sm:col-span-2">Tên sản phẩm *
                        <input required value={line.name} onChange={(e) => setDraftLines((p) => p.map((x, i) => i === idx ? { ...x, name: e.target.value } : x))} className="erp-input w-full mt-1" />
                      </label>
                      <label className="block">Số lượng *
                        <input type="number" required min={1} value={line.qty} onChange={(e) => setDraftLines((p) => p.map((x, i) => i === idx ? { ...x, qty: Number(e.target.value) } : x))} className="erp-input w-full mt-1 tabular-nums" />
                      </label>
                      <label className="block">Giá bán / đv (₫) *
                        <input type="number" required min={0} value={line.salePrice} onChange={(e) => setDraftLines((p) => p.map((x, i) => i === idx ? { ...x, salePrice: Number(e.target.value) } : x))} className="erp-input w-full mt-1 tabular-nums" />
                      </label>
                      {canSeeCost && (
                        <label className="block">Giá nhập dự kiến (₫)
                          <input type="number" min={0} value={line.costPrice} onChange={(e) => setDraftLines((p) => p.map((x, i) => i === idx ? { ...x, costPrice: Number(e.target.value) } : x))} className="erp-input w-full mt-1 tabular-nums" />
                        </label>
                      )}
                      <label className="block">Bảo hành (tháng)
                        <input type="number" min={0} value={line.warrantyMonths} onChange={(e) => setDraftLines((p) => p.map((x, i) => i === idx ? { ...x, warrantyMonths: Number(e.target.value) } : x))} className="erp-input w-full mt-1 tabular-nums" />
                      </label>
                    </div>
                    <label className="block">Ghi chú
                      <input value={line.note} onChange={(e) => setDraftLines((p) => p.map((x, i) => i === idx ? { ...x, note: e.target.value } : x))} className="erp-input w-full mt-1" />
                    </label>
                    <ProductPhotoPicker
                      images={line.images}
                      onChange={(imgs) => setDraftLines((p) => p.map((x, i) => i === idx ? { ...x, images: imgs } : x))}
                      entityType="DIRECT_ITEM"
                      entityId={line.productId || `direct-line-${idx}`}
                      compact
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="px-5 py-3 border-t border-[var(--erp-border)] bg-[var(--erp-surface-subtle)] flex justify-end gap-2 shrink-0">
              <button type="button" disabled={busy} onClick={() => setCreating(false)} className="erp-btn erp-btn-outline erp-btn-sm">Hủy</button>
              <button type="submit" disabled={busy} className="erp-btn erp-btn-primary erp-btn-sm">{busy ? 'Đang lưu…' : 'Tạo yêu cầu'}</button>
            </div>
          </form>
        </div>
        </Portal>
      )}

      {/* Workflow Transition Modal */}
      {action && (
        <Portal>
        <div
          className="fixed inset-0 z-[120] bg-slate-950/50 backdrop-blur-[1px] flex items-center justify-center p-4"
          style={{ position: 'fixed', inset: 0, zIndex: 120, display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(15, 23, 42, 0.5)' }}
          onClick={() => !busy && setAction(null)}
        >
          <form
            onSubmit={submitAction}
            onClick={(e) => e.stopPropagation()}
            style={{ zIndex: 130, width: 'min(94vw, 448px)', maxHeight: '92dvh' }}
            className="relative z-[130] erp-card w-full max-w-md max-h-[92dvh] overflow-y-auto p-5 space-y-3 text-xs shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[var(--erp-border)] pb-2.5">
              <h3 className="text-sm font-semibold">{ACTION_LABEL[action.status]}</h3>
              <button type="button" disabled={busy} onClick={() => setAction(null)} className="erp-btn erp-btn-ghost p-1"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-2.5 rounded bg-[var(--erp-surface-subtle)] border border-[var(--erp-border)]">
              <span className="font-mono font-semibold text-blue-600">{action.item.reference}</span> · {action.item.name}
            </div>
            {formError && <p role="alert" className="text-red-600 bg-[var(--erp-danger-soft)] p-2 rounded">{formError}</p>}

            {action.status === 'ORDERED' && (
              <>
                <label className="block">Nhà cung cấp *<input required value={supplierInput} onChange={(e) => setSupplierInput(e.target.value)} className="erp-input w-full mt-1" /></label>
                {canSeeCost && <label className="block">Giá nhập dự kiến / đv (₫)<input type="number" min={0} value={costInput} onChange={(e) => setCostInput(Number(e.target.value))} className="erp-input w-full mt-1 tabular-nums" /></label>}
              </>
            )}

            {action.status === 'RECEIVED' && (
              <div className="grid grid-cols-2 gap-2.5">
                <label className="block">SL thực nhập (tối đa {action.item.qty}) *<input type="number" min={1} max={action.item.qty} required value={receivedQtyInput} onChange={(e) => setReceivedQtyInput(Number(e.target.value))} className="erp-input w-full mt-1 tabular-nums" /></label>
                {canSeeCost && <label className="block">Giá vốn thực tế / đv (₫)<input type="number" min={0} value={costInput} onChange={(e) => setCostInput(Number(e.target.value))} className="erp-input w-full mt-1 tabular-nums" /></label>}
                <label className="block col-span-2">Kho nhận hàng<select value={warehouseInput} onChange={(e) => setWarehouseInput(e.target.value)} className="erp-input w-full mt-1">{session?.warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select></label>
                <label className="block">Số sê-ri / IMEI<input value={serialInput} onChange={(e) => setSerialInput(e.target.value)} className="erp-input w-full mt-1 font-mono" /></label>
                <label className="block">Bảo hành (tháng)<input type="number" min={0} value={warrantyInput} onChange={(e) => setWarrantyInput(Number(e.target.value))} className="erp-input w-full mt-1 tabular-nums" /></label>
                {action.item.productId && (
                  <label className="col-span-2 flex items-center gap-2 pt-1">
                    <input type="checkbox" checked={syncToStock} onChange={(e) => setSyncToStock(e.target.checked)} />
                    <span>Ghi nhận tăng tồn kho vào Sổ cái kho nội bộ</span>
                  </label>
                )}
              </div>
            )}

            {action.status === 'DONE' && (
              <div className="grid grid-cols-2 gap-2.5">
                <label className="block">Số tiền thanh toán (₫) *<input type="number" min={0} max={action.item.salePrice * action.item.qty} required value={paidAmountInput} onChange={(e) => setPaidAmountInput(Number(e.target.value))} className="erp-input w-full mt-1 tabular-nums" /></label>
                <label className="block">Phương thức<select value={paymentMethodInput} onChange={(e) => setPaymentMethodInput(e.target.value)} className="erp-input w-full mt-1"><option value="BANK_TRANSFER">Chuyển khoản</option><option value="CASH">Tiền mặt</option><option value="CARD">Thẻ</option></select></label>
              </div>
            )}

            <label className="block">{EVIDENCE_LABEL[action.status]} *
              <textarea required rows={3} value={evidence} onChange={(e) => setEvidence(e.target.value)} className="erp-input w-full mt-1" />
            </label>

            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--erp-border)]">
              <button type="button" disabled={busy} onClick={() => setAction(null)} className="erp-btn erp-btn-outline erp-btn-sm">Hủy</button>
              <button type="submit" disabled={busy} className="erp-btn erp-btn-primary erp-btn-sm">{busy ? 'Đang lưu…' : 'Lưu xác nhận'}</button>
            </div>
          </form>
        </div>
        </Portal>
      )}

      <ProductDetailDrawer productId={detailProductId} onClose={() => setDetailProductId(null)} onUpdated={load} />
    </ErpShell>
  )
}
