'use client'

import React, { useEffect, useState } from 'react'
import { Search, Plus, Minus, Trash2, ShoppingCart, Printer, CheckCircle2, Barcode } from 'lucide-react'
import { ErpShell } from '@/components/erp/ErpShell'
import { PageHeader, formatMoney, StatusBadge } from '@/components/erp/ui'
import { useErp } from '@/components/erp/ErpProvider'

interface CatalogProduct {
  id: string
  sku: string
  barcode: string | null
  name: string
  retailPrice: number
  availableStock: number
  trackSerial: boolean
  isService: boolean
  unit: string
}

interface CartLine {
  product: CatalogProduct
  qty: number
  serialNumbers: string[]
}

export default function PosPage() {
  const { session, toast } = useErp()
  const [products, setProducts] = useState<CatalogProduct[]>([])
  const [q, setQ] = useState('')
  const [cart, setCart] = useState<CartLine[]>([])
  const [customerName, setCustomerName] = useState('Khách lẻ')
  const [customerPhone, setCustomerPhone] = useState('')
  const [discount, setDiscount] = useState(0)
  const [taxRate, setTaxRate] = useState(0)
  const [method, setMethod] = useState<'CASH' | 'BANK_TRANSFER' | 'QR' | 'CARD'>('CASH')
  const [paidAmount, setPaidAmount] = useState<string>('')
  const [qrConfirmed, setQrConfirmed] = useState(false)
  const [printFormat, setPrintFormat] = useState<'A4' | 'K80' | 'K58'>('K80')
  const [busy, setBusy] = useState(false)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [receipt, setReceipt] = useState<any | null>(null)

  useEffect(() => {
    const load = async () => {
      const res = await fetch(`/api/products?pageSize=60&q=${encodeURIComponent(q)}`)
      if (res.ok) {
        const json = await res.json()
        setProducts(json.data.items ?? [])
      }
    }
    const timer = setTimeout(load, 180)
    return () => clearTimeout(timer)
  }, [q, session?.company.id, session?.activeBranchId])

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
  const paidNum = paidAmount === '' ? total : Math.max(0, Number(paidAmount) || 0)
  const debt = Math.max(0, total - paidNum)

  const checkout = async () => {
    if (cart.length === 0) return toast('Giỏ hàng đang trống.', 'warning')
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
            paidNum > 0
              ? [{ method, amount: paidNum, confirmed: method === 'QR' ? qrConfirmed : true }]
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
      setPaidAmount('')
      toast(`Đã lập hóa đơn ${json.data.invoice.invoiceCode}`, 'success')
    } catch {
      toast('Lỗi kết nối khi thanh toán.', 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <ErpShell>
      <PageHeader
        title="Bán hàng POS"
        subtitle="Tìm kiếm nhanh, quét mã vạch, gắn serial thiết bị và xuất hóa đơn A4 / 80mm / 58mm"
      />

      {receipt && (
        <div className="erp-card p-5 mb-5 border-emerald-300 bg-emerald-50/40 dark:bg-emerald-950/20">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300 font-medium">
              <CheckCircle2 className="w-5 h-5" />
              Đã tạo đơn <strong>{receipt.order.orderCode}</strong> · Hóa đơn <strong>{receipt.invoice.invoiceCode}</strong> · Tổng <strong>{formatMoney(Number(receipt.order.totalAmount))}</strong>
            </div>
            <div className="flex gap-2 no-print">
              <button type="button" onClick={() => window.print()} className="erp-btn erp-btn-outline text-xs">
                <Printer className="w-3.5 h-3.5" /> In hóa đơn ({printFormat})
              </button>
              <button type="button" onClick={() => setReceipt(null)} className="erp-btn erp-btn-primary text-xs">
                Đơn mới
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Product catalog */}
        <div className="lg:col-span-7 space-y-3">
          <div className="erp-card p-3 flex items-center gap-2">
            <Search className="w-4 h-4 text-[var(--erp-muted)]" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Quét mã vạch hoặc tìm tên, SKU sản phẩm…"
              className="flex-1 bg-transparent outline-none text-sm"
            />
            <Barcode className="w-4 h-4 text-[var(--erp-muted)]" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5 max-h-[70vh] overflow-y-auto pr-1">
            {products.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => addToCart(p)}
                className="erp-card p-3 text-left hover:border-blue-500 transition-colors flex flex-col justify-between gap-2"
              >
                <div>
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[11px] font-mono text-[var(--erp-muted)]">{p.sku}</span>
                    {p.trackSerial && <StatusBadge label="Serial" tone="purple" />}
                  </div>
                  <div className="text-xs font-medium mt-1 line-clamp-2">{p.name}</div>
                </div>
                <div className="flex items-center justify-between pt-1.5 border-t border-[var(--erp-border)]">
                  <span className="text-xs font-semibold text-blue-600 tabular-nums">{formatMoney(p.retailPrice)}</span>
                  <span className="text-[11px] text-[var(--erp-muted)]">
                    {p.isService ? 'Dịch vụ' : `Tồn: ${p.availableStock}`}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Cart & Checkout */}
        <div className="lg:col-span-5 erp-card p-4 space-y-4 sticky top-20">
          <div className="flex items-center justify-between border-b border-[var(--erp-border)] pb-2.5">
            <span className="text-sm font-semibold flex items-center gap-2"><ShoppingCart className="w-4 h-4" /> Giỏ hàng ({cart.length})</span>
            {cart.length > 0 && (
              <button type="button" onClick={() => setCart([])} className="text-xs text-red-600 hover:underline">
                Xóa tất cả
              </button>
            )}
          </div>

          <div className="max-h-64 overflow-y-auto divide-y divide-[var(--erp-border)]">
            {cart.length === 0 ? (
              <div className="text-center py-8 text-xs text-[var(--erp-muted)]">Chọn sản phẩm bên trái để thêm vào đơn.</div>
            ) : cart.map((line, idx) => (
              <div key={line.product.id} className="py-2.5 space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-medium truncate">{line.product.name}</div>
                    <div className="text-[11px] text-[var(--erp-muted)] tabular-nums">{formatMoney(line.product.retailPrice)} × {line.qty}</div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button type="button" onClick={() => setCart((p) => p.map((x, i) => i === idx ? { ...x, qty: Math.max(1, x.qty - 1) } : x))} className="p-1 border border-[var(--erp-border)] rounded"><Minus className="w-3 h-3" /></button>
                    <span className="w-6 text-center text-xs font-medium">{line.qty}</span>
                    <button type="button" onClick={() => setCart((p) => p.map((x, i) => i === idx ? { ...x, qty: x.qty + 1 } : x))} className="p-1 border border-[var(--erp-border)] rounded"><Plus className="w-3 h-3" /></button>
                    <button type="button" onClick={() => setCart((p) => p.filter((_, i) => i !== idx))} className="p-1 text-red-600"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                </div>
                {line.product.trackSerial && (
                  <input
                    value={line.serialNumbers.join(',')}
                    onChange={(e) => setCart((p) => p.map((x, i) => i === idx ? { ...x, serialNumbers: e.target.value.split(',').map((s) => s.trim()) } : x))}
                    placeholder={`Nhập ${line.qty} số serial cách nhau bởi dấu phẩy…`}
                    className="erp-input w-full py-1 text-[11px] font-mono"
                  />
                )}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[var(--erp-border)]">
            <input value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="Tên khách hàng" className="erp-input text-xs" />
            <input value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} placeholder="SĐT khách hàng" className="erp-input text-xs" />
            <label className="text-[11px] text-[var(--erp-muted)]">
              Giảm giá (₫)
              <input type="number" min={0} value={discount} onChange={(e) => setDiscount(Number(e.target.value) || 0)} className="erp-input w-full mt-0.5 text-xs" />
            </label>
            <label className="text-[11px] text-[var(--erp-muted)]">
              Thuế VAT (%)
              <input type="number" min={0} max={100} value={taxRate} onChange={(e) => setTaxRate(Number(e.target.value) || 0)} className="erp-input w-full mt-0.5 text-xs" />
            </label>
          </div>

          <div className="space-y-1.5 text-xs border-t border-[var(--erp-border)] pt-2.5">
            <div className="flex justify-between"><span className="text-[var(--erp-muted)]">Tạm tính</span><span className="tabular-nums">{formatMoney(subtotal)}</span></div>
            <div className="flex justify-between"><span className="text-[var(--erp-muted)]">Giảm giá / Thuế</span><span className="tabular-nums">−{formatMoney(discount)} / +{formatMoney(tax)}</span></div>
            <div className="flex justify-between text-base font-semibold pt-1"><span>Khách cần trả</span><span className="text-blue-600 tabular-nums">{formatMoney(total)}</span></div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <select value={method} onChange={(e) => setMethod(e.target.value as typeof method)} className="erp-input text-xs">
              <option value="CASH">Tiền mặt</option>
              <option value="BANK_TRANSFER">Chuyển khoản</option>
              <option value="QR">QR thanh toán</option>
              <option value="CARD">Thẻ ngân hàng</option>
            </select>
            <input
              type="number"
              min={0}
              max={total}
              value={paidAmount}
              onChange={(e) => setPaidAmount(e.target.value)}
              placeholder={`Khách trả (${total})`}
              className="erp-input text-xs"
            />
          </div>

          {method === 'QR' && (
            <label className="flex items-center gap-2 text-[11px] text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 p-2 rounded border border-amber-200 dark:border-amber-800">
              <input type="checkbox" checked={qrConfirmed} onChange={(e) => setQrConfirmed(e.target.checked)} />
              <span>Đã xác nhận tiền vào tài khoản (QR chưa tích hợp ngân hàng tự động).</span>
            </label>
          )}

          <div className="flex items-center justify-between text-xs">
            <span className="text-[var(--erp-muted)]">Còn nợ: <strong className={debt > 0 ? 'text-red-600' : ''}>{formatMoney(debt)}</strong></span>
            <select value={printFormat} onChange={(e) => setPrintFormat(e.target.value as typeof printFormat)} className="erp-input py-1 text-[11px]">
              <option value="K80">Khổ 80mm</option>
              <option value="K58">Khổ 58mm</option>
              <option value="A4">Khổ A4</option>
            </select>
          </div>

          <button type="button" disabled={busy || cart.length === 0} onClick={checkout} className="erp-btn erp-btn-primary w-full py-2.5">
            {busy ? 'Đang xử lý…' : `Hoàn tất thanh toán · ${formatMoney(total)}`}
          </button>
        </div>
      </div>
    </ErpShell>
  )
}
