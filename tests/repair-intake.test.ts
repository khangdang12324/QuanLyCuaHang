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
import { GET, POST } from '@/app/api/repairs/route'
const created: string[] = []
afterAll(async () => {
  await prisma.repairLog.deleteMany({ where: { ticketId: { in: created } } })
  await prisma.repairTicket.deleteMany({ where: { id: { in: created } } })
  await prisma.$disconnect()
})
describe('POS repair intake', () => {
  it('saves a manually entered laptop and lets its receiver find it without exposing other tickets', async () => {
    const membership = await prisma.membership.findFirstOrThrow()
    const branch = await prisma.branch.findFirstOrThrow({ where: { companyId: membership.companyId } })
    context = { companyId: branch.companyId, branchId: branch.id, membershipBranchId: branch.id,
      canAccessAllBranches: false, userName: 'Intake test', userId: membership.userId,
      permissions: new Set(['repair:create', 'repair:view']),
    } as AuthContext
    const name = 'TEST-INTAKE-' + Date.now()
    const response = await POST(new NextRequest('http://localhost/api/repairs', { method: 'POST', body: JSON.stringify({
      customerName: 'Test only', customerPhone: '0900000000', deviceType: 'Laptop', deviceName: name,
      issue: 'Screen broken', externalCondition: 'Scratched lid', accessories: 'Charger', internalNote: 'RAM 16GB', laborFee: 350000,
    }) }))
    expect(response.status).toBe(201)
    const ticket = (await response.json()).data; created.push(ticket.id)
    expect(ticket.internalNote).toBe('RAM 16GB')
    expect(ticket.receiverId).toBe(membership.userId)
    expect(ticket.technicianId).toBeNull()
    const list = async () => (await (await GET(new NextRequest('http://localhost/api/repairs?q=' + name))).json()).data.items
    expect(await list()).toHaveLength(1)
    context.userId = 'unrelated-user'
    expect(await list()).toHaveLength(0)
    context.userId = membership.userId
    context.companyId = 'unrelated-company'
    expect(await list()).toHaveLength(0)
  })
})

