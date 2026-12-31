'use client'

import React, { useEffect, useState, useCallback } from 'react'
import Link from 'next/link'
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
  AreaChart,
  Area,
} from 'recharts'
import {
  TrendingUp,
  TrendingDown,
  Info,
  RefreshCw,
  ArrowUpRight,
  AlertTriangle,
  Clock,
  CheckCircle2,
} from 'lucide-react'
import { ErpShell } from '@/components/erp/ErpShell'
import { PageHeader, LoadingState, ErrorBanner, formatMoney, formatDateShort, StatusBadge } from '@/components/erp/ui'
import { useErp } from '@/components/erp/ErpProvider'

const CHART_COLORS = ['#1d4ed8', '#059669', '#d97706', '#7c3aed', '#0891b2', '#dc2626', '#475569', '#db2777']

const compactVnd = (n: number) => {
  const abs = Math.abs(n)
  if (abs >= 1e9) return `${(n / 1e9).toFixed(1)} tỷ`
  if (abs >= 1e6) return `${(n / 1e6).toFixed(0)} tr`
  if (abs >= 1e3) return `${(n / 1e3).toFixed(0)}k`
  return String(n)
}

interface KpiItem {
  value: number
  prev: number
  growth: number | null
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type DashboardData = Record<string, any>

function KpiCard({
  label,
  item,
  format = 'money',
  tooltip,
  href,
}: {
  label: string
  item: KpiItem | null | undefined
  format?: 'money' | 'number' | 'percent'
  tooltip: string
  href?: string
}) {
  if (!item) {
    return (
      <div className="erp-card p-3.5 opacity-60">
        <div className="text-[11px] text-[var(--erp-muted)] flex items-center justify-between">
          <span>{label}</span>
          <span title="Cần quyền truy cập"><Info className="w-3 h-3" /></span>
        </div>
        <div className="text-base font-semibold mt-1 text-[var(--erp-muted)]">Ẩn theo quyền</div>
      </div>
    )
  }

  const formatted =
    format === 'money'
      ? formatMoney(item.value)
      : format === 'percent'
        ? `${item.value}%`
        : item.value.toLocaleString('vi-VN')
  const prevFmt =
    format === 'money'
      ? formatMoney(item.prev)
      : format === 'percent'
        ? `${item.prev}%`
        : item.prev.toLocaleString('vi-VN')

  const positive = (item.growth ?? 0) >= 0

  const content = (
    <div className="erp-card p-3.5 hover:border-blue-400 transition-colors h-full flex flex-col justify-between">
      <div className="flex items-start justify-between gap-2">
        <span className="text-[11px] font-medium text-[var(--erp-muted)]">{label}</span>
        <span title={tooltip} className="text-[var(--erp-muted)] hover:text-[var(--erp-ink)] cursor-help shrink-0">
          <Info className="w-3.5 h-3.5" />
        </span>
      </div>
      <div className="text-lg font-semibold tracking-tight mt-1.5 tabular-nums">{formatted}</div>
      <div className="flex items-center justify-between mt-1.5 text-[11px]">
        <span className="text-[var(--erp-muted)] truncate">Kỳ trước: {prevFmt}</span>
        {item.growth !== null && (
          <span className={`inline-flex items-center gap-0.5 font-medium shrink-0 ${positive ? 'text-emerald-600' : 'text-red-600'}`}>
            {positive ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
            {positive ? '+' : ''}
            {item.growth}%
          </span>
        )}
      </div>
    </div>
  )

  return href ? <Link href={href}>{content}</Link> : content
}

export default function DashboardPage() {
  const { session } = useErp()
  const [preset, setPreset] = useState('year')
  const [categoryId, setCategoryId] = useState('')
  const [staffId, setStaffId] = useState('')
  const [paymentMethod, setPaymentMethod] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [data, setData] = useState<DashboardData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const qs = new URLSearchParams({ preset })
      if (categoryId) qs.set('categoryId', categoryId)
      if (staffId) qs.set('staffId', staffId)
      if (paymentMethod) qs.set('paymentMethod', paymentMethod)
      if (preset === 'custom' && from) qs.set('from', from)
      if (preset === 'custom' && to) qs.set('to', to)
      const res = await fetch(`/api/dashboard?${qs.toString()}`, { cache: 'no-store' })
      const json = await res.json()
      if (!res.ok) setError(json.error || 'Không tải được dữ liệu dashboard.')
      else setData(json.data)
    } catch {
      setError('Lỗi kết nối khi tải dashboard.')
    } finally {
      setLoading(false)
    }
  }, [preset, categoryId, staffId, paymentMethod, from, to, session?.company.id, session?.activeBranchId])

  useEffect(() => {
    if (session) load()
  }, [session, load])

  const kpis = data?.kpis
  const charts = data?.charts
  const tables = data?.tables
  const filterOpts = data?.meta?.filterOptions

  const heatmapDays = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']
  const heatmapSlots = ['8-11h', '11-14h', '14-17h', '17-21h']
  const maxHeat = Math.max(1, ...(charts?.heatmap?.map((c: { value: number }) => c.value) ?? [1]))

  return (
    <ErpShell>
      <PageHeader
        title="Dashboard doanh thu & vận hành"
        subtitle={`Số liệu trực tiếp từ database • ${session?.company.name} • Không tính trùng giao dịch nội bộ`}
        actions={
          <div className="flex items-center flex-wrap gap-2">
            <button type="button" onClick={load} className="erp-btn erp-btn-outline text-xs">
              <RefreshCw className="w-3.5 h-3.5" /> Làm mới
            </button>
            <Link href="/reports" className="erp-btn erp-btn-primary text-xs">
              Xuất báo cáo <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        }
      />

      {/* Filter Bar */}
      <div className="erp-card p-3 mb-5 flex flex-wrap items-center gap-2">
        {[
          { k: 'today', l: 'Hôm nay' },
          { k: 'yesterday', l: 'Hôm qua' },
          { k: '7d', l: '7 ngày' },
          { k: '30d', l: '30 ngày' },
          { k: 'week', l: 'Tuần này' },
          { k: 'month', l: 'Tháng này' },
          { k: 'quarter', l: 'Quý này' },
          { k: 'year', l: 'Năm nay' },
          { k: 'custom', l: 'Tùy chỉnh' },
        ].map((p) => (
          <button
            key={p.k}
            type="button"
            onClick={() => setPreset(p.k)}
            className={`px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors ${
              preset === p.k
                ? 'bg-blue-600 text-white border-blue-600'
                : 'bg-[var(--erp-surface)] border-[var(--erp-border)] text-[var(--erp-muted)] hover:text-[var(--erp-ink)]'
            }`}
          >
            {p.l}
          </button>
        ))}

        {preset === 'custom' && (
          <div className="flex items-center gap-1.5">
            <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="erp-input py-1 text-xs" />
            <span className="text-xs text-[var(--erp-muted)]">→</span>
            <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="erp-input py-1 text-xs" />
          </div>
        )}

        <div className="flex-1" />

        <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="erp-input py-1 text-xs">
          <option value="">Tất cả danh mục</option>
          {filterOpts?.categories?.map((c: { id: string; name: string }) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
        <select value={staffId} onChange={(e) => setStaffId(e.target.value)} className="erp-input py-1 text-xs">
          <option value="">Tất cả nhân viên</option>
          {filterOpts?.users?.map((u: { id: string; name: string }) => (
            <option key={u.id} value={u.id}>{u.name}</option>
          ))}
        </select>
        <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className="erp-input py-1 text-xs">
          <option value="">Tất cả phương thức</option>
          <option value="CASH">Tiền mặt</option>
          <option value="BANK_TRANSFER">Chuyển khoản</option>
          <option value="QR">QR</option>
          <option value="CARD">Thẻ</option>
        </select>
      </div>

      {error && <ErrorBanner message={error} onRetry={load} />}
      {loading && !data ? (
        <LoadingState label="Đang tổng hợp số liệu từ cơ sở dữ liệu…" />
      ) : data ? (
        <div className="space-y-5">
          {/* KPI Grid (20 requested metrics) */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
            <KpiCard label="Tổng doanh thu" item={kpis.grossRevenue} tooltip="Tổng giá trị đơn hàng hợp lệ trước giảm giá (không gồm đơn hủy)" href="/sales" />
            <KpiCard label="Doanh thu thuần" item={kpis.netRevenue} tooltip="Tổng giá trị các đơn đã hoàn tất sau giảm giá" href="/sales" />
            <KpiCard label="Giá vốn hàng bán" item={kpis.cogs} tooltip="Tổng giá vốn các sản phẩm đã xuất bán trong kỳ" />
            <KpiCard label="Lợi nhuận gộp" item={kpis.grossProfit} tooltip="Doanh thu thuần − Giá vốn hàng bán" />
            <KpiCard label="Biên lợi nhuận gộp" item={kpis.grossMargin} format="percent" tooltip="Lợi nhuận gộp / Doanh thu thuần × 100%" />
            <KpiCard label="Chi phí vận hành" item={kpis.operatingExpense} tooltip="Tổng chi phí thuê, lương, điện nước, marketing đã ghi nhận" href="/finance" />
            <KpiCard label="Lợi nhuận ròng (quản trị)" item={kpis.netProfit} tooltip="Lợi nhuận gộp − Chi phí vận hành đã ghi nhận" />
            <KpiCard label="Tổng số đơn hàng" item={kpis.totalOrders} format="number" tooltip="Số đơn bán hàng hợp lệ (trừ đơn hủy)" href="/sales" />
            <KpiCard label="Giá trị TB đơn hàng" item={kpis.avgOrderValue} tooltip="Doanh thu thuần / Số đơn hoàn tất" />
            <KpiCard label="Tiền đã thu" item={kpis.totalCollected} tooltip="Thực thu trên các đơn hàng trong kỳ" href="/finance" />
            <KpiCard label="Tiền chưa thu" item={kpis.totalUncollected} tooltip="Chênh lệch giữa doanh thu và thực thu" href="/finance" />
            <KpiCard label="Công nợ phải thu" item={kpis.receivable} tooltip="Tổng dư nợ khách hàng còn mở/quá hạn" href="/finance" />
            <KpiCard label="Công nợ phải trả" item={kpis.payable} tooltip="Tổng dư nợ nhà cung cấp còn mở" href="/finance" />
            <KpiCard label="Giá trị tồn kho" item={kpis.inventoryValue} tooltip="∑ (Tồn thực tế × Giá vốn bình quân)" href="/inventory" />
            <KpiCard label="Doanh thu sửa chữa" item={kpis.repairRevenue} tooltip="Tổng doanh thu từ kênh dịch vụ sửa chữa" href="/repairs" />
            <KpiCard label="Khách hàng mới" item={kpis.newCustomers} format="number" tooltip="Khách mua lần đầu trong kỳ" href="/crm" />
            <KpiCard label="Khách quay lại" item={kpis.returningCustomers} format="number" tooltip="Khách đã từng mua trước kỳ hiện tại" href="/crm" />
            <KpiCard label="Tỷ lệ hoàn thành đơn" item={kpis.completionRate} format="percent" tooltip="Số đơn hoàn tất / Tổng số đơn × 100%" />
            <KpiCard label="Tỷ lệ trả hàng" item={kpis.returnRate} format="percent" tooltip="Số đơn trả hàng / Tổng đơn hợp lệ × 100%" />
            <div className="erp-card p-3.5 flex flex-col justify-between">
              <div className="text-[11px] font-medium text-[var(--erp-muted)]">Dòng tiền vào / ra</div>
              <div className="text-sm font-semibold text-emerald-600 tabular-nums mt-1">+{formatMoney(kpis.cashFlow.in)}</div>
              <div className="text-sm font-semibold text-red-600 tabular-nums">−{formatMoney(kpis.cashFlow.out)}</div>
            </div>
          </div>

          {/* Charts Row 1: Revenue timeline & Revenue vs Profit */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="erp-card p-4">
              <h3 className="text-sm font-semibold mb-3">1. Doanh thu theo thời gian</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={charts.timeline}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--erp-border)" />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                    <YAxis tickFormatter={compactVnd} tick={{ fontSize: 11 }} width={56} />
                    <Tooltip formatter={(v) => formatMoney(Number(v ?? 0))} />
                    <Line type="monotone" dataKey="revenue" name="Doanh thu" stroke="#1d4ed8" strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="erp-card p-4">
              <h3 className="text-sm font-semibold mb-3">2. Doanh thu & Lợi nhuận</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={charts.timeline}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--erp-border)" />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                    <YAxis tickFormatter={compactVnd} tick={{ fontSize: 11 }} width={56} />
                    <Tooltip formatter={(v) => formatMoney(Number(v ?? 0))} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="revenue" name="Doanh thu" fill="#1d4ed8" radius={[3, 3, 0, 0]} />
                    <Bar dataKey="profit" name="Lợi nhuận gộp" fill="#059669" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Charts Row 2: Revenue vs Expense & Cashflow */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="erp-card p-4">
              <h3 className="text-sm font-semibold mb-3">3. Doanh thu & Chi phí vận hành</h3>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={charts.timeline}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--erp-border)" />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                    <YAxis tickFormatter={compactVnd} tick={{ fontSize: 11 }} width={56} />
                    <Tooltip formatter={(v) => formatMoney(Number(v ?? 0))} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Area type="monotone" dataKey="revenue" name="Doanh thu" stroke="#1d4ed8" fill="#1d4ed8" fillOpacity={0.14} />
                    <Area type="monotone" dataKey="expense" name="Chi phí" stroke="#dc2626" fill="#dc2626" fillOpacity={0.14} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="erp-card p-4">
              <h3 className="text-sm font-semibold mb-3">8. Dòng tiền vào và ra</h3>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={charts.timeline}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--erp-border)" />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                    <YAxis tickFormatter={compactVnd} tick={{ fontSize: 11 }} width={56} />
                    <Tooltip formatter={(v) => formatMoney(Number(v ?? 0))} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="cashIn" name="Tiền vào" fill="#059669" radius={[3, 3, 0, 0]} />
                    <Bar dataKey="cashOut" name="Tiền ra" fill="#dc2626" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Charts Row 3: Branch, Category, Payment Method */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="erp-card p-4">
              <h3 className="text-sm font-semibold mb-3">4. So sánh chi nhánh</h3>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={charts.branchStats} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--erp-border)" />
                    <XAxis type="number" tickFormatter={compactVnd} tick={{ fontSize: 10 }} />
                    <YAxis type="category" dataKey="name" width={110} tick={{ fontSize: 11 }} />
                    <Tooltip formatter={(v) => formatMoney(Number(v ?? 0))} />
                    <Bar dataKey="revenue" name="Doanh thu" fill="#1d4ed8" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="erp-card p-4">
              <h3 className="text-sm font-semibold mb-3">5. Doanh thu theo danh mục</h3>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={charts.byCategory} dataKey="value" nameKey="name" innerRadius={42} outerRadius={72} paddingAngle={2}>
                      {charts.byCategory.map((_: unknown, idx: number) => (
                        <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(v) => formatMoney(Number(v ?? 0))} />
                    <Legend wrapperStyle={{ fontSize: 10 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="erp-card p-4">
              <h3 className="text-sm font-semibold mb-3">6. Phương thức thanh toán</h3>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={charts.byPaymentMethod} dataKey="value" nameKey="name" innerRadius={42} outerRadius={72} paddingAngle={2}>
                      {charts.byPaymentMethod.map((_: unknown, idx: number) => (
                        <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(v) => formatMoney(Number(v ?? 0))} />
                    <Legend wrapperStyle={{ fontSize: 10 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Charts Row 4: By Hour, Staff Performance, Repair Completion */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="erp-card p-4">
              <h3 className="text-sm font-semibold mb-3">7. Doanh thu theo giờ</h3>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={charts.byHour}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--erp-border)" />
                    <XAxis dataKey="hour" tick={{ fontSize: 10 }} />
                    <YAxis tickFormatter={compactVnd} tick={{ fontSize: 10 }} width={48} />
                    <Tooltip formatter={(v) => formatMoney(Number(v ?? 0))} />
                    <Bar dataKey="revenue" name="Doanh thu" fill="#0891b2" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="erp-card p-4">
              <h3 className="text-sm font-semibold mb-3">9. Hiệu suất nhân viên</h3>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={charts.byStaff.slice(0, 6)} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--erp-border)" />
                    <XAxis type="number" tickFormatter={compactVnd} tick={{ fontSize: 10 }} />
                    <YAxis type="category" dataKey="name" width={100} tick={{ fontSize: 10 }} />
                    <Tooltip formatter={(v) => formatMoney(Number(v ?? 0))} />
                    <Bar dataKey="revenue" name="Doanh thu" fill="#7c3aed" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="erp-card p-4">
              <h3 className="text-sm font-semibold mb-3">10. Tỷ lệ hoàn thành sửa chữa</h3>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={charts.repairBreakdown} dataKey="value" nameKey="name" innerRadius={40} outerRadius={72}>
                      {charts.repairBreakdown.map((_: unknown, idx: number) => (
                        <Cell key={idx} fill={['#059669', '#1d4ed8', '#d97706', '#dc2626'][idx % 4]} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 10 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Charts Row 5: Debt Aging, Inventory Value, Heatmap & Source */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="erp-card p-4">
              <h3 className="text-sm font-semibold mb-3">11. Công nợ theo tuổi nợ</h3>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={charts.agingBuckets}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--erp-border)" />
                    <XAxis dataKey="bucket" tick={{ fontSize: 11 }} />
                    <YAxis tickFormatter={compactVnd} tick={{ fontSize: 10 }} width={52} />
                    <Tooltip formatter={(v) => formatMoney(Number(v ?? 0))} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="receivable" name="Phải thu" fill="#d97706" radius={[3, 3, 0, 0]} />
                    <Bar dataKey="payable" name="Phải trả" fill="#dc2626" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="erp-card p-4">
              <h3 className="text-sm font-semibold mb-3">12. Giá trị tồn kho theo danh mục</h3>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={charts.inventoryByCategory}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--erp-border)" />
                    <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                    <YAxis tickFormatter={compactVnd} tick={{ fontSize: 10 }} width={52} />
                    <Tooltip formatter={(v) => formatMoney(Number(v ?? 0))} />
                    <Bar dataKey="value" name="Giá trị tồn" fill="#0f766e" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Chart 13: Sales Heatmap */}
            <div className="erp-card p-4">
              <h3 className="text-sm font-semibold mb-3">13. Heatmap thời điểm bán hàng</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-[11px] border-separate border-spacing-1">
                  <thead>
                    <tr>
                      <th className="text-left text-[var(--erp-muted)] font-normal w-10" />
                      {heatmapSlots.map((sl) => (
                        <th key={sl} className="text-center text-[var(--erp-muted)] font-medium">{sl}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {heatmapDays.map((day) => (
                      <tr key={day}>
                        <td className="font-medium text-[var(--erp-muted)]">{day}</td>
                        {heatmapSlots.map((slot) => {
                          const cell = charts.heatmap.find((h: { day: string; slot: string }) => h.day === day && h.slot === slot)
                          const ratio = cell ? cell.value / maxHeat : 0
                          const alpha = Math.max(0.06, Math.min(0.95, ratio))
                          return (
                            <td
                              key={slot}
                              title={`${day} ${slot}: ${cell?.count ?? 0} đơn · ${formatMoney(cell?.value ?? 0)}`}
                              className="h-8 rounded text-center font-medium tabular-nums"
                              style={{
                                backgroundColor: `rgba(29, 78, 216, ${alpha})`,
                                color: alpha > 0.45 ? '#fff' : 'var(--erp-ink)',
                              }}
                            >
                              {cell?.count ?? 0}
                            </td>
                          )
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Chart 14: Revenue by Source */}
            <div className="erp-card p-4">
              <h3 className="text-sm font-semibold mb-3">14. Doanh thu theo nguồn bán hàng</h3>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={charts.bySource}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--erp-border)" />
                    <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                    <YAxis tickFormatter={compactVnd} tick={{ fontSize: 10 }} width={52} />
                    <Tooltip formatter={(v) => formatMoney(Number(v ?? 0))} />
                    <Bar dataKey="value" name="Doanh thu" fill="#2563eb" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Summary Tables Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="erp-card overflow-hidden">
              <div className="px-4 py-3 border-b border-[var(--erp-border)] flex items-center justify-between">
                <h3 className="text-sm font-semibold">Top 10 sản phẩm bán chạy</h3>
                <Link href="/products" className="text-xs text-blue-600 hover:underline">Xem tất cả</Link>
              </div>
              <div className="overflow-x-auto">
                <table className="erp-table">
                  <thead><tr><th>Sản phẩm</th><th>SL</th><th className="text-right">Doanh thu</th></tr></thead>
                  <tbody>
                    {tables.topSellingProducts.map((p: { sku: string; name: string; qty: number; revenue: number }, i: number) => (
                      <tr key={i}>
                        <td><div className="font-medium truncate max-w-[260px]">{p.name}</div><div className="text-[11px] text-[var(--erp-muted)]">{p.sku}</div></td>
                        <td className="tabular-nums">{p.qty}</td>
                        <td className="text-right tabular-nums font-medium">{formatMoney(p.revenue)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="erp-card overflow-hidden">
              <div className="px-4 py-3 border-b border-[var(--erp-border)] flex items-center justify-between">
                <h3 className="text-sm font-semibold">Top khách hàng</h3>
                <Link href="/crm" className="text-xs text-blue-600 hover:underline">Xem tất cả</Link>
              </div>
              <div className="overflow-x-auto">
                <table className="erp-table">
                  <thead><tr><th>Khách hàng</th><th>Đơn</th><th className="text-right">Chi tiêu</th></tr></thead>
                  <tbody>
                    {tables.topCustomers.map((c: { name: string; phone: string; orders: number; revenue: number }, i: number) => (
                      <tr key={i}>
                        <td><div className="font-medium">{c.name}</div><div className="text-[11px] text-[var(--erp-muted)]">{c.phone}</div></td>
                        <td className="tabular-nums">{c.orders}</td>
                        <td className="text-right tabular-nums font-medium">{formatMoney(c.revenue)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="erp-card overflow-hidden">
              <div className="px-4 py-3 border-b border-[var(--erp-border)] flex items-center justify-between">
                <h3 className="text-sm font-semibold flex items-center gap-1.5"><AlertTriangle className="w-4 h-4 text-amber-500" /> Sản phẩm sắp hết hàng</h3>
                <Link href="/inventory" className="text-xs text-blue-600 hover:underline">Kho hàng</Link>
              </div>
              <div className="overflow-x-auto">
                <table className="erp-table">
                  <thead><tr><th>Sản phẩm</th><th>Tồn</th><th>Tối thiểu</th></tr></thead>
                  <tbody>
                    {tables.lowStock.length === 0 ? (
                      <tr><td colSpan={3} className="text-center text-xs text-[var(--erp-muted)] py-6">Tất cả sản phẩm đều đủ tồn kho.</td></tr>
                    ) : tables.lowStock.map((p: { sku: string; name: string; onHand: number; minStock: number }, i: number) => (
                      <tr key={i}>
                        <td><div className="font-medium">{p.name}</div><div className="text-[11px] text-[var(--erp-muted)]">{p.sku}</div></td>
                        <td><StatusBadge label={String(p.onHand)} tone={p.onHand === 0 ? 'red' : 'amber'} /></td>
                        <td className="tabular-nums text-[var(--erp-muted)]">{p.minStock}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="erp-card overflow-hidden">
              <div className="px-4 py-3 border-b border-[var(--erp-border)] flex items-center justify-between">
                <h3 className="text-sm font-semibold flex items-center gap-1.5"><Clock className="w-4 h-4 text-red-500" /> Công nợ quá hạn & Đơn chờ duyệt</h3>
                <Link href="/finance" className="text-xs text-blue-600 hover:underline">Tài chính</Link>
              </div>
              <div className="overflow-x-auto">
                <table className="erp-table">
                  <thead><tr><th>Chứng từ</th><th>Đối tượng</th><th className="text-right">Giá trị</th></tr></thead>
                  <tbody>
                    {tables.overdueDebts.slice(0, 5).map((d: { code: string; partyName: string; remaining: number; overdueDays: number }, i: number) => (
                      <tr key={`d-${i}`}>
                        <td><span className="font-medium">{d.code}</span> <StatusBadge label={`Trễ ${d.overdueDays} ngày`} tone="red" /></td>
                        <td className="truncate max-w-[160px]">{d.partyName}</td>
                        <td className="text-right tabular-nums font-medium">{formatMoney(d.remaining)}</td>
                      </tr>
                    ))}
                    {tables.pendingApprovals.slice(0, 5).map((a: { id: string; code: string; type: string; label: string; amount: number; href: string }) => (
                      <tr key={`a-${a.id}`}>
                        <td><Link href={a.href} className="font-medium text-blue-600 hover:underline">{a.code}</Link> <StatusBadge label={a.type} tone="purple" /></td>
                        <td className="truncate max-w-[160px]">{a.label}</td>
                        <td className="text-right tabular-nums">{formatMoney(a.amount)}</td>
                      </tr>
                    ))}
                    {tables.overdueDebts.length === 0 && tables.pendingApprovals.length === 0 && (
                      <tr><td colSpan={3} className="text-center text-xs text-[var(--erp-muted)] py-6"><CheckCircle2 className="w-4 h-4 inline mr-1 text-emerald-500" /> Không có khoản quá hạn hoặc chờ duyệt.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="erp-card overflow-hidden">
              <div className="px-4 py-3 border-b border-[var(--erp-border)] flex items-center justify-between">
                <h3 className="text-sm font-semibold">Máy sửa chữa trễ hẹn</h3>
                <Link href="/repairs" className="text-xs text-blue-600 hover:underline">Sửa chữa</Link>
              </div>
              <div className="overflow-x-auto">
                <table className="erp-table">
                  <thead><tr><th>Mã phiếu</th><th>Thiết bị / Khách</th><th>Hẹn trả</th></tr></thead>
                  <tbody>
                    {tables.overdueRepairs.length === 0 ? (
                      <tr><td colSpan={3} className="text-center text-xs text-[var(--erp-muted)] py-6">Không có phiếu trễ hẹn.</td></tr>
                    ) : tables.overdueRepairs.map((r: { id: string; ticketCode: string; deviceName: string; customerName: string; dueAt: string }) => (
                      <tr key={r.id}>
                        <td className="font-medium">{r.ticketCode}</td>
                        <td><div>{r.deviceName}</div><div className="text-[11px] text-[var(--erp-muted)]">{r.customerName}</div></td>
                        <td className="text-red-600 text-xs">{formatDateShort(r.dueAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="erp-card overflow-hidden">
              <div className="px-4 py-3 border-b border-[var(--erp-border)] flex items-center justify-between">
                <h3 className="text-sm font-semibold">Thiết bị sắp hết bảo hành (30 ngày)</h3>
                <Link href="/warranty" className="text-xs text-blue-600 hover:underline">Bảo hành</Link>
              </div>
              <div className="overflow-x-auto">
                <table className="erp-table">
                  <thead><tr><th>Mã BH</th><th>Thiết bị / Serial</th><th>Hết hạn</th></tr></thead>
                  <tbody>
                    {tables.expiringWarranties.length === 0 ? (
                      <tr><td colSpan={3} className="text-center text-xs text-[var(--erp-muted)] py-6">Không có thiết bị sắp hết bảo hành.</td></tr>
                    ) : tables.expiringWarranties.map((w: { id: string; warrantyCode: string; productName: string; serialNumber: string; warrantyEndAt: string }) => (
                      <tr key={w.id}>
                        <td className="font-medium">{w.warrantyCode}</td>
                        <td><div className="truncate max-w-[200px]">{w.productName}</div><div className="text-[11px] font-mono text-[var(--erp-muted)]">{w.serialNumber}</div></td>
                        <td className="text-amber-600 text-xs">{formatDateShort(w.warrantyEndAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </ErpShell>
  )
}
