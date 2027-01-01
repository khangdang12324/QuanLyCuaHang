import { prisma } from './db'
import { type AuthContext } from './auth'
import { serializeJson } from './money'

export interface AuditInput {
  ctx?: AuthContext | null
  organizationId?: string | null
  companyId?: string | null
  branchId?: string | null
  userId?: string | null
  userName?: string
  action: string
  entityType: string
  entityId?: string | null
  before?: unknown
  after?: unknown
  reason?: string | null
  ipAddress?: string | null
}

function redactSensitive(value: unknown): unknown {
  if (!value || typeof value !== 'object') return value
  const copy = serializeJson(value) as Record<string, unknown>
  const blocked = ['password', 'passwordHash', 'token', 'tokenHash', 'secret', 'secretHash']
  for (const key of Object.keys(copy)) {
    if (blocked.includes(key)) {
      copy[key] = '[REDACTED]'
    }
  }
  return copy
}

export async function logAudit(input: AuditInput): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        organizationId: input.organizationId ?? input.ctx?.organizationId ?? null,
        companyId: input.companyId ?? input.ctx?.companyId ?? null,
        branchId: input.branchId ?? input.ctx?.branchId ?? null,
        userId: input.userId ?? input.ctx?.userId ?? null,
        userName: input.userName ?? input.ctx?.userName ?? 'Hệ thống',
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId ?? null,
        beforeJson: input.before !== undefined ? JSON.stringify(redactSensitive(input.before)) : null,
        afterJson: input.after !== undefined ? JSON.stringify(redactSensitive(input.after)) : null,
        reason: input.reason ?? null,
        ipAddress: input.ipAddress ?? null,
      },
    })
  } catch (err) {
    console.error('[AUDIT_LOG_ERROR]', err)
  }
}

export async function createNotification(input: {
  companyId: string
  userId?: string | null
  type: string
  title: string
  body: string
  link?: string | null
  entityType?: string | null
  entityId?: string | null
}): Promise<void> {
  try {
    await prisma.notification.create({
      data: {
        companyId: input.companyId,
        userId: input.userId ?? null,
        type: input.type,
        title: input.title,
        body: input.body,
        link: input.link ?? null,
        entityType: input.entityType ?? null,
        entityId: input.entityId ?? null,
      },
    })
  } catch (err) {
    console.error('[NOTIFICATION_ERROR]', err)
  }
}
