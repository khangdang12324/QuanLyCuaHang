import { z } from 'zod'

export const stages = ['NEEDED', 'ORDERED', 'RECEIVED', 'INVOICED', 'DONE', 'CANCELLED'] as const
export type DirectStage = (typeof stages)[number]

export const stageNames: Record<DirectStage, string> = {
  NEEDED: 'Chờ đặt hàng',
  ORDERED: 'Đã đặt · Chờ nhập',
  RECEIVED: 'Đã nhập · Chờ hóa đơn',
  INVOICED: 'Đã hóa đơn · Chờ thanh toán',
  DONE: 'Hoàn tất',
  CANCELLED: 'Đã hủy / từ chối',
}

export const syncStatusNames: Record<string, string> = {
  NOT_CONFIGURED: 'Chưa cấu hình',
  SYNCED: 'Đã đồng bộ',
  ERROR: 'Lỗi đồng bộ',
  QUARANTINE: 'Cách ly dữ liệu',
  PENDING_RETRY: 'Chờ thử lại',
}

const text = z.string().trim().max(500)
const money = z.number().int().min(0).max(1_000_000_000_000)

export const directItemLine = z.object({
  productId: text.default(''),
  sku: text.default(''),
  name: text.min(1, 'Nhập tên sản phẩm'),
  qty: z.number().int().min(1).max(10000),
  supplier: text.default(''),
  salePrice: money,
  costPrice: money.default(0),
  warrantyMonths: z.number().int().min(0).max(120).default(0),
  serialNumbers: text.default(''),
  note: text.default(''),
  images: z.array(z.string().max(500)).max(12).default([]),
})

export const directCreate = z.object({
  branchId: z.string().min(1),
  reference: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^(DH|YCSC)[A-Z0-9-]+$/, 'Nhập mã DH hoặc YCSC.'),
  customer: text.min(1),
  phone: text.max(30).default(''),
  name: text.min(1),
  qty: z.number().int().min(1).max(10000),
  supplier: text.default(''),
  assignee: text.min(1),
  salePrice: money,
  costPrice: money.default(0),
  note: text.default(''),
  // Optional extended fields
  productId: text.default(''),
  sku: text.default(''),
  warehouseId: text.default(''),
  expectedAt: z.string().optional().nullable(),
  warrantyMonths: z.number().int().min(0).max(120).default(0),
  serialNumbers: text.default(''),
  images: z.array(z.string().max(500)).max(12).default([]),
})

export const directCreateBatch = z.object({
  branchId: z.string().min(1),
  reference: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^(DH|YCSC)[A-Z0-9-]+$/, 'Nhập mã DH hoặc YCSC.'),
  customer: text.min(1),
  phone: text.max(30).default(''),
  assignee: text.min(1),
  warehouseId: text.default(''),
  expectedAt: z.string().optional().nullable(),
  items: z.array(directItemLine).min(1, 'Cần ít nhất 1 sản phẩm'),
})

export const directAction = z.object({
  version: z.number().int().min(0),
  status: z.enum(stages),
  evidence: text.min(1, 'Cần chứng từ hoặc lý do xác nhận.'),
  supplier: text.optional(),
  costPrice: money.optional(),
  receivedQty: z.number().int().min(0).max(10000).optional(),
  paidAmount: money.optional(),
  paymentMethod: text.optional(),
  serialNumbers: text.optional(),
  warrantyMonths: z.number().int().min(0).max(120).optional(),
  warehouseId: text.optional(),
  expectedAt: z.string().optional().nullable(),
  syncToStock: z.boolean().optional(),
})

export const directSyncAction = z.object({
  version: z.number().int().min(0),
  syncAction: z.enum(['RETRY', 'QUARANTINE', 'CLEAR_ERROR']),
  note: text.default(''),
})

export function canTransition(from: string, to: string) {
  if (from === 'DONE' || from === 'CANCELLED') return false
  if (to === 'CANCELLED') return true
  return (
    stages.indexOf(to as DirectStage) === stages.indexOf(from as DirectStage) + 1 &&
    stages.includes(from as DirectStage)
  )
}
