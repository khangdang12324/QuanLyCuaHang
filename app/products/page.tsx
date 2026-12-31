'use client'

import React, { useEffect, useState, useCallback } from 'react'
import { Plus, Search, X } from 'lucide-react'
import { ErpShell } from '@/components/erp/ErpShell'
import { PageHeader, LoadingState, EmptyState, StatusBadge, formatMoney } from '@/components/erp/ui'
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
  const [loading, setLoading] = useState(true)
  const [showAdd, setShowAdd] = useState(false)
  const [form, setForm] = useState({
    sku: '',
    name: '',
    productType: 'SSD',
    categoryId: '',
    brandId: '',
    costPrice: 0,
    retailPrice: 0,
    warrantyMonths: 12,
    minStock: 2,
    trackSerial: false,
    initialStock: 0,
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

  return (
    <ErpShell>
      <PageHeader
        title="Danh sách sản phẩm"
        subtitle="Quản lý SKU, bảng giá, nhóm hàng, bảo hành và cờ theo dõi serial"
        actions={
          hasPerm('products:manage') && (
            <button type="button" onClick={() => setShowAdd(true)} className="erp-btn erp-btn-primary text-xs">
              <Plus className="w-3.5 h-3.5" /> Thêm sản phẩm
            </button>
          )
        }
      />

      <div className="erp-card p-3 mb-4 flex flex-wrap gap-2 items-center">
        <div className="flex items-center gap-2 flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-[var(--erp-muted)]" />
          <input value={q} onChange={(e) => { setQ(e.target.value); setPage(1) }} placeholder="Tìm tên, SKU, barcode…" className="erp-input flex-1 text-xs" />
        </div>
        <select value={categoryId} onChange={(e) => { setCategoryId(e.target.value); setPage(1) }} className="erp-input text-xs">
          <option value="">Tất cả danh mục</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>

      <div className="erp-card overflow-hidden">
        {loading ? <LoadingState /> : items.length === 0 ? <EmptyState /> : (
          <div className="overflow-x-auto">
            <table className="erp-table">
              <thead>
                <tr>
                  <th>SKU / Sản phẩm</th>
                  <th>Danh mục / Hãng</th>
                  {hasPerm('cost:view') && <th className="text-right">Giá vốn</th>}
                  <th className="text-right">Giá bán lẻ</th>
                  <th className="text-right">Giá sỉ</th>
                  <th>Tồn kho</th>
                  <th>Bảo hành</th>
                </tr>
              </thead>
              <tbody>
                {items.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <div className="font-medium flex items-center gap-1.5">
                        <span>{p.name}</span>
                        {p.trackSerial && <StatusBadge label="Serial" tone="purple" />}
                      </div>
                      <div className="text-[11px] font-mono text-[var(--erp-muted)]">{p.sku}{p.barcode ? ` · ${p.barcode}` : ''}</div>
                    </td>
                    <td className="text-xs">
                      <div>{p.category?.name ?? '—'}</div>
                      <div className="text-[11px] text-[var(--erp-muted)]">{p.brand?.name ?? '—'}</div>
                    </td>
                    {hasPerm('cost:view') && <td className="text-right tabular-nums text-[var(--erp-muted)]">{formatMoney(p.costPrice)}</td>}
                    <td className="text-right tabular-nums font-medium">{formatMoney(p.retailPrice)}</td>
                    <td className="text-right tabular-nums text-xs">{formatMoney(p.wholesalePrice)}</td>
                    <td>
                      <StatusBadge
                        label={`${p.availableStock} khả dụng`}
                        tone={p.availableStock <= 0 ? 'red' : p.availableStock <= p.minStock ? 'amber' : 'green'}
                      />
                    </td>
                    <td className="text-xs text-[var(--erp-muted)]">{p.warrantyMonths} tháng</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="flex items-center justify-between px-4 py-2.5 border-t border-[var(--erp-border)] text-xs text-[var(--erp-muted)]">
          <span>Trang {page} / {totalPages}</span>
          <div className="flex gap-1.5">
            <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="erp-btn erp-btn-outline py-1 px-2.5 text-xs">Trước</button>
            <button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="erp-btn erp-btn-outline py-1 px-2.5 text-xs">Sau</button>
          </div>
        </div>
      </div>

      {showAdd && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={() => setShowAdd(false)}>
          <form onSubmit={submit} onClick={(e) => e.stopPropagation()} className="erp-card w-full max-w-lg p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-[var(--erp-border)] pb-2.5">
              <h3 className="text-sm font-semibold">Thêm sản phẩm mới</h3>
              <button type="button" onClick={() => setShowAdd(false)}><X className="w-4 h-4" /></button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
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
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowAdd(false)} className="erp-btn erp-btn-outline text-xs">Hủy</button>
              <button type="submit" className="erp-btn erp-btn-primary text-xs">Lưu sản phẩm</button>
            </div>
          </form>
        </div>
      )}
    </ErpShell>
  )
}
