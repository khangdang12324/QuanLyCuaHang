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
import { GET, POST } from '@/app/api/direct/route'
import { POST as update } from '@/app/api/direct/[id]/route'
const created: string[] = []
afterAll(async () => {
  await prisma.auditLog.deleteMany({ where: { entityType: 'DIRECT_ITEM', entityId: { in: created } } })
  await prisma.directItem.deleteMany({ where: { id: { in: created } } })
  await prisma.$disconnect()
})
const action = (id: string, body: object) => update(new Request('http://localhost/api/direct/' + id, { method: 'POST', body: JSON.stringify(body) }), { params: Promise.resolve({ id }) })

describe('DIRECT API persistence and boundaries', () => {
  it('isolates tenants and branches, enforces permissions, preserves history and does not touch stock', async () => {
    const membership = await prisma.membership.findFirstOrThrow({
      where: { isActive: true, branchId: { not: null } },
      include: { user: true, branch: true },
    })
    const branch = membership.branch!
    context = { companyId: branch.companyId, branchId: branch.id, membershipBranchId: branch.id,
      canAccessAllBranches: false, userName: membership.user.name, userId: membership.user.id,
      permissions: new Set(['purchase:view', 'purchase:create', 'purchase:receive', 'purchase:approve', 'finance:create', 'cost:view']),
    } as AuthContext
    const stockBefore = await prisma.stockMovement.count()
    const reference = 'DH-TEST-' + Date.now()
    const res = await POST(new NextRequest('http://localhost/api/direct', { method: 'POST', body: JSON.stringify({
      branchId: branch.id, reference, customer: 'TEST ONLY', name: 'Test item', qty: 2,
      assignee: 'Test', supplier: 'Test supplier', salePrice: 200000, costPrice: 100000,
    }) }))
    expect(res.status).toBe(201)
    const id = (await res.json()).data.id; created.push(id)
    expect((await action(id, { status: 'DONE', version: 0, evidence: 'PT1' })).status).toBe(400)
    expect((await action(id, { status: 'ORDERED', version: 0, evidence: 'NCC1' })).status).toBe(200)
    expect((await action(id, { status: 'RECEIVED', version: 0, evidence: 'PN1' })).status).toBe(409)
    context.permissions.delete('purchase:receive')
    expect((await action(id, { status: 'RECEIVED', version: 1, evidence: 'PN1' })).status).toBe(403)
    context.permissions.add('purchase:receive')
    const originalCompany = context.companyId
    context.companyId = 'another-company'
    expect((await action(id, { status: 'RECEIVED', version: 1, evidence: 'PN1' })).status).toBe(404)
    context.companyId = originalCompany
    context.membershipBranchId = 'another-branch'
    expect((await action(id, { status: 'RECEIVED', version: 1, evidence: 'PN1' })).status).toBe(404)
    context.membershipBranchId = branch.id
    context.permissions.delete('cost:view')
    const list = await (await GET(new NextRequest('http://localhost/api/direct?q=' + reference))).json()
    expect(list.data.items).toHaveLength(1)
    expect(list.data.items[0]).not.toHaveProperty('costPrice')
    for (const [version, status, evidence] of [[1, 'RECEIVED', 'PN1'], [2, 'INVOICED', 'HD1'], [3, 'DONE', 'PT1']]) {
      expect((await action(id, { version, status, evidence })).status).toBe(200)
    }
    const saved = await prisma.directItem.findUniqueOrThrow({ where: { id } })
    expect(saved.status).toBe('DONE')
    expect(JSON.parse(saved.historyJson)).toHaveLength(5)
    expect(saved.receiptRef).toBe('PN1'); expect(saved.invoiceRef).toBe('HD1'); expect(saved.paymentRef).toBe('PT1')
    expect(await prisma.stockMovement.count()).toBe(stockBefore)
    expect(await prisma.auditLog.count({ where: { entityType: 'DIRECT_ITEM', entityId: id } })).toBeGreaterThanOrEqual(4)
    expect((await action(id, { status: 'CANCELLED', version: 4, evidence: 'Cancel' })).status).toBe(400)
  })
})
