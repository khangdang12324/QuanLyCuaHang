export const APP_TIMEZONE = 'Asia/Ho_Chi_Minh'

export function formatDateVN(input: Date | string | null | undefined): string {
  if (!input) return '—'
  const d = typeof input === 'string' ? new Date(input) : input
  if (Number.isNaN(d.getTime())) return '—'
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: APP_TIMEZONE,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(d)
}

export function formatDateTimeVN(input: Date | string | null | undefined): string {
  if (!input) return '—'
  const d = typeof input === 'string' ? new Date(input) : input
  if (Number.isNaN(d.getTime())) return '—'
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: APP_TIMEZONE,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(d)
}

export function todayISODate(): string {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: APP_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}

export function normalizeVietnamese(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim()
}

export function escapeCsvCell(value: unknown): string {
  const s = String(value ?? '')
  const safe = /^[\s]*[=+\-@]/.test(s) ? `'${s}` : s
  return `"${safe.replaceAll('"', '""')}"`
}

export function calcGrowthPct(current: number, previous: number): number | null {
  if (previous === 0) return current === 0 ? 0 : null
  return Number((((current - previous) / Math.abs(previous)) * 100).toFixed(1))
}

export function generateCode(prefix: string, seq?: number): string {
  const rand = Math.floor(1000 + Math.random() * 9000)
  const ts = Date.now().toString(36).toUpperCase().slice(-4)
  if (seq !== undefined) {
    return `${prefix}${String(seq).padStart(5, '0')}`
  }
  return `${prefix}-${ts}${rand}`
}

export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ')
}
