import { z } from 'zod'

export const stages = ['NEEDED', 'ORDERED', 'RECEIVED', 'INVOICED', 'DONE', 'CANCELLED'] as const
export type DirectStage = typeof stages[number]
export const stageNames: Record<DirectStage, string> = {
  NEEDED: 'Chờ đặt hàng', ORDERED: 'Đã đặt · Chờ nhập', RECEIVED: 'Đã nhập · Chờ hóa đơn',
  INVOICED: 'Đã hóa đơn · Chờ thanh toán', DONE: 'Hoàn tất', CANCELLED: 'Đã hủy / từ chối',
}
const text = z.string().trim().max(500)
const money = z.number().int().min(0).max(1_000_000_000_000)
export const directCreate = z.object({
  branchId: z.string().min(1), reference: z.string().trim().toUpperCase().regex(/^(DH|YCSC)[A-Z0-9-]+$/, 'Nhập mã DH hoặc YCSC.'),
  customer: text.min(1), phone: text.max(30).default(''), name: text.min(1), qty: z.number().int().min(1).max(10000),
  supplier: text.default(''), assignee: text.min(1), salePrice: money, costPrice: money.default(0), note: text.default(''),
})
export const directAction = z.object({
  version: z.number().int().min(0), status: z.enum(stages), evidence: text.min(1, 'Cần chứng từ hoặc lý do xác nhận.'),
  supplier: text.optional(), costPrice: money.optional(),
})
export function canTransition(from: string, to: string) {
  if (from === 'DONE' || from === 'CANCELLED') return false
  if (to === 'CANCELLED') return true
  return stages.indexOf(to as DirectStage) === stages.indexOf(from as DirectStage) + 1 && stages.includes(from as DirectStage)
}
