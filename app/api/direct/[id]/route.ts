import { prisma } from '@/lib/db'
import { requireAuth, resolveBranchScope } from '@/lib/auth'
import { ok, fail, handleApiError } from '@/lib/api'
import { canTransition, directAction, directSyncAction } from '@/lib/direct'
import { applyStockMovement } from '@/lib/inventory-service'
import { syncDirectItemToKiotViet } from '@/lib/kiotviet-adapter'
import { logAudit } from '@/lib/audit'

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const raw = await req.json()
    const { id } = await params

    // Independent KiotViet Sync Action (never overwrites business status)
    if (raw && typeof raw.syncAction === 'string') {
      const body = directSyncAction.parse(raw)
      const ctx = await requireAuth(['purchase:create', 'purchase:approve', 'admin:settings'])
      const branchId = resolveBranchScope(ctx)
      const scope = { id, companyId: ctx.companyId, ...(branchId ? { branchId } : {}) }
      const item = await prisma.directItem.findFirst({ where: scope })
      if (!item) return fail('Không tìm thấy yêu cầu.', 404)
      if (item.version !== body.version) return fail('Phiếu vừa được cập nhật bởi người khác. Hãy tải lại.', 409)

      if (body.syncAction === 'QUARANTINE') {
        const res = await prisma.directItem.updateMany({
          where: { ...scope, version: body.version },
          data: {
            syncStatus: 'QUARANTINE',
            syncError: body.note || 'Đưa vào diện cách ly để kiểm tra dữ liệu.',
            version: { increment: 1 },
          },
        })
        if (!res.count) return fail('Phiếu vừa thay đổi. Hãy tải lại.', 409)
        await logAudit({
          ctx,
          action: 'DIRECT_QUARANTINE',
          entityType: 'DIRECT_ITEM',
          entityId: item.id,
          before: { syncStatus: item.syncStatus },
          after: { syncStatus: 'QUARANTINE' },
          reason: body.note || 'Cách ly đồng bộ',
        })
        return ok({ id, syncStatus: 'QUARANTINE' })
      }
      if (body.syncAction === 'CLEAR_ERROR') {
        const res = await prisma.directItem.updateMany({
          where: { ...scope, version: body.version },
          data: { syncStatus: 'NOT_CONFIGURED', syncError: '', version: { increment: 1 } },
        })
        if (!res.count) return fail('Phiếu vừa thay đổi. Hãy tải lại.', 409)
        return ok({ id, syncStatus: 'NOT_CONFIGURED' })
      }

      const syncRes = await syncDirectItemToKiotViet({
        reference: item.reference,
        sku: item.sku,
        name: item.name,
        qty: item.qty,
        status: item.status,
        dryRun: true,
      })
      await prisma.directItem.updateMany({
        where: { ...scope, version: body.version },
        data: {
          syncStatus: syncRes.status,
          syncError: syncRes.status === 'SYNCED' ? '' : syncRes.message,
          syncRetries: { increment: 1 },
          lastSyncAt: new Date(),
          version: { increment: 1 },
        },
      })
      return ok({ id, sync: syncRes })
    }

    // Standard business workflow transition
    const body = directAction.parse(raw)
    const permission =
      body.status === 'DONE' || body.status === 'INVOICED'
        ? 'finance:create'
        : body.status === 'CANCELLED'
          ? 'purchase:approve'
          : body.status === 'ORDERED'
            ? 'purchase:create'
            : 'purchase:receive'
    const ctx = await requireAuth(permission)
    const branchId = resolveBranchScope(ctx)
    const scope = { id, companyId: ctx.companyId, ...(branchId ? { branchId } : {}) }
    const item = await prisma.directItem.findFirst({ where: scope })
    if (!item) return fail('Không tìm thấy yêu cầu.', 404)
    if (item.version !== body.version) return fail('Phiếu vừa được người khác cập nhật. Hãy tải lại.', 409)
    if (!canTransition(item.status, body.status)) {
      return fail('Không thể bỏ qua bước hoặc sửa phiếu đã kết thúc.', 400)
    }
    if (body.status === 'ORDERED' && !(body.supplier || item.supplier).trim()) {
      return fail('Cần tên nhà cung cấp.', 400)
    }
    if (body.costPrice !== undefined && !ctx.permissions.has('cost:view')) {
      return fail('Không có quyền ghi giá nhập.', 403)
    }

    // Validate partial receive quantity bounds
    if (body.status === 'RECEIVED' && body.receivedQty !== undefined) {
      if (body.receivedQty < 1 || body.receivedQty > item.qty) {
        return fail(`Số lượng thực nhập phải từ 1 đến ${item.qty}.`, 400)
      }
    }

    // Validate payment does not exceed total order value
    const maxTotal = item.salePrice * BigInt(item.qty)
    if (body.status === 'DONE' && body.paidAmount !== undefined) {
      if (BigInt(body.paidAmount) > maxTotal) {
        return fail(`Số tiền thanh toán không được vượt quá tổng giá trị (${Number(maxTotal).toLocaleString('vi-VN')} ₫).`, 400)
      }
    }

    const history = (() => {
      try {
        return JSON.parse(item.historyJson)
      } catch {
        return []
      }
    })()

    const extraParts: string[] = []
    if (body.status === 'RECEIVED' && body.receivedQty !== undefined) {
      extraParts.push(`Thực nhập: ${body.receivedQty}/${item.qty}`)
    }
    if (body.status === 'DONE' && body.paidAmount !== undefined) {
      extraParts.push(`Thanh toán: ${body.paidAmount.toLocaleString('vi-VN')} ₫`)
    }
    const evidenceText = [body.evidence, ...extraParts].join(' · ')

    history.push({
      at: new Date().toISOString(),
      actor: ctx.userName,
      userId: ctx.userId,
      status: body.status,
      evidence: evidenceText,
    })

    const nextReceivedQty =
      body.status === 'RECEIVED' ? (body.receivedQty ?? item.qty) : item.receivedQty
    const nextPaidAmount =
      body.status === 'DONE' ? BigInt(body.paidAmount ?? Number(maxTotal)) : item.paidAmount

    await prisma.$transaction(async (tx) => {
      const result = await tx.directItem.updateMany({
        where: { ...scope, version: body.version },
        data: {
          status: body.status,
          version: { increment: 1 },
          historyJson: JSON.stringify(history),
          ...(body.supplier !== undefined ? { supplier: body.supplier } : {}),
          ...(body.costPrice !== undefined ? { costPrice: BigInt(body.costPrice) } : {}),
          ...(body.serialNumbers !== undefined ? { serialNumbers: body.serialNumbers } : {}),
          ...(body.warrantyMonths !== undefined ? { warrantyMonths: body.warrantyMonths } : {}),
          ...(body.warehouseId !== undefined ? { warehouseId: body.warehouseId } : {}),
          ...(body.expectedAt ? { expectedAt: new Date(body.expectedAt) } : {}),
          ...(body.paymentMethod !== undefined ? { paymentMethod: body.paymentMethod } : {}),
          ...(body.status === 'RECEIVED' ? { receiptRef: body.evidence, receivedQty: nextReceivedQty } : {}),
          ...(body.status === 'INVOICED' ? { invoiceRef: body.evidence } : {}),
          ...(body.status === 'DONE' ? { paymentRef: body.evidence, paidAmount: nextPaidAmount } : {}),
          ...(body.status === 'CANCELLED' ? { cancelReason: body.evidence, cancelledFrom: item.status } : {}),
        },
      })
      if (!result.count) {
        throw new Error('BUSINESS: Phiếu vừa thay đổi. Hãy tải lại.')
      }

      // Optional explicit stock ledger integration (ONLY when caller opts in with syncToStock=true)
      const targetWhId = body.warehouseId || item.warehouseId
      if (body.status === 'RECEIVED' && body.syncToStock && item.productId && targetWhId) {
        const delta = nextReceivedQty - item.receivedQty
        if (delta > 0) {
          await applyStockMovement(tx, {
            companyId: ctx.companyId,
            branchId: item.branchId,
            warehouseId: targetWhId,
            productId: item.productId,
            movementType: 'PURCHASE_IN',
            qtyDelta: delta,
            unitCost: body.costPrice !== undefined ? BigInt(body.costPrice) : item.costPrice,
            referenceType: 'DIRECT_ITEM',
            referenceId: item.id,
            referenceCode: body.evidence,
            note: `Nhập hàng DIRECT từ ${item.reference}`,
            createdById: ctx.userId,
          })
        }
      }
    })

    await logAudit({
      ctx,
      action: `DIRECT_${body.status}`,
      entityType: 'DIRECT_ITEM',
      entityId: item.id,
      before: { status: item.status },
      after: { status: body.status, receivedQty: nextReceivedQty },
      reason: body.evidence,
    })

    return ok({ id })
  } catch (e) {
    return handleApiError(e)
  }
}
