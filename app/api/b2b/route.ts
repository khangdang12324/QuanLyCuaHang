import { NextRequest } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/db'
import { requireAuth } from '@/lib/auth'
import { ok, fail, handleApiError } from '@/lib/api'
import { createNotification, logAudit } from '@/lib/audit'
import { toBigInt } from '@/lib/money'
import { generateCode } from '@/lib/format'

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireAuth('b2b:view')
    const box = req.nextUrl.searchParams.get('box') || 'inbox'
    const q = (req.nextUrl.searchParams.get('q') || '').trim()

    let where: Record<string, unknown> = {}
    switch (box) {
      case 'inbox':
        where = { receiverCompanyId: ctx.companyId, status: { not: 'DRAFT' }, archivedByReceiver: false }
        break
      case 'outbox':
        where = { senderCompanyId: ctx.companyId, status: { not: 'DRAFT' }, archivedBySender: false }
        break
      case 'unread':
        where = { receiverCompanyId: ctx.companyId, receiverRead: false, status: { not: 'DRAFT' } }
        break
      case 'pending':
        where = {
          OR: [{ receiverCompanyId: ctx.companyId }, { senderCompanyId: ctx.companyId }],
          status: { in: ['SUBMITTED', 'PENDING_APPROVAL', 'REVISION_REQUESTED'] },
        }
        break
      case 'draft':
        where = { senderCompanyId: ctx.companyId, status: 'DRAFT' }
        break
      case 'processing':
        where = {
          OR: [{ receiverCompanyId: ctx.companyId }, { senderCompanyId: ctx.companyId }],
          status: { in: ['APPROVED', 'PARTIALLY_APPROVED', 'PROCESSING', 'PARTIALLY_SHIPPED', 'SHIPPED', 'PARTIALLY_RECEIVED'] },
        }
        break
      case 'completed':
        where = {
          OR: [{ receiverCompanyId: ctx.companyId }, { senderCompanyId: ctx.companyId }],
          status: { in: ['RECEIVED', 'COMPLETED'] },
        }
        break
      case 'rejected':
        where = {
          OR: [{ receiverCompanyId: ctx.companyId }, { senderCompanyId: ctx.companyId }],
          status: { in: ['REJECTED', 'CANCELLED'] },
        }
        break
      default:
        where = { OR: [{ receiverCompanyId: ctx.companyId }, { senderCompanyId: ctx.companyId }] }
    }

    if (q) {
      where = {
        AND: [
          where,
          { OR: [{ txCode: { contains: q } }, { subject: { contains: q } }, { sharedRef: { contains: q } }] },
        ],
      }
    }

    const [items, partnerCompanies, counts] = await Promise.all([
      prisma.businessTransaction.findMany({
        where,
        include: {
          senderCompany: { select: { id: true, companyCode: true, name: true, region: true } },
          receiverCompany: { select: { id: true, companyCode: true, name: true, region: true } },
          items: true,
          messages: { orderBy: { createdAt: 'asc' } },
          history: { orderBy: { createdAt: 'desc' } },
        },
        orderBy: { updatedAt: 'desc' },
        take: 100,
      }),
      prisma.company.findMany({
        where: { id: { not: ctx.companyId }, isPublicInDirectory: true, isActive: true },
        select: { id: true, companyCode: true, name: true, region: true },
      }),
      Promise.all([
        prisma.businessTransaction.count({ where: { receiverCompanyId: ctx.companyId, status: { not: 'DRAFT' } } }),
        prisma.businessTransaction.count({ where: { senderCompanyId: ctx.companyId, status: { not: 'DRAFT' } } }),
        prisma.businessTransaction.count({ where: { receiverCompanyId: ctx.companyId, receiverRead: false, status: { not: 'DRAFT' } } }),
        prisma.businessTransaction.count({ where: { OR: [{ receiverCompanyId: ctx.companyId }, { senderCompanyId: ctx.companyId }], status: { in: ['SUBMITTED', 'PENDING_APPROVAL', 'REVISION_REQUESTED'] } } }),
      ]),
    ])

    // STRICT TENANT PRIVACY: strip internalCostPrice, internalNote, and internal messages from the OTHER company!
    const sanitized = items.map((tx) => {
      const isSender = tx.senderCompanyId === ctx.companyId
      return {
        ...tx,
        direction: isSender ? 'OUT' : 'IN',
        internalNote: isSender ? tx.internalNote : null,
        items: tx.items.map((it) => ({
          ...it,
          internalCostPrice: isSender ? Number(it.internalCostPrice) : null,
        })),
        messages: tx.messages.filter((m) => !m.isInternal || m.authorCompanyId === ctx.companyId),
      }
    })

    return ok({
      items: sanitized,
      partners: partnerCompanies,
      counts: { inbox: counts[0], outbox: counts[1], unread: counts[2], pending: counts[3] },
    })
  } catch (err) {
    return handleApiError(err)
  }
}

const createTxSchema = z.object({
  receiverCompanyId: z.string().min(1),
  type: z.enum(['RFQ', 'PURCHASE_ORDER', 'SALES_ORDER', 'INTERNAL_TRANSFER', 'WARRANTY_CLAIM', 'REPAIR_REQUEST', 'RETURN', 'PAYMENT_REQUEST', 'DEBT_RECONCILIATION']).default('PURCHASE_ORDER'),
  priority: z.enum(['LOW', 'NORMAL', 'HIGH', 'URGENT']).default('NORMAL'),
  subject: z.string().min(2).max(200),
  partnerNote: z.string().optional(),
  internalNote: z.string().optional(),
  dueDate: z.string().optional().nullable(),
  submitNow: z.boolean().default(true),
  items: z
    .array(
      z.object({
        sku: z.string().optional(),
        name: z.string().min(1),
        unit: z.string().default('Cái'),
        qty: z.number().int().positive(),
        unitPrice: z.number().min(0),
        internalCostPrice: z.number().min(0).default(0),
        note: z.string().optional(),
      })
    )
    .min(1),
})

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireAuth('b2b:create')
    const body = createTxSchema.parse(await req.json())

    if (body.receiverCompanyId === ctx.companyId) {
      return fail('Công ty nhận giao dịch phải khác công ty gửi.', 400)
    }
    const receiver = await prisma.company.findFirst({ where: { id: body.receiverCompanyId, isActive: true } })
    if (!receiver) return fail('Không tìm thấy doanh nghiệp nhận.', 404)

    let subtotal = 0n
    const itemRows = body.items.map((it) => {
      const price = toBigInt(it.unitPrice)
      const total = price * BigInt(it.qty)
      subtotal += total
      return {
        sku: it.sku || null,
        name: it.name.trim(),
        unit: it.unit,
        qtyRequested: it.qty,
        unitPrice: price,
        internalCostPrice: toBigInt(it.internalCostPrice),
        lineTotal: total,
        note: it.note || null,
      }
    })

    const txCode = generateCode('B2B')
    const sharedRef = generateCode('REF')
    const initialStatus = body.submitNow ? 'PENDING_APPROVAL' : 'DRAFT'

    const created = await prisma.businessTransaction.create({
      data: {
        txCode,
        sharedRef,
        type: body.type,
        senderCompanyId: ctx.companyId,
        receiverCompanyId: receiver.id,
        status: initialStatus,
        priority: body.priority,
        subject: body.subject.trim(),
        subtotal,
        totalAmount: subtotal,
        partnerNote: body.partnerNote || null,
        internalNote: body.internalNote || null,
        dueDate: body.dueDate ? new Date(body.dueDate) : null,
        senderRead: true,
        receiverRead: false,
        submittedAt: body.submitNow ? new Date() : null,
        createdById: ctx.userId,
        items: { create: itemRows },
        history: {
          create: [
            {
              toStatus: initialStatus,
              actorCompanyId: ctx.companyId,
              actorUserId: ctx.userId,
              actorName: ctx.userName,
              reason: body.submitNow ? 'Gửi giao dịch tới đối tác' : 'Tạo bản nháp',
            },
          ],
        },
      },
      include: { items: true },
    })

    if (body.submitNow) {
      await createNotification({
        companyId: receiver.id,
        type: 'b2b.received',
        title: `Đơn ${txCode} từ ${ctx.companyName}`,
        body: body.subject.trim(),
        link: '/b2b',
        entityType: 'B2B_TRANSACTION',
        entityId: created.id,
      })
    }

    await logAudit({ ctx, action: 'B2B_CREATE', entityType: 'B2B_TRANSACTION', entityId: created.id, after: { txCode, receiverCompanyId: receiver.id, totalAmount: Number(subtotal) } })
    return ok(created, 201)
  } catch (err) {
    return handleApiError(err)
  }
}
