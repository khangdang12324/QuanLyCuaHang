import { describe, it, expect } from 'vitest'
import { hashPassword, verifyPassword } from '@/lib/auth'
import { toBigInt, toSafeNumber, formatVND } from '@/lib/money'
import { hasPermission, SYSTEM_ROLES } from '@/lib/permissions'
import { canTransitionB2B, canTransitionRepair, canTransitionWarranty } from '@/lib/state-machines'
import { checkPCCompatibility } from '@/lib/pc-compat'
import { escapeCsvCell, calcGrowthPct } from '@/lib/format'
import { signWebhookPayload } from '@/lib/webhook'

describe('Security & Auth Helpers', () => {
  it('hashes and verifies passwords with scrypt timing-safe check', () => {
    const hash = hashPassword('StrongPass@2026!')
    expect(hash.startsWith('scrypt:')).toBe(true)
    expect(verifyPassword('StrongPass@2026!', hash)).toBe(true)
    expect(verifyPassword('WrongPass', hash)).toBe(false)
    expect(verifyPassword('StrongPass@2026!', 'invalid')).toBe(false)
  })

  it('signs webhook payloads deterministically', () => {
    const sig1 = signWebhookPayload('{"event":"order.created"}', 'secret', '1700000000')
    const sig2 = signWebhookPayload('{"event":"order.created"}', 'secret', '1700000000')
    const sig3 = signWebhookPayload('{"event":"order.created"}', 'other', '1700000000')
    expect(sig1).toBe(sig2)
    expect(sig1).not.toBe(sig3)
  })
})

describe('Exact VND Money Helpers', () => {
  it('converts and formats VND safely without floating point drift', () => {
    expect(toBigInt(1500000)).toBe(1500000n)
    expect(toBigInt('1.500.000')).toBe(1500000n)
    expect(toSafeNumber(1500000n)).toBe(1500000)
    expect(formatVND(1500000n)).toContain('1.500.000')
  })

  it('neutralizes CSV formula injection', () => {
    expect(escapeCsvCell('=SUM(A1:A2)')).toBe('"\'=SUM(A1:A2)"')
    expect(escapeCsvCell('Normal text')).toBe('"Normal text"')
  })

  it('computes growth percentages cleanly', () => {
    expect(calcGrowthPct(120, 100)).toBe(20)
    expect(calcGrowthPct(0, 0)).toBe(0)
    expect(calcGrowthPct(50, 0)).toBeNull()
  })
})

describe('RBAC Permissions', () => {
  it('prevents SALES role from viewing cost or profit', () => {
    const salesPerms = new Set<string>(SYSTEM_ROLES.SALES.permissions)
    expect(hasPermission(salesPerms, 'sales:create')).toBe(true)
    expect(hasPermission(salesPerms, 'cost:view')).toBe(false)
    expect(hasPermission(salesPerms, 'profit:view')).toBe(false)
    expect(hasPermission(salesPerms, 'admin:users')).toBe(false)
  })

  it('grants ACCOUNTANT cost, profit, and debt access', () => {
    const accPerms = new Set<string>(SYSTEM_ROLES.ACCOUNTANT.permissions)
    expect(hasPermission(accPerms, 'cost:view')).toBe(true)
    expect(hasPermission(accPerms, 'profit:view')).toBe(true)
    expect(hasPermission(accPerms, 'debt:manage')).toBe(true)
  })
})

describe('State Machines', () => {
  it('enforces valid B2B transitions and blocks illegal jumps', () => {
    expect(canTransitionB2B('DRAFT', 'PENDING_APPROVAL')).toBe(true)
    expect(canTransitionB2B('PENDING_APPROVAL', 'APPROVED')).toBe(true)
    expect(canTransitionB2B('PENDING_APPROVAL', 'REVISION_REQUESTED')).toBe(true)
    expect(canTransitionB2B('PENDING_APPROVAL', 'COMPLETED')).toBe(false)
    expect(canTransitionB2B('REJECTED', 'APPROVED')).toBe(false)
    expect(canTransitionB2B('COMPLETED', 'DRAFT')).toBe(false)
  })

  it('enforces valid Repair & Warranty transitions', () => {
    expect(canTransitionRepair('NEW', 'INSPECTING')).toBe(true)
    expect(canTransitionRepair('NEW', 'DELIVERED')).toBe(false)
    expect(canTransitionRepair('READY_PICKUP', 'DELIVERED')).toBe(true)
    expect(canTransitionWarranty('RECEIVED', 'INSPECTING')).toBe(true)
    expect(canTransitionWarranty('COMPLETED', 'RECEIVED')).toBe(false)
  })
})

describe('PC Builder Compatibility Engine', () => {
  it('detects CPU/Mainboard socket and RAM DDR mismatch as ERROR', () => {
    const res = checkPCCompatibility([
      { slot: 'CPU', productId: '1', name: 'Ryzen 5 7600', qty: 1, specs: { socket: 'AM5', tdpW: 65 } },
      { slot: 'MAINBOARD', productId: '2', name: 'B760M DDR4', qty: 1, specs: { socket: 'LGA1700', ramType: 'DDR4', ramSlots: 4, maxRamGb: 128 } },
      { slot: 'RAM', productId: '3', name: 'DDR5 16GB', qty: 2, specs: { ramType: 'DDR5', ramGb: 16, ramStickCount: 1 } },
    ])
    expect(res.status).toBe('INCOMPATIBLE')
    expect(res.issues.filter((i) => i.level === 'ERROR').length).toBe(2)
  })

  it('flags missing spec data as INCOMPLETE_DATA instead of claiming 100% compatible', () => {
    const res = checkPCCompatibility([
      { slot: 'CPU', productId: '1', name: 'CPU No Spec', qty: 1, specs: {} },
      { slot: 'MAINBOARD', productId: '2', name: 'MB No Spec', qty: 1, specs: {} },
    ])
    expect(res.status).toBe('INCOMPLETE_DATA')
    expect(res.missingDataCount).toBeGreaterThan(0)
  })

  it('passes a fully compatible build cleanly', () => {
    const res = checkPCCompatibility([
      { slot: 'CPU', productId: '1', name: 'i5-12400F', qty: 1, specs: { socket: 'LGA1700', tdpW: 65 } },
      { slot: 'MAINBOARD', productId: '2', name: 'B760M DDR4', qty: 1, specs: { socket: 'LGA1700', ramType: 'DDR4', ramSlots: 4, maxRamGb: 128, formFactor: 'mATX', m2Slots: 2, sataPorts: 4 } },
      { slot: 'RAM', productId: '3', name: 'DDR4 16GB', qty: 2, specs: { ramType: 'DDR4', ramGb: 16, ramStickCount: 1 } },
      { slot: 'GPU', productId: '4', name: 'RTX 4060', qty: 1, specs: { gpuLengthMm: 227, tdpW: 115, recommendedPsuW: 550 } },
      { slot: 'CASE', productId: '5', name: 'CH370', qty: 1, specs: { supportedFormFactors: ['mATX', 'ITX'], maxGpuLengthMm: 320, maxCoolerHeightMm: 165 } },
      { slot: 'COOLER', productId: '6', name: 'AK400', qty: 1, specs: { coolerHeightMm: 155 } },
      { slot: 'PSU', productId: '7', name: 'CX650', qty: 1, specs: { psuWattage: 650 } },
      { slot: 'SSD', productId: '8', name: 'NV2 500GB', qty: 1, specs: { storageInterface: 'NVMe' } },
    ])
    expect(res.status).toBe('COMPATIBLE')
    expect(res.issues.length).toBe(0)
  })
})
