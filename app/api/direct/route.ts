import { NextRequest } from 'next/server'
import { prisma } from '@/lib/db'
import { requireAuth, resolveBranchScope } from '@/lib/auth'
import { ok, fail, handleApiError, getPaginationParams } from '@/lib/api'
import { directCreate, directCreateBatch, stages } from '@/lib/direct'
import { logAudit } from '@/lib/audit'
import { getKiotVietConfigStatus } from '@/lib/kiotviet-adapter'

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireAuth(['purchase:view', 'repair:view', 'sales:view'])
    const branchId = resolveBranchScope(ctx, req.nextUrl.searchParams.get('branchId'))
    const scope = { companyId: ctx.companyId, ...(branchId ? { branchId } : {}) }

    const sp = req.nextUrl.searchParams
    const q = (sp.get('q') || '').trim().slice(0, 150)
    const status = sp.get('status') || ''
    const syncStatus = sp.get('syncStatus') || ''
    const type = sp.get('type') || '' // DH | YCSC
    const supplier = (sp.get('supplier') || '').trim()
    const assignee = (sp.get('assignee') || '').trim()
    const from = sp.get('from') || ''
    const to = sp.get('to') || ''
    const { page, pageSize, skip } = getPaginationParams(req.nextUrl)

    const where: Record<string, unknown> = { ...scope }

    if (status === 'ACTIVE') {
      where.status = { in: ['NEEDED', 'ORDERED', 'RECEIVED', 'INVOICED'] }
    } else if (status === 'SYNC_ERROR') {
      where.syncStatus = { in: ['ERROR', 'QUARANTINE'] }
    } else if (status && stages.includes(status as (typeof stages)[number])) {
      where.status = status
    }

    if (syncStatus) where.syncStatus = syncStatus
    if (type === 'DH' || type === 'YCSC') {
      where.reference = { startsWith: type }
    }
    if (supplier) where.supplier = supplier
    if (assignee) where.assignee = assignee
    if (from || to) {
      where.updatedAt = {
        ...(from ? { gte: new Date(`${from}T00:00:00+07:00`) } : {}),
        ...(to ? { lte: new Date(`${to}T23:59:59+07:00`) } : {}),
      }
    }
    if (q) {
      where.OR = ['reference', 'customer', 'phone', 'name', 'sku', 'supplier', 'assignee', 'serialNumbers'].map(
        (key) => ({ [key]: { contains: q } })
      )
    }

    const [items, total, countsRaw, errorCount, distinctSuppliers, distinctAssignees, summaryRows] = await Promise.all([
      prisma.directItem.findMany({ where, orderBy: { updatedAt: 'desc' }, skip, take: pageSize }),
      prisma.directItem.count({ where }),
      prisma.directItem.groupBy({ by: ['status'], where: scope, _count: true }),
      prisma.directItem.count({ where: { ...scope, syncStatus: { in: ['ERROR', 'QUARANTINE'] } } }),
      prisma.directItem.findMany({
        where: { ...scope, supplier: { not: '' } },
        select: { supplier: true },
        distinct: ['supplier'],
        orderBy: { supplier: 'asc' },
        take: 100,
      }),
      prisma.directItem.findMany({
        where: { ...scope, assignee: { not: '' } },
        select: { assignee: true },
        distinct: ['assignee'],
        orderBy: { assignee: 'asc' },
        take: 100,
      }),
      prisma.directItem.groupBy({
        where,
        by: ['qty', 'status'],
        _sum: { salePrice: true, costPrice: true, paidAmount: true },
      }),
    ])

    const counts = Object.fromEntries(countsRaw.map((c) => [c.status, c._count]))
    const activeCount =
      (counts.NEEDED ?? 0) + (counts.ORDERED ?? 0) + (counts.RECEIVED ?? 0) + (counts.INVOICED ?? 0)

    const canSeeCost = ctx.permissions.has('cost:view')
    const validSummary = summaryRows.filter((r) => r.status !== 'CANCELLED')
    const totalSaleValue = validSummary.reduce((s, r) => s + Number(r._sum.salePrice ?? 0) * r.qty, 0)
    const totalCostValue = validSummary.reduce((s, r) => s + Number(r._sum.costPrice ?? 0) * r.qty, 0)
    const totalPaid = validSummary.reduce((s, r) => s + Number(r._sum.paidAmount ?? 0), 0)

    const suppliers = distinctSuppliers.map((d) => d.supplier).filter(Boolean)
    const assignees = distinctAssignees.map((d) => d.assignee).filter(Boolean)

    return ok({
      items: items.map(({ costPrice, ...item }) => ({
        ...item,
        ...(canSeeCost ? { costPrice } : {}),
        images: (() => {
          try {
            const p = JSON.parse(item.imagesJson || '[]')
            return Array.isArray(p) ? p : []
          } catch {
            return []
          }
        })(),
      })),
      total,
      page,
      pageSize,
      counts: { ...counts, ACTIVE: activeCount, SYNC_ERROR: errorCount },
      summary: {
        totalSaleValue,
        ...(canSeeCost ? { totalCostValue, estimatedProfit: totalSaleValue - totalCostValue } : {}),
        totalPaid,
        totalRemaining: Math.max(0, totalSaleValue - totalPaid),
      },
      filters: { suppliers, assignees },
      kiotviet: getKiotVietConfigStatus(),
    })
  } catch (e) {
    return handleApiError(e)
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireAuth(['purchase:create', 'repair:edit', 'sales:create'])
    const raw = await req.json()
    const allowed = resolveBranchScope(ctx)

    // Multi-item batch creation (1 reference -> multiple independent DirectItem rows)
    if (raw && Array.isArray(raw.items)) {
      const batch = directCreateBatch.parse(raw)
      if (allowed && allowed !== batch.branchId) {
        return fail('Chi nhánh ngoài phạm vi làm việc.', 403)
      }
      const branch = await prisma.branch.findFirst({ where: { id: batch.branchId, companyId: ctx.companyId } })
      if (!branch) return fail('Chi nhánh không hợp lệ.', 400)

      if (batch.items.some((it) => it.costPrice > 0) && !ctx.permissions.has('cost:view')) {
        return fail('Không có quyền ghi giá nhập.', 403)
      }

      const nowIso = new Date().toISOString()
      const created = await prisma.$transaction(async (tx) => {
        const ids: string[] = []
        for (const it of batch.items) {
          const row = await tx.directItem.create({
            data: {
              companyId: ctx.companyId,
              branchId: batch.branchId,
              reference: batch.reference,
              customer: batch.customer,
              phone: batch.phone,
              assignee: batch.assignee,
              warehouseId: batch.warehouseId,
              expectedAt: batch.expectedAt ? new Date(batch.expectedAt) : null,
              productId: it.productId,
              sku: it.sku,
              name: it.name,
              qty: it.qty,
              supplier: it.supplier,
              salePrice: BigInt(it.salePrice),
              costPrice: BigInt(it.costPrice),
              warrantyMonths: it.warrantyMonths,
              serialNumbers: it.serialNumbers,
              note: it.note,
              imagesJson: JSON.stringify(it.images ?? []),
              historyJson: JSON.stringify([
                {
                  at: nowIso,
                  actor: ctx.userName,
                  userId: ctx.userId,
                  status: 'NEEDED',
                  evidence: `Tạo yêu cầu DIRECT (${batch.items.length} dòng hàng)`,
                },
              ]),
            },
          })
          ids.push(row.id)
        }
        return ids
      })

      await logAudit({
        ctx,
        action: 'DIRECT_BATCH_CREATE',
        entityType: 'DIRECT_ITEM',
        after: { reference: batch.reference, count: created.length },
      })

      return ok({ id: created[0], ids: created, count: created.length }, 201)
    }

    // Single-item backward-compatible creation
    const body = directCreate.parse(raw)
    if (allowed && allowed !== body.branchId) return fail('Chi nhánh ngoài phạm vi làm việc.', 403)
    const branch = await prisma.branch.findFirst({ where: { id: body.branchId, companyId: ctx.companyId } })
    if (!branch) return fail('Chi nhánh không hợp lệ.', 400)
    if (body.costPrice && !ctx.permissions.has('cost:view')) return fail('Không có quyền ghi giá nhập.', 403)

    const { images, expectedAt, ...rest } = body
    const item = await prisma.directItem.create({
      data: {
        ...rest,
        companyId: ctx.companyId,
        expectedAt: expectedAt ? new Date(expectedAt) : null,
        salePrice: BigInt(body.salePrice),
        costPrice: BigInt(body.costPrice),
        imagesJson: JSON.stringify(images ?? []),
        historyJson: JSON.stringify([
          {
            at: new Date().toISOString(),
            actor: ctx.userName,
            status: 'NEEDED',
            evidence: 'Tạo yêu cầu thủ công',
            userId: ctx.userId,
          },
        ]),
      },
    })

    await logAudit({
      ctx,
      action: 'DIRECT_CREATE',
      entityType: 'DIRECT_ITEM',
      entityId: item.id,
      after: { reference: item.reference, name: item.name, qty: item.qty },
    })

    return ok({ id: item.id }, 201)
  } catch (e) {
    return handleApiError(e)
  }
}
