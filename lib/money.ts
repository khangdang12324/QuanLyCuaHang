/**
 * Exact VND integer currency helpers.
 * VND has no decimal subunit in retail/ERP operations, so BigInt in DB
 * guarantees zero floating-point drift and avoids 32-bit Int overflow.
 */

export function toBigInt(value: number | bigint | string | null | undefined): bigint {
  if (value === null || value === undefined || value === '') return 0n
  if (typeof value === 'bigint') return value
  if (typeof value === 'string') {
    const cleaned = value.trim().replace(/[^\d-]/g, '')
    if (!cleaned || cleaned === '-') return 0n
    return BigInt(cleaned)
  }
  if (!Number.isFinite(value)) return 0n
  return BigInt(Math.round(value))
}

export function toSafeNumber(value: bigint | number | string | null | undefined): number {
  if (value === null || value === undefined) return 0
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0
  if (typeof value === 'string') return Number(value) || 0
  const max = BigInt(Number.MAX_SAFE_INTEGER)
  const min = BigInt(Number.MIN_SAFE_INTEGER)
  if (value > max || value < min) {
    throw new Error('Monetary value exceeds safe JavaScript integer range')
  }
  return Number(value)
}

export function formatVND(value: bigint | number | string | null | undefined): string {
  const n = typeof value === 'bigint' ? Number(value) : Number(value ?? 0)
  return `${n.toLocaleString('vi-VN')} ₫`
}

export function formatCompactVND(value: bigint | number): string {
  const n = typeof value === 'bigint' ? Number(value) : value
  const abs = Math.abs(n)
  if (abs >= 1_000_000_000) return `${(n / 1_000_000_000).toLocaleString('vi-VN', { maximumFractionDigits: 2 })} tỷ`
  if (abs >= 1_000_000) return `${(n / 1_000_000).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} tr`
  if (abs >= 1_000) return `${(n / 1_000).toLocaleString('vi-VN', { maximumFractionDigits: 0 })}k`
  return String(n)
}

/**
 * Recursively converts BigInt fields to JS numbers and Date objects to ISO strings
 * so API JSON responses serialize cleanly without crashing JSON.stringify.
 */
export function serializeJson<T>(data: T): T {
  return JSON.parse(
    JSON.stringify(data, (_key, val) => {
      if (typeof val === 'bigint') return Number(val)
      return val
    })
  ) as T
}
