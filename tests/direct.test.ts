import { describe, expect, it } from 'vitest'
import { canTransition, directCreate, directAction } from '@/lib/direct'

describe('DIRECT manual workflow', () => {
  it('requires every operational step and blocks finished changes', () => {
    expect(canTransition('NEEDED', 'ORDERED')).toBe(true)
    expect(canTransition('ORDERED', 'RECEIVED')).toBe(true)
    expect(canTransition('RECEIVED', 'INVOICED')).toBe(true)
    expect(canTransition('INVOICED', 'DONE')).toBe(true)
    expect(canTransition('NEEDED', 'DONE')).toBe(false)
    expect(canTransition('RECEIVED', 'ORDERED')).toBe(false)
    expect(canTransition('NEEDED', 'CANCELLED')).toBe(true)
    expect(canTransition('DONE', 'CANCELLED')).toBe(false)
    expect(canTransition('CANCELLED', 'ORDERED')).toBe(false)
  })
  it('requires source reference, assignee and valid money/quantities', () => {
    const input = { branchId: 'branch', reference: ' ycsc007264 ', customer: 'Khách', name: 'Màn hình', assignee: 'Kỹ thuật', qty: 1, salePrice: 350000 }
    expect(directCreate.parse(input).reference).toBe('YCSC007264')
    for (const change of [{ reference: '123' }, { qty: 0 }, { qty: 1.5 }, { salePrice: -1 }, { assignee: '' }]) {
      expect(directCreate.safeParse({ ...input, ...change }).success).toBe(false)
    }
  })
  it('requires an evidence reference or cancellation reason', () => {
    expect(directAction.safeParse({ status: 'INVOICED', version: 0, evidence: ' ' }).success).toBe(false)
    expect(directAction.safeParse({ status: 'DONE', version: 0, evidence: 'PT0001' }).success).toBe(true)
  })
})
