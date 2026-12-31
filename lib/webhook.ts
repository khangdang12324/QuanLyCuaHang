import crypto from 'crypto'
import { prisma } from './db'

export const WEBHOOK_EVENTS = [
  'order.created',
  'order.approved',
  'order.rejected',
  'inventory.low_stock',
  'repair.created',
  'repair.completed',
  'repair.overdue',
  'warranty.expiring',
  'payment.received',
  'debt.overdue',
  'company.connection_requested',
] as const

export type WebhookEvent = (typeof WEBHOOK_EVENTS)[number]

export function signWebhookPayload(payload: string, secret: string, timestamp: string): string {
  return crypto
    .createHmac('sha256', secret)
    .update(`${timestamp}.${payload}`)
    .digest('hex')
}

export async function dispatchWebhookEvent(
  companyId: string,
  event: WebhookEvent,
  payload: Record<string, unknown>
): Promise<void> {
  // Architecture-ready webhook dispatcher; only sends if active endpoints are explicitly configured.
  const hooks = await prisma.webhookEndpoint.findMany({
    where: { companyId, isActive: true },
  })
  if (hooks.length === 0) return

  const secret = process.env.WEBHOOK_SIGNING_SECRET || ''
  const timestamp = Math.floor(Date.now() / 1000).toString()
  const body = JSON.stringify({ event, timestamp, companyId, data: payload })

  for (const hook of hooks) {
    const events: string[] = JSON.parse(hook.eventsJson || '[]')
    if (!events.includes(event) && !events.includes('*')) continue

    const signature = secret ? signWebhookPayload(body, secret, timestamp) : ''
    try {
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), 5000)
      const res = await fetch(hook.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-ERP-Event': event,
          'X-ERP-Timestamp': timestamp,
          'X-ERP-Signature': signature,
        },
        body,
        signal: controller.signal,
      })
      clearTimeout(timer)
      await prisma.webhookEndpoint.update({
        where: { id: hook.id },
        data: { lastDeliveryAt: new Date(), lastStatus: `HTTP ${res.status}` },
      })
    } catch {
      await prisma.webhookEndpoint.update({
        where: { id: hook.id },
        data: { lastDeliveryAt: new Date(), lastStatus: 'FAILED' },
      })
    }
  }
}
