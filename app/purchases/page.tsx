'use client'

import React, { useEffect, useState, useCallback, useMemo } from 'react'
import { Plus, Check, X, PackageCheck, Trash2, Package, Eye } from 'lucide-react'
import type { ColumnDef } from '@tanstack/react-table'
import { ErpShell } from '@/components/erp/ErpShell'
import { DataTable } from '@/components/erp/DataTable'
import { PageHeader, StatusBadge, formatMoney, formatDateShort } from '@/components/erp/ui'
import { ProductPhotoPicker } from '@/components/erp/ProductPhotoPicker'
import { ProductDetailDrawer } from '@/components/erp/ProductDetailDrawer'
import { Portal } from '@/components/erp/Portal'
import { useErp } from '@/components/erp/ErpProvider'
import { PO_STATUS_LABEL, viLabel } from '@/lib/vi-labels'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type PORow = Record<string, any>

interface CatalogProd {
  id: string
  sku: string
  name: string
  unit: string
  costPrice: number | null
  retailPrice: number
  imageUrl: string | null
}

interface POLineDraft {
  productId: string
  sku: string
  name: string
  unit: string
  qty: number
  unitCost: number
  note: string
  images: string[]
}

const emptyLine = (): POLineDraft => ({
  productId: '',
  sku: '',
  name: '',
  unit: 'Cái',
  qty: 1,
  unitCost: 0,
  note: '',
  images: [],
})

const STATUS_TONE: Record<string, 'green' | 'blue' | 'amber' | 'red' | 'purple' | 'neutral'> = {
  DRAFT: 'neutral',
  PENDING_APPROVAL: 'amber',
  APPROVED: 'blue',
  ORDERED: 'purple',
  RECEIVED: 'green',
  COMPLETED: 'green',
  REJECTED: 'red',
}

function parseItemImages(note: string | null | undefined, product?: PORow | null): { text: string; imgs: string[] } {
  let text = note || ''
  let imgs: string[] = []
  const m = text.match(/\[IMG:(\[.*?\])\]/)
  if (m) {
    try {
      const parsed = JSON.parse(m[1])
      if (Array.isArray(parsed)) imgs = parsed
    } catch {
      imgs = []
    }
    text = text.replace(m[0], '').trim()
  }
  if (imgs.length === 0 && product?.imageUrl) imgs = [product.imageUrl]
  return { text, imgs }
}

export default function PurchasesPage() {
  const { session, hasPerm, toast } = useErp()
  const [items, setItems] = useState<PORow[]>([])
  const [suppliers, setSuppliers] = useState<PORow[]>([])
  const [catalog, setCatalog] = useState<CatalogProd[]>([])
  const [status, setStatus] = useState('')
  const [loading, setLoading] = useState(true)
  const [showCreate, setShowCreate] = useState(false)
  const [selectedPO, setSelectedPO] = useState<PORow | null>(null)
  const [detailProductId, setDetailProductId] = useState<string | null>(null)

  const [form, setForm] = useState({
    supplierId: '',
    supplierName: '',
    warehouseId: '',
    expectedAt: '',
    discountAmount: 0,
    taxRate: 0,
    note: '',
  })
  const [lines, setLines] = useState<POLineDraft[]>([emptyLine()])

  const load = useCallback(async () => {
    setLoading(true)
    const qs = new URLSearchParams({ pageSize: '80' })
    if (status) qs.set('status', status)
    const res = await fetch(`/api/purchases?${qs.toString()}`)
    if (res.ok) {
      const json = await res.json()
      const list = json.data.items ?? []
      setItems(list)
      setSuppliers(json.data.suppliers ?? [])
      setSelectedPO((prev) => (prev ? list.find((x: PORow) => x.id === prev.id) ?? null : null))
    }
    setLoading(false)
  }, [status, session?.company.id])

  useEffect(() => {
    if (session) load()
  }, [session, load])

  useEffect(() => {
    if (!showCreate || !session) return
    fetch('/api/products?pageSize=100')
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json?.data?.items) setCatalog(json.data.items)
      })
  }, [showCreate, session])

  const act = useCallback(
    async (id: string, action: 'APPROVE' | 'REJECT' | 'ORDER' | 'RECEIVE', po: PORow) => {
      let payload: Record<string, unknown> = { action }
      if (action === 'REJECT') {
        const reason = window.prompt('Lý do từ chối đơn mua hàng:')
        if (!reason) return
        payload = { action, reason }
      }
      if (action === 'RECEIVE') {
        const raw = window.prompt(
          `Nhập số tiền thanh toán ngay cho ${po.poCode} (tổng ${formatMoney(po.totalAmount)}, còn lại ghi công nợ phải trả):`,
          '0'
        )
        if (raw === null) return
        payload = { action, paidAmount: Number(raw) || 0 }
      }
      const res = await fetch(`/api/purchases/${id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const json = await res.json()
      if (!res.ok) return toast(json.error || 'Thao tác thất bại.', 'error')
      toast('Đã cập nhật đơn mua hàng.', 'success')
      load()
    },
    [load, toast]
  )

  const patchLine = (idx: number, patch: Partial<POLineDraft>) => {
    setLines((prev) => prev.map((l, i) => (i === idx ? { ...l, ...patch } : l)))
  }

  const pickProduct = (idx: number, prodId: string) => {
    const p = catalog.find((c) => c.id === prodId)
    if (!p) {
      patchLine(idx, { productId: '' })
      return
    }
    patchLine(idx, {
      productId: p.id,
      sku: p.sku,
      name: p.name,
      unit: p.unit || 'Cái',
      unitCost: p.costPrice ?? p.retailPrice ?? 0,
      images: p.imageUrl ? [p.imageUrl] : [],
    })
  }

  const subtotal = lines.reduce((s, l) => s + l.qty * l.unitCost, 0)
  const taxable = Math.max(0, subtotal - (Number(form.discountAmount) || 0))
  const taxAmt = Math.round((taxable * (Number(form.taxRate) || 0)) / 100)
  const grandTotal = taxable + taxAmt

  const submitPO = async (submitNow: boolean) => {
    const sup = suppliers.find((s) => s.id === form.supplierId)
    const supplierName = (sup?.name || form.supplierName).trim()
    if (!supplierName) return toast('Vui lòng chọn hoặc nhập tên nhà cung cấp.', 'warning')
    if (lines.some((l) => !l.name.trim() || l.qty <= 0)) {
      return toast('Vui lòng điền đầy đủ tên hàng hóa và số lượng hợp lệ.', 'warning')
    }

    const res = await fetch('/api/purchases', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        supplierId: form.supplierId || null,
        supplierName,
        warehouseId: form.warehouseId || session?.warehouses[0]?.id,
        expectedAt: form.expectedAt || null,
        discountAmount: Number(form.discountAmount) || 0,
        taxRate: Number(form.taxRate) || 0,
        note: form.note,
        submitNow,
        items: lines.map((l) => ({
          productId: l.productId || null,
          sku: l.sku || undefined,
          name: l.name.trim(),
          unit: l.unit || 'Cái',
          qty: Number(l.qty) || 1,
          unitCost: Number(l.unitCost) || 0,
          taxRate: Number(form.taxRate) || 0,
          note: l.note,
          images: l.images,
        })),
      }),
    })
    const json = await res.json()
    if (!res.ok) return toast(json.error || 'Không tạo được đơn mua hàng.', 'error')
    toast(submitNow ? 'Đã gửi đơn mua hàng chờ duyệt.' : 'Đã lưu nháp đơn mua hàng.', 'success')
    setShowCreate(false)
    setForm({ supplierId: '', supplierName: '', warehouseId: '', expectedAt: '', discountAmount: 0, taxRate: 0, note: '' })
    setLines([emptyLine()])
    load()
  }

  const columns = useMemo<ColumnDef<PORow>[]>(() => [
    { accessorKey: 'poCode', header: 'Mã đơn', cell: ({ row }) => <span className="font-mono font-semibold text-blue-600 dark:text-blue-400">{row.original.poCode}</span> },
    { accessorKey: 'supplierName', header: 'Nhà cung cấp', cell: ({ row }) => <span className="font-medium text-xs">{row.original.supplierName}</span> },
    {
      id: 'items',
      header: 'Mặt hàng',
      cell: ({ row }) => {
        const list: PORow[] = row.original.items ?? []
        const first = list[0]
        const { imgs } = first ? parseItemImages(first.note, first.product) : { imgs: [] }
        return (
          <div className="flex items-center gap-2 min-w-0">
            {imgs[0] ? (
              <img src={imgs[0]} alt="" className="w-7 h-7 rounded object-cover border border-[var(--erp-border)] shrink-0" />
            ) : (
              <div className="w-7 h-7 rounded bg-[var(--erp-surface-muted)] flex items-center justify-center shrink-0 text-[var(--erp-muted)]">
                <Package className="w-3.5 h-3.5" />
              </div>
            )}
            <div className="min-w-0 text-xs">
              <div className="truncate max-w-[200px] font-medium">{first?.name ?? '—'}</div>
              {list.length > 1 && <div className="text-[10.5px] text-[var(--erp-muted)]">+{list.length - 1} mặt hàng khác</div>}
            </div>
          </div>
        )
      },
    },
    { id: 'warehouse', accessorFn: (r) => r.warehouse?.name ?? '—', header: 'Kho nhận' },
    { accessorKey: 'totalAmount', header: 'Tổng tiền', meta: { align: 'right' }, cell: ({ row }) => <span className="tabular-nums font-medium">{formatMoney(row.original.totalAmount)}</span> },
    { accessorKey: 'debtAmount', header: 'Công nợ', meta: { align: 'right' }, cell: ({ row }) => <span className="tabular-nums text-red-600 text-xs">{row.original.debtAmount > 0 ? formatMoney(row.original.debtAmount) : '—'}</span> },
    { accessorKey: 'orderedAt', header: 'Ngày đặt', cell: ({ row }) => <span className="text-xs text-[var(--erp-muted)] tabular-nums">{formatDateShort(row.original.orderedAt)}</span> },
    { accessorKey: 'status', header: 'Trạng thái', cell: ({ row }) => <StatusBadge label={viLabel(PO_STATUS_LABEL, row.original.status)} tone={STATUS_TONE[row.original.status] ?? 'neutral'} dot /> },
    {
      id: 'actions',
      header: 'Thao tác',
      enableSorting: false,
      meta: { align: 'right' },
      cell: ({ row }) => {
        const po = row.original
        return (
          <div className="inline-flex gap-1" onClick={(e) => e.stopPropagation()}>
            <button type="button" title="Xem chi tiết" onClick={() => setSelectedPO(po)} className="erp-btn erp-btn-ghost erp-btn-sm">
              <Eye className="w-3.5 h-3.5" />
            </button>
            {po.status === 'PENDING_APPROVAL' && hasPerm('purchase:approve') && (
              <>
                <button type="button" onClick={() => act(po.id, 'APPROVE', po)} className="erp-btn erp-btn-primary erp-btn-sm"><Check className="w-3 h-3" /> Duyệt</button>
                <button type="button" onClick={() => act(po.id, 'REJECT', po)} className="erp-btn erp-btn-outline erp-btn-sm text-red-600"><X className="w-3 h-3" /></button>
              </>
            )}
            {['APPROVED', 'ORDERED'].includes(po.status) && hasPerm('purchase:receive') && (
              <button type="button" onClick={() => act(po.id, 'RECEIVE', po)} className="erp-btn erp-btn-outline erp-btn-sm"><PackageCheck className="w-3 h-3" /> Nhập kho</button>
            )}
          </div>
        )
      },
    },
  ], [act, hasPerm])

  return (
    <ErpShell>
      <PageHeader
        title="Mua hàng & Nhập kho"
        subtitle="Nhấn vào đơn mua hoặc sản phẩm để xem chi tiết, chụp ảnh sản phẩm và lưu trực tiếp vào cơ sở dữ liệu"
        actions={
          hasPerm('purchase:create') && (
            <button type="button" onClick={() => setShowCreate(true)} className="erp-btn erp-btn-primary erp-btn-sm">
              <Plus className="w-3.5 h-3.5" /> Tạo đơn mua hàng
            </button>
          )
        }
      />

      <DataTable
        data={items}
        columns={columns}
        loading={loading}
        searchPlaceholder="Tìm mã đơn, nhà cung cấp, mặt hàng…"
        onRowClick={(po) => setSelectedPO(po)}
        toolbarLeft={
          <select value={status} onChange={(e) => setStatus(e.target.value)} className="erp-input py-1.5 text-xs">
            <option value="">Tất cả trạng thái</option>
            {['PENDING_APPROVAL', 'APPROVED', 'ORDERED', 'RECEIVED', 'COMPLETED', 'REJECTED'].map((st) => (
              <option key={st} value={st}>{viLabel(PO_STATUS_LABEL, st)}</option>
            ))}
          </select>
        }
      />

      {/* Full Detailed Create PO Modal */}
      {showCreate && (
        <Portal>
        <div className="fixed inset-0 z-[120] bg-slate-950/50 backdrop-blur-[1px] flex items-center justify-center p-3 sm:p-5" onClick={() => setShowCreate(false)}>
          <div role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()} className="relative z-[130] erp-card w-full max-w-3xl max-h-[92dvh] flex flex-col shadow-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[var(--erp-border)] flex items-center justify-between shrink-0">
              <div>
                <h3 className="text-sm font-semibold">Tạo đơn mua hàng</h3>
                <p className="text-[11px] text-[var(--erp-muted)]">Hỗ trợ nhiều mặt hàng, chụp ảnh trực tiếp và tự động lưu vào cơ sở dữ liệu</p>
              </div>
              <button type="button" aria-label="Đóng" onClick={() => setShowCreate(false)} className="erp-btn erp-btn-ghost p-1"><X className="w-4 h-4" /></button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
              {/* General Info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <label className="block">
                  Nhà cung cấp
                  <select value={form.supplierId} onChange={(e) => setForm({ ...form, supplierId: e.target.value })} className="erp-input w-full mt-1">
                    <option value="">Chọn NCC hoặc nhập tên mới</option>
                    {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </label>
                {!form.supplierId && (
                  <label className="block">
                    Tên nhà cung cấp *
                    <input value={form.supplierName} onChange={(e) => setForm({ ...form, supplierName: e.target.value })} placeholder="Nhập tên đơn vị cung cấp…" className="erp-input w-full mt-1" />
                  </label>
                )}
                <label className="block">
                  Kho nhận hàng
                  <select value={form.warehouseId} onChange={(e) => setForm({ ...form, warehouseId: e.target.value })} className="erp-input w-full mt-1">
                    {session?.warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
                  </select>
                </label>
                <label className="block">
                  Ngày dự kiến nhận
                  <input type="date" value={form.expectedAt} onChange={(e) => setForm({ ...form, expectedAt: e.target.value })} className="erp-input w-full mt-1" />
                </label>
                <label className="block">
                  Giảm giá đơn (₫)
                  <input type="number" min={0} value={form.discountAmount} onChange={(e) => setForm({ ...form, discountAmount: Number(e.target.value) || 0 })} className="erp-input w-full mt-1 tabular-nums" />
                </label>
                <label className="block">
                  Thuế VAT (%)
                  <input type="number" min={0} max={100} value={form.taxRate} onChange={(e) => setForm({ ...form, taxRate: Number(e.target.value) || 0 })} className="erp-input w-full mt-1 tabular-nums" />
                </label>
              </div>

              {/* Line Items */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[var(--erp-ink)]">Danh sách mặt hàng ({lines.length})</span>
                  <button type="button" onClick={() => setLines((p) => [...p, emptyLine()])} className="erp-btn erp-btn-outline erp-btn-sm">
                    <Plus className="w-3.5 h-3.5" /> Thêm mặt hàng
                  </button>
                </div>

                {lines.map((line, idx) => (
                  <div key={idx} className="erp-panel p-3.5 space-y-2.5 bg-[var(--erp-surface-subtle)]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-blue-600 dark:text-blue-400">Mặt hàng {idx + 1}</span>
                      <div className="flex items-center gap-2">
                        {line.productId && (
                          <button type="button" onClick={() => setDetailProductId(line.productId)} className="text-[11px] text-blue-600 hover:underline flex items-center gap-1">
                            <Eye className="w-3 h-3" /> Xem chi tiết SP
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={lines.length === 1}
                          onClick={() => setLines((p) => p.filter((_, i) => i !== idx))}
                          className="erp-btn erp-btn-ghost erp-btn-sm text-red-600 px-1.5"
                          title="Xóa mặt hàng"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <label className="block">
                        Chọn sản phẩm có sẵn trong kho
                        <select value={line.productId} onChange={(e) => pickProduct(idx, e.target.value)} className="erp-input w-full mt-1">
                          <option value="">— Nhập hàng mới —</option>
                          {catalog.map((p) => (
                            <option key={p.id} value={p.id}>{p.sku} · {p.name}</option>
                          ))}
                        </select>
                      </label>
                      <label className="block">
                        Mã hàng (SKU)
                        <input value={line.sku} onChange={(e) => patchLine(idx, { sku: e.target.value })} placeholder="Tự chọn hoặc nhập mã" className="erp-input w-full mt-1 font-mono" />
                      </label>
                      <label className="block sm:col-span-2">
                        Tên hàng hóa *
                        <input value={line.name} onChange={(e) => patchLine(idx, { name: e.target.value })} placeholder="Nhập tên sản phẩm / linh kiện…" className="erp-input w-full mt-1" />
                      </label>
                    </div>

                    <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                      <label className="block">
                        Đơn vị
                        <input value={line.unit} onChange={(e) => patchLine(idx, { unit: e.target.value })} className="erp-input w-full mt-1" />
                      </label>
                      <label className="block">
                        Số lượng *
                        <input type="number" min={1} value={line.qty} onChange={(e) => patchLine(idx, { qty: Math.max(1, Number(e.target.value) || 1) })} className="erp-input w-full mt-1 tabular-nums" />
                      </label>
                      <label className="block col-span-1 sm:col-span-2">
                        Đơn giá nhập (₫) *
                        <input type="number" min={0} value={line.unitCost} onChange={(e) => patchLine(idx, { unitCost: Math.max(0, Number(e.target.value) || 0) })} className="erp-input w-full mt-1 tabular-nums" />
                      </label>
                    </div>

                    <label className="block">
                      Quy cách / Bảo hành / Ghi chú dòng hàng
                      <input value={line.note} onChange={(e) => patchLine(idx, { note: e.target.value })} placeholder="Model, màu sắc, thời hạn bảo hành…" className="erp-input w-full mt-1" />
                    </label>

                    <div className="pt-1 border-t border-[var(--erp-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="space-y-1">
                        <div className="text-[11px] font-medium text-[var(--erp-muted)]">Ảnh sản phẩm (lưu vào CSDL)</div>
                        <ProductPhotoPicker
                          images={line.images}
                          onChange={(imgs) => patchLine(idx, { images: imgs })}
                          entityType="PURCHASE_ITEM"
                          entityId={line.productId || `po-line-${idx}`}
                          compact
                        />
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-[10.5px] text-[var(--erp-muted)]">Thành tiền dòng</div>
                        <div className="text-sm font-semibold tabular-nums text-blue-600 dark:text-blue-400">
                          {formatMoney(line.qty * line.unitCost)}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <label className="block">
                Ghi chú chung cho đơn mua hàng
                <textarea rows={2} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="Yêu cầu giao hàng, chứng từ hóa đơn, thời gian nhận hàng…" className="erp-input w-full mt-1" />
              </label>
            </div>

            <div className="px-5 py-3.5 border-t border-[var(--erp-border)] bg-[var(--erp-surface-subtle)] flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="text-xs space-y-0.5">
                <div className="text-[var(--erp-muted)] tabular-nums">
                  Tạm tính: {formatMoney(subtotal)} · Giảm: −{formatMoney(form.discountAmount)} · VAT: +{formatMoney(taxAmt)}
                </div>
                <div className="text-sm font-semibold tabular-nums">
                  Tổng cộng: <span className="text-blue-600 dark:text-blue-400">{formatMoney(grandTotal)}</span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => setShowCreate(false)} className="erp-btn erp-btn-outline erp-btn-sm">Hủy</button>
                <button type="button" onClick={() => submitPO(false)} className="erp-btn erp-btn-outline erp-btn-sm">Lưu nháp</button>
                <button type="button" onClick={() => submitPO(true)} className="erp-btn erp-btn-primary erp-btn-sm">Gửi duyệt</button>
              </div>
            </div>
          </div>
        </div>
        </Portal>
      )}

      {/* PO Detail Drawer */}
      {selectedPO && (
        <Portal>
        <div className="fixed inset-0 z-[100] bg-slate-950/45 backdrop-blur-[1px] flex justify-end" onClick={() => setSelectedPO(null)}>
          <div role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()} className="relative z-[110] w-full max-w-xl h-dvh max-h-dvh min-w-0 min-h-0 bg-[var(--erp-surface)] border-l border-[var(--erp-border)] shadow-2xl flex flex-col">
            <div className="px-5 py-4 border-b border-[var(--erp-border)] flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono font-semibold text-blue-600 dark:text-blue-400">{selectedPO.poCode}</span>
                  <StatusBadge label={viLabel(PO_STATUS_LABEL, selectedPO.status)} tone={STATUS_TONE[selectedPO.status] ?? 'neutral'} dot />
                </div>
                <h3 className="text-base font-semibold mt-1">{selectedPO.supplierName}</h3>
                <div className="text-xs text-[var(--erp-muted)]">
                  Kho nhận: {selectedPO.warehouse?.name} · Ngày đặt: {formatDateShort(selectedPO.orderedAt)}
                  {selectedPO.expectedAt ? ` · Dự kiến nhận: ${formatDateShort(selectedPO.expectedAt)}` : ''}
                </div>
              </div>
              <button type="button" aria-label="Đóng" onClick={() => setSelectedPO(null)} className="erp-btn erp-btn-ghost p-1"><X className="w-4 h-4" /></button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
              <div className="text-xs font-semibold">Danh sách mặt hàng ({selectedPO.items?.length ?? 0})</div>
              <div className="space-y-2.5">
                {(selectedPO.items ?? []).map((it: PORow) => {
                  const { text, imgs } = parseItemImages(it.note, it.product)
                  const clickable = Boolean(it.productId)
                  return (
                    <div
                      key={it.id}
                      onClick={() => clickable && setDetailProductId(it.productId)}
                      className={`erp-panel p-3 flex items-start gap-3 ${clickable ? 'cursor-pointer hover:border-blue-400 transition-colors' : ''}`}
                    >
                      {imgs[0] ? (
                        <img src={imgs[0]} alt={it.name} className="w-14 h-14 rounded-md object-cover border border-[var(--erp-border)] shrink-0" />
                      ) : (
                        <div className="w-14 h-14 rounded-md bg-[var(--erp-surface-muted)] flex items-center justify-center shrink-0 text-[var(--erp-muted)]">
                          <Package className="w-5 h-5" />
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <div className="font-medium text-[var(--erp-ink)] flex items-center gap-1.5">
                          <span className="truncate">{it.name}</span>
                          {clickable && <Eye className="w-3.5 h-3.5 text-blue-600 shrink-0" />}
                        </div>
                        <div className="text-[11px] font-mono text-[var(--erp-muted)] mt-0.5">
                          {it.sku || 'Hàng mới'} · SL đặt: {it.qtyOrdered} {it.unit} · Đã nhập: {it.qtyReceived}
                        </div>
                        {text && <div className="text-[11px] text-[var(--erp-muted)] mt-0.5">{text}</div>}
                        {imgs.length > 1 && (
                          <div className="flex gap-1 mt-1.5">
                            {imgs.slice(1).map((src, i) => (
                              <img key={i} src={src} alt="" className="w-9 h-9 rounded object-cover border border-[var(--erp-border)]" />
                            ))}
                          </div>
                        )}
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-[11px] text-[var(--erp-muted)] tabular-nums">{formatMoney(it.unitCost)}</div>
                        <div className="font-semibold tabular-nums mt-0.5">{formatMoney(it.lineTotal)}</div>
                      </div>
                    </div>
                  )
                })}
              </div>

              <div className="erp-panel p-3.5 space-y-1.5">
                <div className="flex justify-between"><span className="text-[var(--erp-muted)]">Tạm tính</span><span className="tabular-nums">{formatMoney(selectedPO.subtotal)}</span></div>
                <div className="flex justify-between"><span className="text-[var(--erp-muted)]">Giảm giá / Thuế</span><span className="tabular-nums">−{formatMoney(selectedPO.discountAmount)} / +{formatMoney(selectedPO.taxAmount)}</span></div>
                <div className="flex justify-between text-sm font-semibold pt-1.5 border-t border-[var(--erp-border)]"><span>Tổng cộng</span><span className="text-blue-600 tabular-nums">{formatMoney(selectedPO.totalAmount)}</span></div>
                <div className="flex justify-between"><span className="text-[var(--erp-muted)]">Đã thanh toán / Công nợ</span><span className="tabular-nums text-emerald-600">{formatMoney(selectedPO.paidAmount)} / <span className="text-red-600">{formatMoney(selectedPO.debtAmount)}</span></span></div>
              </div>

              {selectedPO.note && (
                <div className="p-3 rounded-lg bg-[var(--erp-surface-subtle)] border border-[var(--erp-border)]">
                  <div className="font-medium mb-0.5">Ghi chú</div>
                  <div className="text-[var(--erp-muted)]">{selectedPO.note}</div>
                </div>
              )}
            </div>
          </div>
        </div>
        </Portal>
      )}

      {/* Clickable Product Detail Drawer */}
      <ProductDetailDrawer
        productId={detailProductId}
        onClose={() => setDetailProductId(null)}
        onUpdated={load}
      />
    </ErpShell>
  )
}
