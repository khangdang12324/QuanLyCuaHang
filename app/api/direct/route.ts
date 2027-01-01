import { NextRequest } from 'next/server'
import { prisma } from '@/lib/db'
import { requireAuth, resolveBranchScope } from '@/lib/auth'
import { ok, fail, handleApiError, getPaginationParams } from '@/lib/api'
import { directCreate, stages } from '@/lib/direct'

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireAuth(['purchase:view', 'repair:view', 'sales:view'])
    const branchId = resolveBranchScope(ctx)
    const scope = { companyId: ctx.companyId, ...(branchId ? { branchId } : {}) }
    const q = (req.nextUrl.searchParams.get('q') || '').trim().slice(0, 150)
    const status = req.nextUrl.searchParams.get('status') || ''
    const { page, pageSize, skip } = getPaginationParams(req.nextUrl)
    const where = { ...scope, ...(status && stages.includes(status as typeof stages[number]) ? { status } : {}),
      ...(q ? { OR: ['reference', 'customer', 'name', 'supplier', 'assignee'].map(key => ({ [key]: { contains: q } })) } : {}) }
    const [items, total, counts] = await Promise.all([
      prisma.directItem.findMany({ where, orderBy: { updatedAt: 'desc' }, skip, take: pageSize }),
      prisma.directItem.count({ where }),
      prisma.directItem.groupBy({ by: ['status'], where: scope, _count: true }),
    ])
    return ok({ items: items.map(({ costPrice, ...item }) => ({ ...item, ...(ctx.permissions.has('cost:view') ? { costPrice } : {}) })),
      total, page, counts: Object.fromEntries(counts.map(c => [c.status, c._count])) })
  } catch (e) { return handleApiError(e) }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireAuth(['purchase:create', 'repair:edit', 'sales:create'])
    const body = directCreate.parse(await req.json())
    const allowed = resolveBranchScope(ctx)
    if (allowed && allowed !== body.branchId) return fail('Chi nhánh ngoài phạm vi làm việc.', 403)
    const branch = await prisma.branch.findFirst({ where: { id: body.branchId, companyId: ctx.companyId } })
    if (!branch) return fail('Chi nhánh không hợp lệ.', 400)
    if (body.costPrice && !ctx.permissions.has('cost:view')) return fail('Không có quyền ghi giá nhập.', 403)
    const item = await prisma.directItem.create({ data: { ...body, companyId: ctx.companyId,
      salePrice: BigInt(body.salePrice), costPrice: BigInt(body.costPrice),
      historyJson: JSON.stringify([{ at: new Date().toISOString(), actor: ctx.userName, status: 'NEEDED', evidence: 'Tạo yêu cầu thủ công', userId: ctx.userId }]),
    } })
    return ok({ id: item.id }, 201)
  } catch (e) { return handleApiError(e) }
}
