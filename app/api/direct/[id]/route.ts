import { prisma } from '@/lib/db'
import { requireAuth, resolveBranchScope } from '@/lib/auth'
import { ok, fail, handleApiError } from '@/lib/api'
import { canTransition, directAction } from '@/lib/direct'

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const body = directAction.parse(await req.json())
    const permission = body.status === 'DONE' || body.status === 'INVOICED' ? 'finance:create' : body.status === 'CANCELLED' ? 'purchase:approve' : body.status === 'ORDERED' ? 'purchase:create' : 'purchase:receive'
    const ctx = await requireAuth(permission)
    const { id } = await params
    const branchId = resolveBranchScope(ctx)
    const scope = { id, companyId: ctx.companyId, ...(branchId ? { branchId } : {}) }
    const item = await prisma.directItem.findFirst({ where: scope })
    if (!item) return fail('Không tìm thấy yêu cầu.', 404)
    if (item.version !== body.version) return fail('Phiếu vừa được người khác cập nhật. Hãy tải lại.', 409)
    if (!canTransition(item.status, body.status)) return fail('Không thể bỏ qua bước hoặc sửa phiếu đã kết thúc.', 400)
    if (body.status === 'ORDERED' && !(body.supplier || item.supplier).trim()) return fail('Cần tên nhà cung cấp.', 400)
    if (body.costPrice !== undefined && !ctx.permissions.has('cost:view')) return fail('Không có quyền ghi giá nhập.', 403)
    const history = JSON.parse(item.historyJson)
    history.push({ at: new Date().toISOString(), actor: ctx.userName, userId: ctx.userId, status: body.status, evidence: body.evidence })
    const result = await prisma.directItem.updateMany({ where: { ...scope, version: body.version }, data: {
      status: body.status, version: { increment: 1 }, historyJson: JSON.stringify(history),
      ...(body.supplier !== undefined ? { supplier: body.supplier } : {}),
      ...(body.costPrice !== undefined ? { costPrice: BigInt(body.costPrice) } : {}),
      ...(body.status === 'RECEIVED' ? { receiptRef: body.evidence } : {}),
      ...(body.status === 'INVOICED' ? { invoiceRef: body.evidence } : {}),
      ...(body.status === 'DONE' ? { paymentRef: body.evidence } : {}),
    } })
    if (!result.count) return fail('Phiếu vừa thay đổi. Hãy tải lại.', 409)
    return ok({ id })
  } catch (e) { return handleApiError(e) }
}
