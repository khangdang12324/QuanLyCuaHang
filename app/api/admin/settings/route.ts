import { NextRequest } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/db'
import { requireAuth } from '@/lib/auth'
import { ok, handleApiError } from '@/lib/api'
import { logAudit } from '@/lib/audit'
import { WEBHOOK_EVENTS } from '@/lib/webhook'
import crypto from 'crypto'

export async function GET() {
  try {
    const ctx = await requireAuth('admin:settings')
    const [company, branches, warehouses, workflows, webhooks] = await Promise.all([
      prisma.company.findUnique({ where: { id: ctx.companyId } }),
      prisma.branch.findMany({ where: { companyId: ctx.companyId }, orderBy: { isMain: 'desc' } }),
      prisma.warehouse.findMany({ where: { companyId: ctx.companyId }, include: { branch: { select: { name: true } } } }),
      prisma.approvalWorkflow.findMany({ where: { companyId: ctx.companyId }, include: { steps: { orderBy: { stepOrder: 'asc' } } } }),
      prisma.webhookEndpoint.findMany({
        where: { companyId: ctx.companyId },
        select: { id: true, name: true, url: true, eventsJson: true, isActive: true, lastDeliveryAt: true, lastStatus: true },
      }),
    ])
    return ok({ company, branches, warehouses, workflows, webhooks, webhookEvents: WEBHOOK_EVENTS })
  } catch (err) {
    return handleApiError(err)
  }
}

const patchSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('UPDATE_COMPANY'),
    name: z.string().min(2),
    legalName: z.string().optional().nullable(),
    taxCode: z.string().optional().nullable(),
    address: z.string().optional().nullable(),
    phone: z.string().optional().nullable(),
    email: z.string().optional().nullable(),
    representative: z.string().optional().nullable(),
    bankName: z.string().optional().nullable(),
    bankAccount: z.string().optional().nullable(),
    warrantyPolicy: z.string().optional().nullable(),
    isPublicInDirectory: z.boolean().optional(),
    defaultTaxRate: z.number().int().min(0).max(100).optional(),
  }),
  z.object({
    action: z.literal('CREATE_BRANCH'),
    code: z.string().min(2).max(20),
    name: z.string().min(2),
    address: z.string().optional(),
    phone: z.string().optional(),
  }),
  z.object({
    action: z.literal('CREATE_WEBHOOK'),
    name: z.string().min(2),
    url: z.string().url(),
    events: z.array(z.string()).min(1),
  }),
])

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireAuth('admin:settings')
    const body = patchSchema.parse(await req.json())

    if (body.action === 'UPDATE_COMPANY') {
      const updated = await prisma.company.update({
        where: { id: ctx.companyId },
        data: {
          name: body.name.trim(),
          legalName: body.legalName,
          taxCode: body.taxCode,
          address: body.address,
          phone: body.phone,
          email: body.email,
          representative: body.representative,
          bankName: body.bankName,
          bankAccount: body.bankAccount,
          warrantyPolicy: body.warrantyPolicy,
          ...(body.isPublicInDirectory !== undefined ? { isPublicInDirectory: body.isPublicInDirectory } : {}),
          ...(body.defaultTaxRate !== undefined ? { defaultTaxRate: body.defaultTaxRate } : {}),
        },
      })
      await logAudit({ ctx, action: 'SETTINGS_COMPANY_UPDATE', entityType: 'COMPANY', entityId: ctx.companyId })
      return ok(updated)
    }

    if (body.action === 'CREATE_BRANCH') {
      const br = await prisma.$transaction(async (tx) => {
        const created = await tx.branch.create({
          data: { companyId: ctx.companyId, code: body.code.trim().toUpperCase(), name: body.name.trim(), address: body.address || null, phone: body.phone || null },
        })
        await tx.warehouse.create({
          data: { companyId: ctx.companyId, branchId: created.id, code: `WH-${created.code}`, name: `Kho ${created.name}`, isDefault: false },
        })
        return created
      })
      await logAudit({ ctx, action: 'BRANCH_CREATE', entityType: 'BRANCH', entityId: br.id })
      return ok(br, 201)
    }

    const rawSecret = crypto.randomBytes(24).toString('hex')
    const secretHash = crypto.createHash('sha256').update(rawSecret).digest('hex')
    const hook = await prisma.webhookEndpoint.create({
      data: {
        companyId: ctx.companyId,
        name: body.name.trim(),
        url: body.url,
        secretHash,
        eventsJson: JSON.stringify(body.events),
      },
    })
    await logAudit({ ctx, action: 'WEBHOOK_CREATE', entityType: 'WEBHOOK', entityId: hook.id, after: { name: hook.name, url: hook.url } })
    return ok({ id: hook.id, name: hook.name, url: hook.url, signingSecretOnce: rawSecret }, 201)
  } catch (err) {
    return handleApiError(err)
  }
}
