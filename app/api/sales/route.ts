import { NextRequest } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/db'
import { requireAuth, resolveBranchScope } from '@/lib/auth'
import { hasPermission } from '@/lib/permissions'
import { ok, fail, handleApiError, getPaginationParams } from '@/lib/api'
import { logAudit, createNotification } from '@/lib/audit'
import { applyStockMovement } from '@/lib/inventory-service'
import { toBigInt } from '@/lib/money'
import { generateCode } from '@/lib/format'

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireAuth('sales:view')
    const url = req.nextUrl
    const { page, pageSize, skip } = getPaginationParams(url)
    const q = (url.searchParams.get('q') || '').trim()
    const status = url.searchParams.get('status') || undefined
    const channel = url.searchParams.get('channel') || undefined
    const branchId = resolveBranchScope(ctx, url.searchParams.get('branchId'))
    const canSeeCost = hasPermission(ctx.permissions, 'cost:view')

    const where = {
      companyId: ctx.companyId,
      ...(branchId ? { branchId } : {}),
      ...(status ? { status } : {}),
      ...(channel ? { channel } : {}),
      ...(q
        ? {
            OR: [
              { orderCode: { contains: q } },
              { customerName: { contains: q } },
              { customerPhone: { contains: q } },
            ],
          }
        : {}),
    }

    const [items, total] = await Promise.all([
      prisma.salesOrder.findMany({
        where,
        include: {
          branch: { select: { id: true, name: true } },
          warehouse: { select: { id: true, name: true } },
          createdBy: { select: { id: true, name: true } },
          items: true,
          payments: true,
          invoices: { select: { id: true, invoiceCode: true, issuedAt: true, printFormat: true } },
        },
        orderBy: { orderedAt: 'desc' },
        skip,
        take: pageSize,
      }),
      prisma.salesOrder.count({ where }),
    ])

    const sanitized = items.map((o) => ({
      ...o,
      totalCost: canSeeCost ? Number(o.totalCost) : null,
      items: o.items.map((it) => ({
        ...it,
        unitCost: canSeeCost ? Number(it.unitCost) : null,
        lineCost: canSeeCost ? Number(it.lineCost) : null,
      })),
    }))

    return ok({ items: sanitized, meta: { total, page, pageSize, totalPages: Math.max(1, Math.ceil(total / pageSize)) } })
  } catch (err) {
    return handleApiError(err)
  }
}

const saleSchema = z.object({
  branchId: z.string().optional(),
  warehouseId: z.string().optional(),
  channel: z.enum(['POS', 'DIRECT', 'ONLINE', 'B2B', 'REPAIR']).default('POS'),
  customerId: z.string().optional().nullable(),
  customerName: z.string().min(1).default('Khách lẻ'),
  customerPhone: z.string().optional().nullable(),
  discountAmount: z.number().min(0).default(0),
  taxRate: z.number().min(0).max(100).default(0),
  printFormat: z.enum(['A4', 'K80', 'K58']).default('K80'),
  note: z.string().optional(),
  idempotencyKey: z.string().optional(),
  dueDate: z.string().optional().nullable(),
  items: z
    .array(
      z.object({
        productId: z.string().optional().nullable(),
        name: z.string().min(1),
        qty: z.number().int().positive(),
        // Client unitPrice only used for ad-hoc services; server verifies catalog products!
        unitPrice: z.number().min(0).optional(),
        discount: z.number().min(0).default(0),
        serialNumbers: z.array(z.string()).default([]),
      })
    )
    .min(1, 'Đơn hàng phải có ít nhất 1 sản phẩm hoặc dịch vụ'),
  payments: z
    .array(
      z.object({
        method: z.enum(['CASH', 'BANK_TRANSFER', 'QR', 'CARD']),
        amount: z.number().positive(),
        bankRef: z.string().optional(),
        // QR transfers are NOT auto-marked completed unless explicitly confirmed
        confirmed: z.boolean().default(true),
      })
    )
    .default([]),
})

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireAuth('sales:create')
    const body = saleSchema.parse(await req.json())

    // Idempotency guard: prevent duplicate checkout submissions
    if (body.idempotencyKey) {
      const existing = await prisma.salesOrder.findUnique({ where: { idempotencyKey: body.idempotencyKey } })
      if (existing && existing.companyId === ctx.companyId) {
        const invoice = await prisma.invoice.findFirst({ where: { salesOrderId: existing.id, companyId: ctx.companyId } })
        return ok({ order: existing, invoice })
      }
    }

    const effectiveBranchId = resolveBranchScope(ctx, body.branchId)
    const warehouse = body.warehouseId
      ? await prisma.warehouse.findFirst({ where: { id: body.warehouseId, companyId: ctx.companyId } })
      : await prisma.warehouse.findFirst({
          where: {
            companyId: ctx.companyId,
            ...(effectiveBranchId ? { branchId: effectiveBranchId } : {}),
            isDefault: true,
          },
        }) || await prisma.warehouse.findFirst({
          where: { companyId: ctx.companyId, ...(effectiveBranchId ? { branchId: effectiveBranchId } : {}) },
        })

    if (!warehouse) return fail('Không tìm thấy kho hàng hợp lệ.', 400)

    const orderCode = generateCode('SO')
    const invoiceCode = generateCode('HD')

    const result = await prisma.$transaction(async (tx) => {
      let subtotal = 0n
      let totalCost = 0n
      const resolvedItems: Array<{
        productId: string | null
        sku: string | null
        name: string
        unit: string
        qty: number
        unitCost: bigint
        unitPrice: bigint
        discount: bigint
        taxRate: number
        lineTotal: bigint
        lineCost: bigint
        serialsJson: string
      }> = []

      for (const line of body.items) {
        let unitPrice = toBigInt(line.unitPrice ?? 0)
        let unitCost = 0n
        let sku: string | null = null
        let unit = 'Cái'
        let productName = line.name.trim()

        if (line.productId) {
          const prod = await tx.product.findFirst({
            where: { id: line.productId, companyId: ctx.companyId, deletedAt: null },
          })
          if (!prod) throw new Error('BUSINESS: Sản phẩm không tồn tại hoặc không thuộc công ty này.')

          // Server enforces catalog retail price (prevents client price tampering!)
          unitPrice = prod.promoPrice ?? prod.retailPrice
          unitCost = prod.costPrice
          sku = prod.sku
          unit = prod.unit
          productName = prod.name

          // Check and lock serial numbers if provided
          if (line.serialNumbers.length > 0) {
            if (line.serialNumbers.length !== line.qty) {
              throw new Error(`BUSINESS: Số lượng serial (${line.serialNumbers.length}) phải khớp số lượng bán (${line.qty}) cho ${prod.name}.`)
            }
            let serialCostSum = 0n
            for (const snRaw of line.serialNumbers) {
              const snCode = snRaw.trim().toUpperCase()
              const sn = await tx.productSerial.findUnique({
                where: { companyId_serialNumber: { companyId: ctx.companyId, serialNumber: snCode } },
              })
              if (!sn || sn.productId !== prod.id) {
                throw new Error(`BUSINESS: Serial ${snCode} không tồn tại cho sản phẩm ${prod.name}.`)
              }
              if (sn.status !== 'IN_STOCK') {
                throw new Error(`BUSINESS: Serial ${snCode} không thể bán (trạng thái hiện tại: ${sn.status}).`)
              }
              serialCostSum += sn.costPrice
              const warrantyEnd = new Date(Date.now() + prod.warrantyMonths * 30 * 86_400_000)
              await tx.productSerial.update({
                where: { id: sn.id },
                data: {
                  status: 'SOLD',
                  customerId: body.customerId || null,
                  soldAt: new Date(),
                  warrantyEndAt: warrantyEnd,
                },
              })
              await tx.serialLifecycleEvent.create({
                data: {
                  serialId: sn.id,
                  companyId: ctx.companyId,
                  eventType: 'SALE',
                  fromStatus: 'IN_STOCK',
                  toStatus: 'SOLD',
                  referenceType: 'SALES_ORDER',
                  referenceCode: orderCode,
                  warehouseId: warehouse.id,
                  actorId: ctx.userId,
                  note: `Xuất bán cho ${body.customerName}`,
                },
              })
            }
            unitCost = serialCostSum / BigInt(line.qty)
          } else if (prod.trackSerial && !prod.isService) {
            throw new Error(`BUSINESS: Sản phẩm ${prod.name} yêu cầu chọn ${line.qty} số serial khi bán.`)
          }

          // Deduct stock ledger (atomic & forbids negative stock)
          if (!prod.isService) {
            const mv = await applyStockMovement(tx, {
              companyId: ctx.companyId,
              branchId: warehouse.branchId,
              warehouseId: warehouse.id,
              productId: prod.id,
              movementType: 'SALE_OUT',
              qtyDelta: -line.qty,
              referenceType: 'SALES_ORDER',
              referenceCode: orderCode,
              note: `Bán hàng cho ${body.customerName}`,
              createdById: ctx.userId,
            })
            if (line.serialNumbers.length === 0) {
              unitCost = mv.unitCostUsed
            }
            if (mv.balance.onHand <= prod.minStock) {
              await createNotification({
                companyId: ctx.companyId,
                type: 'inventory.low_stock',
                title: `Sắp hết hàng: ${prod.sku}`,
                body: `${prod.name} chỉ còn ${mv.balance.onHand} ${prod.unit} (mức tối thiểu: ${prod.minStock}).`,
                link: '/inventory',
                entityType: 'PRODUCT',
                entityId: prod.id,
              })
            }
          }
        }

        const lineDisc = toBigInt(line.discount)
        const lineTotal = unitPrice * BigInt(line.qty) - lineDisc
        if (lineTotal < 0n) throw new Error('BUSINESS: Giảm giá dòng hàng không được vượt thành tiền.')
        const lineCost = unitCost * BigInt(line.qty)

        subtotal += lineTotal
        totalCost += lineCost
        resolvedItems.push({
          productId: line.productId || null,
          sku,
          name: productName,
          unit,
          qty: line.qty,
          unitCost,
          unitPrice,
          discount: lineDisc,
          taxRate: body.taxRate,
          lineTotal,
          lineCost,
          serialsJson: JSON.stringify(line.serialNumbers),
        })
      }

      const discountAmount = toBigInt(body.discountAmount)
      if (discountAmount > subtotal) throw new Error('BUSINESS: Giảm giá không được lớn hơn tạm tính.')
      const taxable = subtotal - discountAmount
      const taxAmount = (taxable * BigInt(body.taxRate)) / 100n
      const totalAmount = taxable + taxAmount

      // Only count confirmed payments as paid (QR awaiting bank confirm stays PENDING!)
      const paidAmount = body.payments
        .filter((p) => (p.method === 'QR' ? p.confirmed : true))
        .reduce((s, p) => s + toBigInt(p.amount), 0n)

      if (paidAmount > totalAmount) {
        throw new Error('BUSINESS: Số tiền thanh toán vượt quá tổng hóa đơn.')
      }
      const debtAmount = totalAmount - paidAmount
      const paymentStatus = debtAmount === 0n ? 'PAID' : paidAmount > 0n ? 'PARTIAL' : 'UNPAID'

      const order = await tx.salesOrder.create({
        data: {
          companyId: ctx.companyId,
          branchId: warehouse.branchId,
          warehouseId: warehouse.id,
          orderCode,
          channel: body.channel,
          customerId: body.customerId || null,
          customerName: body.customerName.trim(),
          customerPhone: body.customerPhone || null,
          status: 'COMPLETED',
          paymentStatus,
          subtotal,
          discountAmount,
          taxAmount,
          totalAmount,
          totalCost,
          paidAmount,
          debtAmount,
          idempotencyKey: body.idempotencyKey || null,
          dueDate: debtAmount > 0n && body.dueDate ? new Date(body.dueDate) : debtAmount > 0n ? new Date(Date.now() + 15 * 86_400_000) : null,
          note: body.note || null,
          completedAt: new Date(),
          createdById: ctx.userId,
          items: { create: resolvedItems },
        },
        include: { items: true },
      })

      // Update serials with salesOrderId
      for (const line of body.items) {
        if (line.serialNumbers.length > 0) {
          await tx.productSerial.updateMany({
            where: {
              companyId: ctx.companyId,
              serialNumber: { in: line.serialNumbers.map((s) => s.trim().toUpperCase()) },
            },
            data: { salesOrderId: order.id },
          })
        }
      }

      // Payments
      for (let i = 0; i < body.payments.length; i++) {
        const pm = body.payments[i]
        const isConfirmed = pm.method === 'QR' ? pm.confirmed : true
        await tx.payment.create({
          data: {
            companyId: ctx.companyId,
            branchId: warehouse.branchId,
            paymentCode: generateCode('PT'),
            direction: 'IN',
            method: pm.method,
            amount: toBigInt(pm.amount),
            status: isConfirmed ? 'COMPLETED' : 'PENDING',
            referenceType: 'SALES_ORDER',
            referenceId: order.id,
            referenceCode: orderCode,
            salesOrderId: order.id,
            bankRef: pm.bankRef || null,
            createdById: ctx.userId,
          },
        })
      }

      // Debt entry if unpaid / partial
      if (debtAmount > 0n) {
        await tx.debtEntry.create({
          data: {
            companyId: ctx.companyId,
            branchId: warehouse.branchId,
            type: 'RECEIVABLE',
            customerId: body.customerId || null,
            partyName: body.customerName.trim(),
            referenceType: 'SALES_ORDER',
            referenceId: order.id,
            referenceCode: orderCode,
            originalAmount: totalAmount,
            paidAmount,
            remainingAmount: debtAmount,
            dueDate: order.dueDate,
            status: paidAmount > 0n ? 'PARTIAL' : 'OPEN',
          },
        })
      }

      // Customer aggregates
      if (body.customerId) {
        await tx.customer.updateMany({
          where: { id: body.customerId, companyId: ctx.companyId },
          data: {
            totalSpent: { increment: totalAmount },
            debtBalance: { increment: debtAmount },
            loyaltyPoints: { increment: Math.floor(Number(totalAmount) / 100_000) },
          },
        })
      }

      // Invoice
      const invoice = await tx.invoice.create({
        data: {
          companyId: ctx.companyId,
          branchId: warehouse.branchId,
          invoiceCode,
          salesOrderId: order.id,
          customerName: body.customerName.trim(),
          customerPhone: body.customerPhone || null,
          subtotal,
          discountAmount,
          taxAmount,
          totalAmount,
          paidAmount,
          printFormat: body.printFormat,
          status: 'ISSUED',
          itemsJson: JSON.stringify(
            resolvedItems.map((it) => ({
              name: it.name,
              qty: it.qty,
              unitPrice: Number(it.unitPrice),
              discount: Number(it.discount),
              lineTotal: Number(it.lineTotal),
            }))
          ),
          issuedById: ctx.userId,
        },
      })

      return { order, invoice }
    })

    await logAudit({
      ctx,
      action: 'SALES_ORDER_CREATE',
      entityType: 'SALES_ORDER',
      entityId: result.order.id,
      after: { orderCode, totalAmount: Number(result.order.totalAmount), paymentStatus: result.order.paymentStatus },
    })

    return ok(result, 201)
  } catch (err) {
    return handleApiError(err)
  }
}
