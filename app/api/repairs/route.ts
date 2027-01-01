import { NextRequest } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/db'
import { requireAuth, resolveBranchScope } from '@/lib/auth'
import { hasPermission } from '@/lib/permissions'
import { ok, fail, handleApiError } from '@/lib/api'
import { logAudit, createNotification } from '@/lib/audit'
import { toBigInt } from '@/lib/money'
import { generateCode } from '@/lib/format'

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireAuth('repair:view')
    const url = req.nextUrl
    const status = url.searchParams.get('status') || undefined
    const technicianId = url.searchParams.get('technicianId') || undefined
    const q = (url.searchParams.get('q') || '').trim()
    const branchId = resolveBranchScope(ctx, url.searchParams.get('branchId'))
    const viewAll = hasPermission(ctx.permissions, 'repair:view_all')

    const [items, technicians] = await Promise.all([
      prisma.repairTicket.findMany({
        where: {
          companyId: ctx.companyId,
          ...(branchId ? { branchId } : {}),
          ...(!viewAll ? { AND: [{ OR: [{ technicianId: ctx.userId }, { receiverId: ctx.userId }] }] } : {}),
          ...(status ? { status } : {}),
          ...(technicianId ? { technicianId } : {}),
          ...(q
            ? {
                OR: [
                  { ticketCode: { contains: q } },
                  { customerName: { contains: q } },
                  { customerPhone: { contains: q } },
                  { deviceName: { contains: q } },
                  { serialNumber: { contains: q } },
                ],
              }
            : {}),
        },
        include: {
          branch: { select: { id: true, name: true } },
          technician: { select: { id: true, name: true } },
          receiver: { select: { id: true, name: true } },
          parts: true,
          logs: { orderBy: { createdAt: 'desc' }, take: 30 },
        },
        orderBy: [{ dueAt: 'asc' }, { receivedAt: 'desc' }],
        take: 200,
      }),
      prisma.user.findMany({
        where: {
          isActive: true,
          memberships: {
            some: {
              companyId: ctx.companyId,
              isActive: true,
              role: { code: { in: ['TECHNICIAN', 'BRANCH_MANAGER', 'OWNER', 'COMPANY_ADMIN'] } },
            },
          },
        },
        select: { id: true, name: true },
        orderBy: { name: 'asc' },
      }),
    ])

    return ok({ items, technicians })
  } catch (err) {
    return handleApiError(err)
  }
}

const createSchema = z.object({
  branchId: z.string().optional(),
  customerName: z.string().min(1),
  customerPhone: z.string().min(8).max(20),
  deviceType: z.string().min(1),
  brand: z.string().optional(),
  model: z.string().optional(),
  deviceName: z.string().min(1),
  serialNumber: z.string().optional(),
  externalCondition: z.string().optional(),
  issue: z.string().min(2),
  accessories: z.string().optional(),
  technicianId: z.string().optional().nullable(),
  priority: z.enum(['LOW', 'NORMAL', 'HIGH', 'URGENT']).default('NORMAL'),
  dueAt: z.string().optional().nullable(),
  laborFee: z.number().min(0).default(0),
  depositAmount: z.number().min(0).default(0),
  internalNote: z.string().optional(),
})

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireAuth('repair:create')
    const body = createSchema.parse(await req.json())
    const branchId =
      resolveBranchScope(ctx, body.branchId) ||
      (await prisma.branch.findFirst({ where: { companyId: ctx.companyId, isActive: true } }))?.id
    if (!branchId) return fail('Không tìm thấy chi nhánh.', 400)

    const wh = await prisma.warehouse.findFirst({ where: { branchId, companyId: ctx.companyId } })
    const labor = toBigInt(body.laborFee)
    const deposit = toBigInt(body.depositAmount)
    const ticketCode = generateCode('SC')

    const ticket = await prisma.repairTicket.create({
      data: {
        ticketCode,
        companyId: ctx.companyId,
        branchId,
        warehouseId: wh?.id ?? null,
        customerName: body.customerName.trim(),
        customerPhone: body.customerPhone.trim(),
        deviceType: body.deviceType,
        brand: body.brand || null,
        model: body.model || null,
        deviceName: body.deviceName.trim(),
        serialNumber: body.serialNumber?.trim().toUpperCase() || null,
        externalCondition: body.externalCondition || null,
        issue: body.issue.trim(),
        accessories: body.accessories || null,
        receiverId: ctx.userId,
        technicianId: body.technicianId || null,
        priority: body.priority,
        status: 'NEW',
        dueAt: body.dueAt ? new Date(body.dueAt) : new Date(Date.now() + 3 * 86_400_000),
        laborFee: labor,
        depositAmount: deposit,
        paidAmount: deposit,
        totalAmount: labor,
        internalNote: body.internalNote || null,
        logs: {
          create: [
            {
              authorId: ctx.userId,
              authorName: ctx.userName,
              logType: 'STATUS_CHANGE',
              content: `Tiếp nhận máy: ${body.deviceName.trim()} — ${body.issue.trim()}`,
            },
          ],
        },
      },
      include: { technician: { select: { id: true, name: true } }, branch: { select: { name: true } } },
    })

    if (body.technicianId) {
      await createNotification({
        companyId: ctx.companyId,
        userId: body.technicianId,
        type: 'repair.created',
        title: `Phiếu sửa chữa mới ${ticketCode}`,
        body: `${body.deviceName} — ${body.issue}`,
        link: '/repairs',
        entityType: 'REPAIR_TICKET',
        entityId: ticket.id,
      })
    }

    await logAudit({ ctx, action: 'REPAIR_CREATE', entityType: 'REPAIR_TICKET', entityId: ticket.id, after: { ticketCode, deviceName: ticket.deviceName } })
    return ok(ticket, 201)
  } catch (err) {
    return handleApiError(err)
  }
}
