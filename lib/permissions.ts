/**
 * Granular RBAC permission catalog and default role templates.
 */

export const PERMISSIONS = [
  // Dashboard & Reports
  { code: 'dashboard:view', module: 'dashboard', action: 'view', description: 'Xem tổng quan & dashboard' },
  { code: 'reports:view', module: 'reports', action: 'view', description: 'Xem báo cáo nâng cao' },
  { code: 'reports:export', module: 'reports', action: 'export', description: 'Xuất báo cáo Excel/CSV/PDF' },

  // Sensitive financial visibility
  { code: 'cost:view', module: 'finance', action: 'view', description: 'Xem giá vốn sản phẩm & đơn hàng' },
  { code: 'profit:view', module: 'finance', action: 'view', description: 'Xem lợi nhuận gộp & ròng' },
  { code: 'debt:view', module: 'finance', action: 'view', description: 'Xem công nợ phải thu & phải trả' },
  { code: 'debt:manage', module: 'finance', action: 'edit', description: 'Thu nợ, trả nợ & đối soát công nợ' },
  { code: 'finance:view', module: 'finance', action: 'view', description: 'Xem sổ quỹ & chi phí' },
  { code: 'finance:create', module: 'finance', action: 'create', description: 'Lập phiếu thu, phiếu chi, chi phí' },
  { code: 'finance:void', module: 'finance', action: 'cancel', description: 'Hủy / điều chỉnh chứng từ tài chính' },

  // Sales & POS
  { code: 'sales:view', module: 'sales', action: 'view', description: 'Xem đơn bán hàng, báo giá, hóa đơn' },
  { code: 'sales:create', module: 'sales', action: 'create', description: 'Bán hàng POS & tạo đơn bán' },
  { code: 'sales:edit', module: 'sales', action: 'edit', description: 'Sửa đơn nháp & báo giá' },
  { code: 'sales:cancel', module: 'sales', action: 'cancel', description: 'Hủy đơn & hoàn tiền' },
  { code: 'sales:approve', module: 'sales', action: 'approve', description: 'Duyệt đơn bán hàng' },

  // Purchasing
  { code: 'purchase:view', module: 'purchase', action: 'view', description: 'Xem đơn mua hàng' },
  { code: 'purchase:create', module: 'purchase', action: 'create', description: 'Tạo yêu cầu & đơn đặt hàng' },
  { code: 'purchase:approve', module: 'purchase', action: 'approve', description: 'Duyệt đơn mua hàng' },
  { code: 'purchase:receive', module: 'purchase', action: 'edit', description: 'Xác nhận nhập hàng' },

  // B2B Transactions & Company Directory
  { code: 'b2b:view', module: 'b2b', action: 'view', description: 'Xem hộp đơn giao dịch B2B' },
  { code: 'b2b:create', module: 'b2b', action: 'create', description: 'Tạo & gửi đơn B2B' },
  { code: 'b2b:approve', module: 'b2b', action: 'approve', description: 'Duyệt, từ chối, yêu cầu chỉnh sửa B2B' },
  { code: 'directory:manage', module: 'b2b', action: 'edit', description: 'Quản lý hồ sơ & kết nối doanh nghiệp' },

  // Products & Inventory
  { code: 'products:view', module: 'inventory', action: 'view', description: 'Xem danh sách sản phẩm & serial' },
  { code: 'products:manage', module: 'inventory', action: 'edit', description: 'Tạo, sửa, ngừng kinh doanh sản phẩm' },
  { code: 'inventory:view', module: 'inventory', action: 'view', description: 'Xem tồn kho & biến động kho' },
  { code: 'inventory:manage', module: 'inventory', action: 'edit', description: 'Nhập, xuất, chuyển kho, kiểm kê' },
  { code: 'inventory:adjust', module: 'inventory', action: 'approve', description: 'Điều chỉnh tồn kho & duyệt kiểm kê' },

  // Technical Services (Repair, Warranty, PC Builder)
  { code: 'repair:view', module: 'service', action: 'view', description: 'Xem phiếu sửa chữa' },
  { code: 'repair:view_all', module: 'service', action: 'view', description: 'Xem tất cả phiếu (không chỉ phiếu được giao)' },
  { code: 'repair:create', module: 'service', action: 'create', description: 'Tiếp nhận phiếu sửa chữa' },
  { code: 'repair:edit', module: 'service', action: 'edit', description: 'Cập nhật chẩn đoán, linh kiện, trạng thái' },
  { code: 'repair:cancel', module: 'service', action: 'cancel', description: 'Hủy phiếu sửa chữa' },
  { code: 'warranty:manage', module: 'service', action: 'edit', description: 'Quản lý phiếu bảo hành' },
  { code: 'pcbuild:manage', module: 'service', action: 'create', description: 'Tạo cấu hình Build PC' },

  // CRM & Partners
  { code: 'crm:view', module: 'crm', action: 'view', description: 'Xem khách hàng & nhà cung cấp' },
  { code: 'crm:manage', module: 'crm', action: 'edit', description: 'Tạo & cập nhật khách hàng, nhà cung cấp' },

  // Administration
  { code: 'admin:users', module: 'admin', action: 'edit', description: 'Quản lý người dùng & nhân viên' },
  { code: 'admin:roles', module: 'admin', action: 'edit', description: 'Quản lý vai trò & phân quyền' },
  { code: 'admin:settings', module: 'admin', action: 'edit', description: 'Cấu hình công ty, chi nhánh, webhook' },
  { code: 'admin:audit', module: 'admin', action: 'view', description: 'Xem nhật ký hoạt động' },
  { code: 'admin:branches_all', module: 'admin', action: 'view', description: 'Truy cập tất cả chi nhánh trong công ty' },
] as const

export type PermissionCode = (typeof PERMISSIONS)[number]['code']

const ALL_PERMS = PERMISSIONS.map((p) => p.code)

export const SYSTEM_ROLES: Record<string, { name: string; description: string; permissions: PermissionCode[] }> = {
  OWNER: {
    name: 'Chủ doanh nghiệp',
    description: 'Toàn quyền quản trị trong doanh nghiệp',
    permissions: [...ALL_PERMS],
  },
  COMPANY_ADMIN: {
    name: 'Quản trị công ty',
    description: 'Quản trị vận hành, nhân sự và cấu hình công ty',
    permissions: [...ALL_PERMS],
  },
  BRANCH_MANAGER: {
    name: 'Quản lý chi nhánh',
    description: 'Điều hành bán hàng, kho, sửa chữa tại chi nhánh',
    permissions: [
      'dashboard:view', 'reports:view', 'reports:export',
      'cost:view', 'debt:view', 'finance:view', 'finance:create',
      'sales:view', 'sales:create', 'sales:edit', 'sales:cancel', 'sales:approve',
      'purchase:view', 'purchase:create', 'purchase:approve', 'purchase:receive',
      'b2b:view', 'b2b:create', 'b2b:approve', 'directory:manage',
      'products:view', 'products:manage', 'inventory:view', 'inventory:manage', 'inventory:adjust',
      'repair:view', 'repair:view_all', 'repair:create', 'repair:edit', 'repair:cancel',
      'warranty:manage', 'pcbuild:manage', 'crm:view', 'crm:manage', 'admin:audit',
    ],
  },
  SALES: {
    name: 'Nhân viên bán hàng',
    description: 'Bán hàng POS, báo giá, khách hàng, Build PC (không xem giá vốn/lợi nhuận)',
    permissions: [
      'dashboard:view',
      'sales:view', 'sales:create', 'sales:edit',
      'products:view', 'inventory:view',
      'repair:view', 'repair:create',
      'pcbuild:manage', 'crm:view', 'crm:manage',
    ],
  },
  WAREHOUSE: {
    name: 'Nhân viên kho',
    description: 'Quản lý tồn kho, nhập xuất chuyển kho, kiểm kê, serial',
    permissions: [
      'dashboard:view',
      'products:view', 'inventory:view', 'inventory:manage',
      'purchase:view', 'purchase:receive',
      'warranty:manage',
    ],
  },
  TECHNICIAN: {
    name: 'Kỹ thuật viên',
    description: 'Xử lý phiếu sửa chữa được phân công, bảo hành, Build PC',
    permissions: [
      'dashboard:view',
      'products:view', 'inventory:view',
      'repair:view', 'repair:edit',
      'warranty:manage', 'pcbuild:manage',
    ],
  },
  ACCOUNTANT: {
    name: 'Kế toán',
    description: 'Quản lý sổ quỹ, phiếu thu chi, công nợ, báo cáo tài chính',
    permissions: [
      'dashboard:view', 'reports:view', 'reports:export',
      'cost:view', 'profit:view', 'debt:view', 'debt:manage',
      'finance:view', 'finance:create', 'finance:void',
      'sales:view', 'purchase:view', 'b2b:view',
      'products:view', 'inventory:view', 'repair:view', 'repair:view_all',
      'crm:view', 'admin:audit', 'admin:branches_all',
    ],
  },
  PURCHASER: {
    name: 'Nhân viên mua hàng',
    description: 'Yêu cầu báo giá, đặt hàng nhà cung cấp, giao dịch B2B',
    permissions: [
      'dashboard:view',
      'products:view', 'inventory:view', 'cost:view',
      'purchase:view', 'purchase:create', 'purchase:receive',
      'b2b:view', 'b2b:create', 'directory:manage',
      'crm:view', 'crm:manage',
    ],
  },
  APPROVER: {
    name: 'Người duyệt đơn',
    description: 'Phê duyệt đơn mua, bán và giao dịch B2B',
    permissions: [
      'dashboard:view', 'reports:view', 'cost:view', 'profit:view',
      'sales:view', 'sales:approve',
      'purchase:view', 'purchase:approve',
      'b2b:view', 'b2b:approve',
      'admin:branches_all', 'admin:audit',
    ],
  },
  VIEWER: {
    name: 'Chỉ xem báo cáo',
    description: 'Quyền chỉ đọc trên báo cáo và tổng quan',
    permissions: ['dashboard:view', 'reports:view', 'sales:view', 'inventory:view', 'admin:branches_all'],
  },
}

export function hasPermission(userPerms: Set<string>, required: PermissionCode | PermissionCode[]): boolean {
  if (Array.isArray(required)) {
    return required.some((code) => userPerms.has(code))
  }
  return userPerms.has(required)
}
