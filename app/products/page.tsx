'use client'

import React, { useEffect, useState, useCallback, useMemo } from 'react'
import { Plus, X } from 'lucide-react'
import type { ColumnDef } from '@tanstack/react-table'
import { ErpShell } from '@/components/erp/ErpShell'
import { DataTable } from '@/components/erp/DataTable'
import { PageHeader, StatusBadge, formatMoney } from '@/components/erp/ui'
import { useErp } from '@/components/erp/ErpProvider'

interface ProductRow {
  id: string
  sku: string
  barcode: string | null
  name: string
  productType: string
  costPrice: number | null
  retailPrice: number
  wholesalePrice: number
  warrantyMonths: number
  trackSerial: boolean
  minStock: number
  totalStock: number
  availableStock: number
  category: { id: string; name: string } | null
  brand: { id: string; name: string } | null
}

export default function ProductsPage() {
  const { session, hasPerm, toast } = useErp()
  const [items, setItems] = useState<ProductRow[]>([])
  const [categories, setCategories] = useState<Array<{ id: string; name: string }>>([])
  const [brands, setBrands] = useState<Array<{ id: string; name: string }>>([])
  const [q, setQ] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [totalItems, setTotalItems] = useState(0)
  const [loading, setLoading] = useState(true)
  const [showAdd, setShowAdd] = useState(false)
  const [form, setForm] = useState({
    sku: '', name: '', productType: 'SSD', categoryId: '', brandId: '',
    costPrice: 0, retailPrice: 0, warrantyMonths: 12, minStock: 2, trackSerial: false, initialStock: 0,
  })

  const load = useCallback(async () => {
    setLoading(true)
    const qs = new URLSearchParams({ page: String(page), pageSize: '20' })
    if (q) qs.set('q', q)
    if (categoryId) qs.set('categoryId', categoryId)
    const res = await fetch(`/api/products?${qs.toString()}`)
    if (res.ok) {
      const json = await res.json()
      setItems(json.data.items ?? [])
      setCategories(json.data.categories ?? [])
      setBrands(json.data.brands ?? [])
      setTotalPages(json.data.meta.totalPages ?? 1)
      setTotalItems(json.data.meta.total ?? 0)
    }
    setLoading(false)
  }, [page, q, categoryId, session?.company.id, session?.activeBranchId])

  useEffect(() => {
    if (session) load()
  }, [session, load])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const res = await fetch('/api/products', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    })
    const json = await res.json()
    if (!res.ok) return toast(json.error || 'Không tạo được sản phẩm.', 'error')
    toast('Đã thêm sản phẩm mới.', 'success')
    setShowAdd(false)
    setForm({ sku: '', name: '', productType: 'SSD', categoryId: '', brandId: '', costPrice: 0, retailPrice: 0, warrantyMonths: 12, minStock: 2, trackSerial: false, initialStock: 0 })
    load()
  }

  const canSeeCost = hasPerm('cost:view')

  const columns = useMemo<ColumnDef<ProductRow>[]>(() => [
    {
      accessorKey: 'name',
      header: 'SKU / Sản phẩm',
      cell: ({ row }) => (
        <div>
          <div className="font-medium text-xs flex items-center gap-1.5">
            <span>{row.original.name}</span>
            {row.original.trackSerial && <StatusBadge label="Serial" tone="purple" />}
          </div>
          <div className="text-[11px] font-mono text-[var(--erp-muted)]">
            {row.original.sku}{row.original.barcode ? ` · ${row.original.barcode}` : ''}
          </div>
        </div>
      ),
    },
    {
      id: 'category',
      header: 'Danh mục / Hãng',
      cell: ({ row }) => (
        <div className="text-xs">
          <div>{row.original.category?.name ?? '—'}</div>
          <div className="text-[11px] text-[var(--erp-muted)]">{row.original.brand?.name ?? '—'}</div>
        </div>
      ),
    },
    ...(canSeeCost ? [{
      accessorKey: 'costPrice',
      header: 'Giá vốn',
      meta: { align: 'right' as const },
      cell: ({ row }: { row: { original: ProductRow } }) => <span className="tabular-nums text-[var(--erp-muted)]">{formatMoney(row.original.costPrice)}</span>,
    }] : []),
    {
      accessorKey: 'retailPrice',
      header: 'Giá bán lẻ',
      meta: { align: 'right' },
      cell: ({ row }) => <span className="tabular-nums font-semibold">{formatMoney(row.original.retailPrice)}</span>,
    },
    {
      accessorKey: 'wholesalePrice',
      header: 'Giá sỉ',
      meta: { align: 'right' },
      cell: ({ row }) => <span className="tabular-nums text-xs">{formatMoney(row.original.wholesalePrice)}</span>,
    },
    {
      accessorKey: 'availableStock',
      header: 'Tồn khả dụng',
      cell: ({ row }) => (
        <StatusBadge
          label={String(row.original.availableStock)}
          tone={row.original.availableStock <= 0 ? 'red' : row.original.availableStock <= row.original.minStock ? 'amber' : 'green'}
          dot
        />
      ),
    },
    {
      accessorKey: 'warrantyMonths',
      header: 'Bảo hành',
      cell: ({ row }) => <span className="text-xs text-[var(--erp-muted)] tabular-nums">{row.original.warrantyMonths} tháng</span>,
    },
  ], [canSeeCost])

  return (
    <ErpShell>
      <PageHeader
        title="Danh mục sản phẩm"
        subtitle="Quản lý SKU, bảng giá, nhóm hàng, bảo hành và cờ theo dõi serial"
        actions={
          hasPerm('products:manage') && (
            <button type="button" onClick={() => setShowAdd(true)} className="erp-btn erp-btn-primary erp-btn-sm">
              <Plus className="w-3.5 h-3.5" /> Thêm sản phẩm
            </button>
          )
        }
      />

      <DataTable
        data={items}
        columns={columns}
        loading={loading}
        searchValue={q}
        onSearchChange={(val) => { setQ(val); setPage(1) }}
        searchPlaceholder="Tìm tên, SKU, barcode…"
        toolbarLeft={
          <select value={categoryId} onChange={(e) => { setCategoryId(e.target.value); setPage(1) }} className="erp-input py-1.5 text-xs">
            <option value="">Tất cả danh mục</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        }
        onExport={hasPerm('reports:export') ? () => { window.location.href = '/api/reports?type=inventory&format=xlsx' } : undefined}
        serverPagination={{ page, totalPages, totalItems, onPageChange: setPage }}
      />

      {showAdd && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-[1px] flex items-center justify-center p-4" onClick={() => setShowAdd(false)}>
          <form onSubmit={submit} onClick={(e) => e.stopPropagation()} className="erp-card w-full max-w-lg p-5 space-y-3 text-xs shadow-xl">
            <div className="flex items-center justify-between border-b border-[var(--erp-border)] pb-2.5">
              <h3 className="text-sm font-semibold">Thêm sản phẩm mới</h3>
              <button type="button" onClick={() => setShowAdd(false)} className="erp-btn erp-btn-ghost p-1"><X className="w-4 h-4" /></button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label>SKU *<input required value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} className="erp-input w-full mt-1" /></label>
              <label>Loại<select value={form.productType} onChange={(e) => setForm({ ...form, productType: e.target.value })} className="erp-input w-full mt-1">{['LAPTOP','DESKTOP','CPU','MAINBOARD','RAM','VGA','SSD','HDD','PSU','CASE','COOLER','MONITOR','KEYBOARD','MOUSE','NETWORK','PRINTER','ACCESSORY','SOFTWARE','SERVICE'].map((t) => <option key={t}>{t}</option>)}</select></label>
              <label className="col-span-2">Tên sản phẩm *<input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="erp-input w-full mt-1" /></label>
              <label>Danh mục<select value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })} className="erp-input w-full mt-1"><option value="">Chọn danh mục</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
              <label>Thương hiệu<select value={form.brandId} onChange={(e) => setForm({ ...form, brandId: e.target.value })} className="erp-input w-full mt-1"><option value="">Chọn hãng</option>{brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
              <label>Giá vốn (₫)<input type="number" min={0} value={form.costPrice} onChange={(e) => setForm({ ...form, costPrice: Number(e.target.value) })} className="erp-input w-full mt-1" /></label>
              <label>Giá bán lẻ (₫)<input type="number" min={0} value={form.retailPrice} onChange={(e) => setForm({ ...form, retailPrice: Number(e.target.value) })} className="erp-input w-full mt-1" /></label>
              <label>Bảo hành (tháng)<input type="number" min={0} value={form.warrantyMonths} onChange={(e) => setForm({ ...form, warrantyMonths: Number(e.target.value) })} className="erp-input w-full mt-1" /></label>
              <label>Tồn ban đầu<input type="number" min={0} value={form.initialStock} onChange={(e) => setForm({ ...form, initialStock: Number(e.target.value) })} className="erp-input w-full mt-1" /></label>
              <label className="col-span-2 flex items-center gap-2"><input type="checkbox" checked={form.trackSerial} onChange={(e) => setForm({ ...form, trackSerial: e.target.checked })} /> Theo dõi từng số serial / IMEI</label>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--erp-border)]">
              <button type="button" onClick={() => setShowAdd(false)} className="erp-btn erp-btn-outline">Hủy</button>
              <button type="submit" className="erp-btn erp-btn-primary">Lưu sản phẩm</button>
            </div>
          </form>
        </div>
      )}
    </ErpShell>
  )
}
