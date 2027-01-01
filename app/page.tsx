'use client'

import React, { useEffect, useState, useCallback } from 'react'
import Link from 'next/link'
import {
  ResponsiveContainer,
  AreaChart,
  Area,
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
  LineChart,
  Line,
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
  LayoutGrid,
  ShoppingBag,
  Wallet,
  Boxes,
  Wrench,
} from 'lucide-react'
import { ErpShell } from '@/components/erp/ErpShell'
import {
  PageHeader,
  LoadingState,
  ErrorBanner,
  StatusBadge,
  formatMoney,
  formatCompactMoney,
  formatDateShort,
} from '@/components/erp/ui'
import { useErp } from '@/components/erp/ErpProvider'

const COLORS = ['#2563eb', '#059669', '#d97706', '#7c3aed', '#0891b2', '#dc2626', '#64748b', '#db2777']

type DashTab = 'overview' | 'sales' | 'finance' | 'inventory' | 'technical'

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
  sparkData,
  sparkKey,
  sparkColor = '#2563eb',
}: {
  label: string
  item: KpiItem | null | undefined
  format?: 'money' | 'number' | 'percent'
  tooltip: string
  href?: string
  sparkData?: Array<Record<string, number>>
  sparkKey?: string
  sparkColor?: string
}) {
  if (!item) {
    return (
      <div className="erp-card p-3.5 opacity-60">
        <div className="flex items-center justify-between text-[11px] font-medium text-[var(--erp-muted)]">
          <span>{label}</span>
          <Info className="w-3 h-3" />
        </div>
        <div className="text-sm font-medium mt-2 text-[var(--erp-muted)]">Ẩn theo phân quyền</div>
      </div>
    )
  }

  const valueText =
    format === 'money'
      ? formatCompactMoney(item.value)
      : format === 'percent'
        ? `${item.value}%`
        : item.value.toLocaleString('vi-VN')
  const fullValueText =
    format === 'money' ? formatMoney(item.value) : valueText
  const prevText =
    format === 'money'
      ? formatCompactMoney(item.prev)
      : format === 'percent'
        ? `${item.prev}%`
        : item.prev.toLocaleString('vi-VN')

  const isPositive = (item.growth ?? 0) >= 0

  const card = (
    <div
      title={fullValueText}
      className="erp-card p-3.5 h-full flex flex-col justify-between hover:border-[var(--erp-primary-border)] transition-colors group"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11.5px] font-medium text-[var(--erp-muted)] truncate">{label}</span>
        <span
          title={tooltip}
          className="text-[var(--erp-muted-light)] hover:text-[var(--erp-ink)] cursor-help shrink-0"
        >
          <Info className="w-3 h-3" />
        </span>
      </div>

      <div className="flex items-end justify-between gap-2 mt-1.5">
        <div className="min-w-0">
          <div className="text-[20px] font-semibold tracking-tight tabular-nums leading-tight text-[var(--erp-ink)]">
            {valueText}
          </div>
          <div className="flex items-center gap-1.5 mt-1.5 text-[11px]">
            {item.growth !== null && (
              <span
                className={`inline-flex items-center gap-0.5 px-1.5 py-[1px] rounded font-medium tabular-nums ${
                  isPositive
                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                    : 'bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-300'
                }`}
              >
                {isPositive ? <TrendingUp className="w-2.5 h-2.5" /> : <TrendingDown className="w-2.5 h-2.5" />}
                {isPositive ? '+' : ''}
                {item.growth}%
              </span>
            )}
            <span className="text-[var(--erp-muted)] truncate">vs {prevText}</span>
          </div>
        </div>

        {sparkData && sparkKey && sparkData.length > 1 && (
          <div className="w-16 h-9 shrink-0 opacity-85 group-hover:opacity-100">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={sparkData}>
                <Line
                  type="monotone"
                  dataKey={sparkKey}
                  stroke={sparkColor}
                  strokeWidth={1.75}
                  dot={false}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  )

  return href ? <Link href={href} className="block h-full">{card}</Link> : card
}

const CHART_TOOLTIP_STYLE = {
  backgroundColor: 'var(--erp-surface)',
  border: '1px solid var(--erp-border)',
  borderRadius: '8px',
  fontSize: '12px',
  color: 'var(--erp-ink)',
  boxShadow: 'var(--erp-shadow-md)',
}

export default function DashboardPage() {
  const { session, hasPerm } = useErp()
  const [tab, setTab] = useState<DashTab>('overview')
  const [preset, setPreset] = useState('12m')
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

  const tabs: Array<{ key: DashTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { key: 'overview', label: 'Tổng quan', icon: LayoutGrid },
    { key: 'sales', label: 'Bán hàng', icon: ShoppingBag },
    ...(hasPerm(['finance:view', 'debt:view', 'profit:view']) ? [{ key: 'finance' as DashTab, label: 'Tài chính', icon: Wallet }] : []),
    { key: 'inventory', label: 'Kho hàng', icon: Boxes },
    { key: 'technical', label: 'Kỹ thuật', icon: Wrench },
  ]

  const heatmapDays = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']
  const heatmapSlots = ['8-11h', '11-14h', '14-17h', '17-21h']
  const maxHeat = Math.max(1, ...(charts?.heatmap?.map((c: { value: number }) => c.value) ?? [1]))

  return (
    <ErpShell>
      <PageHeader
        title="Tổng quan kinh doanh"
        subtitle={`Phân tích trực tiếp từ database • ${session?.company.name} • Loại trừ giao dịch nội bộ`}
        actions={
          <>
            <button type="button" onClick={load} className="erp-btn erp-btn-outline erp-btn-sm">
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Làm mới
            </button>
            {hasPerm('reports:view') && (
              <Link href="/reports" className="erp-btn erp-btn-primary erp-btn-sm">
                Xuất báo cáo <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            )}
          </>
        }
      />

      {/* Unified Filter Bar */}
      <div className="erp-card px-3 py-2 mb-4 flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap items-center gap-1">
          {[
            { k: 'today', l: 'Hôm nay' },
            { k: '7d', l: '7 ngày' },
            { k: '30d', l: '30 ngày' },
            { k: 'month', l: 'Tháng này' },
            { k: 'quarter', l: 'Quý này' },
            { k: 'year', l: 'Năm nay' },
            { k: '12m', l: '12 tháng' },
            { k: 'custom', l: 'Tùy chỉnh' },
          ].map((p) => (
            <button
              key={p.k}
              type="button"
              onClick={() => setPreset(p.k)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                preset === p.k
                  ? 'bg-[var(--erp-primary-soft)] text-[var(--erp-primary)] border border-[var(--erp-primary-border)]'
                  : 'text-[var(--erp-muted)] hover:text-[var(--erp-ink)] hover:bg-[var(--erp-surface-hover)] border border-transparent'
              }`}
            >
              {p.l}
            </button>
          ))}
        </div>

        {preset === 'custom' && (
          <div className="flex items-center gap-1.5">
            <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="erp-input py-1 text-xs" />
            <span className="text-xs text-[var(--erp-muted)]">→</span>
            <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="erp-input py-1 text-xs" />
          </div>
        )}

        <div className="flex-1" />

        <div className="flex flex-wrap items-center gap-1.5">
          <select aria-label="Lọc danh mục" value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="erp-input py-1 text-xs max-w-[150px]">
            <option value="">Mọi danh mục</option>
            {filterOpts?.categories?.map((c: { id: string; name: string }) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <select aria-label="Lọc nhân viên" value={staffId} onChange={(e) => setStaffId(e.target.value)} className="erp-input py-1 text-xs max-w-[150px]">
            <option value="">Mọi nhân viên</option>
            {filterOpts?.users?.map((u: { id: string; name: string }) => (
              <option key={u.id} value={u.id}>{u.name}</option>
            ))}
          </select>
          <select aria-label="Lọc phương thức thanh toán" value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className="erp-input py-1 text-xs">
            <option value="">Mọi TT</option>
            <option value="CASH">Tiền mặt</option>
            <option value="BANK_TRANSFER">Chuyển khoản</option>
            <option value="QR">QR</option>
            <option value="CARD">Thẻ</option>
          </select>
        </div>
      </div>

      {/* BI Category Tabs */}
      <div className="erp-tabs mb-4" role="tablist" aria-label="Phân nhóm báo cáo">
        {tabs.map((t) => {
          const Icon = t.icon
          const active = tab === t.key
          return (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(t.key)}
              className={`erp-tab ${active ? 'erp-tab-active' : ''}`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          )
        })}
      </div>

      {error && <ErrorBanner message={error} onRetry={load} />}
      {loading && !data ? (
        <div className="erp-card"><LoadingState rows={6} /></div>
      ) : data ? (
        <div className="space-y-4">
          {/* ==================== TAB: TỔNG QUAN ==================== */}
          {tab === 'overview' && (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <KpiCard label="Doanh thu thuần" item={kpis.netRevenue} tooltip="Tổng đơn hoàn tất sau giảm giá" href="/sales" sparkData={charts.timeline} sparkKey="revenue" sparkColor="#2563eb" />
                <KpiCard label="Lợi nhuận gộp" item={kpis.grossProfit} tooltip="Doanh thu thuần − Giá vốn" sparkData={charts.timeline} sparkKey="profit" sparkColor="#059669" />
                <KpiCard label="Tổng đơn hàng" item={kpis.totalOrders} format="number" tooltip="Số đơn hợp lệ (không gồm hủy)" href="/sales" sparkData={charts.timeline} sparkKey="orders" sparkColor="#7c3aed" />
                <KpiCard label="Công nợ phải thu" item={kpis.receivable} tooltip="Dư nợ khách hàng chưa thu" href="/finance?tab=debts" />
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
                <div className="xl:col-span-8 erp-card p-4">
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <h2 className="text-sm font-semibold">Doanh thu & Lợi nhuận theo thời gian</h2>
                      <p className="text-[11px] text-[var(--erp-muted)]">So sánh xu hướng doanh thu thuần và lợi nhuận gộp trong kỳ</p>
                    </div>
                  </div>
                  <div className="h-[290px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={charts.timeline}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--erp-border)" vertical={false} />
                        <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'var(--erp-muted)' }} axisLine={false} tickLine={false} />
                        <YAxis tickFormatter={formatCompactMoney} tick={{ fontSize: 11, fill: 'var(--erp-muted)' }} axisLine={false} tickLine={false} width={58} />
                        <Tooltip contentStyle={CHART_TOOLTIP_STYLE} formatter={(v) => formatMoney(Number(v ?? 0))} />
                        <Legend wrapperStyle={{ fontSize: 11 }} />
                        <Area type="monotone" dataKey="revenue" name="Doanh thu" stroke="#2563eb" fill="#2563eb" fillOpacity={0.1} strokeWidth={2} />
                        <Area type="monotone" dataKey="profit" name="Lợi nhuận gộp" stroke="#059669" fill="#059669" fillOpacity={0.1} strokeWidth={2} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="xl:col-span-4 erp-card p-4 flex flex-col">
                  <h2 className="text-sm font-semibold mb-1">So sánh chi nhánh</h2>
                  <p className="text-[11px] text-[var(--erp-muted)] mb-3">Doanh thu thuần theo từng chi nhánh</p>
                  <div className="flex-1 min-h-[240px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={charts.branchStats} layout="vertical" margin={{ left: 0, right: 12 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--erp-border)" horizontal={false} />
                        <XAxis type="number" tickFormatter={formatCompactMoney} tick={{ fontSize: 10, fill: 'var(--erp-muted)' }} axisLine={false} tickLine={false} />
                        <YAxis type="category" dataKey="name" width={115} tick={{ fontSize: 11, fill: 'var(--erp-ink)' }} axisLine={false} tickLine={false} />
                        <Tooltip contentStyle={CHART_TOOLTIP_STYLE} formatter={(v) => formatMoney(Number(v ?? 0))} />
                        <Bar dataKey="revenue" name="Doanh thu" fill="#2563eb" radius={[0, 4, 4, 0]} barSize={22} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              {/* Action Queues & Highlights */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="erp-card overflow-hidden">
                  <div className="px-4 py-2.5 border-b border-[var(--erp-border)] flex items-center justify-between">
                    <h3 className="text-xs font-semibold flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-amber-500" /> Việc cần xử lý
                    </h3>
                    <StatusBadge label={`${tables.pendingApprovals.length + tables.overdueDebts.length + tables.overdueRepairs.length} mục`} tone="amber" />
                  </div>
                  <div className="divide-y divide-[var(--erp-border)] max-h-[260px] overflow-y-auto">
                    {tables.pendingApprovals.slice(0, 4).map((a: { id: string; code: string; type: string; label: string; amount: number; href: string }) => (
                      <Link key={`pa-${a.id}`} href={a.href} className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-[var(--erp-surface-hover)] text-xs">
                        <div className="min-w-0">
                          <div className="font-medium truncate"><span className="font-mono text-blue-600">{a.code}</span> · {a.label}</div>
                          <div className="text-[11px] text-[var(--erp-muted)]">Chờ phê duyệt ({a.type})</div>
                        </div>
                        <span className="font-semibold tabular-nums shrink-0">{formatMoney(a.amount)}</span>
                      </Link>
                    ))}
                    {tables.overdueRepairs.slice(0, 3).map((r: { id: string; ticketCode: string; deviceName: string; customerName: string; dueAt: string }) => (
                      <Link key={`rep-${r.id}`} href="/repairs" className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-[var(--erp-surface-hover)] text-xs">
                        <div className="min-w-0">
                          <div className="font-medium truncate"><span className="font-mono text-red-600">{r.ticketCode}</span> · {r.deviceName}</div>
                          <div className="text-[11px] text-[var(--erp-muted)]">{r.customerName}</div>
                        </div>
                        <StatusBadge label={`Hẹn ${formatDateShort(r.dueAt)}`} tone="red" />
                      </Link>
                    ))}
                    {tables.pendingApprovals.length === 0 && tables.overdueRepairs.length === 0 && (
                      <div className="py-8 text-center text-xs text-[var(--erp-muted)]">
                        <CheckCircle2 className="w-4 h-4 inline mr-1.5 text-emerald-500" /> Không có công việc tồn đọng.
                      </div>
                    )}
                  </div>
                </div>

                <div className="erp-card overflow-hidden">
                  <div className="px-4 py-2.5 border-b border-[var(--erp-border)] flex items-center justify-between">
                    <h3 className="text-xs font-semibold">Top sản phẩm bán chạy</h3>
                    <Link href="/products" className="text-[11px] text-blue-600 hover:underline">Xem sản phẩm →</Link>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="erp-table">
                      <thead><tr><th>Sản phẩm</th><th className="text-right">SL</th><th className="text-right">Doanh thu</th></tr></thead>
                      <tbody>
                        {tables.topSellingProducts.slice(0, 5).map((p: { sku: string; name: string; qty: number; revenue: number }, i: number) => (
                          <tr key={i}>
                            <td><div className="font-medium text-xs truncate max-w-[240px]">{p.name}</div><div className="text-[10.5px] font-mono text-[var(--erp-muted)]">{p.sku}</div></td>
                            <td className="text-right tabular-nums text-xs">{p.qty}</td>
                            <td className="text-right tabular-nums text-xs font-semibold">{formatMoney(p.revenue)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* ==================== TAB: BÁN HÀNG ==================== */}
          {tab === 'sales' && (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <KpiCard label="Giá trị đơn TB" item={kpis.avgOrderValue} tooltip="Doanh thu thuần / Số đơn hoàn tất" />
                <KpiCard label="Tỷ lệ hoàn thành" item={kpis.completionRate} format="percent" tooltip="Đơn hoàn tất / Tổng đơn" />
                <KpiCard label="Tỷ lệ trả hàng" item={kpis.returnRate} format="percent" tooltip="Đơn trả hàng / Đơn hợp lệ" />
                <KpiCard label="Khách quay lại" item={kpis.returningCustomers} format="number" tooltip="Khách đã từng mua trước kỳ này" href="/crm" />
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className="erp-card p-4">
                  <h3 className="text-sm font-semibold mb-2">Doanh thu theo danh mục</h3>
                  <div className="h-60">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={charts.byCategory} dataKey="value" nameKey="name" innerRadius={46} outerRadius={78} paddingAngle={2}>
                          {charts.byCategory.map((_: unknown, idx: number) => <Cell key={idx} fill={COLORS[idx % COLORS.length]} />)}
                        </Pie>
                        <Tooltip contentStyle={CHART_TOOLTIP_STYLE} formatter={(v) => formatMoney(Number(v ?? 0))} />
                        <Legend wrapperStyle={{ fontSize: 10 }} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="erp-card p-4">
                  <h3 className="text-sm font-semibold mb-2">Phương thức thanh toán</h3>
                  <div className="h-60">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={charts.byPaymentMethod} dataKey="value" nameKey="name" innerRadius={46} outerRadius={78} paddingAngle={2}>
                          {charts.byPaymentMethod.map((_: unknown, idx: number) => <Cell key={idx} fill={COLORS[idx % COLORS.length]} />)}
                        </Pie>
                        <Tooltip contentStyle={CHART_TOOLTIP_STYLE} formatter={(v) => formatMoney(Number(v ?? 0))} />
                        <Legend wrapperStyle={{ fontSize: 10 }} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="erp-card p-4">
                  <h3 className="text-sm font-semibold mb-2">Doanh thu theo nguồn bán</h3>
                  <div className="h-60">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={charts.bySource}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--erp-border)" vertical={false} />
                        <XAxis dataKey="name" tick={{ fontSize: 10, fill: 'var(--erp-muted)' }} axisLine={false} tickLine={false} />
                        <YAxis tickFormatter={formatCompactMoney} tick={{ fontSize: 10, fill: 'var(--erp-muted)' }} axisLine={false} tickLine={false} width={48} />
                        <Tooltip contentStyle={CHART_TOOLTIP_STYLE} formatter={(v) => formatMoney(Number(v ?? 0))} />
                        <Bar dataKey="value" name="Doanh thu" fill="#2563eb" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="erp-card p-4">
                  <h3 className="text-sm font-semibold mb-2">Heatmap thời điểm bán hàng</h3>
                  <div className="overflow-x-auto">
                    <table className="w-full text-[11px] border-separate border-spacing-1">
                      <thead>
                        <tr>
                          <th className="w-9" />
                          {heatmapSlots.map((sl) => <th key={sl} className="text-center font-medium text-[var(--erp-muted)]">{sl}</th>)}
                        </tr>
                      </thead>
                      <tbody>
                        {heatmapDays.map((day) => (
                          <tr key={day}>
                            <td className="font-medium text-[var(--erp-muted)]">{day}</td>
                            {heatmapSlots.map((slot) => {
                              const cell = charts.heatmap.find((h: { day: string; slot: string }) => h.day === day && h.slot === slot)
                              const ratio = cell ? cell.value / maxHeat : 0
                              const alpha = Math.max(0.06, Math.min(0.92, ratio))
                              return (
                                <td
                                  key={slot}
                                  title={`${day} ${slot}: ${cell?.count ?? 0} đơn · ${formatMoney(cell?.value ?? 0)}`}
                                  className="h-8 rounded text-center font-medium tabular-nums"
                                  style={{ backgroundColor: `rgba(37, 99, 235, ${alpha})`, color: alpha > 0.45 ? '#fff' : 'var(--erp-ink)' }}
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

                <div className="erp-card p-4">
                  <h3 className="text-sm font-semibold mb-2">Hiệu suất nhân viên bán hàng</h3>
                  <div className="h-56">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={charts.byStaff.slice(0, 6)} layout="vertical">
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--erp-border)" horizontal={false} />
                        <XAxis type="number" tickFormatter={formatCompactMoney} tick={{ fontSize: 10, fill: 'var(--erp-muted)' }} axisLine={false} tickLine={false} />
                        <YAxis type="category" dataKey="name" width={110} tick={{ fontSize: 11, fill: 'var(--erp-ink)' }} axisLine={false} tickLine={false} />
                        <Tooltip contentStyle={CHART_TOOLTIP_STYLE} formatter={(v) => formatMoney(Number(v ?? 0))} />
                        <Bar dataKey="revenue" name="Doanh thu" fill="#7c3aed" radius={[0, 4, 4, 0]} barSize={18} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* ==================== TAB: TÀI CHÍNH ==================== */}
          {tab === 'finance' && (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <KpiCard label="Giá vốn hàng bán" item={kpis.cogs} tooltip="Tổng giá vốn các đơn hoàn tất" />
                <KpiCard label="Chi phí vận hành" item={kpis.operatingExpense} tooltip="Tổng chi phí thuê, lương, điện nước, marketing" href="/finance?tab=expenses" />
                <KpiCard label="Lợi nhuận ròng (QT)" item={kpis.netProfit} tooltip="Lợi nhuận gộp − Chi phí vận hành" />
                <KpiCard label="Công nợ phải trả" item={kpis.payable} tooltip="Dư nợ nhà cung cấp chưa thanh toán" href="/finance?tab=debts" />
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="erp-card p-4">
                  <h3 className="text-sm font-semibold mb-2">Dòng tiền vào và ra</h3>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={charts.timeline}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--erp-border)" vertical={false} />
                        <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'var(--erp-muted)' }} axisLine={false} tickLine={false} />
                        <YAxis tickFormatter={formatCompactMoney} tick={{ fontSize: 11, fill: 'var(--erp-muted)' }} axisLine={false} tickLine={false} width={56} />
                        <Tooltip contentStyle={CHART_TOOLTIP_STYLE} formatter={(v) => formatMoney(Number(v ?? 0))} />
                        <Legend wrapperStyle={{ fontSize: 11 }} />
                        <Bar dataKey="cashIn" name="Tiền vào" fill="#059669" radius={[3, 3, 0, 0]} />
                        <Bar dataKey="cashOut" name="Tiền ra" fill="#dc2626" radius={[3, 3, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="erp-card p-4">
                  <h3 className="text-sm font-semibold mb-2">Phân nhóm tuổi nợ</h3>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={charts.agingBuckets}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--erp-border)" vertical={false} />
                        <XAxis dataKey="bucket" tick={{ fontSize: 11, fill: 'var(--erp-muted)' }} axisLine={false} tickLine={false} />
                        <YAxis tickFormatter={formatCompactMoney} tick={{ fontSize: 11, fill: 'var(--erp-muted)' }} axisLine={false} tickLine={false} width={56} />
                        <Tooltip contentStyle={CHART_TOOLTIP_STYLE} formatter={(v) => formatMoney(Number(v ?? 0))} />
                        <Legend wrapperStyle={{ fontSize: 11 }} />
                        <Bar dataKey="receivable" name="Phải thu" fill="#d97706" radius={[3, 3, 0, 0]} />
                        <Bar dataKey="payable" name="Phải trả" fill="#dc2626" radius={[3, 3, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              <div className="erp-card overflow-hidden">
                <div className="px-4 py-2.5 border-b border-[var(--erp-border)] flex items-center justify-between">
                  <h3 className="text-xs font-semibold">Danh sách công nợ quá hạn</h3>
                  <Link href="/finance?tab=debts" className="text-[11px] text-blue-600 hover:underline">Đối soát công nợ →</Link>
                </div>
                <div className="overflow-x-auto">
                  <table className="erp-table">
                    <thead><tr><th>Chứng từ</th><th>Đối tượng</th><th>Loại</th><th>Hạn</th><th className="text-right">Còn lại</th></tr></thead>
                    <tbody>
                      {tables.overdueDebts.length === 0 ? (
                        <tr><td colSpan={5} className="text-center text-xs text-[var(--erp-muted)] py-6">Không có công nợ quá hạn.</td></tr>
                      ) : tables.overdueDebts.map((d: { code: string; partyName: string; type: string; remaining: number; overdueDays: number }, i: number) => (
                        <tr key={i}>
                          <td className="font-mono text-xs">{d.code}</td>
                          <td className="text-xs font-medium">{d.partyName}</td>
                          <td><StatusBadge label={d.type === 'RECEIVABLE' ? 'Phải thu' : 'Phải trả'} tone={d.type === 'RECEIVABLE' ? 'amber' : 'purple'} /></td>
                          <td><StatusBadge label={`Quá hạn ${d.overdueDays} ngày`} tone="red" /></td>
                          <td className="text-right tabular-nums text-xs font-semibold text-red-600">{formatMoney(d.remaining)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}

          {/* ==================== TAB: KHO HÀNG ==================== */}
          {tab === 'inventory' && (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <KpiCard label="Giá trị tồn kho" item={kpis.inventoryValue} tooltip="∑ (Tồn thực tế × Giá vốn BQ)" href="/inventory" />
                <div className="erp-card p-3.5">
                  <div className="text-[11.5px] font-medium text-[var(--erp-muted)]">Cảnh báo sắp hết</div>
                  <div className="text-[20px] font-semibold tabular-nums mt-1.5 text-amber-600">{tables.lowStock.length}</div>
                  <div className="text-[11px] text-[var(--erp-muted)] mt-1">SKU dưới định mức</div>
                </div>
                <div className="erp-card p-3.5">
                  <div className="text-[11.5px] font-medium text-[var(--erp-muted)]">Hàng bán chậm</div>
                  <div className="text-[20px] font-semibold tabular-nums mt-1.5">{tables.slowMovingProducts.length}</div>
                  <div className="text-[11px] text-[var(--erp-muted)] mt-1">Chưa phát sinh bán trong kỳ</div>
                </div>
                <Link href="/inventory?tab=transfers" className="erp-card p-3.5 hover:border-[var(--erp-primary-border)] flex flex-col justify-between">
                  <div className="text-[11.5px] font-medium text-[var(--erp-muted)]">Quản lý kho</div>
                  <div className="text-sm font-semibold text-blue-600 mt-2">Chuyển kho / Điều chỉnh →</div>
                </Link>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="erp-card p-4">
                  <h3 className="text-sm font-semibold mb-2">Cơ cấu giá trị tồn kho theo danh mục</h3>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={charts.inventoryByCategory}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--erp-border)" vertical={false} />
                        <XAxis dataKey="name" tick={{ fontSize: 10, fill: 'var(--erp-muted)' }} axisLine={false} tickLine={false} />
                        <YAxis tickFormatter={formatCompactMoney} tick={{ fontSize: 10, fill: 'var(--erp-muted)' }} axisLine={false} tickLine={false} width={54} />
                        <Tooltip contentStyle={CHART_TOOLTIP_STYLE} formatter={(v) => formatMoney(Number(v ?? 0))} />
                        <Bar dataKey="value" name="Giá trị tồn" fill="#0f766e" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="erp-card overflow-hidden">
                  <div className="px-4 py-2.5 border-b border-[var(--erp-border)] flex items-center justify-between">
                    <h3 className="text-xs font-semibold flex items-center gap-1.5"><AlertTriangle className="w-3.5 h-3.5 text-amber-500" /> Sản phẩm sắp hết hàng</h3>
                    <Link href="/inventory" className="text-[11px] text-blue-600 hover:underline">Mở kho →</Link>
                  </div>
                  <div className="overflow-x-auto max-h-64">
                    <table className="erp-table">
                      <thead><tr><th>Sản phẩm</th><th className="text-right">Tồn</th><th className="text-right">Tối thiểu</th></tr></thead>
                      <tbody>
                        {tables.lowStock.length === 0 ? (
                          <tr><td colSpan={3} className="text-center text-xs text-[var(--erp-muted)] py-6">Đủ định mức tồn kho.</td></tr>
                        ) : tables.lowStock.map((p: { sku: string; name: string; onHand: number; minStock: number }, i: number) => (
                          <tr key={i}>
                            <td><div className="text-xs font-medium">{p.name}</div><div className="text-[10.5px] font-mono text-[var(--erp-muted)]">{p.sku}</div></td>
                            <td className="text-right"><StatusBadge label={String(p.onHand)} tone={p.onHand === 0 ? 'red' : 'amber'} /></td>
                            <td className="text-right tabular-nums text-xs text-[var(--erp-muted)]">{p.minStock}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* ==================== TAB: KỸ THUẬT ==================== */}
          {tab === 'technical' && (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <KpiCard label="Doanh thu sửa chữa" item={kpis.repairRevenue} tooltip="Tổng doanh thu kênh dịch vụ sửa chữa" href="/repairs" />
                <div className="erp-card p-3.5">
                  <div className="text-[11.5px] font-medium text-[var(--erp-muted)]">Phiếu trễ hẹn</div>
                  <div className="text-[20px] font-semibold tabular-nums mt-1.5 text-red-600">{tables.overdueRepairs.length}</div>
                  <div className="text-[11px] text-[var(--erp-muted)] mt-1">Cần ưu tiên xử lý</div>
                </div>
                <div className="erp-card p-3.5">
                  <div className="text-[11.5px] font-medium text-[var(--erp-muted)]">Sắp hết bảo hành</div>
                  <div className="text-[20px] font-semibold tabular-nums mt-1.5 text-amber-600">{tables.expiringWarranties.length}</div>
                  <div className="text-[11px] text-[var(--erp-muted)] mt-1">Trong 30 ngày tới</div>
                </div>
                <Link href="/pc-builder" className="erp-card p-3.5 hover:border-[var(--erp-primary-border)] flex flex-col justify-between">
                  <div className="text-[11.5px] font-medium text-[var(--erp-muted)]">Công cụ cấu hình</div>
                  <div className="text-sm font-semibold text-blue-600 mt-2">Mở Lắp ráp máy tính →</div>
                </Link>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="erp-card p-4">
                  <h3 className="text-sm font-semibold mb-2">Tiến độ phiếu sửa chữa</h3>
                  <div className="h-60">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={charts.repairBreakdown} dataKey="value" nameKey="name" innerRadius={46} outerRadius={78} paddingAngle={2}>
                          {charts.repairBreakdown.map((_: unknown, idx: number) => (
                            <Cell key={idx} fill={['#059669', '#2563eb', '#d97706', '#dc2626'][idx % 4]} />
                          ))}
                        </Pie>
                        <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                        <Legend wrapperStyle={{ fontSize: 11 }} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="erp-card overflow-hidden">
                  <div className="px-4 py-2.5 border-b border-[var(--erp-border)] flex items-center justify-between">
                    <h3 className="text-xs font-semibold">Phiếu sửa chữa trễ hẹn</h3>
                    <Link href="/repairs" className="text-[11px] text-blue-600 hover:underline">Bảng tiến độ →</Link>
                  </div>
                  <div className="overflow-x-auto max-h-60">
                    <table className="erp-table">
                      <thead><tr><th>Mã phiếu</th><th>Thiết bị / Khách</th><th>Hẹn trả</th></tr></thead>
                      <tbody>
                        {tables.overdueRepairs.length === 0 ? (
                          <tr><td colSpan={3} className="text-center text-xs text-[var(--erp-muted)] py-6">Không có phiếu trễ hẹn.</td></tr>
                        ) : tables.overdueRepairs.map((r: { id: string; ticketCode: string; deviceName: string; customerName: string; dueAt: string }) => (
                          <tr key={r.id}>
                            <td className="font-mono text-xs font-medium text-blue-600">{r.ticketCode}</td>
                            <td><div className="text-xs font-medium">{r.deviceName}</div><div className="text-[10.5px] text-[var(--erp-muted)]">{r.customerName}</div></td>
                            <td><StatusBadge label={formatDateShort(r.dueAt)} tone="red" /></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      ) : null}
    </ErpShell>
  )
}
