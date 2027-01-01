'use client'

import React, { useEffect, useState } from 'react'
import { X, Package, Save, Barcode, Warehouse, ShieldCheck } from 'lucide-react'
import { useErp } from './ErpProvider'
import { LoadingState, StatusBadge, formatMoney, formatDateShort } from './ui'
import { ProductPhotoPicker } from './ProductPhotoPicker'
import { Portal, useBodyScrollLock, useEscapeKey } from './Portal'
import { SERIAL_STATUS_LABEL, viLabel } from '@/lib/vi-labels'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type ProductDetail = Record<string, any>

export function ProductDetailDrawer({
  productId,
  onClose,
  onUpdated,
}: {
  productId: string | null
  onClose: () => void
  onUpdated?: () => void
}) {
  const { hasPerm, toast } = useErp()
  const [product, setProduct] = useState<ProductDetail | null>(null)
  const [loading, setLoading] = useState(false)
  const [images, setImages] = useState<string[]>([])
  const [activeImg, setActiveImg] = useState(0)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!productId) {
      setProduct(null)
      return
    }
    let cancelled = false
    setLoading(true)
    fetch(`/api/products/${productId}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (cancelled) return
        const p = json?.data ?? null
        setProduct(p)
        const list: string[] = Array.isArray(p?.images) ? p.images : p?.imageUrl ? [p.imageUrl] : []
        setImages(list)
        setActiveImg(0)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [productId])

  useBodyScrollLock(Boolean(productId))
  useEscapeKey(Boolean(productId), onClose)

  if (!productId) return null

  const canManage = hasPerm('products:manage')
  const canSeeCost = hasPerm('cost:view')

  const savePhotos = async (next: string[]) => {
    setImages(next)
    setActiveImg(0)
    if (!product || !canManage) return
    setSaving(true)
    try {
      const res = await fetch(`/api/products/${product.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ images: next, imageUrl: next[0] ?? null }),
      })
      if (!res.ok) {
        const json = await res.json().catch(() => ({}))
        toast(json.error || 'Không lưu được ảnh sản phẩm.', 'error')
        return
      }
      toast('Đã cập nhật ảnh sản phẩm vào cơ sở dữ liệu.', 'success')
      onUpdated?.()
    } finally {
      setSaving(false)
    }
  }

  return (
    <Portal>
    <div
      className="fixed inset-0 z-[120] bg-slate-950/50 backdrop-blur-[1px] flex justify-end"
      style={{ position: 'fixed', inset: 0, zIndex: 120, display: 'flex', justifyContent: 'flex-end', backgroundColor: 'rgba(15, 23, 42, 0.45)' }}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Chi tiết sản phẩm"
        onClick={(e) => e.stopPropagation()}
        style={{ zIndex: 130, width: 'min(100vw, 576px)', maxWidth: '576px', height: '100dvh', maxHeight: '100dvh' }}
        className="relative z-[130] w-full max-w-xl h-dvh max-h-dvh min-w-0 min-h-0 bg-[var(--erp-surface)] border-l border-[var(--erp-border)] shadow-2xl flex flex-col"
      >
        <div className="px-5 py-4 border-b border-[var(--erp-border)] flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-[var(--erp-muted)]">
              <Package className="w-3.5 h-3.5 text-blue-600" />
              <span className="font-mono font-semibold text-blue-600 dark:text-blue-400">
                {product?.sku ?? '…'}
              </span>
              {product?.trackSerial && <StatusBadge label="Theo dõi số sê-ri" tone="purple" />}
            </div>
            <h3 className="text-base font-semibold mt-1 truncate">
              {product?.name ?? 'Chi tiết sản phẩm'}
            </h3>
          </div>
          <button type="button" aria-label="Đóng" onClick={onClose} className="erp-btn erp-btn-ghost p-1">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {loading ? (
            <LoadingState rows={5} />
          ) : !product ? (
            <div className="text-xs text-[var(--erp-muted)] py-8 text-center">
              Không tìm thấy thông tin sản phẩm.
            </div>
          ) : (
            <>
              {/* Gallery */}
              <div className="space-y-3">
                <div className="w-full h-56 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-subtle)] flex items-center justify-center overflow-hidden">
                  {images[activeImg] ? (
                    <img
                      src={images[activeImg]}
                      alt={product.name}
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <div className="text-center text-[var(--erp-muted)] text-xs space-y-1">
                      <Package className="w-8 h-8 mx-auto opacity-35" />
                      <div>Chưa có ảnh sản phẩm</div>
                    </div>
                  )}
                </div>

                {images.length > 1 && (
                  <div className="flex gap-1.5 overflow-x-auto pb-1">
                    {images.map((src, i) => (
                      <button
                        key={src + i}
                        type="button"
                        onClick={() => setActiveImg(i)}
                        className={`w-14 h-14 shrink-0 rounded-md overflow-hidden border ${
                          activeImg === i ? 'border-blue-500 ring-1 ring-blue-500/30' : 'border-[var(--erp-border)]'
                        }`}
                      >
                        <img src={src} alt={`Ảnh ${i + 1}`} className="w-full h-full object-cover" />
                      </button>
                    ))}
                  </div>
                )}

                {canManage && (
                  <div className="pt-1 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-medium text-[var(--erp-muted)]">
                      <span>Chụp hoặc thêm ảnh sản phẩm</span>
                      {saving && (
                        <span className="inline-flex items-center gap-1 text-blue-600">
                          <Save className="w-3 h-3" /> Đang lưu…
                        </span>
                      )}
                    </div>
                    <ProductPhotoPicker
                      images={images}
                      onChange={savePhotos}
                      entityType="PRODUCT"
                      entityId={product.id}
                      compact
                    />
                  </div>
                )}
              </div>

              {/* Pricing */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                <div className="erp-panel p-3">
                  <div className="text-[11px] text-[var(--erp-muted)]">Giá bán lẻ</div>
                  <div className="text-sm font-semibold text-blue-600 dark:text-blue-400 tabular-nums mt-0.5">
                    {formatMoney(Number(product.retailPrice))}
                  </div>
                </div>
                <div className="erp-panel p-3">
                  <div className="text-[11px] text-[var(--erp-muted)]">Giá bán sỉ</div>
                  <div className="text-sm font-semibold tabular-nums mt-0.5">
                    {formatMoney(Number(product.wholesalePrice))}
                  </div>
                </div>
                {canSeeCost && (
                  <div className="erp-panel p-3">
                    <div className="text-[11px] text-[var(--erp-muted)]">Giá vốn</div>
                    <div className="text-sm font-semibold tabular-nums mt-0.5">
                      {formatMoney(product.costPrice)}
                    </div>
                  </div>
                )}
              </div>

              {/* Metadata */}
              <div className="erp-panel p-3.5 text-xs space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <div><span className="text-[var(--erp-muted)]">Danh mục:</span> <strong>{product.category?.name ?? '—'}</strong></div>
                  <div><span className="text-[var(--erp-muted)]">Thương hiệu:</span> <strong>{product.brand?.name ?? '—'}</strong></div>
                  <div><span className="text-[var(--erp-muted)]">Mã vạch:</span> <strong className="font-mono">{product.barcode ?? '—'}</strong></div>
                  <div><span className="text-[var(--erp-muted)]">Đơn vị tính:</span> <strong>{product.unit ?? 'Cái'}</strong></div>
                  <div className="flex items-center gap-1"><ShieldCheck className="w-3.5 h-3.5 text-emerald-600" /> <span>Bảo hành: <strong>{product.warrantyMonths} tháng</strong></span></div>
                  <div><span className="text-[var(--erp-muted)]">Định mức tồn:</span> <strong>{product.minStock} – {product.maxStock}</strong></div>
                </div>
                {product.supplier?.name && (
                  <div className="pt-2 border-t border-[var(--erp-border)]">
                    <span className="text-[var(--erp-muted)]">Nhà cung cấp:</span> <strong>{product.supplier.name}</strong>
                  </div>
                )}
                {product.description && (
                  <div className="pt-2 border-t border-[var(--erp-border)] text-[var(--erp-ink-secondary)]">
                    {product.description}
                  </div>
                )}
              </div>

              {/* Stock per warehouse */}
              <div className="space-y-2">
                <div className="text-xs font-semibold flex items-center gap-1.5">
                  <Warehouse className="w-3.5 h-3.5 text-blue-600" /> Tồn kho theo chi nhánh
                </div>
                <div className="erp-panel overflow-hidden">
                  <table className="erp-table">
                    <thead>
                      <tr>
                        <th>Kho / Chi nhánh</th>
                        <th className="text-right">Thực tế</th>
                        <th className="text-right">Khả dụng</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(product.balances ?? []).length === 0 ? (
                        <tr><td colSpan={3} className="text-center text-xs text-[var(--erp-muted)] py-4">Chưa có tồn kho.</td></tr>
                      ) : (product.balances ?? []).map((b: ProductDetail) => (
                        <tr key={b.id}>
                          <td className="text-xs">
                            <div className="font-medium">{b.warehouse?.name ?? 'Kho'}</div>
                            <div className="text-[11px] text-[var(--erp-muted)]">{b.branch?.name ?? ''}</div>
                          </td>
                          <td className="text-right tabular-nums font-medium">{b.onHand}</td>
                          <td className="text-right tabular-nums text-blue-600 font-semibold">{b.onHand - b.reserved}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Serials */}
              {(product.serials ?? []).length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-semibold flex items-center gap-1.5">
                    <Barcode className="w-3.5 h-3.5 text-blue-600" /> Số sê-ri gần đây ({product.serials.length})
                  </div>
                  <div className="erp-panel divide-y divide-[var(--erp-border)] max-h-48 overflow-y-auto">
                    {product.serials.slice(0, 20).map((s: ProductDetail) => (
                      <div key={s.id} className="px-3 py-2 flex items-center justify-between text-xs">
                        <span className="font-mono font-medium">{s.serialNumber}</span>
                        <div className="flex items-center gap-2">
                          <span className="text-[10.5px] text-[var(--erp-muted)]">{formatDateShort(s.warrantyEndAt)}</span>
                          <StatusBadge label={viLabel(SERIAL_STATUS_LABEL, s.status)} tone={s.status === 'IN_STOCK' ? 'green' : 'blue'} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
    </Portal>
  )
}
