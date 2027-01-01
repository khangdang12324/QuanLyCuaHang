import { afterAll, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { prisma } from '@/lib/db'
import type { AuthContext } from '@/lib/auth'

let context: AuthContext
vi.mock('@/lib/auth', async importOriginal => {
  const original = await importOriginal<typeof import('@/lib/auth')>()
  return { ...original, requireAuth: vi.fn(async (permission: string | string[]) => {
    if (!(Array.isArray(permission) ? permission.some(p => context.permissions.has(p)) : context.permissions.has(permission))) throw new original.AuthError('Forbidden', 403)
    return context
  }) }
})
import { POST } from '@/app/api/sales/route'
const created: string[] = []
afterAll(async () => {
 await prisma.invoice.deleteMany({where:{salesOrderId:{in:created}}})
 await prisma.payment.deleteMany({where:{salesOrderId:{in:created}}})
 await prisma.debtEntry.deleteMany({where:{referenceId:{in:created},referenceType:'SALES_ORDER'}})
 await prisma.salesOrderItem.deleteMany({where:{salesOrderId:{in:created}}})
 await prisma.salesOrder.deleteMany({where:{id:{in:created}}})
 await prisma.$disconnect()
})
it('creates manual invoice with correct totals and safely retries without duplicate payment', async()=>{
 const warehouse=await prisma.warehouse.findFirstOrThrow()
 const member=await prisma.membership.findFirstOrThrow({where:{companyId:warehouse.companyId}})
 context={companyId:warehouse.companyId,branchId:warehouse.branchId,membershipBranchId:warehouse.branchId,canAccessAllBranches:false,userId:member.userId,userName:'Test',permissions:new Set(['sales:create'])} as AuthContext
 const stock=await prisma.stockMovement.count()
 const body={customerName:'TEST INVOICE',idempotencyKey:'test-invoice-'+Date.now(),items:[{name:'Manual ink',qty:2,unitPrice:180000}],discountAmount:10000,payments:[{method:'CASH',amount:350000}],note:'Test specification'}
 const send=()=>POST(new NextRequest('http://localhost/api/sales',{method:'POST',body:JSON.stringify(body)}))
 const first=await send();expect(first.status).toBe(201)
 const a=(await first.json()).data;created.push(a.order.id)
 expect(Number(a.invoice.totalAmount)).toBe(350000)
 expect(Number(a.invoice.paidAmount)).toBe(350000)
 const retry=await send();expect(retry.status).toBe(200)
 const b=(await retry.json()).data
 expect(b.invoice.invoiceCode).toBe(a.invoice.invoiceCode)
 expect(await prisma.payment.count({where:{salesOrderId:a.order.id}})).toBe(1)
 expect(await prisma.stockMovement.count()).toBe(stock)
})
