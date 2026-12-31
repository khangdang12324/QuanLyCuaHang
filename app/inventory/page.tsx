'use client'

import React, { useEffect, useState, useCallback } from 'react'
import { ArrowLeftRight, SlidersHorizontal, History } from 'lucide-react'
import { ErpShell } from '@/components/erp/ErpShell'
import { PageHeader, LoadingState, StatusBadge, formatMoney, formatDateTimeShort } from '@/components/erp/ui'
import { useErp } from '@/components/erp/ErpProvider'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyRow = Record<string, any>

export default function InventoryPage() {
  const { session, hasPerm, toast } = useErp()
  const [tab, setTab] = useState<'balances' | 'movements' | 'transfers'>('balances')
  const [data, setData] = useState<{ balances: AnyRow[]; movements: AnyRow[]; transfers: AnyRow[]; warehouses: AnyRow[] } | null>(null)
  const [loading, setLoading] = useState(true)
  const [q, setQ] = useState('')
  const [transferForm, setTransferForm] = useState({ fromWarehouseId: '', toWarehouseId: '', productId: '', qty: 1, note: '' })
  const [showTransfer, setShowTransfer] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    const res = await fetch(`/api/inventory?q=${encodeURIComponent(q)}`)
    if (res.ok) {
      const json = await res.json()
      setData(json.data)
    }
    setLoading(false)
  }, [q, session?.company.id, session?.activeBranchId])

  useEffect(() => {
    if (session) load()
  }, [session, load])

  const submitTransfer = async (e: React.FormEvent) => {
    e.preventDefault()
    const res = await fetch('/api/inventory', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'TRANSFER', ...transferForm }),
    })
    const json = await res.json()
    if (!res.ok) return toast(json.error || 'Lỗi chuyển kho.', 'error')
    toast('Đã chuyển kho thành công.', 'success')
    setShowTransfer(false)
    load()
  }

  const adjust = async (bal: AnyRow) => {
    const raw = window.prompt(`Nhập chênh lệch tồn kho cho ${bal.product.name} (vd: +5 hoặc -2):`)
    if (!raw) return
    const delta = Number(raw)
    if (!Number.isInteger(delta) || delta === 0) return toast('Phải là số nguyên khác 0.', 'error')
    const note = window.prompt('Lý do điều chỉnh kho:')
    if (!note) return
    const res = await fetch('/api/inventory', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'ADJUST', warehouseId: bal.warehouseId, productId: bal.productId, qtyDelta: delta, note }),
    })
    const json = await res.json()
    if (!res.ok) return toast(json.error || 'Điều chỉnh thất bại.', 'error')
    toast('Đã cập nhật sổ cái kho.', 'success')
    load()
  }

  return (
    <ErpShell>
      <PageHeader
        title="Tồn kho & Stock Ledger"
        subtitle="Theo dõi tồn thực tế, khả dụng, đã giữ, chuyển kho nội bộ và lịch sử biến động kho"
        actions={
          hasPerm('inventory:manage') && (
            <button type="button" onClick={() => setShowTransfer(true)} className="erp-btn erp-btn-primary text-xs">
              <ArrowLeftRight className="w-3.5 h-3.5" /> Chuyển kho nội bộ
            </button>
          )
        }
      />

      <div className="flex flex-wrap items-center gap-2 mb-4">
        {[
          { k: 'balances', l: 'Tồn kho hiện tại' },
          { k: 'movements', l: 'Lịch sử biến động kho' },
          { k: 'transfers', l: 'Phiếu chuyển kho' },
        ].map((t) => (
          <button
            key={t.k}
            type="button"
            onClick={() => setTab(t.k as typeof tab)}
            className={`erp-btn text-xs ${tab === t.k ? 'erp-btn-primary' : 'erp-btn-outline'}`}
          >
            {t.k === 'movements' && <History className="w-3.5 h-3.5" />}
            {t.l}
          </button>
        ))}
        <div className="flex-1" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Lọc SKU / sản phẩm…" className="erp-input text-xs w-56" />
      </div>

      <div className="erp-card overflow-hidden">
        {loading || !data ? <LoadingState /> : tab === 'balances' ? (
          <div className="overflow-x-auto">
            <table className="erp-table">
              <thead>
                <tr>
                  <th>Sản phẩm</th>
                  <th>Kho / Chi nhánh</th>
                  <th className="text-right">Thực tế</th>
                  <th className="text-right">Đã giữ</th>
                  <th className="text-right">Khả dụng</th>
                  {hasPerm('cost:view') && <th className="text-right">Giá vốn BQ</th>}
                  <th>Cảnh báo</th>
                  {hasPerm('inventory:adjust') && <th className="text-right">Thao tác</th>}
                </tr>
              </thead>
              <tbody>
                {data.balances.map((b) => (
                  <tr key={b.id}>
                    <td><div className="font-medium">{b.product.name}</div><div className="text-[11px] font-mono text-[var(--erp-muted)]">{b.product.sku}</div></td>
                    <td><div className="text-xs">{b.warehouse.name}</div><div className="text-[11px] text-[var(--erp-muted)]">{b.branch.name}</div></td>
                    <td className="text-right tabular-nums font-semibold">{b.onHand}</td>
                    <td className="text-right tabular-nums text-[var(--erp-muted)]">{b.reserved}</td>
                    <td className="text-right tabular-nums text-blue-600 font-medium">{b.available}</td>
                    {hasPerm('cost:view') && <td className="text-right tabular-nums text-xs">{formatMoney(b.avgCost)}</td>}
                    <td>{b.onHand <= 0 ? <StatusBadge label="Hết hàng" tone="red" /> : b.lowStock ? <StatusBadge label="Sắp hết" tone="amber" /> : <StatusBadge label="Ổn định" tone="green" />}</td>
                    {hasPerm('inventory:adjust') && (
                      <td className="text-right">
                        <button type="button" onClick={() => adjust(b)} className="erp-btn erp-btn-outline text-[11px] py-1 px-2">
                          <SlidersHorizontal className="w-3 h-3" /> Điều chỉnh
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : tab === 'movements' ? (
          <div className="overflow-x-auto">
            <table className="erp-table">
              <thead><tr><th>Thời gian</th><th>Loại</th><th>Sản phẩm</th><th>Kho</th><th className="text-right">SL</th><th className="text-right">Tồn sau</th><th>Chứng từ / Ghi chú</th></tr></thead>
              <tbody>
                {data.movements.map((m) => (
                  <tr key={m.id}>
                    <td className="text-xs whitespace-nowrap">{formatDateTimeShort(m.createdAt)}</td>
                    <td><StatusBadge label={m.movementType} tone={m.qtyDelta > 0 ? 'green' : 'amber'} /></td>
                    <td><div className="text-xs font-medium">{m.product.name}</div><div className="text-[11px] font-mono text-[var(--erp-muted)]">{m.product.sku}</div></td>
                    <td className="text-xs">{m.warehouse.name}</td>
                    <td className={`text-right tabular-nums font-semibold ${m.qtyDelta > 0 ? 'text-emerald-600' : 'text-red-600'}`}>{m.qtyDelta > 0 ? `+${m.qtyDelta}` : m.qtyDelta}</td>
                    <td className="text-right tabular-nums">{m.balanceAfter}</td>
                    <td className="text-xs text-[var(--erp-muted)]">{m.referenceCode ? `${m.referenceCode} · ` : ''}{m.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="erp-table">
              <thead><tr><th>Mã phiếu</th><th>Kho xuất → Kho nhận</th><th>Mặt hàng</th><th>Ngày chuyển</th><th>Trạng thái</th></tr></thead>
              <tbody>
                {data.transfers.map((tr) => (
                  <tr key={tr.id}>
                    <td className="font-mono font-medium">{tr.transferCode}</td>
                    <td className="text-xs">{tr.fromWarehouse.name} → {tr.toWarehouse.name}</td>
                    <td className="text-xs">{tr.items.map((it: AnyRow) => `${it.product.name} (×${it.qty})`).join(', ')}</td>
                    <td className="text-xs">{formatDateTimeShort(tr.createdAt)}</td>
                    <td><StatusBadge label={tr.status} tone="green" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showTransfer && data && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={() => setShowTransfer(false)}>
          <form onSubmit={submitTransfer} onClick={(e) => e.stopPropagation()} className="erp-card w-full max-w-md p-5 space-y-3 text-xs">
            <h3 className="text-sm font-semibold">Tạo phiếu chuyển kho nội bộ</h3>
            <label className="block">Kho xuất<select required value={transferForm.fromWarehouseId} onChange={(e) => setTransferForm({ ...transferForm, fromWarehouseId: e.target.value })} className="erp-input w-full mt-1"><option value="">Chọn kho xuất</option>{data.warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select></label>
            <label className="block">Kho nhận<select required value={transferForm.toWarehouseId} onChange={(e) => setTransferForm({ ...transferForm, toWarehouseId: e.target.value })} className="erp-input w-full mt-1"><option value="">Chọn kho nhận</option>{data.warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select></label>
            <label className="block">Sản phẩm<select required value={transferForm.productId} onChange={(e) => setTransferForm({ ...transferForm, productId: e.target.value })} className="erp-input w-full mt-1"><option value="">Chọn sản phẩm</option>{[...new Map(data.balances.map((b) => [b.productId, b.product])).values()].map((p: AnyRow) => <option key={p.id} value={p.id}>{p.sku} · {p.name}</option>)}</select></label>
            <label className="block">Số lượng<input type="number" min={1} required value={transferForm.qty} onChange={(e) => setTransferForm({ ...transferForm, qty: Number(e.target.value) })} className="erp-input w-full mt-1" /></label>
            <label className="block">Ghi chú<input value={transferForm.note} onChange={(e) => setTransferForm({ ...transferForm, note: e.target.value })} className="erp-input w-full mt-1" /></label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowTransfer(false)} className="erp-btn erp-btn-outline">Hủy</button>
              <button type="submit" className="erp-btn erp-btn-primary">Chuyển kho</button>
            </div>
          </form>
        </div>
      )}
    </ErpShell>
  )
}
