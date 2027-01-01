const labels: Record<string, string> = {
  SUPPLIER: 'Nhà cung cấp', STORE: 'Tại cửa hàng', PARTNER: 'Đối tác', CUSTOMER: 'Khách hàng',
  PENDING: 'Chờ xử lý', ACCEPTED: 'Đã chấp nhận', REJECTED: 'Đã từ chối', APPROVED: 'Đã duyệt',
  DRAFT: 'Bản nháp', COMPLETED: 'Hoàn tất', CANCELLED: 'Đã hủy', VOIDED: 'Đã hủy',
  PAID: 'Đã thanh toán', UNPAID: 'Chưa thanh toán', PARTIAL: 'Thanh toán một phần', OVERDUE: 'Quá hạn',
  CASH: 'Tiền mặt', BANK: 'Ngân hàng', BANK_TRANSFER: 'Chuyển khoản', CARD: 'Thẻ',
  IN: 'Thu vào', OUT: 'Chi ra', IMPORT: 'Nhập kho', SALE: 'Bán hàng', TRANSFER: 'Chuyển kho',
  IN_STOCK: 'Tồn kho', SOLD: 'Đã bán', IN_REPAIR: 'Đang sửa chữa', IN_WARRANTY: 'Đang bảo hành',
  DEFECTIVE: 'Hàng lỗi', RETURNED: 'Đã trả hàng', RECEIVED: 'Đã nhận', ORDERED: 'Đã đặt hàng',
  SENT: 'Đã gửi', DELIVERED: 'Đã giao', SHIPPING: 'Đang giao', ACTIVE: 'Hoạt động', INACTIVE: 'Tạm khóa',
  NEW: 'Mới tiếp nhận', LOW: 'Thấp', NORMAL: 'Bình thường', HIGH: 'Cao', URGENT: 'Khẩn cấp',
  OK: 'Đạt', FAIL: 'Không đạt', CHECK: 'Cần kiểm tra', OWNER: 'Chủ cửa hàng', COMPANY_ADMIN: 'Quản trị viên',
  BRANCH_MANAGER: 'Quản lý', SALES: 'Nhân viên', TECHNICIAN: 'Kỹ thuật viên', WAREHOUSE: 'Nhân viên kho',
  ACCOUNTANT: 'Kế toán', PURCHASER: 'Nhân viên mua hàng', VIEWER: 'Chỉ xem', APPROVER: 'Người duyệt',
  SERVICE: 'Dịch vụ', PRODUCT: 'Hàng hóa', RETAIL: 'Bán lẻ', WHOLESALE: 'Bán sỉ',
  SALE_OUT: 'Xuất bán', PURCHASE_IN: 'Nhập mua', ADJUSTMENT: 'Điều chỉnh',
  RECEIPT: 'Phiếu thu', PAYMENT: 'Phiếu chi', ISSUED: 'Đã phát hành',
}
export function labelVi(value: string) { return labels[value] ?? value }
