/**
 * Centralized Vietnamese display labels for all database enum codes.
 * Keeps DB codes stable while ensuring zero raw English leaks onto the UI.
 */

export const PRIORITY_LABEL: Record<string, string> = {
  LOW: 'Thấp',
  NORMAL: 'Bình thường',
  HIGH: 'Cao',
  URGENT: 'Khẩn cấp',
}

export const SERIAL_STATUS_LABEL: Record<string, string> = {
  IN_STOCK: 'Còn trong kho',
  RESERVED: 'Đã giữ hàng',
  SOLD: 'Đã bán',
  IN_REPAIR: 'Đang sửa chữa',
  IN_WARRANTY: 'Đang bảo hành',
  IN_TRANSIT: 'Đang vận chuyển',
  DEFECTIVE: 'Hàng lỗi',
  RETURNED: 'Đã trả hàng',
  LIQUIDATED: 'Đã thanh lý',
}

export const SERIAL_EVENT_LABEL: Record<string, string> = {
  IMPORT: 'Nhập kho',
  TRANSFER: 'Chuyển kho',
  RESERVE: 'Giữ hàng',
  SALE: 'Bán hàng',
  REPAIR: 'Sửa chữa',
  WARRANTY: 'Bảo hành',
  RETURN: 'Trả hàng',
  ADJUST: 'Điều chỉnh',
  LIQUIDATE: 'Thanh lý',
}

export const MOVEMENT_TYPE_LABEL: Record<string, string> = {
  PURCHASE_IN: 'Nhập mua hàng',
  SALE_OUT: 'Xuất bán hàng',
  TRANSFER_OUT: 'Xuất chuyển kho',
  TRANSFER_IN: 'Nhập chuyển kho',
  ADJUST_IN: 'Điều chỉnh tăng',
  ADJUST_OUT: 'Điều chỉnh giảm',
  REPAIR_PART_OUT: 'Xuất linh kiện SC',
  RETURN_IN: 'Khách trả hàng',
  SUPPLIER_RETURN_OUT: 'Trả hàng NCC',
  WARRANTY_OUT: 'Xuất bảo hành',
  WARRANTY_IN: 'Nhập lại bảo hành',
  LIQUIDATION_OUT: 'Xuất thanh lý',
  STOCKTAKE_ADJUST: 'Kiểm kê điều chỉnh',
}

export const TRANSFER_STATUS_LABEL: Record<string, string> = {
  DRAFT: 'Bản nháp',
  IN_TRANSIT: 'Đang vận chuyển',
  RECEIVED: 'Đã nhận hàng',
  CANCELLED: 'Đã hủy',
}

export const PO_STATUS_LABEL: Record<string, string> = {
  DRAFT: 'Bản nháp',
  SUBMITTED: 'Đã gửi',
  PENDING_APPROVAL: 'Chờ duyệt',
  APPROVED: 'Đã duyệt',
  ORDERED: 'Đã đặt NCC',
  PARTIALLY_RECEIVED: 'Nhập một phần',
  RECEIVED: 'Đã nhập hàng',
  COMPLETED: 'Hoàn tất',
  REJECTED: 'Từ chối',
  CANCELLED: 'Đã hủy',
}

export const SALES_CHANNEL_LABEL: Record<string, string> = {
  POS: 'Bán tại quầy',
  DIRECT: 'Đơn trực tiếp',
  ONLINE: 'Trực tuyến',
  B2B: 'Đối tác',
  REPAIR: 'Sửa chữa',
}

export const CONNECTION_STATUS_LABEL: Record<string, string> = {
  PENDING: 'Chờ xác nhận',
  ACCEPTED: 'Đã kết nối',
  REJECTED: 'Đã từ chối',
  BLOCKED: 'Đã chặn',
  DISCONNECTED: 'Đã hủy kết nối',
}

export const CUSTOMER_GROUP_LABEL: Record<string, string> = {
  NEW: 'Khách mới',
  LOYAL: 'Thân thiết',
  VIP: 'Khách VIP',
  BUSINESS: 'Doanh nghiệp',
  WHOLESALE: 'Khách sỉ',
  DEBT: 'Có công nợ',
}

export const ACCOUNT_TYPE_LABEL: Record<string, string> = {
  CASH: 'Tiền mặt',
  BANK: 'Ngân hàng',
}

export const DEBT_STATUS_LABEL: Record<string, string> = {
  OPEN: 'Chưa thanh toán',
  PARTIAL: 'Thanh toán một phần',
  PAID: 'Đã thanh toán',
  OVERDUE: 'Quá hạn',
  VOIDED: 'Đã hủy',
}

export const EXPENSE_CATEGORY_LABEL: Record<string, string> = {
  RENT: 'Thuê mặt bằng',
  UTILITIES: 'Điện nước & mạng',
  SALARY: 'Lương thưởng',
  SHIPPING: 'Vận chuyển',
  MARKETING: 'Quảng cáo',
  REPAIR: 'Sửa chữa',
  OTHER: 'Khác',
}

export const EXPENSE_STATUS_LABEL: Record<string, string> = {
  RECORDED: 'Đã ghi nhận',
  APPROVED: 'Đã duyệt',
  VOIDED: 'Đã hủy',
}

export const WARRANTY_SERVICE_LABEL: Record<string, string> = {
  STORE: 'Tại cửa hàng',
  SUPPLIER: 'Gửi nhà cung cấp',
  PARTNER: 'Gửi đối tác',
}

export const CHECKLIST_KEY_LABEL: Record<string, string> = {
  CPU: 'Vi xử lý',
  RAM: 'Bộ nhớ RAM',
  GPU: 'Card màn hình',
  SSD: 'Ổ cứng',
  PSU: 'Nguồn',
  MAINBOARD: 'Bo mạch chủ',
  TEMP: 'Nhiệt độ',
  SCREEN: 'Màn hình',
  KEYBOARD: 'Bàn phím',
  BATTERY: 'Pin',
  WIFI: 'Mạng không dây',
  PORTS: 'Cổng kết nối',
  OS: 'Hệ điều hành',
}

export const CHECKLIST_VAL_LABEL: Record<string, string> = {
  OK: 'Bình thường',
  CHECK: 'Cần kiểm tra',
  HIGH: 'Cao',
  FAIL: 'Lỗi',
}

export const WORKFLOW_MODE_LABEL: Record<string, string> = {
  SEQUENTIAL: 'Tuần tự',
  PARALLEL: 'Song song',
}

export const AUDIT_ACTION_LABEL: Record<string, string> = {
  SYSTEM_SEED: 'Khởi tạo dữ liệu mẫu',
  AUTH_LOGIN: 'Đăng nhập',
  AUTH_LOGOUT: 'Đăng xuất',
  AUTH_LOGIN_FAILED: 'Đăng nhập thất bại',
  AUTH_SWITCH_CONTEXT: 'Chuyển đổi ngữ cảnh',
  PRODUCT_CREATE: 'Tạo sản phẩm',
  PRODUCT_UPDATE: 'Cập nhật sản phẩm',
  PRODUCT_PRICE_CHANGE: 'Đổi giá sản phẩm',
  PRODUCT_DELETE: 'Xóa sản phẩm',
  SERIAL_CREATE: 'Thêm số sê-ri',
  INVENTORY_ADJUST: 'Điều chỉnh kho',
  INVENTORY_TRANSFER: 'Chuyển kho',
  INVENTORY_STOCKTAKE: 'Kiểm kê kho',
  SALES_ORDER_CREATE: 'Tạo đơn bán hàng',
  SALES_PAYMENT_COLLECT: 'Thu tiền đơn bán',
  SALES_ORDER_RETURN: 'Trả hàng',
  SALES_ORDER_CANCEL: 'Hủy đơn bán',
  PO_CREATE: 'Tạo đơn mua hàng',
  PO_APPROVE: 'Duyệt đơn mua hàng',
  PO_REJECT: 'Từ chối đơn mua hàng',
  PO_RECEIVE: 'Nhập kho đơn mua',
  B2B_CREATE: 'Tạo giao dịch đối tác',
  B2B_APPROVED: 'Duyệt giao dịch đối tác',
  B2B_REJECTED: 'Từ chối giao dịch đối tác',
  B2B_REVISION_REQUESTED: 'Yêu cầu chỉnh sửa',
  B2B_SHIPPED: 'Xuất giao đối tác',
  B2B_RECEIVED: 'Xác nhận nhận hàng',
  B2B_COMPLETED: 'Hoàn tất giao dịch',
  REPAIR_CREATE: 'Tiếp nhận sửa chữa',
  REPAIR_UPDATE: 'Cập nhật sửa chữa',
  WARRANTY_CREATE: 'Tiếp nhận bảo hành',
  WARRANTY_UPDATE: 'Cập nhật bảo hành',
  PC_BUILD_CREATE: 'Lưu cấu hình máy tính',
  CUSTOMER_CREATE: 'Thêm khách hàng',
  SUPPLIER_CREATE: 'Thêm nhà cung cấp',
  CASH_RECEIPT: 'Lập phiếu thu',
  CASH_PAYMENT: 'Lập phiếu chi',
  EXPENSE_CREATE: 'Ghi nhận chi phí',
  EXPENSE_VOID: 'Hủy chứng từ chi phí',
  DEBT_SETTLE: 'Thanh toán công nợ',
  REPORT_EXPORT_XLSX: 'Xuất báo cáo Excel',
  USER_INVITE: 'Thêm nhân viên',
  SETTINGS_COMPANY_UPDATE: 'Cập nhật cấu hình công ty',
  BRANCH_CREATE: 'Thêm chi nhánh',
  WEBHOOK_CREATE: 'Thêm kết nối tự động',
  COMPANY_CONNECT_REQUEST: 'Gửi lời mời kết nối',
  COMPANY_CONNECT_ACCEPT: 'Chấp nhận kết nối',
  COMPANY_CONNECT_REJECT: 'Từ chối kết nối',
  COMPANY_CONNECT_BLOCK: 'Chặn đối tác',
  COMPANY_CONNECT_DISCONNECT: 'Hủy kết nối',
}

export const AUDIT_ENTITY_LABEL: Record<string, string> = {
  DATABASE: 'Cơ sở dữ liệu',
  USER: 'Người dùng',
  SESSION: 'Phiên đăng nhập',
  PRODUCT: 'Sản phẩm',
  SERIAL: 'Số sê-ri',
  INVENTORY: 'Kho hàng',
  STOCK_TRANSFER: 'Phiếu chuyển kho',
  STOCKTAKE: 'Phiếu kiểm kê',
  SALES_ORDER: 'Đơn bán hàng',
  PURCHASE_ORDER: 'Đơn mua hàng',
  B2B_TRANSACTION: 'Giao dịch đối tác',
  REPAIR_TICKET: 'Phiếu sửa chữa',
  WARRANTY: 'Bảo hành',
  PC_BUILD: 'Cấu hình máy tính',
  CUSTOMER: 'Khách hàng',
  SUPPLIER: 'Nhà cung cấp',
  CASH_TX: 'Sổ quỹ',
  EXPENSE: 'Chi phí',
  DEBT: 'Công nợ',
  REPORT: 'Báo cáo',
  COMPANY: 'Doanh nghiệp',
  BRANCH: 'Chi nhánh',
  WEBHOOK: 'Kết nối tự động',
  COMPANY_CONNECTION: 'Kết nối đối tác',
}

export const viLabel = (map: Record<string, string>, key: string | null | undefined, fallback = '—') =>
  key ? (map[key] ?? key) : fallback
