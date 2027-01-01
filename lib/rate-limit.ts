/**
 * Simple in-memory sliding-window rate limiter for auth & sensitive endpoints.
 * In multi-instance production, back this with Redis.
 */
const buckets = new Map<string, number[]>()

export function checkRateLimit(key: string, maxRequests = 20, windowMs = 60_000): boolean {
  const now = Date.now()
  const cutoff = now - windowMs
  const list = (buckets.get(key) ?? []).filter((ts) => ts > cutoff)
  if (list.length >= maxRequests) {
    buckets.set(key, list)
    return false
  }
  list.push(now)
  buckets.set(key, list)
  return true
}
