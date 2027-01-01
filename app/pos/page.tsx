'use client'

import React, { useEffect, useState, useRef, useCallback } from 'react'
import {
  Search,
  Plus,
  Minus,
  Trash2,
  ShoppingCart,
  Printer,
  CheckCircle2,
  Barcode,
  CreditCard,
  Banknote,
  QrCode,
} from 'lucide-react'
import { InvoiceComposer } from '@/components/erp/InvoiceComposer'
import { DirectIntake } from '@/components/erp/DirectIntake'
import { RepairIntake } from '@/components/erp/RepairIntake'
import { ErpShell } from '@/components/erp/ErpShell'
import { PageHeader, formatMoney, StatusBadge, EmptyState } from '@/components/erp/ui'
import { useErp } from '@/components/erp/ErpProvider'

interface CatalogProduct {
  id: string
  sku: string
  barcode: string | null
  name: string
  productType: string
  retailPrice: number
  availableStock: number
  trackSerial: boolean
  isService: boolean
  unit: string
  category?: { id: string; name: string } | null
}

interface CartLine {
  product: CatalogProduct
  qty: number
  serialNumbers: string[]
}

export default function PosPage() {
  const { session, toast, hasPerm } = useErp()
  const [mode, setMode] = useState<'repair' | 'direct' | 'invoice' | 'sale'>('invoice')
  const [products, setProducts] = useState<CatalogProduct[]>([])
  const [categories, setCategories] = useState<Array<{ id: string; name: string }>>([])
  const [categoryId, setCategoryId] = useState('')
  const [q, setQ] = useState('')
  const [cart, setCart] = useState<CartLine[]>([])
  const [customerName, setCustomerName] = useState('Khách lẻ')
  const [customerPhone, setCustomerPhone] = useState('')
  const [discount, setDiscount] = useState(0)
  const [taxRate, setTaxRate] = useState(0)
  const [method, setMethod] = useState<'CASH' | 'BANK_TRANSFER' | 'QR' | 'CARD'>('CASH')
  const [cashReceived, setCashReceived] = useState<string>('')
  const [qrConfirmed, setQrConfirmed] = useState(false)
  const [printFormat, setPrintFormat] = useState<'A4' | 'K80' | 'K58'>('K80')
  const [busy, setBusy] = useState(false)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [receipt, setReceipt] = useState<any | null>(null)
  const searchRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!session || mode !== 'sale') return
    const controller = new AbortController()
    const load = async () => {
      try {
      const qs = new URLSearchParams({ pageSize: '80' })
      if (q) qs.set('q', q)
      if (categoryId) qs.set('categoryId', categoryId)
      const res = await fetch(`/api/products?${qs.toString()}`, { signal: controller.signal })
      if (res.ok) {
        const json = await res.json()
        setProducts(json.data.items ?? [])
        setCategories(json.data.categories ?? [])
      }
      } catch { if (!controller.signal.aborted) toast('Không tải được danh mục sản phẩm.', 'error') }
    }
    const timer = setTimeout(load, 160)
    return () => { clearTimeout(timer); controller.abort() }
  }, [q, categoryId, session?.company.id, session?.activeBranchId, mode, toast])

  const addToCart = (p: CatalogProduct) => {
    setCart((prev) => {
      const idx = prev.findIndex((x) => x.product.id === p.id)
      if (idx >= 0) {
        const next = [...prev]
        next[idx] = { ...next[idx], qty: next[idx].qty + 1 }
        return next
      }
      return [...prev, { product: p, qty: 1, serialNumbers: [] }]
    })
  }

  const subtotal = cart.reduce((s, c) => s + c.product.retailPrice * c.qty, 0)
  const taxable = Math.max(0, subtotal - discount)
  const tax = Math.round((taxable * taxRate) / 100)
  const total = taxable + tax
  const receivedNum = cashReceived === '' ? total : Math.max(0, Number(cashReceived) || 0)
  const paymentToApply = Math.min(total, receivedNum)
  const changeDue = Math.max(0, receivedNum - total)
  const debt = Math.max(0, total - paymentToApply)

  const checkout = useCallback(async () => {
    if (mode !== 'sale' || cart.length === 0 || busy) return
    setBusy(true)
    try {
      const res = await fetch('/api/sales', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          channel: 'POS',
          customerName: customerName.trim() || 'Khách lẻ',
          customerPhone: customerPhone.trim() || null,
          discountAmount: discount,
          taxRate,
          printFormat,
          idempotencyKey: `pos-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          items: cart.map((c) => ({
            productId: c.product.id,
            name: c.product.name,
            qty: c.qty,
            serialNumbers: c.serialNumbers.filter(Boolean),
          })),
          payments:
            paymentToApply > 0
              ? [{ method, amount: paymentToApply, confirmed: method === 'QR' ? qrConfirmed : true }]
              : [],
        }),
      })
      const json = await res.json()
      if (!res.ok) {
        toast(json.error || 'Thanh toán thất bại.', 'error')
        return
      }
      setReceipt(json.data)
      setCart([])
      setDiscount(0)
      setCashReceived('')
      setQrConfirmed(false)
      toast(`Đã lập hóa đơn ${json.data.invoice.invoiceCode}`, 'success')
    } catch {
      toast('Lỗi kết nối khi thanh toán.', 'error')
    } finally {
      setBusy(false)
    }
  }, [mode, cart, busy, customerName, customerPhone, discount, taxRate, printFormat, paymentToApply, method, qrConfirmed, toast])

  // Cashier shortcuts: F2 search, F9 checkout
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'F2') {
        e.preventDefault()
        searchRef.current?.focus()
      } else if (e.key === 'F9') {
        e.preventDefault()
        checkout()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [checkout])

  const paymentMethods = [
    { key: 'CASH' as const, label: 'Tiền mặt', icon: Banknote },
    { key: 'BANK_TRANSFER' as const, label: 'Chuyển khoản', icon: CreditCard },
    { key: 'QR' as const, label: 'QR', icon: QrCode },
    { key: 'CARD' as const, label: 'Thẻ', icon: CreditCard },
  ]

  return (
    <ErpShell>
      <PageHeader
        title="POS · Tiếp nhận & bán hàng"
        subtitle="Tiếp nhận máy sửa chữa và theo dõi công việc tại cửa hàng"
        badge={<StatusBadge label={session?.company.name ?? 'POS'} tone="blue" dot />}
      />

      <div className="flex flex-wrap gap-2 mb-4" role="group" aria-label="Loại phiếu POS">
        <button type="button" aria-pressed={mode === 'invoice'} onClick={() => setMode('invoice')} className={`erp-btn ${mode === 'invoice' ? 'erp-btn-primary' : 'erp-btn-outline'}`}>Hóa đơn</button>
        <button type="button" aria-pressed={mode === 'repair'} onClick={() => setMode('repair')} className={`erp-btn ${mode === 'repair' ? 'erp-btn-primary' : 'erp-btn-outline'}`}>Phiếu sửa chữa</button>
        <button type="button" aria-pressed={mode === 'direct'} onClick={() => setMode('direct')} className={`erp-btn ${mode === 'direct' ? 'erp-btn-primary' : 'erp-btn-outline'}`}>Tự nhập hàng DIRECT</button>
        <button type="button" aria-pressed={mode === 'sale'} onClick={() => setMode('sale')} className={`erp-btn ${mode === 'sale' ? 'erp-btn-primary' : 'erp-btn-outline'}`}>Bán hàng danh mục</button>
      </div>
      <div hidden={mode !== 'invoice'} data-invoice-active={mode === 'invoice'}>{hasPerm('sales:create') && <InvoiceComposer key={`${session?.company.id}-${session?.activeBranchId}-${session?.user.id}`} />}</div>
      <div hidden={mode !== 'repair'}>{hasPerm('repair:create') ? <RepairIntake key={`${session?.company.id}-${session?.activeBranchId}`} /> : <p>Bạn chưa có quyền tiếp nhận sửa chữa.</p>}</div>
      <div hidden={mode !== 'direct'}>{hasPerm(['purchase:create', 'repair:edit', 'sales:create']) ? <DirectIntake key={`${session?.company.id}-${session?.activeBranchId}`} /> : <p>Bạn chưa có quyền tạo yêu cầu DIRECT.</p>}</div>
      <div hidden={mode !== 'sale'}>
      {receipt && (
        <div className="erp-card p-4 mb-4 border-emerald-300 bg-[var(--erp-success-soft)]">
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>
                Hoàn tất đơn <strong className="font-mono">{receipt.order.orderCode}</strong> · Hóa đơn{' '}
                <strong className="font-mono">{receipt.invoice.invoiceCode}</strong> · Tổng{' '}
                <strong className="tabular-nums">{formatMoney(Number(receipt.order.totalAmount))}</strong>
              </span>
            </div>
            <div className="flex gap-2 no-print">
              <button type="button" onClick={() => window.print()} className="erp-btn erp-btn-outline erp-btn-sm">
                <Printer className="w-3.5 h-3.5" /> In ({printFormat})
              </button>
              <button type="button" onClick={() => setReceipt(null)} className="erp-btn erp-btn-primary erp-btn-sm">
                Đơn mới
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left: Catalog */}
        <div className="lg:col-span-7 xl:col-span-8 space-y-3">
          <div className="erp-card p-2.5 flex items-center gap-2">
            <Search className="w-4 h-4 text-[var(--erp-muted)] shrink-0" />
            <input
              ref={searchRef}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Quét mã vạch hoặc tìm tên, SKU sản phẩm… (F2)"
              className="flex-1 bg-transparent outline-none text-sm"
            />
            <Barcode className="w-4 h-4 text-[var(--erp-muted)] shrink-0" />
          </div>

          {/* Category pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setCategoryId('')}
              className={`px-2.5 py-1 rounded-full text-xs font-medium whitespace-nowrap border transition-colors ${
                categoryId === ''
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-[var(--erp-surface)] border-[var(--erp-border)] text-[var(--erp-muted)] hover:text-[var(--erp-ink)]'
              }`}
            >
              Tất cả
            </button>
            {categories.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategoryId(c.id)}
                className={`px-2.5 py-1 rounded-full text-xs font-medium whitespace-nowrap border transition-colors ${
                  categoryId === c.id
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-[var(--erp-surface)] border-[var(--erp-border)] text-[var(--erp-muted)] hover:text-[var(--erp-ink)]'
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>

          {products.length === 0 ? (
            <div className="erp-card"><EmptyState title="Không tìm thấy sản phẩm" /></div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5 max-h-[66vh] overflow-y-auto pr-1">
              {products.map((p) => {
                const inCart = cart.find((c) => c.product.id === p.id)?.qty ?? 0
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => addToCart(p)}
                    className={`erp-card p-3 text-left transition-all flex flex-col justify-between gap-2.5 active:scale-[0.99] ${
                      inCart > 0
                        ? 'border-blue-500 ring-1 ring-blue-500/20'
                        : 'hover:border-[var(--erp-border-strong)]'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="text-[10.5px] font-mono text-[var(--erp-muted)]">{p.sku}</span>
                        <div className="flex items-center gap-1">
                          {p.trackSerial && <StatusBadge label="Serial" tone="purple" />}
                          {inCart > 0 && <StatusBadge label={`×${inCart}`} tone="blue" />}
                        </div>
                      </div>
                      <div className="text-[12.5px] font-medium mt-1.5 line-clamp-2 leading-snug text-[var(--erp-ink)]">
                        {p.name}
                      </div>
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-[var(--erp-border)]">
                      <span className="text-[13px] font-semibold text-blue-600 dark:text-blue-400 tabular-nums">
                        {formatMoney(p.retailPrice)}
                      </span>
                      <span className={`text-[11px] tabular-nums ${
                        p.isService
                          ? 'text-[var(--erp-muted)]'
                          : p.availableStock <= 0
                            ? 'text-red-600 font-medium'
                            : 'text-[var(--erp-muted)]'
                      }`}>
                        {p.isService ? 'Dịch vụ' : `Tồn: ${p.availableStock}`}
                      </span>
                    </div>
                  </button>
                )
              })}
            </div>
          )}
        </div>

        {/* Right: Cashier Cart */}
        <div className="lg:col-span-5 xl:col-span-4 erp-card p-4 space-y-3.5 sticky top-16">
          <div className="flex items-center justify-between pb-2.5 border-b border-[var(--erp-border)]">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <ShoppingCart className="w-4 h-4 text-blue-600" />
              Giỏ hàng
              <span className="text-xs font-normal text-[var(--erp-muted)]">({cart.reduce((s, c) => s + c.qty, 0)} SP)</span>
            </div>
            {cart.length > 0 && (
              <button type="button" onClick={() => setCart([])} className="text-xs text-red-600 hover:underline">
                Xóa hết
              </button>
            )}
          </div>

          <div className="max-h-56 overflow-y-auto divide-y divide-[var(--erp-border)]">
            {cart.length === 0 ? (
              <div className="py-8 text-center text-xs text-[var(--erp-muted)]">
                Chạm vào sản phẩm bên trái để thêm vào hóa đơn.
              </div>
            ) : cart.map((line, idx) => (
              <div key={line.product.id} className="py-2.5 space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-medium truncate">{line.product.name}</div>
                    <div className="text-[11px] text-[var(--erp-muted)] tabular-nums">
                      {formatMoney(line.product.retailPrice)} · <span className="font-semibold text-[var(--erp-ink)]">{formatMoney(line.product.retailPrice * line.qty)}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button type="button" aria-label="Giảm số lượng" onClick={() => setCart((p) => p.map((x, i) => i === idx ? { ...x, qty: Math.max(1, x.qty - 1) } : x))} className="w-7 h-7 flex items-center justify-center border border-[var(--erp-border)] rounded hover:bg-[var(--erp-surface-hover)]"><Minus className="w-3 h-3" /></button>
                    <span className="w-6 text-center text-xs font-semibold tabular-nums">{line.qty}</span>
                    <button type="button" aria-label="Tăng số lượng" onClick={() => setCart((p) => p.map((x, i) => i === idx ? { ...x, qty: x.qty + 1 } : x))} className="w-7 h-7 flex items-center justify-center border border-[var(--erp-border)] rounded hover:bg-[var(--erp-surface-hover)]"><Plus className="w-3 h-3" /></button>
                    <button type="button" aria-label="Xóa sản phẩm" onClick={() => setCart((p) => p.filter((_, i) => i !== idx))} className="w-7 h-7 flex items-center justify-center text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 rounded"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                </div>
                {line.product.trackSerial && (
                  <input
                    value={line.serialNumbers.join(',')}
                    onChange={(e) => setCart((p) => p.map((x, i) => i === idx ? { ...x, serialNumbers: e.target.value.split(',').map((s) => s.trim()) } : x))}
                    placeholder={`Nhập ${line.qty} serial (cách nhau dấu phẩy)…`}
                    className="erp-input w-full py-1 text-[11px] font-mono"
                  />
                )}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2 pt-2.5 border-t border-[var(--erp-border)]">
            <input value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="Tên khách hàng" className="erp-input text-xs" />
            <input value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} placeholder="SĐT khách hàng" className="erp-input text-xs" />
            <label className="text-[11px] text-[var(--erp-muted)]">
              Giảm giá (₫)
              <input type="number" min={0} value={discount} onChange={(e) => setDiscount(Number(e.target.value) || 0)} className="erp-input w-full mt-0.5 text-xs tabular-nums" />
            </label>
            <label className="text-[11px] text-[var(--erp-muted)]">
              Thuế VAT (%)
              <input type="number" min={0} max={100} value={taxRate} onChange={(e) => setTaxRate(Number(e.target.value) || 0)} className="erp-input w-full mt-0.5 text-xs tabular-nums" />
            </label>
          </div>

          <div className="space-y-1 text-xs pt-2 border-t border-[var(--erp-border)]">
            <div className="flex justify-between text-[var(--erp-muted)]"><span>Tạm tính</span><span className="tabular-nums">{formatMoney(subtotal)}</span></div>
            {(discount > 0 || tax > 0) && (
              <div className="flex justify-between text-[var(--erp-muted)]"><span>Giảm / VAT</span><span className="tabular-nums">−{formatMoney(discount)} / +{formatMoney(tax)}</span></div>
            )}
            <div className="flex justify-between text-base font-semibold pt-1.5">
              <span>Khách cần trả</span>
              <span className="text-blue-600 dark:text-blue-400 tabular-nums">{formatMoney(total)}</span>
            </div>
          </div>

          {/* Payment method selector */}
          <div className="grid grid-cols-4 gap-1.5">
            {paymentMethods.map((pm) => {
              const Icon = pm.icon
              const active = method === pm.key
              return (
                <button
                  key={pm.key}
                  type="button"
                  onClick={() => setMethod(pm.key)}
                  className={`flex flex-col items-center gap-1 py-2 px-1 rounded-md border text-[10.5px] font-medium transition-colors ${
                    active
                      ? 'bg-[var(--erp-primary-soft)] border-blue-500 text-blue-700 dark:text-blue-300'
                      : 'border-[var(--erp-border)] text-[var(--erp-muted)] hover:bg-[var(--erp-surface-hover)]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{pm.label}</span>
                </button>
              )
            })}
          </div>

          <div className="grid grid-cols-2 gap-2 items-end">
            <label className="text-[11px] text-[var(--erp-muted)]">
              Tiền khách đưa (₫)
              <input
                type="number"
                min={0}
                value={cashReceived}
                onChange={(e) => setCashReceived(e.target.value)}
                placeholder={String(total)}
                className="erp-input w-full mt-0.5 text-xs tabular-nums"
              />
            </label>
            <label className="text-[11px] text-[var(--erp-muted)]">
              Khổ in hóa đơn
              <select value={printFormat} onChange={(e) => setPrintFormat(e.target.value as typeof printFormat)} className="erp-input w-full mt-0.5 text-xs">
                <option value="K80">Khổ nhiệt 80mm</option>
                <option value="K58">Khổ nhiệt 58mm</option>
                <option value="A4">Khổ A4</option>
              </select>
            </label>
          </div>

          {method === 'QR' && (
            <label className="flex items-start gap-2 text-[11px] text-amber-800 dark:text-amber-300 bg-[var(--erp-warning-soft)] border border-[var(--erp-warning-border)] p-2 rounded-md">
              <input type="checkbox" checked={qrConfirmed} onChange={(e) => setQrConfirmed(e.target.checked)} className="mt-0.5" />
              <span>Đã xác nhận tiền vào tài khoản (QR chưa kết nối tự động ngân hàng).</span>
            </label>
          )}

          <div className="flex items-center justify-between text-xs px-2.5 py-2 rounded-md bg-[var(--erp-surface-subtle)] border border-[var(--erp-border)]">
            {changeDue > 0 ? (
              <span className="text-emerald-600 dark:text-emerald-400 font-medium">Tiền thừa: <strong className="tabular-nums">{formatMoney(changeDue)}</strong></span>
            ) : (
              <span className="text-[var(--erp-muted)]">Còn nợ: <strong className={`tabular-nums ${debt > 0 ? 'text-red-600' : ''}`}>{formatMoney(debt)}</strong></span>
            )}
            <span className="erp-kbd">F9</span>
          </div>

          <button type="button" disabled={busy || cart.length === 0} onClick={checkout} className="erp-btn erp-btn-primary w-full py-2.5 text-sm">
            {busy ? 'Đang xử lý…' : `Thanh toán · ${formatMoney(total)}`}
          </button>
        </div>
      </div>
      </div>
    </ErpShell>
  )
}
