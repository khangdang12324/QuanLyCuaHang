'use client'

import React from 'react'
import { labelVi } from '@/lib/labels-vi'
import { Inbox, AlertCircle, RefreshCw } from 'lucide-react'

export function PageHeader({
  title,
  subtitle,
  badge,
  actions,
}: {
  title: string
  subtitle?: string
  badge?: React.ReactNode
  actions?: React.ReactNode
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
      <div className="min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <h1 className="text-[18px] font-semibold tracking-tight text-[var(--erp-ink)] leading-tight">
            {title}
          </h1>
          {badge}
        </div>
        {subtitle && (
          <p className="text-xs text-[var(--erp-muted)] mt-0.5 leading-relaxed">{subtitle}</p>
        )}
      </div>
      {actions && (
        <div className="flex items-center flex-wrap gap-2 shrink-0">{actions}</div>
      )}
    </div>
  )
}

export type BadgeTone = 'neutral' | 'blue' | 'green' | 'amber' | 'red' | 'purple'

export function StatusBadge({
  label,
  tone = 'neutral',
  dot = false,
}: {
  label: string
  tone?: BadgeTone
  dot?: boolean
}) {
  const styles: Record<BadgeTone, string> = {
    neutral:
      'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800/80 dark:text-slate-300 dark:border-slate-700',
    blue:
      'bg-blue-50 text-blue-700 border-blue-200/80 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800/70',
    green:
      'bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/70',
    amber:
      'bg-amber-50 text-amber-700 border-amber-200/80 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/70',
    red:
      'bg-red-50 text-red-700 border-red-200/80 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800/70',
    purple:
      'bg-violet-50 text-violet-700 border-violet-200/80 dark:bg-violet-950/60 dark:text-violet-300 dark:border-violet-800/70',
  }
  const dotColors: Record<BadgeTone, string> = {
    neutral: 'bg-slate-400',
    blue: 'bg-blue-500',
    green: 'bg-emerald-500',
    amber: 'bg-amber-500',
    red: 'bg-red-500',
    purple: 'bg-violet-500',
  }
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium border whitespace-nowrap leading-snug ${styles[tone]}`}
    >
      {dot && <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotColors[tone]}`} />}
      {labelVi(label)}
    </span>
  )
}

export function EmptyState({
  title = 'Chưa có dữ liệu',
  description = 'Không tìm thấy bản ghi phù hợp với bộ lọc hiện tại.',
  icon: Icon = Inbox,
  action,
}: {
  title?: string
  description?: string
  icon?: React.ComponentType<{ className?: string }>
  action?: React.ReactNode
}) {
  return (
    <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
      <div className="w-10 h-10 rounded-full bg-[var(--erp-surface-muted)] border border-[var(--erp-border)] flex items-center justify-center mb-3 text-[var(--erp-muted)]">
        <Icon className="w-4 h-4" />
      </div>
      <div className="text-sm font-medium text-[var(--erp-ink)]">{title}</div>
      <div className="text-xs text-[var(--erp-muted)] mt-1 max-w-sm">{description}</div>
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function LoadingState({ label = 'Đang tải dữ liệu…', rows = 5 }: { label?: string; rows?: number }) {
  return (
    <div className="p-4 space-y-2.5" role="status" aria-label={label}>
      <div className="flex items-center gap-2 mb-3">
        <div className="erp-skeleton h-4 w-40" />
        <div className="erp-skeleton h-4 w-20 ml-auto" />
      </div>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-3">
          <div className="erp-skeleton h-8 flex-1" />
          <div className="erp-skeleton h-8 w-24 hidden sm:block" />
          <div className="erp-skeleton h-8 w-20" />
        </div>
      ))}
    </div>
  )
}

export function ErrorBanner({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div
      role="alert"
      className="erp-panel border-red-200 bg-red-50/70 dark:bg-red-950/30 dark:border-red-900/70 px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs text-red-700 dark:text-red-300 mb-4"
    >
      <div className="flex items-center gap-2 min-w-0">
        <AlertCircle className="w-4 h-4 shrink-0" />
        <span className="truncate">{message}</span>
      </div>
      {onRetry && (
        <button type="button" onClick={onRetry} className="erp-btn erp-btn-outline erp-btn-sm shrink-0">
          <RefreshCw className="w-3 h-3" /> Thử lại
        </button>
      )}
    </div>
  )
}

export function StatChip({
  label,
  value,
  tone = 'neutral',
}: {
  label: string
  value: string | number
  tone?: BadgeTone
}) {
  return (
    <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md bg-[var(--erp-surface)] border border-[var(--erp-border)] text-xs">
      <span className="text-[var(--erp-muted)]">{label}</span>
      <span className={`font-semibold tabular-nums ${
        tone === 'red' ? 'text-red-600 dark:text-red-400' :
        tone === 'green' ? 'text-emerald-600 dark:text-emerald-400' :
        tone === 'amber' ? 'text-amber-600 dark:text-amber-400' :
        tone === 'blue' ? 'text-blue-600 dark:text-blue-400' :
        'text-[var(--erp-ink)]'
      }`}>
        {value}
      </span>
    </div>
  )
}

export function formatMoney(n: number | null | undefined): string {
  if (n === null || n === undefined) return '—'
  return `${Math.round(n).toLocaleString('vi-VN')} ₫`
}

export function formatCompactMoney(n: number | null | undefined): string {
  if (n === null || n === undefined) return '—'
  const abs = Math.abs(n)
  if (abs >= 1e9) return `${(n / 1e9).toLocaleString('vi-VN', { maximumFractionDigits: 2 })} tỷ`
  if (abs >= 1e6) return `${(n / 1e6).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} tr`
  if (abs >= 1e3) return `${(n / 1e3).toLocaleString('vi-VN', { maximumFractionDigits: 0 })}k`
  return String(Math.round(n))
}

export function formatDateShort(input: string | Date | null | undefined): string {
  if (!input) return '—'
  const d = typeof input === 'string' ? new Date(input) : input
  if (Number.isNaN(d.getTime())) return '—'
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(d)
}

export function formatDateTimeShort(input: string | Date | null | undefined): string {
  if (!input) return '—'
  const d = typeof input === 'string' ? new Date(input) : input
  if (Number.isNaN(d.getTime())) return '—'
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(d)
}
