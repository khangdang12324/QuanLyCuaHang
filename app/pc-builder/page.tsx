'use client'

import React, { useEffect, useState, useMemo } from 'react'
import { Cpu, AlertTriangle, XCircle, CheckCircle2, HelpCircle, Save, Printer } from 'lucide-react'
import { ErpShell } from '@/components/erp/ErpShell'
import { PageHeader, LoadingState, StatusBadge, formatMoney } from '@/components/erp/ui'
import { useErp } from '@/components/erp/ErpProvider'
import { checkPCCompatibility } from '@/lib/pc-compat'

interface CatalogPart {
  id: string
  sku: string
  name: string
  productType: string
  costPrice: number | null
  retailPrice: number
  stock: number
  specs: Record<string, unknown>
}

const SLOTS = [
  { key: 'CPU', label: 'CPU - Vi xử lý', match: ['CPU'] },
  { key: 'MAINBOARD', label: 'Mainboard - Bo mạch chủ', match: ['MAINBOARD'] },
  { key: 'RAM', label: 'RAM - Bộ nhớ trong', match: ['RAM'] },
  { key: 'GPU', label: 'VGA - Card đồ họa', match: ['VGA'] },
  { key: 'SSD', label: 'SSD - Ổ cứng rắn', match: ['SSD'] },
  { key: 'HDD', label: 'HDD - Ổ cứng cơ', match: ['HDD'] },
  { key: 'PSU', label: 'PSU - Nguồn máy tính', match: ['PSU'] },
  { key: 'CASE', label: 'Case - Vỏ máy tính', match: ['CASE'] },
  { key: 'COOLER', label: 'Tản nhiệt CPU', match: ['COOLER'] },
  { key: 'MONITOR', label: 'Màn hình', match: ['MONITOR'] },
]

export default function PCBuilderPage() {
  const { session, hasPerm, toast } = useErp()
  const [catalog, setCatalog] = useState<CatalogPart[]>([])
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [savedBuilds, setSavedBuilds] = useState<any[]>([])
  const [picked, setPicked] = useState<Record<string, { part: CatalogPart; qty: number }>>({})
  const [buildName, setBuildName] = useState('Cấu hình PC mới')
  const [discount, setDiscount] = useState(0)
  const [loading, setLoading] = useState(true)

  const load = async () => {
    setLoading(true)
    const res = await fetch('/api/pc-builds')
    if (res.ok) {
      const json = await res.json()
      setCatalog(json.data.catalog ?? [])
      setSavedBuilds(json.data.builds ?? [])
    }
    setLoading(false)
  }

  useEffect(() => {
    if (session) load()
  }, [session?.company.id])

  const compat = useMemo(() => {
    const inputs = Object.entries(picked).map(([slot, val]) => ({
      slot,
      productId: val.part.id,
      name: val.part.name,
      qty: val.qty,
      specs: val.part.specs,
    }))
    return checkPCCompatibility(inputs)
  }, [picked])

  const totalRetail = Object.values(picked).reduce((s, v) => s + v.part.retailPrice * v.qty, 0)
  const totalCost = Object.values(picked).reduce((s, v) => s + (v.part.costPrice ?? 0) * v.qty, 0)
  const finalPrice = Math.max(0, totalRetail - discount)

  const saveBuild = async () => {
    const items = Object.entries(picked).map(([slot, v]) => ({ slot, productId: v.part.id, qty: v.qty }))
    if (items.length === 0) return toast('Vui lòng chọn ít nhất 1 linh kiện.', 'warning')
    const res = await fetch('/api/pc-builds', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: buildName, discountAmount: discount, items }),
    })
    const json = await res.json()
    if (!res.ok) return toast(json.error || 'Không lưu được cấu hình.', 'error')
    toast(`Đã lưu cấu hình ${json.data.build.buildCode}.`, 'success')
    load()
  }

  return (
    <ErpShell>
      <PageHeader
        title="Lắp ráp máy tính thông minh"
        subtitle="Kiểm tra tương thích Socket, RAM, Form factor, VGA, Tản nhiệt, Nguồn và phân biệt rõ lỗi / cảnh báo / thiếu thông số"
        actions={
          <div className="flex gap-2 no-print">
            <button type="button" onClick={() => window.print()} className="erp-btn erp-btn-outline text-xs"><Printer className="w-3.5 h-3.5" /> In báo giá</button>
            <button type="button" onClick={saveBuild} className="erp-btn erp-btn-primary text-xs"><Save className="w-3.5 h-3.5" /> Lưu cấu hình</button>
          </div>
        }
      />

      {loading ? <LoadingState /> : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div className="lg:col-span-8 erp-card overflow-hidden">
            <div className="p-3 border-b border-[var(--erp-border)] flex items-center gap-2">
              <Cpu className="w-4 h-4 text-blue-600" />
              <input value={buildName} onChange={(e) => setBuildName(e.target.value)} className="erp-input flex-1 text-sm font-medium" />
            </div>
            <div className="overflow-x-auto">
              <table className="erp-table">
                <thead><tr><th>Nhóm linh kiện</th><th>Sản phẩm chọn từ kho</th><th>SL</th><th className="text-right">Đơn giá</th><th className="text-right">Thành tiền</th></tr></thead>
                <tbody>
                  {SLOTS.map((slot) => {
                    const options = catalog.filter((p) => slot.match.includes(p.productType))
                    const cur = picked[slot.key]
                    return (
                      <tr key={slot.key}>
                        <td className="text-xs font-medium whitespace-nowrap">{slot.label}</td>
                        <td>
                          <select
                            value={cur?.part.id ?? ''}
                            onChange={(e) => {
                              const found = options.find((o) => o.id === e.target.value)
                              setPicked((prev) => {
                                const next = { ...prev }
                                if (!found) delete next[slot.key]
                                else next[slot.key] = { part: found, qty: cur?.qty ?? 1 }
                                return next
                              })
                            }}
                            className="erp-input w-full text-xs max-w-[360px]"
                          >
                            <option value="">— Chưa chọn —</option>
                            {options.map((o) => (
                              <option key={o.id} value={o.id}>{o.name} (Tồn: {o.stock} · {formatMoney(o.retailPrice)})</option>
                            ))}
                          </select>
                        </td>
                        <td>
                          {cur && (
                            <input
                              type="number"
                              min={1}
                              max={8}
                              value={cur.qty}
                              onChange={(e) => setPicked((p) => ({ ...p, [slot.key]: { ...cur, qty: Math.max(1, Number(e.target.value) || 1) } }))}
                              className="erp-input w-14 py-1 text-xs text-center"
                            />
                          )}
                        </td>
                        <td className="text-right tabular-nums text-xs">{cur ? formatMoney(cur.part.retailPrice) : '—'}</td>
                        <td className="text-right tabular-nums text-xs font-medium">{cur ? formatMoney(cur.part.retailPrice * cur.qty) : '—'}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="lg:col-span-4 space-y-4">
            {/* Compatibility Panel */}
            <div className="erp-card p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">Kiểm tra tương thích</h3>
                <StatusBadge
                  label={
                    compat.status === 'COMPATIBLE' ? 'Tương thích' :
                    compat.status === 'INCOMPATIBLE' ? 'Có xung đột' :
                    compat.status === 'WARNING' ? 'Có cảnh báo' : 'Thiếu dữ liệu'
                  }
                  tone={compat.status === 'COMPATIBLE' ? 'green' : compat.status === 'INCOMPATIBLE' ? 'red' : 'amber'}
                />
              </div>
              <div className="text-xs text-[var(--erp-muted)]">
                Công suất ước tính: <strong className="text-[var(--erp-ink)]">{compat.estimatedWattage}W</strong> · Đề xuất nguồn: <strong className="text-[var(--erp-ink)]">≥ {compat.recommendedPsuWattage}W</strong>
              </div>
              {compat.issues.length === 0 ? (
                <div className="text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" /> Chưa phát hiện xung đột giữa các linh kiện có đủ thông số.
                </div>
              ) : (
                <div className="space-y-2">
                  {compat.issues.map((iss, idx) => (
                    <div key={idx} className={`p-2 rounded text-xs flex items-start gap-2 ${
                      iss.level === 'ERROR' ? 'bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300' :
                      iss.level === 'WARNING' ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300' :
                      'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                    }`}>
                      {iss.level === 'ERROR' ? <XCircle className="w-4 h-4 shrink-0 mt-0.5" /> : iss.level === 'WARNING' ? <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" /> : <HelpCircle className="w-4 h-4 shrink-0 mt-0.5" />}
                      <div><strong className="block">{iss.category}</strong>{iss.message}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Price Summary */}
            <div className="erp-card p-4 space-y-2.5 text-xs">
              <h3 className="text-sm font-semibold">Tổng hợp báo giá</h3>
              <div className="flex justify-between"><span className="text-[var(--erp-muted)]">Tổng giá bán</span><span className="tabular-nums font-medium">{formatMoney(totalRetail)}</span></div>
              {hasPerm('cost:view') && (
                <>
                  <div className="flex justify-between"><span className="text-[var(--erp-muted)]">Tổng giá vốn</span><span className="tabular-nums">{formatMoney(totalCost)}</span></div>
                  <div className="flex justify-between"><span className="text-[var(--erp-muted)]">Lợi nhuận dự kiến</span><span className="tabular-nums text-emerald-600 font-medium">{formatMoney(finalPrice - totalCost)}</span></div>
                </>
              )}
              <label className="block pt-1">
                Giảm giá combo (₫)
                <input type="number" min={0} value={discount} onChange={(e) => setDiscount(Number(e.target.value) || 0)} className="erp-input w-full mt-1" />
              </label>
              <div className="flex justify-between text-base font-semibold pt-2 border-t border-[var(--erp-border)]">
                <span>Thành tiền</span>
                <span className="text-blue-600 tabular-nums">{formatMoney(finalPrice)}</span>
              </div>
            </div>

            {savedBuilds.length > 0 && (
              <div className="erp-card p-4 space-y-2 text-xs">
                <h3 className="text-sm font-semibold">Cấu hình đã lưu gần đây</h3>
                {savedBuilds.slice(0, 5).map((b) => (
                  <div key={b.id} className="flex justify-between items-center py-1.5 border-b border-[var(--erp-border)] last:border-none">
                    <div>
                      <div className="font-medium">{b.name}</div>
                      <div className="text-[11px] font-mono text-[var(--erp-muted)]">{b.buildCode} · {b.estimatedWattage}W</div>
                    </div>
                    <span className="font-semibold tabular-nums">{formatMoney(b.finalPrice)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </ErpShell>
  )
}
