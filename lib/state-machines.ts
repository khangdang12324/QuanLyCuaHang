/**
 * Strict state machines for B2B transactions, Repair tickets, and Warranty tickets.
 * Prevents arbitrary status tampering from client requests.
 */

export const B2B_STATUSES = [
  'DRAFT',
  'SUBMITTED',
  'PENDING_APPROVAL',
  'REVISION_REQUESTED',
  'APPROVED',
  'PARTIALLY_APPROVED',
  'REJECTED',
  'PROCESSING',
  'PARTIALLY_SHIPPED',
  'SHIPPED',
  'PARTIALLY_RECEIVED',
  'RECEIVED',
  'COMPLETED',
  'CANCELLED',
] as const

export type B2BStatus = (typeof B2B_STATUSES)[number]

export const B2B_TRANSITIONS: Record<B2BStatus, B2BStatus[]> = {
  DRAFT: ['SUBMITTED', 'PENDING_APPROVAL', 'CANCELLED'],
  SUBMITTED: ['PENDING_APPROVAL', 'REVISION_REQUESTED', 'APPROVED', 'PARTIALLY_APPROVED', 'REJECTED', 'CANCELLED'],
  PENDING_APPROVAL: ['REVISION_REQUESTED', 'APPROVED', 'PARTIALLY_APPROVED', 'REJECTED', 'CANCELLED'],
  REVISION_REQUESTED: ['SUBMITTED', 'PENDING_APPROVAL', 'CANCELLED'],
  APPROVED: ['PROCESSING', 'PARTIALLY_SHIPPED', 'SHIPPED', 'CANCELLED'],
  PARTIALLY_APPROVED: ['PROCESSING', 'PARTIALLY_SHIPPED', 'SHIPPED', 'CANCELLED'],
  REJECTED: [],
  PROCESSING: ['PARTIALLY_SHIPPED', 'SHIPPED', 'CANCELLED'],
  PARTIALLY_SHIPPED: ['SHIPPED', 'PARTIALLY_RECEIVED', 'RECEIVED'],
  SHIPPED: ['PARTIALLY_RECEIVED', 'RECEIVED'],
  PARTIALLY_RECEIVED: ['RECEIVED', 'COMPLETED'],
  RECEIVED: ['COMPLETED'],
  COMPLETED: [],
  CANCELLED: [],
}

export function canTransitionB2B(from: string, to: string): boolean {
  const allowed = B2B_TRANSITIONS[from as B2BStatus]
  return Boolean(allowed && allowed.includes(to as B2BStatus))
}

export const B2B_STATUS_LABEL: Record<string, string> = {
  DRAFT: 'Đơn nháp',
  SUBMITTED: 'Đã gửi',
  PENDING_APPROVAL: 'Chờ duyệt',
  REVISION_REQUESTED: 'Yêu cầu chỉnh sửa',
  APPROVED: 'Đã duyệt',
  PARTIALLY_APPROVED: 'Duyệt một phần',
  REJECTED: 'Từ chối',
  PROCESSING: 'Đang xử lý',
  PARTIALLY_SHIPPED: 'Đang giao một phần',
  SHIPPED: 'Đã xuất giao',
  PARTIALLY_RECEIVED: 'Nhận một phần',
  RECEIVED: 'Đã nhận hàng',
  COMPLETED: 'Hoàn thành',
  CANCELLED: 'Đã hủy',
}

export const B2B_TYPE_LABEL: Record<string, string> = {
  RFQ: 'Yêu cầu báo giá',
  PURCHASE_ORDER: 'Đơn mua hàng',
  SALES_ORDER: 'Đơn bán hàng',
  INTERNAL_TRANSFER: 'Chuyển hàng nội bộ',
  WARRANTY_CLAIM: 'Gửi bảo hành',
  REPAIR_REQUEST: 'Gửi sửa chữa',
  RETURN: 'Trả hàng',
  PAYMENT_REQUEST: 'Yêu cầu thanh toán',
  DEBT_RECONCILIATION: 'Đối soát công nợ',
}

// ============================================================
// REPAIR TICKET STATE MACHINE
// ============================================================

export const REPAIR_STATUSES = [
  'NEW',
  'INSPECTING',
  'DIAGNOSED',
  'WAITING_QUOTE',
  'WAITING_CUSTOMER',
  'WAITING_PARTS',
  'REPAIRING',
  'TESTING',
  'COMPLETED',
  'READY_PICKUP',
  'DELIVERED',
  'UNREPAIRABLE',
  'CANCELLED',
] as const

export type RepairStatus = (typeof REPAIR_STATUSES)[number]

export const REPAIR_TRANSITIONS: Record<RepairStatus, RepairStatus[]> = {
  NEW: ['INSPECTING', 'CANCELLED'],
  INSPECTING: ['DIAGNOSED', 'WAITING_QUOTE', 'UNREPAIRABLE', 'CANCELLED'],
  DIAGNOSED: ['WAITING_QUOTE', 'WAITING_PARTS', 'REPAIRING', 'UNREPAIRABLE', 'CANCELLED'],
  WAITING_QUOTE: ['WAITING_CUSTOMER', 'WAITING_PARTS', 'REPAIRING', 'UNREPAIRABLE', 'CANCELLED'],
  WAITING_CUSTOMER: ['WAITING_PARTS', 'REPAIRING', 'UNREPAIRABLE', 'CANCELLED'],
  WAITING_PARTS: ['REPAIRING', 'UNREPAIRABLE', 'CANCELLED'],
  REPAIRING: ['WAITING_PARTS', 'TESTING', 'COMPLETED', 'UNREPAIRABLE'],
  TESTING: ['REPAIRING', 'COMPLETED', 'READY_PICKUP'],
  COMPLETED: ['READY_PICKUP', 'DELIVERED'],
  READY_PICKUP: ['DELIVERED', 'REPAIRING'],
  DELIVERED: [],
  UNREPAIRABLE: ['DELIVERED'],
  CANCELLED: [],
}

export function canTransitionRepair(from: string, to: string): boolean {
  const allowed = REPAIR_TRANSITIONS[from as RepairStatus]
  return Boolean(allowed && allowed.includes(to as RepairStatus))
}

export const REPAIR_STATUS_LABEL: Record<string, string> = {
  NEW: 'Mới tiếp nhận',
  INSPECTING: 'Đang kiểm tra',
  DIAGNOSED: 'Đã chẩn đoán',
  WAITING_QUOTE: 'Chờ báo giá',
  WAITING_CUSTOMER: 'Chờ khách duyệt',
  WAITING_PARTS: 'Chờ linh kiện',
  REPAIRING: 'Đang sửa chữa',
  TESTING: 'Đang kiểm tra lại',
  COMPLETED: 'Hoàn thành',
  READY_PICKUP: 'Chờ khách nhận',
  DELIVERED: 'Đã trả máy',
  UNREPAIRABLE: 'Không sửa được',
  CANCELLED: 'Hủy phiếu',
}

// ============================================================
// WARRANTY STATE MACHINE
// ============================================================

export const WARRANTY_STATUSES = [
  'RECEIVED',
  'INSPECTING',
  'WAITING_CONFIRM',
  'SENT_SUPPLIER',
  'PROCESSING',
  'RECEIVED_BACK',
  'REPLACED',
  'REJECTED',
  'COMPLETED',
] as const

export type WarrantyStatus = (typeof WARRANTY_STATUSES)[number]

export const WARRANTY_TRANSITIONS: Record<WarrantyStatus, WarrantyStatus[]> = {
  RECEIVED: ['INSPECTING', 'REJECTED'],
  INSPECTING: ['WAITING_CONFIRM', 'SENT_SUPPLIER', 'PROCESSING', 'REPLACED', 'REJECTED'],
  WAITING_CONFIRM: ['SENT_SUPPLIER', 'PROCESSING', 'REPLACED', 'REJECTED'],
  SENT_SUPPLIER: ['PROCESSING', 'RECEIVED_BACK', 'REPLACED', 'REJECTED'],
  PROCESSING: ['RECEIVED_BACK', 'REPLACED', 'COMPLETED', 'REJECTED'],
  RECEIVED_BACK: ['REPLACED', 'COMPLETED'],
  REPLACED: ['COMPLETED'],
  REJECTED: ['COMPLETED'],
  COMPLETED: [],
}

export function canTransitionWarranty(from: string, to: string): boolean {
  const allowed = WARRANTY_TRANSITIONS[from as WarrantyStatus]
  return Boolean(allowed && allowed.includes(to as WarrantyStatus))
}

export const WARRANTY_STATUS_LABEL: Record<string, string> = {
  RECEIVED: 'Tiếp nhận',
  INSPECTING: 'Kiểm tra',
  WAITING_CONFIRM: 'Chờ xác nhận',
  SENT_SUPPLIER: 'Đã gửi NCC',
  PROCESSING: 'Đang xử lý',
  RECEIVED_BACK: 'Đã nhận lại',
  REPLACED: 'Đổi mới',
  REJECTED: 'Từ chối BH',
  COMPLETED: 'Hoàn thành',
}
