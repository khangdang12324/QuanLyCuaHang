import { NextRequest } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/db'
import { requireAuth, resolveBranchScope } from '@/lib/auth'
import { ok, fail, handleApiError } from '@/lib/api'
import { logAudit } from '@/lib/audit'
import { toBigInt } from '@/lib/money'
import { generateCode } from '@/lib/format'

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireAuth(['finance:view', 'debt:view'])
    const branchId = resolveBranchScope(ctx, req.nextUrl.searchParams.get('branchId'))

    const [accounts, cashTransactions, expenses, debts, payments] = await Promise.all([
      prisma.cashAccount.findMany({ where: { companyId: ctx.companyId, isActive: true }, orderBy: { type: 'asc' } }),
      prisma.cashTransaction.findMany({
        where: { companyId: ctx.companyId, ...(branchId ? { branchId } : {}) },
        include: { account: { select: { name: true, type: true } }, branch: { select: { name: true } } },
        orderBy: { transactedAt: 'desc' },
        take: 100,
      }),
      prisma.expense.findMany({
        where: { companyId: ctx.companyId, ...(branchId ? { branchId } : {}) },
        include: { branch: { select: { name: true } } },
        orderBy: { incurredAt: 'desc' },
        take: 100,
      }),
      prisma.debtEntry.findMany({
        where: { companyId: ctx.companyId, ...(branchId ? { branchId } : {}) },
        include: { branch: { select: { name: true } } },
        orderBy: [{ status: 'asc' }, { dueDate: 'asc' }],
        take: 150,
      }),
      prisma.payment.findMany({
        where: { companyId: ctx.companyId, ...(branchId ? { branchId } : {}) },
        orderBy: { paidAt: 'desc' },
        take: 100,
      }),
    ])

    const now = Date.now()
    const enrichedDebts = debts.map((d) => ({
      ...d,
      overdueDays: d.dueDate && d.remainingAmount > 0n && d.dueDate.getTime() < now
        ? Math.floor((now - d.dueDate.getTime()) / 86_400_000)
        : 0,
    }))

    return ok({ accounts, cashTransactions, expenses, debts: enrichedDebts, payments })
  } catch (err) {
    return handleApiError(err)
  }
}

const actionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('CASH_TX'),
    type: z.enum(['RECEIPT', 'PAYMENT']),
    accountId: z.string().min(1),
    category: z.string().min(1),
    amount: z.number().positive(),
    counterparty: z.string().optional(),
    note: z.string().optional(),
  }),
  z.object({
    action: z.literal('EXPENSE'),
    category: z.enum(['RENT', 'UTILITIES', 'SALARY', 'SHIPPING', 'MARKETING', 'REPAIR', 'OTHER']),
    title: z.string().min(2),
    amount: z.number().positive(),
    note: z.string().optional(),
    incurredAt: z.string().optional(),
  }),
  z.object({
    action: z.literal('SETTLE_DEBT'),
    debtId: z.string().min(1),
    amount: z.number().positive(),
    method: z.enum(['CASH', 'BANK_TRANSFER', 'CARD']).default('BANK_TRANSFER'),
    note: z.string().optional(),
  }),
  z.object({
    action: z.literal('VOID_EXPENSE'),
    expenseId: z.string().min(1),
    reason: z.string().min(2),
  }),
])

export async function POST(req: NextRequest) {
  try {
    const body = actionSchema.parse(await req.json())
    const ctx = await requireAuth(
      body.action === 'VOID_EXPENSE'
        ? 'finance:void'
        : body.action === 'SETTLE_DEBT'
          ? 'debt:manage'
          : 'finance:create'
    )

    const branchId =
      resolveBranchScope(ctx) ||
      (await prisma.branch.findFirst({ where: { companyId: ctx.companyId, isActive: true } }))?.id
    if (!branchId) return fail('Không tìm thấy chi nhánh.', 400)

    if (body.action === 'CASH_TX') {
      const acc = await prisma.cashAccount.findFirst({ where: { id: body.accountId, companyId: ctx.companyId } })
      if (!acc) return fail('Tài khoản quỹ không hợp lệ.', 404)
      const amt = toBigInt(body.amount)
      const code = generateCode(body.type === 'RECEIPT' ? 'PT' : 'PC')

      const txRec = await prisma.$transaction(async (tx) => {
        const created = await tx.cashTransaction.create({
          data: {
            companyId: ctx.companyId,
            branchId,
            accountId: acc.id,
            code,
            type: body.type,
            category: body.category,
            amount: amt,
            method: acc.type === 'BANK' ? 'BANK_TRANSFER' : 'CASH',
            counterparty: body.counterparty || null,
            note: body.note || null,
            createdById: ctx.userId,
          },
        })
        await tx.cashAccount.update({
          where: { id: acc.id },
          data: {
            balance: body.type === 'RECEIPT' ? { increment: amt } : { decrement: amt },
          },
        })
        return created
      })
      await logAudit({ ctx, action: `CASH_${body.type}`, entityType: 'CASH_TX', entityId: txRec.id, after: { code, amount: Number(amt) } })
      return ok(txRec, 201)
    }

    if (body.action === 'EXPENSE') {
      const amt = toBigInt(body.amount)
      const code = generateCode('CP')
      const exp = await prisma.expense.create({
        data: {
          companyId: ctx.companyId,
          branchId,
          code,
          category: body.category,
          title: body.title.trim(),
          amount: amt,
          status: 'RECORDED',
          note: body.note || null,
          incurredAt: body.incurredAt ? new Date(body.incurredAt) : new Date(),
          createdById: ctx.userId,
        },
      })
      await logAudit({ ctx, action: 'EXPENSE_CREATE', entityType: 'EXPENSE', entityId: exp.id, after: { code, amount: Number(amt) } })
      return ok(exp, 201)
    }

    if (body.action === 'SETTLE_DEBT') {
      const debt = await prisma.debtEntry.findFirst({ where: { id: body.debtId, companyId: ctx.companyId } })
      if (!debt || debt.status === 'PAID' || debt.status === 'VOIDED') {
        return fail('Khoản công nợ không tồn tại hoặc đã thanh toán.', 400)
      }
      const amt = toBigInt(body.amount)
      if (amt > debt.remainingAmount) {
        return fail('Số tiền vượt quá dư nợ còn lại.', 400)
      }

      const updated = await prisma.$transaction(async (tx) => {
        const nextPaid = debt.paidAmount + amt
        const nextRem = debt.remainingAmount - amt
        const nextStatus = nextRem === 0n ? 'PAID' : 'PARTIAL'

        await tx.payment.create({
          data: {
            companyId: ctx.companyId,
            branchId: debt.branchId,
            paymentCode: generateCode(debt.type === 'RECEIVABLE' ? 'PT' : 'PC'),
            direction: debt.type === 'RECEIVABLE' ? 'IN' : 'OUT',
            method: body.method,
            amount: amt,
            status: 'COMPLETED',
            referenceType: 'DEBT',
            referenceId: debt.id,
            referenceCode: debt.referenceCode,
            note: body.note || `Thanh toán công nợ ${debt.referenceCode}`,
            createdById: ctx.userId,
          },
        })

        if (debt.referenceType === 'SALES_ORDER') {
          await tx.salesOrder.updateMany({
            where: { id: debt.referenceId, companyId: ctx.companyId },
            data: { paidAmount: nextPaid, debtAmount: nextRem, paymentStatus: nextRem === 0n ? 'PAID' : 'PARTIAL' },
          })
        }
        if (debt.customerId) {
          await tx.customer.updateMany({ where: { id: debt.customerId, companyId: ctx.companyId }, data: { debtBalance: { decrement: amt } } })
        }
        return tx.debtEntry.update({
          where: { id: debt.id },
          data: { paidAmount: nextPaid, remainingAmount: nextRem, status: nextStatus },
        })
      })
      await logAudit({ ctx, action: 'DEBT_SETTLE', entityType: 'DEBT', entityId: debt.id, after: { amount: Number(amt) } })
      return ok(updated)
    }

    // VOID_EXPENSE (never hard-delete financial records!)
    const exp = await prisma.expense.findFirst({ where: { id: body.expenseId, companyId: ctx.companyId } })
    if (!exp) return fail('Không tìm thấy chi phí.', 404)
    const voided = await prisma.expense.update({
      where: { id: exp.id },
      data: { status: 'VOIDED', note: `${exp.note ? exp.note + ' | ' : ''}ĐÃ HỦY: ${body.reason}` },
    })
    await logAudit({ ctx, action: 'EXPENSE_VOID', entityType: 'EXPENSE', entityId: exp.id, reason: body.reason })
    return ok(voided)
  } catch (err) {
    return handleApiError(err)
  }
}
