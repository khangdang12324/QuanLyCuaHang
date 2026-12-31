/**
 * Comprehensive, realistic ERP seed script for development & testing.
 * Strictly separated from production: refuses to run when NODE_ENV=production
 * unless ALLOW_DEMO_SEED=true is explicitly set.
 *
 * Uses 3 completely fictional independent companies, no real personal data.
 */
import crypto from 'crypto'
import { PrismaClient } from '@prisma/client'
import { PERMISSIONS, SYSTEM_ROLES } from '../lib/permissions'

const prisma = new PrismaClient()

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex')
  const derived = crypto.scryptSync(password, salt, 64).toString('hex')
  return `scrypt:${salt}:${derived}`
}

// Deterministic PRNG for reproducible demo data
let seedVal = 20261231
function rand(): number {
  seedVal = (seedVal * 1664525 + 1013904223) % 4294967296
  return seedVal / 4294967296
}
function pick<T>(arr: T[]): T {
  return arr[Math.floor(rand() * arr.length)]
}
function randInt(min: number, max: number): number {
  return Math.floor(rand() * (max - min + 1)) + min
}
function daysAgo(days: number, hour?: number): Date {
  const d = new Date()
  d.setDate(d.getDate() - days)
  d.setHours(hour ?? randInt(8, 20), randInt(0, 59), randInt(0, 59), 0)
  return d
}

const DEMO_PASSWORD = process.env.DEMO_SEED_PASSWORD || 'Demo@2026!'

async function main() {
  if (process.env.NODE_ENV === 'production' && process.env.ALLOW_DEMO_SEED !== 'true') {
    throw new Error('Refusing to run demo seed in production. Set ALLOW_DEMO_SEED=true to override.')
  }

  const existing = await prisma.organization.count()
  if (existing > 0) {
    console.log('Database already seeded. Skipping (delete prisma/dev.db to re-seed cleanly).')
    return
  }

  console.log('Seeding QuanLyCuaHang ERP database...')
  const passwordHash = hashPassword(DEMO_PASSWORD)

  // 1. Permissions
  for (const p of PERMISSIONS) {
    await prisma.permission.upsert({
      where: { code: p.code },
      create: p,
      update: p,
    })
  }
  const allPerms = await prisma.permission.findMany()
  const permByCode = new Map(allPerms.map((p) => [p.code, p.id]))

  // 2. Organizations (3 independent tenants)
  const orgDefs = [
    {
      orgCode: 'ORG-MP',
      orgName: 'Tập đoàn Minh Phát',
      companyCode: 'CMP-MINHPHAT',
      name: 'Minh Phát Tech',
      legalName: 'Công ty TNHH Công nghệ Minh Phát',
      taxCode: '0318001001',
      region: 'TP. Hồ Chí Minh',
      address: '245 Điện Biên Phủ, Phường Võ Thị Sáu, Quận 3, TP. HCM',
      phone: '02838001001',
      email: 'contact@minhphat-demo.local',
      representative: 'Nguyễn Minh Phát',
      bankName: 'ACB',
      bankAccount: '100120023003',
      branches: [
        { code: 'MP-Q3', name: 'Chi nhánh Quận 3 (Trụ sở)', address: '245 Điện Biên Phủ, Q.3, TP. HCM', phone: '02838001001', isMain: true },
        { code: 'MP-TD', name: 'Chi nhánh Thủ Đức', address: '88 Võ Văn Ngân, TP. Thủ Đức', phone: '02838001002', isMain: false },
      ],
    },
    {
      orgCode: 'ORG-HG',
      orgName: 'Hệ thống Hoàng Gia',
      companyCode: 'CMP-HOANGGIA',
      name: 'Hoàng Gia Computer',
      legalName: 'Công ty CP Máy tính Hoàng Gia',
      taxCode: '0109002002',
      region: 'Hà Nội',
      address: '112 Thái Hà, Phường Trung Liệt, Đống Đa, Hà Nội',
      phone: '02439002002',
      email: 'sales@hoanggia-demo.local',
      representative: 'Trần Hoàng Gia',
      bankName: 'Techcombank',
      bankAccount: '190320024004',
      branches: [
        { code: 'HG-DD', name: 'Chi nhánh Đống Đa', address: '112 Thái Hà, Đống Đa, Hà Nội', phone: '02439002002', isMain: true },
        { code: 'HG-CG', name: 'Chi nhánh Cầu Giấy', address: '54 Xuân Thủy, Cầu Giấy, Hà Nội', phone: '02439002003', isMain: false },
      ],
    },
    {
      orgCode: 'ORG-NV',
      orgName: 'Nam Việt Group',
      companyCode: 'CMP-NAMVIET',
      name: 'Nam Việt Digital',
      legalName: 'Công ty TNHH Phân phối Số Nam Việt',
      taxCode: '0407003003',
      region: 'Đà Nẵng',
      address: '76 Nguyễn Văn Linh, Hải Châu, Đà Nẵng',
      phone: '02363003003',
      email: 'b2b@namviet-demo.local',
      representative: 'Lê Nam Việt',
      bankName: 'Vietcombank',
      bankAccount: '00410003003',
      branches: [
        { code: 'NV-HC', name: 'Chi nhánh Hải Châu', address: '76 Nguyễn Văn Linh, Đà Nẵng', phone: '02363003003', isMain: true },
      ],
    },
  ]

  const companies: Array<{ id: string; orgId: string; code: string; name: string; branches: Array<{ id: string; name: string; warehouseId: string }>; roles: Record<string, string> }> = []

  for (const def of orgDefs) {
    const org = await prisma.organization.create({
      data: { code: def.orgCode, name: def.orgName },
    })
    const company = await prisma.company.create({
      data: {
        organizationId: org.id,
        companyCode: def.companyCode,
        name: def.name,
        legalName: def.legalName,
        taxCode: def.taxCode,
        region: def.region,
        address: def.address,
        phone: def.phone,
        email: def.email,
        representative: def.representative,
        bankName: def.bankName,
        bankAccount: def.bankAccount,
        warrantyPolicy: 'Bảo hành chính hãng theo serial thiết bị. Đổi mới trong 7 ngày đầu nếu lỗi nhà sản xuất.',
        description: `Đơn vị chuyên kinh doanh máy tính, laptop, linh kiện và dịch vụ kỹ thuật tại ${def.region}.`,
        isPublicInDirectory: true,
      },
    })

    // System Roles for each company
    const rolesMap: Record<string, string> = {}
    for (const [roleCode, cfg] of Object.entries(SYSTEM_ROLES)) {
      const role = await prisma.role.create({
        data: {
          companyId: company.id,
          code: roleCode,
          name: cfg.name,
          description: cfg.description,
          isSystem: true,
        },
      })
      rolesMap[roleCode] = role.id
      for (const permCode of cfg.permissions) {
        const pid = permByCode.get(permCode)
        if (pid) {
          await prisma.rolePermission.create({
            data: { roleId: role.id, permissionId: pid },
          })
        }
      }
    }

    // Branches + Warehouses + Cash Accounts
    const branchObjs: Array<{ id: string; name: string; warehouseId: string }> = []
    for (const br of def.branches) {
      const branch = await prisma.branch.create({
        data: { companyId: company.id, ...br },
      })
      const wh = await prisma.warehouse.create({
        data: {
          companyId: company.id,
          branchId: branch.id,
          code: `WH-${br.code}`,
          name: `Kho ${br.name}`,
          address: br.address,
          isDefault: br.isMain,
        },
      })
      await prisma.cashAccount.create({
        data: {
          companyId: company.id,
          branchId: branch.id,
          code: `CASH-${br.code}`,
          name: `Quỹ tiền mặt ${br.code}`,
          type: 'CASH',
          balance: 150_000_000n,
        },
      })
      branchObjs.push({ id: branch.id, name: branch.name, warehouseId: wh.id })
    }

    await prisma.cashAccount.create({
      data: {
        companyId: company.id,
        code: `BANK-${def.companyCode}`,
        name: `Tài khoản ${def.bankName}`,
        type: 'BANK',
        bankName: def.bankName,
        accountNumber: def.bankAccount,
        balance: 850_000_000n,
      },
    })

    // Approval workflows
    const wf1 = await prisma.approvalWorkflow.create({
      data: {
        companyId: company.id,
        entityType: 'PURCHASE_ORDER',
        name: 'Duyệt đơn mua hàng dưới 5 triệu',
        minAmount: 0n,
        maxAmount: 5_000_000n,
        mode: 'SEQUENTIAL',
        allowSelfApprove: false,
      },
    })
    await prisma.approvalStep.create({
      data: { workflowId: wf1.id, stepOrder: 1, name: 'Quản lý chi nhánh duyệt', roleCode: 'BRANCH_MANAGER' },
    })
    const wf2 = await prisma.approvalWorkflow.create({
      data: {
        companyId: company.id,
        entityType: 'PURCHASE_ORDER',
        name: 'Duyệt đơn mua hàng từ 5 - 50 triệu',
        minAmount: 5_000_000n,
        maxAmount: 50_000_000n,
        mode: 'SEQUENTIAL',
        allowSelfApprove: false,
      },
    })
    await prisma.approvalStep.createMany({
      data: [
        { workflowId: wf2.id, stepOrder: 1, name: 'Quản lý chi nhánh duyệt', roleCode: 'BRANCH_MANAGER' },
        { workflowId: wf2.id, stepOrder: 2, name: 'Quản trị công ty duyệt', roleCode: 'COMPANY_ADMIN' },
      ],
    })
    const wf3 = await prisma.approvalWorkflow.create({
      data: {
        companyId: company.id,
        entityType: 'PURCHASE_ORDER',
        name: 'Duyệt đơn mua hàng trên 50 triệu',
        minAmount: 50_000_000n,
        maxAmount: null,
        mode: 'SEQUENTIAL',
        allowSelfApprove: false,
      },
    })
    await prisma.approvalStep.createMany({
      data: [
        { workflowId: wf3.id, stepOrder: 1, name: 'Quản lý chi nhánh duyệt', roleCode: 'BRANCH_MANAGER' },
        { workflowId: wf3.id, stepOrder: 2, name: 'Chủ doanh nghiệp duyệt', roleCode: 'OWNER' },
      ],
    })

    companies.push({ id: company.id, orgId: org.id, code: def.companyCode, name: def.name, branches: branchObjs, roles: rolesMap })
  }

  // 3. Company Connections (B2B Directory)
  await prisma.companyConnection.createMany({
    data: [
      { requesterId: companies[0].id, targetId: companies[1].id, status: 'ACCEPTED', note: 'Đối tác cung ứng linh kiện HN-HCM', respondedAt: daysAgo(60) },
      { requesterId: companies[0].id, targetId: companies[2].id, status: 'ACCEPTED', note: 'Đối tác phân phối thiết bị miền Trung', respondedAt: daysAgo(45) },
      { requesterId: companies[1].id, targetId: companies[2].id, status: 'PENDING', note: 'Đề nghị kết nối trao đổi báo giá SSD & RAM' },
    ],
  })

  // 4. 20 Users with diverse roles across companies
  const staffDefs = [
    // Company 0: Minh Phát Tech (12 staff)
    { email: 'admin@demo.local', name: 'Nguyễn Minh Phát', role: 'OWNER', cIdx: 0, bIdx: null, super: true, pos: 'Chủ doanh nghiệp' },
    { email: 'manager.q3@demo.local', name: 'Trần Quốc Bảo', role: 'BRANCH_MANAGER', cIdx: 0, bIdx: 0, super: false, pos: 'Quản lý CN Quận 3' },
    { email: 'manager.td@demo.local', name: 'Lê Thanh Tâm', role: 'BRANCH_MANAGER', cIdx: 0, bIdx: 1, super: false, pos: 'Quản lý CN Thủ Đức' },
    { email: 'sales1@demo.local', name: 'Phạm Hoàng Yến', role: 'SALES', cIdx: 0, bIdx: 0, super: false, pos: 'Nhân viên bán hàng' },
    { email: 'sales2@demo.local', name: 'Võ Đức Thịnh', role: 'SALES', cIdx: 0, bIdx: 1, super: false, pos: 'Nhân viên bán hàng' },
    { email: 'warehouse1@demo.local', name: 'Đặng Văn Hải', role: 'WAREHOUSE', cIdx: 0, bIdx: 0, super: false, pos: 'Thủ kho Q.3' },
    { email: 'tech1@demo.local', name: 'Bùi Anh Khoa', role: 'TECHNICIAN', cIdx: 0, bIdx: 0, super: false, pos: 'Kỹ thuật viên phần cứng' },
    { email: 'tech2@demo.local', name: 'Hoàng Gia Huy', role: 'TECHNICIAN', cIdx: 0, bIdx: 1, super: false, pos: 'Kỹ thuật viên laptop' },
    { email: 'tech3@demo.local', name: 'Ngô Tấn Đạt', role: 'TECHNICIAN', cIdx: 0, bIdx: 0, super: false, pos: 'Kỹ thuật viên lắp ráp PC' },
    { email: 'accountant@demo.local', name: 'Đỗ Thu Trang', role: 'ACCOUNTANT', cIdx: 0, bIdx: null, super: false, pos: 'Kế toán trưởng' },
    { email: 'purchaser@demo.local', name: 'Huỳnh Quốc Tuấn', role: 'PURCHASER', cIdx: 0, bIdx: null, super: false, pos: 'Chuyên viên mua hàng' },
    { email: 'viewer@demo.local', name: 'Mai Lan Phương', role: 'VIEWER', cIdx: 0, bIdx: null, super: false, pos: 'Kiểm soát nội bộ' },
    // Company 1: Hoàng Gia Computer (5 staff)
    { email: 'hoanggia@demo.local', name: 'Trần Hoàng Gia', role: 'OWNER', cIdx: 1, bIdx: null, super: false, pos: 'Giám đốc Hoàng Gia' },
    { email: 'hg.sales@demo.local', name: 'Nguyễn Khánh Linh', role: 'SALES', cIdx: 1, bIdx: 0, super: false, pos: 'Kinh doanh' },
    { email: 'hg.tech@demo.local', name: 'Phan Minh Đức', role: 'TECHNICIAN', cIdx: 1, bIdx: 0, super: false, pos: 'Kỹ thuật viên' },
    { email: 'hg.acc@demo.local', name: 'Dương Mai Anh', role: 'ACCOUNTANT', cIdx: 1, bIdx: null, super: false, pos: 'Kế toán' },
    { email: 'hg.mgr@demo.local', name: 'Vũ Quang Minh', role: 'BRANCH_MANAGER', cIdx: 1, bIdx: 1, super: false, pos: 'Quản lý CN Cầu Giấy' },
    // Company 2: Nam Việt Digital (3 staff)
    { email: 'namviet@demo.local', name: 'Lê Nam Việt', role: 'OWNER', cIdx: 2, bIdx: null, super: false, pos: 'Giám đốc Nam Việt' },
    { email: 'nv.sales@demo.local', name: 'Trịnh Mỹ Duyên', role: 'SALES', cIdx: 2, bIdx: 0, super: false, pos: 'Kinh doanh B2B' },
    { email: 'nv.approver@demo.local', name: 'Tạ Quang Huy', role: 'APPROVER', cIdx: 2, bIdx: null, super: false, pos: 'Trưởng phòng duyệt đơn' },
  ]

  const usersByCompany: Array<Array<{ id: string; name: string; role: string; branchId: string | null }>> = [[], [], []]
  for (let i = 0; i < staffDefs.length; i++) {
    const s = staffDefs[i]
    const cmp = companies[s.cIdx]
    const branchId = s.bIdx !== null ? cmp.branches[s.bIdx].id : null
    const user = await prisma.user.create({
      data: {
        email: s.email,
        passwordHash,
        name: s.name,
        phone: `0901${String(100000 + i * 37)}`,
        isSuperAdmin: s.super,
      },
    })
    await prisma.membership.create({
      data: {
        userId: user.id,
        organizationId: cmp.orgId,
        companyId: cmp.id,
        branchId,
        roleId: cmp.roles[s.role],
        employeeCode: `NV${String(i + 1).padStart(3, '0')}`,
        position: s.pos,
      },
    })
    usersByCompany[s.cIdx].push({ id: user.id, name: user.name, role: s.role, branchId })
  }

  // Also grant admin@demo.local secondary access to Hoàng Gia Computer (multi-company user demo!)
  const primaryOwner = await prisma.user.findUnique({ where: { email: 'admin@demo.local' } })
  if (primaryOwner) {
    await prisma.membership.create({
      data: {
        userId: primaryOwner.id,
        organizationId: companies[1].orgId,
        companyId: companies[1].id,
        branchId: null,
        roleId: companies[1].roles['APPROVER'],
        employeeCode: 'EXT01',
        position: 'Cố vấn duyệt đơn',
      },
    })
  }

  // 5. Seed Catalog, Suppliers, Customers, Balances, Serials, Orders for primary company (rich dataset!)
  const c0 = companies[0]
  const c1 = companies[1]
  const c2 = companies[2]

  // Categories for all 3 companies
  const categoryList = [
    { code: 'LAPTOP', name: 'Laptop' },
    { code: 'DESKTOP', name: 'Máy tính để bàn' },
    { code: 'CPU', name: 'CPU - Vi xử lý' },
    { code: 'MAINBOARD', name: 'Mainboard - Bo mạch chủ' },
    { code: 'RAM', name: 'RAM - Bộ nhớ trong' },
    { code: 'VGA', name: 'VGA - Card đồ họa' },
    { code: 'SSD', name: 'SSD - Ổ cứng rắn' },
    { code: 'HDD', name: 'HDD - Ổ cứng cơ' },
    { code: 'PSU', name: 'PSU - Nguồn máy tính' },
    { code: 'CASE', name: 'Case - Vỏ máy' },
    { code: 'COOLER', name: 'Tản nhiệt' },
    { code: 'MONITOR', name: 'Màn hình' },
    { code: 'PERIPHERAL', name: 'Bàn phím & Chuột' },
    { code: 'NETWORK', name: 'Thiết bị mạng' },
    { code: 'PRINTER', name: 'Máy in & Mực' },
    { code: 'SERVICE', name: 'Dịch vụ kỹ thuật' },
  ]
  const brandNames = ['ASUS', 'Dell', 'Lenovo', 'HP', 'MSI', 'Gigabyte', 'Intel', 'AMD', 'Kingston', 'Samsung', 'Corsair', 'Logitech', 'LG', 'Acer', 'TP-Link', 'NZXT', 'DeepCool', 'Brother']

  const catMapByCmp: Array<Record<string, string>> = [{}, {}, {}]
  const brandMapByCmp: Array<Record<string, string>> = [{}, {}, {}]
  for (let ci = 0; ci < 3; ci++) {
    for (let i = 0; i < categoryList.length; i++) {
      const cat = await prisma.productCategory.create({
        data: { companyId: companies[ci].id, code: categoryList[i].code, name: categoryList[i].name, sortOrder: i },
      })
      catMapByCmp[ci][categoryList[i].code] = cat.id
    }
    for (const bn of brandNames) {
      const br = await prisma.brand.create({
        data: { companyId: companies[ci].id, code: bn.toUpperCase().replace(/[^A-Z0-9]/g, ''), name: bn },
      })
      brandMapByCmp[ci][bn] = br.id
    }
  }

  // 20 Suppliers (for company 0)
  const supplierNames = [
    'Phân phối Công nghệ Á Châu', 'Công ty CP FPT Synnex', 'Viễn Sơn Technology', 'Digiworld Corp',
    'Minh Thông Distribution', 'Tân Doanh Components', 'Anh Ngọc Hardware', 'Thủy Linh Tech',
    'Mai Hoàng Supply', 'SPC Computer', 'KTC Digital', 'An Phát Wholesale',
    'Elite Distribution', 'Sao Bắc Đẩu IT', 'Bình Minh Office', 'Hải Anh Tech',
    'Trường Giang Parts', 'Nam Á Components', 'Phương Nam Electronics', 'Đông Dương Network',
  ]
  const suppliers = []
  for (let i = 0; i < 20; i++) {
    const s = await prisma.supplier.create({
      data: {
        companyId: c0.id,
        linkedCompanyId: i === 0 ? c1.id : i === 1 ? c2.id : null,
        code: `NCC${String(i + 1).padStart(3, '0')}`,
        name: supplierNames[i],
        contactName: `Đại diện ${i + 1}`,
        phone: `02839${String(10000 + i * 111)}`,
        email: `ncc${i + 1}@supplier-demo.local`,
        address: `${10 + i * 5} Nguyễn Thị Minh Khai, TP. HCM`,
        taxCode: `03150${String(10000 + i)}`,
        paymentTermDays: i % 2 === 0 ? 30 : 15,
      },
    })
    suppliers.push(s)
  }

  // 100 Products for Company 0 (with real hardware specs for PC Builder!)
  type ProdSeed = {
    name: string
    cat: string
    type: string
    brand: string
    cost: number
    retail: number
    wholesale: number
    serial: boolean
    warranty: number
    unit?: string
    specs?: Record<string, unknown>
  }

  const curatedProducts: ProdSeed[] = [
    // CPUs
    { name: 'Intel Core i3-12100F', cat: 'CPU', type: 'CPU', brand: 'Intel', cost: 1650000, retail: 1990000, wholesale: 1850000, serial: true, warranty: 36, specs: { socket: 'LGA1700', tdpW: 58 } },
    { name: 'Intel Core i5-12400F', cat: 'CPU', type: 'CPU', brand: 'Intel', cost: 2450000, retail: 2890000, wholesale: 2690000, serial: true, warranty: 36, specs: { socket: 'LGA1700', tdpW: 65 } },
    { name: 'Intel Core i5-13600K', cat: 'CPU', type: 'CPU', brand: 'Intel', cost: 6400000, retail: 7490000, wholesale: 7050000, serial: true, warranty: 36, specs: { socket: 'LGA1700', tdpW: 125 } },
    { name: 'Intel Core i7-14700K', cat: 'CPU', type: 'CPU', brand: 'Intel', cost: 9200000, retail: 10590000, wholesale: 9990000, serial: true, warranty: 36, specs: { socket: 'LGA1700', tdpW: 125 } },
    { name: 'AMD Ryzen 5 5600', cat: 'CPU', type: 'CPU', brand: 'AMD', cost: 2600000, retail: 3090000, wholesale: 2890000, serial: true, warranty: 36, specs: { socket: 'AM4', tdpW: 65 } },
    { name: 'AMD Ryzen 5 7600', cat: 'CPU', type: 'CPU', brand: 'AMD', cost: 4300000, retail: 4990000, wholesale: 4700000, serial: true, warranty: 36, specs: { socket: 'AM5', tdpW: 65 } },
    { name: 'AMD Ryzen 7 7800X3D', cat: 'CPU', type: 'CPU', brand: 'AMD', cost: 9400000, retail: 10890000, wholesale: 10200000, serial: true, warranty: 36, specs: { socket: 'AM5', tdpW: 120 } },
    // Mainboards
    { name: 'ASUS PRIME H610M-K D4', cat: 'MAINBOARD', type: 'MAINBOARD', brand: 'ASUS', cost: 1650000, retail: 1990000, wholesale: 1850000, serial: true, warranty: 36, specs: { socket: 'LGA1700', chipset: 'H610', ramType: 'DDR4', ramSlots: 2, maxRamGb: 64, formFactor: 'mATX', m2Slots: 1, sataPorts: 4 } },
    { name: 'MSI PRO B760M-A WIFI DDR4', cat: 'MAINBOARD', type: 'MAINBOARD', brand: 'MSI', cost: 3150000, retail: 3790000, wholesale: 3550000, serial: true, warranty: 36, specs: { socket: 'LGA1700', chipset: 'B760', ramType: 'DDR4', ramSlots: 4, maxRamGb: 128, formFactor: 'mATX', m2Slots: 2, sataPorts: 4 } },
    { name: 'Gigabyte B760 AORUS ELITE AX DDR5', cat: 'MAINBOARD', type: 'MAINBOARD', brand: 'Gigabyte', cost: 4200000, retail: 4990000, wholesale: 4650000, serial: true, warranty: 36, specs: { socket: 'LGA1700', chipset: 'B760', ramType: 'DDR5', ramSlots: 4, maxRamGb: 192, formFactor: 'ATX', m2Slots: 3, sataPorts: 4 } },
    { name: 'ASUS TUF GAMING B550M-PLUS', cat: 'MAINBOARD', type: 'MAINBOARD', brand: 'ASUS', cost: 2800000, retail: 3390000, wholesale: 3150000, serial: true, warranty: 36, specs: { socket: 'AM4', chipset: 'B550', ramType: 'DDR4', ramSlots: 4, maxRamGb: 128, formFactor: 'mATX', m2Slots: 2, sataPorts: 4 } },
    { name: 'MSI MAG B650 TOMAHAWK WIFI', cat: 'MAINBOARD', type: 'MAINBOARD', brand: 'MSI', cost: 4800000, retail: 5690000, wholesale: 5300000, serial: true, warranty: 36, specs: { socket: 'AM5', chipset: 'B650', ramType: 'DDR5', ramSlots: 4, maxRamGb: 192, formFactor: 'ATX', m2Slots: 3, sataPorts: 6 } },
    { name: 'ASUS ROG STRIX Z790-F GAMING', cat: 'MAINBOARD', type: 'MAINBOARD', brand: 'ASUS', cost: 7900000, retail: 9290000, wholesale: 8700000, serial: true, warranty: 36, specs: { socket: 'LGA1700', chipset: 'Z790', ramType: 'DDR5', ramSlots: 4, maxRamGb: 192, formFactor: 'ATX', m2Slots: 4, sataPorts: 4, biosNote: 'Cần cập nhật BIOS mới nhất cho CPU Gen 14' } },
    // RAM
    { name: 'RAM Kingston Fury Beast 8GB DDR4 3200MHz', cat: 'RAM', type: 'RAM', brand: 'Kingston', cost: 420000, retail: 550000, wholesale: 490000, serial: false, warranty: 36, specs: { ramType: 'DDR4', ramGb: 8, ramStickCount: 1 } },
    { name: 'RAM Kingston Fury Beast 16GB DDR4 3200MHz', cat: 'RAM', type: 'RAM', brand: 'Kingston', cost: 790000, retail: 990000, wholesale: 890000, serial: false, warranty: 36, specs: { ramType: 'DDR4', ramGb: 16, ramStickCount: 1 } },
    { name: 'RAM Corsair Vengeance LPX 32GB (2x16GB) DDR4', cat: 'RAM', type: 'RAM', brand: 'Corsair', cost: 1620000, retail: 1990000, wholesale: 1850000, serial: false, warranty: 36, specs: { ramType: 'DDR4', ramGb: 32, ramStickCount: 2 } },
    { name: 'RAM Corsair Vengeance 32GB (2x16GB) DDR5 5600', cat: 'RAM', type: 'RAM', brand: 'Corsair', cost: 2450000, retail: 2990000, wholesale: 2790000, serial: false, warranty: 36, specs: { ramType: 'DDR5', ramGb: 32, ramStickCount: 2 } },
    { name: 'RAM Kingston Fury Beast 16GB DDR5 5200MHz', cat: 'RAM', type: 'RAM', brand: 'Kingston', cost: 1200000, retail: 1490000, wholesale: 1380000, serial: false, warranty: 36, specs: { ramType: 'DDR5', ramGb: 16, ramStickCount: 1 } },
    // VGA
    { name: 'MSI GeForce RTX 3060 Ventus 2X 12GB', cat: 'VGA', type: 'VGA', brand: 'MSI', cost: 6400000, retail: 7490000, wholesale: 7050000, serial: true, warranty: 36, specs: { gpuLengthMm: 235, tdpW: 170, recommendedPsuW: 550 } },
    { name: 'ASUS Dual GeForce RTX 4060 OC 8GB', cat: 'VGA', type: 'VGA', brand: 'ASUS', cost: 7200000, retail: 8290000, wholesale: 7850000, serial: true, warranty: 36, specs: { gpuLengthMm: 227, tdpW: 115, recommendedPsuW: 550 } },
    { name: 'Gigabyte RTX 4060 Ti Gaming OC 8GB', cat: 'VGA', type: 'VGA', brand: 'Gigabyte', cost: 9900000, retail: 11490000, wholesale: 10800000, serial: true, warranty: 36, specs: { gpuLengthMm: 281, tdpW: 165, recommendedPsuW: 600 } },
    { name: 'ASUS TUF Gaming RTX 4070 SUPER 12GB', cat: 'VGA', type: 'VGA', brand: 'ASUS', cost: 16200000, retail: 18490000, wholesale: 17500000, serial: true, warranty: 36, specs: { gpuLengthMm: 301, tdpW: 220, recommendedPsuW: 650 } },
    { name: 'MSI RTX 4080 SUPER Gaming X Slim 16GB', cat: 'VGA', type: 'VGA', brand: 'MSI', cost: 26500000, retail: 29990000, wholesale: 28400000, serial: true, warranty: 36, specs: { gpuLengthMm: 322, tdpW: 320, recommendedPsuW: 850 } },
    // SSD & HDD
    { name: 'SSD Kingston NV2 500GB NVMe PCIe 4.0', cat: 'SSD', type: 'SSD', brand: 'Kingston', cost: 780000, retail: 990000, wholesale: 890000, serial: true, warranty: 36, specs: { storageInterface: 'NVMe' } },
    { name: 'SSD Samsung 980 PRO 1TB NVMe M.2', cat: 'SSD', type: 'SSD', brand: 'Samsung', cost: 2150000, retail: 2650000, wholesale: 2450000, serial: true, warranty: 60, specs: { storageInterface: 'NVMe' } },
    { name: 'SSD Samsung 870 EVO 500GB SATA', cat: 'SSD', type: 'SSD', brand: 'Samsung', cost: 1120000, retail: 1390000, wholesale: 1290000, serial: true, warranty: 60, specs: { storageInterface: 'SATA' } },
    { name: 'SSD Kingston A400 240GB SATA', cat: 'SSD', type: 'SSD', brand: 'Kingston', cost: 430000, retail: 580000, wholesale: 510000, serial: true, warranty: 36, specs: { storageInterface: 'SATA' } },
    { name: 'HDD WD Blue 2TB 7200rpm SATA', cat: 'HDD', type: 'HDD', brand: 'Dell', cost: 1250000, retail: 1550000, wholesale: 1420000, serial: true, warranty: 24, specs: { storageInterface: 'SATA' } },
    // PSU
    { name: 'Nguồn Corsair CV550 550W 80+ Bronze', cat: 'PSU', type: 'PSU', brand: 'Corsair', cost: 980000, retail: 1250000, wholesale: 1150000, serial: true, warranty: 36, specs: { psuWattage: 550 } },
    { name: 'Nguồn Corsair CX650 650W 80+ Bronze', cat: 'PSU', type: 'PSU', brand: 'Corsair', cost: 1220000, retail: 1490000, wholesale: 1380000, serial: true, warranty: 60, specs: { psuWattage: 650 } },
    { name: 'Nguồn MSI MAG A750GL 750W 80+ Gold', cat: 'PSU', type: 'PSU', brand: 'MSI', cost: 2050000, retail: 2490000, wholesale: 2290000, serial: true, warranty: 60, specs: { psuWattage: 750 } },
    { name: 'Nguồn Corsair RM850e 850W 80+ Gold Modular', cat: 'PSU', type: 'PSU', brand: 'Corsair', cost: 2750000, retail: 3290000, wholesale: 3050000, serial: true, warranty: 84, specs: { psuWattage: 850 } },
    // CASE
    { name: 'Case NZXT H5 Flow Mid-Tower', cat: 'CASE', type: 'CASE', brand: 'NZXT', cost: 1850000, retail: 2290000, wholesale: 2100000, serial: false, warranty: 24, specs: { supportedFormFactors: ['ATX', 'mATX', 'ITX'], maxGpuLengthMm: 365, maxCoolerHeightMm: 165 } },
    { name: 'Case DeepCool CH370 Micro-ATX', cat: 'CASE', type: 'CASE', brand: 'DeepCool', cost: 950000, retail: 1250000, wholesale: 1120000, serial: false, warranty: 12, specs: { supportedFormFactors: ['mATX', 'ITX'], maxGpuLengthMm: 320, maxCoolerHeightMm: 165 } },
    { name: 'Case Mini-ITX Compact Air', cat: 'CASE', type: 'CASE', brand: 'DeepCool', cost: 1150000, retail: 1490000, wholesale: 1350000, serial: false, warranty: 12, specs: { supportedFormFactors: ['ITX'], maxGpuLengthMm: 260, maxCoolerHeightMm: 130 } },
    // COOLER
    { name: 'Tản nhiệt khí DeepCool AK400', cat: 'COOLER', type: 'COOLER', brand: 'DeepCool', cost: 520000, retail: 690000, wholesale: 620000, serial: false, warranty: 24, specs: { coolerHeightMm: 155 } },
    { name: 'Tản nhiệt khí DeepCool AK620 Dual Tower', cat: 'COOLER', type: 'COOLER', brand: 'DeepCool', cost: 1180000, retail: 1490000, wholesale: 1350000, serial: false, warranty: 36, specs: { coolerHeightMm: 160 } },
    // Laptops
    { name: 'Dell Inspiron 15 3520 i5-1235U 16GB 512GB', cat: 'LAPTOP', type: 'LAPTOP', brand: 'Dell', cost: 11800000, retail: 13990000, wholesale: 13100000, serial: true, warranty: 12 },
    { name: 'ASUS TUF Gaming F15 i5-12500H RTX 3050', cat: 'LAPTOP', type: 'LAPTOP', brand: 'ASUS', cost: 16200000, retail: 18990000, wholesale: 17900000, serial: true, warranty: 24 },
    { name: 'Lenovo ThinkPad T14 Gen 4 i7 16GB 512GB', cat: 'LAPTOP', type: 'LAPTOP', brand: 'Lenovo', cost: 24500000, retail: 28900000, wholesale: 27200000, serial: true, warranty: 36 },
    { name: 'HP Pavilion 14-dv2074TU i5 16GB 512GB', cat: 'LAPTOP', type: 'LAPTOP', brand: 'HP', cost: 14200000, retail: 16790000, wholesale: 15800000, serial: true, warranty: 12 },
    { name: 'Acer Nitro V 15 i5-13420H RTX 4050', cat: 'LAPTOP', type: 'LAPTOP', brand: 'Acer', cost: 18900000, retail: 21990000, wholesale: 20700000, serial: true, warranty: 24 },
    { name: 'MSI Modern 14 C13M i5 16GB 512GB', cat: 'LAPTOP', type: 'LAPTOP', brand: 'MSI', cost: 11500000, retail: 13490000, wholesale: 12700000, serial: true, warranty: 24 },
    // Monitors
    { name: 'Màn hình LG UltraGear 24GN65R 24" IPS 144Hz', cat: 'MONITOR', type: 'MONITOR', brand: 'LG', cost: 2950000, retail: 3690000, wholesale: 3450000, serial: true, warranty: 24 },
    { name: 'Màn hình Dell UltraSharp U2424H 24" IPS 120Hz', cat: 'MONITOR', type: 'MONITOR', brand: 'Dell', cost: 5200000, retail: 6290000, wholesale: 5900000, serial: true, warranty: 36 },
    { name: 'Màn hình ASUS ProArt PA278QV 27" 2K IPS', cat: 'MONITOR', type: 'MONITOR', brand: 'ASUS', cost: 6800000, retail: 7990000, wholesale: 7500000, serial: true, warranty: 36 },
    { name: 'Màn hình MSI G274F 27" IPS 180Hz', cat: 'MONITOR', type: 'MONITOR', brand: 'MSI', cost: 3450000, retail: 4190000, wholesale: 3900000, serial: true, warranty: 24 },
    // Peripherals, Network, Printer, Services
    { name: 'Chuột Logitech M331 Silent Plus', cat: 'PERIPHERAL', type: 'MOUSE', brand: 'Logitech', cost: 210000, retail: 340000, wholesale: 290000, serial: false, warranty: 12 },
    { name: 'Chuột không dây Logitech G304 Lightspeed', cat: 'PERIPHERAL', type: 'MOUSE', brand: 'Logitech', cost: 620000, retail: 850000, wholesale: 760000, serial: false, warranty: 24 },
    { name: 'Bàn phím cơ Logitech G413 SE', cat: 'PERIPHERAL', type: 'KEYBOARD', brand: 'Logitech', cost: 1150000, retail: 1490000, wholesale: 1350000, serial: false, warranty: 24 },
    { name: 'Router Wi-Fi 6 TP-Link Archer AX53', cat: 'NETWORK', type: 'NETWORK', brand: 'TP-Link', cost: 1050000, retail: 1390000, wholesale: 1250000, serial: true, warranty: 24 },
    { name: 'Máy in laser Brother HL-L2321D', cat: 'PRINTER', type: 'PRINTER', brand: 'Brother', cost: 2450000, retail: 2990000, wholesale: 2780000, serial: true, warranty: 12 },
    { name: 'Hộp mực Brother TN-2385', cat: 'PRINTER', type: 'ACCESSORY', brand: 'Brother', cost: 190000, retail: 320000, wholesale: 260000, serial: false, warranty: 3 },
    { name: 'Dịch vụ vệ sinh & tra keo tản nhiệt laptop', cat: 'SERVICE', type: 'SERVICE', brand: 'Dell', cost: 50000, retail: 200000, wholesale: 150000, serial: false, warranty: 1, unit: 'Lần' },
    { name: 'Dịch vụ cài đặt Windows & phần mềm cơ bản', cat: 'SERVICE', type: 'SERVICE', brand: 'Dell', cost: 30000, retail: 150000, wholesale: 120000, serial: false, warranty: 1, unit: 'Lần' },
    { name: 'Dịch vụ lắp ráp & kiểm tra PC trọn bộ', cat: 'SERVICE', type: 'SERVICE', brand: 'Dell', cost: 100000, retail: 350000, wholesale: 250000, serial: false, warranty: 3, unit: 'Bộ' },
  ]

  // Pad to exactly 100 products for Company 0
  const extraTypes = [
    { prefix: 'PC Văn phòng', cat: 'DESKTOP', type: 'DESKTOP', baseCost: 7000000, serial: true },
    { prefix: 'Laptop Doanh nhân', cat: 'LAPTOP', type: 'LAPTOP', baseCost: 13500000, serial: true },
    { prefix: 'Màn hình LED', cat: 'MONITOR', type: 'MONITOR', baseCost: 2600000, serial: true },
    { prefix: 'RAM DDR4 ECC', cat: 'RAM', type: 'RAM', baseCost: 850000, serial: false },
    { prefix: 'SSD NVMe Enterprise', cat: 'SSD', type: 'SSD', baseCost: 1650000, serial: true },
    { prefix: 'Switch mạng Gigabit', cat: 'NETWORK', type: 'NETWORK', baseCost: 720000, serial: false },
    { prefix: 'Bộ phím chuột văn phòng', cat: 'PERIPHERAL', type: 'KEYBOARD', baseCost: 280000, serial: false },
    { prefix: 'Cáp & Adapter USB-C', cat: 'PERIPHERAL', type: 'ACCESSORY', baseCost: 140000, serial: false },
  ]
  while (curatedProducts.length < 100) {
    const idx = curatedProducts.length
    const t = extraTypes[idx % extraTypes.length]
    const cost = t.baseCost + (idx % 5) * 450000
    curatedProducts.push({
      name: `${t.prefix} Series ${idx + 1}`,
      cat: t.cat,
      type: t.type,
      brand: brandNames[idx % brandNames.length],
      cost,
      retail: Math.round((cost * 1.24) / 10000) * 10000,
      wholesale: Math.round((cost * 1.13) / 10000) * 10000,
      serial: t.serial,
      warranty: t.serial ? 24 : 12,
    })
  }

  const productsC0 = []
  for (let i = 0; i < curatedProducts.length; i++) {
    const pd = curatedProducts[i]
    const prod = await prisma.product.create({
      data: {
        companyId: c0.id,
        categoryId: catMapByCmp[0][pd.cat],
        brandId: brandMapByCmp[0][pd.brand],
        supplierId: suppliers[i % suppliers.length].id,
        sku: `SP${String(i + 1).padStart(4, '0')}`,
        barcode: `893${String(1000000000 + i)}`,
        name: pd.name,
        model: pd.name.split(' ').slice(0, 3).join('-'),
        productType: pd.type,
        description: `${pd.name} chính hãng, bảo hành ${pd.warranty} tháng.`,
        specsJson: JSON.stringify(pd.specs ?? {}),
        costPrice: BigInt(pd.cost),
        retailPrice: BigInt(pd.retail),
        wholesalePrice: BigInt(pd.wholesale),
        unit: pd.unit ?? 'Cái',
        warrantyMonths: pd.warranty,
        minStock: pd.type === 'SERVICE' ? 0 : 4,
        maxStock: 80,
        trackSerial: pd.serial,
        isService: pd.type === 'SERVICE',
      },
    })
    productsC0.push(prod)

    // Inventory balances across both branches (skip service)
    if (pd.type !== 'SERVICE') {
      for (let bi = 0; bi < c0.branches.length; bi++) {
        const br = c0.branches[bi]
        const onHand = i % 13 === 0 && bi === 0 ? randInt(0, 2) : randInt(6, 32)
        await prisma.inventoryBalance.create({
          data: {
            companyId: c0.id,
            branchId: br.id,
            warehouseId: br.warehouseId,
            productId: prod.id,
            onHand,
            avgCost: BigInt(pd.cost),
          },
        })
      }
    }
  }

  // Seed basic products for Companies 1 & 2 so they have real catalog data too
  for (let ci = 1; ci <= 2; ci++) {
    for (let i = 0; i < 8; i++) {
      const pd = curatedProducts[i * 3]
      const prod = await prisma.product.create({
        data: {
          companyId: companies[ci].id,
          categoryId: catMapByCmp[ci][pd.cat],
          brandId: brandMapByCmp[ci][pd.brand],
          sku: `${companies[ci].code.slice(4, 6)}${String(i + 1).padStart(4, '0')}`,
          name: pd.name,
          productType: pd.type,
          specsJson: JSON.stringify(pd.specs ?? {}),
          costPrice: BigInt(pd.cost),
          retailPrice: BigInt(pd.retail),
          wholesalePrice: BigInt(pd.wholesale),
          trackSerial: pd.serial,
        },
      })
      await prisma.inventoryBalance.create({
        data: {
          companyId: companies[ci].id,
          branchId: companies[ci].branches[0].id,
          warehouseId: companies[ci].branches[0].warehouseId,
          productId: prod.id,
          onHand: randInt(5, 25),
          avgCost: BigInt(pd.cost),
        },
      })
    }
  }

  // 6. 200 Serials with lifecycle events
  const serialProducts = productsC0.filter((p) => p.trackSerial)
  const serials = []
  for (let i = 0; i < 200; i++) {
    const prod = serialProducts[i % serialProducts.length]
    const br = c0.branches[i % c0.branches.length]
    const status = i < 120 ? 'IN_STOCK' : i < 175 ? 'SOLD' : i < 190 ? 'IN_REPAIR' : 'IN_WARRANTY'
    const receivedAt = daysAgo(randInt(30, 320))
    const soldAt = status === 'SOLD' ? daysAgo(randInt(1, 29)) : null
    const warrantyEndAt = soldAt ? new Date(soldAt.getTime() + prod.warrantyMonths * 30 * 86400_000) : null
    const sn = await prisma.productSerial.create({
      data: {
        companyId: c0.id,
        productId: prod.id,
        warehouseId: br.warehouseId,
        serialNumber: `SN-${prod.sku}-${String(1000 + i)}`,
        status,
        costPrice: prod.costPrice,
        supplierId: prod.supplierId,
        receivedAt,
        soldAt,
        warrantyMonths: prod.warrantyMonths,
        warrantyEndAt,
      },
    })
    await prisma.serialLifecycleEvent.create({
      data: {
        serialId: sn.id,
        companyId: c0.id,
        eventType: 'IMPORT',
        toStatus: 'IN_STOCK',
        referenceType: 'PURCHASE_ORDER',
        referenceCode: `PO${String((i % 50) + 1).padStart(5, '0')}`,
        warehouseId: br.warehouseId,
        note: 'Nhập kho từ nhà cung cấp',
        createdAt: receivedAt,
      },
    })
    if (status === 'SOLD' && soldAt) {
      await prisma.serialLifecycleEvent.create({
        data: {
          serialId: sn.id,
          companyId: c0.id,
          eventType: 'SALE',
          fromStatus: 'IN_STOCK',
          toStatus: 'SOLD',
          referenceType: 'SALES_ORDER',
          referenceCode: `SO${String((i % 100) + 1).padStart(5, '0')}`,
          warehouseId: br.warehouseId,
          note: 'Xuất bán cho khách hàng',
          createdAt: soldAt,
        },
      })
    }
    serials.push(sn)
  }

  // 7. 100 Customers
  const lastNames = ['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Huỳnh', 'Phan', 'Vũ', 'Võ', 'Đặng', 'Bùi', 'Đỗ']
  const midNames = ['Minh', 'Quốc', 'Thanh', 'Hoài', 'Thu', 'Đức', 'Anh', 'Gia', 'Ngọc', 'Hữu']
  const firstNames = ['An', 'Bình', 'Cường', 'Dũng', 'Hà', 'Huy', 'Khang', 'Linh', 'Long', 'Nam', 'Phương', 'Trang', 'Tuấn', 'Vy']
  const custGroups = ['NEW', 'LOYAL', 'VIP', 'BUSINESS', 'WHOLESALE', 'DEBT']

  const customers = []
  for (let i = 0; i < 100; i++) {
    const grp = custGroups[i % custGroups.length]
    const name = `${pick(lastNames)} ${pick(midNames)} ${pick(firstNames)}`
    const cust = await prisma.customer.create({
      data: {
        companyId: c0.id,
        code: `KH${String(i + 1).padStart(4, '0')}`,
        name: grp === 'BUSINESS' ? `Công ty ${name}` : name,
        phone: `09${String(10000000 + i * 7319).slice(0, 8)}`,
        email: `kh${i + 1}@customer-demo.local`,
        address: `${12 + i} Đường số ${(i % 15) + 1}, TP. HCM`,
        customerGroup: grp,
        companyName: grp === 'BUSINESS' || grp === 'WHOLESALE' ? `Doanh nghiệp ${name}` : null,
        taxCode: grp === 'BUSINESS' ? `0319${String(100000 + i)}` : null,
        loyaltyPoints: grp === 'VIP' ? randInt(500, 3000) : randInt(0, 500),
        marketingOptIn: i % 3 === 0,
      },
    })
    customers.push(cust)
  }

  // Also add 5 customers for Company 1 (so multi-tenant isolation tests can verify!)
  for (let i = 0; i < 5; i++) {
    await prisma.customer.create({
      data: {
        companyId: c1.id,
        code: `HGKH${String(i + 1).padStart(3, '0')}`,
        name: `Khách mật Hoàng Gia ${i + 1}`,
        phone: `098800000${i}`,
        customerGroup: 'VIP',
      },
    })
  }

  // 8. 300 Sales Orders across 12 months with exact payments & receivables
  const salesUsers = usersByCompany[0].filter((u) => ['OWNER', 'BRANCH_MANAGER', 'SALES'].includes(u.role))
  const channels = ['POS', 'POS', 'DIRECT', 'ONLINE', 'REPAIR', 'B2B']
  const methods = ['CASH', 'BANK_TRANSFER', 'QR', 'CARD']

  const customerSpentMap = new Map<string, bigint>()
  const customerDebtMap = new Map<string, bigint>()

  for (let i = 0; i < 300; i++) {
    const orderedAt = daysAgo(randInt(0, 355), randInt(8, 21))
    const br = c0.branches[i % c0.branches.length]
    const cust = customers[i % customers.length]
    const seller = salesUsers[i % salesUsers.length]
    const channel = channels[i % channels.length]
    const itemCount = randInt(1, 3)

    let subtotal = 0n
    let totalCost = 0n
    const itemData = []
    for (let k = 0; k < itemCount; k++) {
      const prod = productsC0[randInt(0, productsC0.length - 1)]
      const qty = randInt(1, 3)
      const price = prod.retailPrice
      const cost = prod.costPrice
      const lineTotal = price * BigInt(qty)
      const lineCost = cost * BigInt(qty)
      subtotal += lineTotal
      totalCost += lineCost
      itemData.push({
        productId: prod.id,
        sku: prod.sku,
        name: prod.name,
        unit: prod.unit,
        qty,
        unitCost: cost,
        unitPrice: price,
        lineTotal,
        lineCost,
      })
    }

    const discountAmount = i % 5 === 0 ? BigInt(Math.round(Number(subtotal) * 0.05 / 1000) * 1000) : 0n
    const totalAmount = subtotal - discountAmount
    const isCancelled = i % 37 === 0
    const isReturned = !isCancelled && i % 43 === 0
    const isDebt = !isCancelled && !isReturned && i % 9 === 0
    const isPartial = !isCancelled && !isReturned && !isDebt && i % 11 === 0

    const paidAmount = isCancelled
      ? 0n
      : isDebt
        ? 0n
        : isPartial
          ? BigInt(Math.round(Number(totalAmount) * 0.5))
          : totalAmount
    const debtAmount = isCancelled || isReturned ? 0n : totalAmount - paidAmount
    const status = isCancelled ? 'CANCELLED' : isReturned ? 'RETURNED' : 'COMPLETED'
    const paymentStatus = isCancelled ? 'UNPAID' : isReturned ? 'REFUNDED' : debtAmount === 0n ? 'PAID' : paidAmount > 0n ? 'PARTIAL' : 'UNPAID'
    const orderCode = `SO${String(i + 1).padStart(5, '0')}`

    const order = await prisma.salesOrder.create({
      data: {
        companyId: c0.id,
        branchId: br.id,
        warehouseId: br.warehouseId,
        orderCode,
        channel,
        customerId: cust.id,
        customerName: cust.name,
        customerPhone: cust.phone,
        status,
        paymentStatus,
        subtotal,
        discountAmount,
        totalAmount,
        totalCost: isCancelled ? 0n : totalCost,
        paidAmount,
        debtAmount,
        dueDate: debtAmount > 0n ? new Date(orderedAt.getTime() + 15 * 86400_000) : null,
        orderedAt,
        completedAt: status === 'COMPLETED' ? orderedAt : null,
        cancelledAt: isCancelled ? orderedAt : null,
        cancelReason: isCancelled ? 'Khách đổi nhu cầu' : null,
        createdById: seller.id,
        items: { create: itemData },
      },
    })

    if (!isCancelled) {
      customerSpentMap.set(cust.id, (customerSpentMap.get(cust.id) ?? 0n) + totalAmount)
      if (paidAmount > 0n) {
        const method = pick(methods)
        await prisma.payment.create({
          data: {
            companyId: c0.id,
            branchId: br.id,
            paymentCode: `PT${String(i + 1).padStart(5, '0')}`,
            direction: 'IN',
            method,
            amount: paidAmount,
            status: 'COMPLETED',
            referenceType: 'SALES_ORDER',
            referenceId: order.id,
            referenceCode: orderCode,
            salesOrderId: order.id,
            paidAt: orderedAt,
            createdById: seller.id,
          },
        })
      }
      if (debtAmount > 0n) {
        const dueDate = new Date(orderedAt.getTime() + 15 * 86400_000)
        const overdue = dueDate < new Date()
        customerDebtMap.set(cust.id, (customerDebtMap.get(cust.id) ?? 0n) + debtAmount)
        await prisma.debtEntry.create({
          data: {
            companyId: c0.id,
            branchId: br.id,
            type: 'RECEIVABLE',
            customerId: cust.id,
            partyName: cust.name,
            referenceType: 'SALES_ORDER',
            referenceId: order.id,
            referenceCode: orderCode,
            originalAmount: totalAmount,
            paidAmount,
            remainingAmount: debtAmount,
            dueDate,
            status: overdue ? 'OVERDUE' : paidAmount > 0n ? 'PARTIAL' : 'OPEN',
            createdAt: orderedAt,
          },
        })
      }
      await prisma.invoice.create({
        data: {
          companyId: c0.id,
          branchId: br.id,
          invoiceCode: `HD${String(i + 1).padStart(5, '0')}`,
          salesOrderId: order.id,
          customerName: cust.name,
          customerPhone: cust.phone,
          subtotal,
          discountAmount,
          totalAmount,
          paidAmount,
          status: isReturned ? 'VOIDED' : 'ISSUED',
          itemsJson: JSON.stringify(itemData.map((d) => ({ name: d.name, qty: d.qty, unitPrice: Number(d.unitPrice), lineTotal: Number(d.lineTotal) }))),
          issuedAt: orderedAt,
          issuedById: seller.id,
        },
      })
    }
  }

  // Update Customer spent/debt totals accurately
  for (const cust of customers) {
    const spent = customerSpentMap.get(cust.id) ?? 0n
    const debt = customerDebtMap.get(cust.id) ?? 0n
    if (spent > 0n || debt > 0n) {
      await prisma.customer.update({
        where: { id: cust.id },
        data: { totalSpent: spent, debtBalance: debt },
      })
    }
  }

  // 9. 100 Purchase Orders across 12 months
  const poStatuses = ['COMPLETED', 'COMPLETED', 'COMPLETED', 'RECEIVED', 'ORDERED', 'PENDING_APPROVAL', 'APPROVED', 'DRAFT']
  const purchaser = usersByCompany[0].find((u) => u.role === 'PURCHASER')!
  for (let i = 0; i < 100; i++) {
    const orderedAt = daysAgo(randInt(0, 350))
    const br = c0.branches[i % c0.branches.length]
    const sup = suppliers[i % suppliers.length]
    const prod = productsC0.filter((p) => !p.isService)[i % 50]
    const qty = randInt(3, 15)
    const unitCost = prod.costPrice
    const totalAmount = unitCost * BigInt(qty)
    const status = poStatuses[i % poStatuses.length]
    const paidAmount = status === 'COMPLETED' ? totalAmount : i % 4 === 0 ? totalAmount / 2n : 0n
    const debtAmount = ['COMPLETED', 'RECEIVED'].includes(status) ? totalAmount - paidAmount : 0n
    const poCode = `PO${String(i + 1).padStart(5, '0')}`

    const po = await prisma.purchaseOrder.create({
      data: {
        companyId: c0.id,
        branchId: br.id,
        warehouseId: br.warehouseId,
        poCode,
        supplierId: sup.id,
        supplierName: sup.name,
        status,
        subtotal: totalAmount,
        totalAmount,
        paidAmount,
        debtAmount,
        orderedAt,
        receivedAt: ['COMPLETED', 'RECEIVED'].includes(status) ? new Date(orderedAt.getTime() + 3 * 86400_000) : null,
        createdById: purchaser.id,
        items: {
          create: [
            {
              productId: prod.id,
              sku: prod.sku,
              name: prod.name,
              qtyOrdered: qty,
              qtyReceived: ['COMPLETED', 'RECEIVED'].includes(status) ? qty : 0,
              unitCost,
              lineTotal: totalAmount,
            },
          ],
        },
      },
    })

    if (debtAmount > 0n) {
      const dueDate = new Date(orderedAt.getTime() + sup.paymentTermDays * 86400_000)
      await prisma.debtEntry.create({
        data: {
          companyId: c0.id,
          branchId: br.id,
          type: 'PAYABLE',
          supplierId: sup.id,
          partyName: sup.name,
          referenceType: 'PURCHASE_ORDER',
          referenceId: po.id,
          referenceCode: poCode,
          originalAmount: totalAmount,
          paidAmount,
          remainingAmount: debtAmount,
          dueDate,
          status: dueDate < new Date() ? 'OVERDUE' : 'OPEN',
          createdAt: orderedAt,
        },
      })
    }
  }

  // 10. 50 Repair Tickets across workflow states
  const techUsers = usersByCompany[0].filter((u) => u.role === 'TECHNICIAN')
  const repairStates = ['NEW', 'INSPECTING', 'DIAGNOSED', 'WAITING_QUOTE', 'WAITING_CUSTOMER', 'WAITING_PARTS', 'REPAIRING', 'TESTING', 'COMPLETED', 'READY_PICKUP', 'DELIVERED', 'UNREPAIRABLE']
  const issues = [
    'Không lên nguồn, đèn sạc nhấp nháy', 'Máy nóng, quạt kêu to khi tải nặng',
    'Màn hình sọc ngang, chớp nháy', 'Bàn phím liệt một số phím',
    'Không nhận ổ cứng SSD NVMe', 'Máy tự khởi động lại khi chơi game',
    'Hỏng bản lề và nứt vỏ màn hình', 'Pin phồng, sạc không vào điện',
    'Cổng USB-C mất tín hiệu', 'Cài đặt lại hệ điều hành và tối ưu',
  ]
  const devices = ['Dell Inspiron 15', 'ASUS TUF F15', 'MacBook Air M1', 'PC Gaming i5', 'ThinkPad T14', 'HP Pavilion 14', 'Acer Nitro 5', 'LG UltraGear 24"', 'MSI Modern 14', 'PC Đồ họa']

  for (let i = 0; i < 50; i++) {
    const br = c0.branches[i % c0.branches.length]
    const cust = customers[i % customers.length]
    const tech = techUsers[i % techUsers.length]
    const st = repairStates[i % repairStates.length]
    const receivedAt = daysAgo(randInt(1, 45))
    const dueAt = new Date(receivedAt.getTime() + randInt(2, 7) * 86400_000)
    const labor = BigInt(randInt(2, 8) * 100000)
    const parts = i % 2 === 0 ? BigInt(randInt(5, 25) * 100000) : 0n
    const total = labor + parts
    const paid = st === 'DELIVERED' ? total : i % 5 === 0 ? 200000n : 0n

    const ticket = await prisma.repairTicket.create({
      data: {
        ticketCode: `SC${String(1001 + i)}`,
        companyId: c0.id,
        branchId: br.id,
        warehouseId: br.warehouseId,
        customerId: cust.id,
        customerName: cust.name,
        customerPhone: cust.phone,
        deviceType: i % 4 === 0 ? 'Máy tính để bàn' : i % 7 === 0 ? 'Màn hình' : 'Laptop',
        deviceName: devices[i % devices.length],
        serialNumber: serials[i % 40].serialNumber,
        externalCondition: 'Vỏ trầy nhẹ theo thời gian sử dụng',
        issue: issues[i % issues.length],
        accessories: 'Sạc theo máy',
        receiverId: salesUsers[0].id,
        technicianId: st === 'NEW' ? null : tech.id,
        priority: i % 6 === 0 ? 'URGENT' : i % 3 === 0 ? 'HIGH' : 'NORMAL',
        status: st,
        receivedAt,
        dueAt,
        completedAt: ['COMPLETED', 'READY_PICKUP', 'DELIVERED'].includes(st) ? daysAgo(randInt(0, 3)) : null,
        deliveredAt: st === 'DELIVERED' ? daysAgo(randInt(0, 2)) : null,
        laborFee: labor,
        partsFee: parts,
        paidAmount: paid,
        totalAmount: total,
        checklistJson: JSON.stringify({
          CPU: 'OK', RAM: i % 5 === 0 ? 'CHECK' : 'OK', GPU: 'OK', SSD: i % 4 === 0 ? 'FAIL' : 'OK',
          PSU: 'OK', MAINBOARD: 'OK', TEMP: i % 3 === 0 ? 'HIGH' : 'OK', SCREEN: 'OK',
          KEYBOARD: 'OK', BATTERY: 'OK', WIFI: 'OK', PORTS: 'OK', OS: 'OK',
        }),
      },
    })
    await prisma.repairLog.create({
      data: {
        ticketId: ticket.id,
        authorId: tech.id,
        authorName: tech.name,
        logType: 'STATUS_CHANGE',
        content: `Tiếp nhận thiết bị và tạo phiếu ${ticket.ticketCode}.`,
        createdAt: receivedAt,
      },
    })
  }

  // 11. 30 Warranty Tickets
  const warrantyStates = ['RECEIVED', 'INSPECTING', 'WAITING_CONFIRM', 'SENT_SUPPLIER', 'PROCESSING', 'RECEIVED_BACK', 'REPLACED', 'REJECTED', 'COMPLETED']
  for (let i = 0; i < 30; i++) {
    const sn = serials[150 + (i % 45)]
    const cust = customers[i % customers.length]
    const br = c0.branches[i % c0.branches.length]
    const prod = productsC0.find((p) => p.id === sn.productId)!
    const st = warrantyStates[i % warrantyStates.length]
    const wTicket = await prisma.warrantyTicket.create({
      data: {
        warrantyCode: `BH${String(2001 + i)}`,
        companyId: c0.id,
        branchId: br.id,
        customerId: cust.id,
        customerName: cust.name,
        customerPhone: cust.phone,
        productId: prod.id,
        productName: prod.name,
        serialId: sn.id,
        serialNumber: sn.serialNumber,
        replacementSerialNumber: st === 'REPLACED' ? `SN-REPL-${2001 + i}` : null,
        invoiceCode: `HD${String(i + 10).padStart(5, '0')}`,
        purchaseDate: daysAgo(randInt(30, 300)),
        warrantyEndAt: daysAgo(-randInt(15, 400)),
        serviceType: i % 3 === 0 ? 'SUPPLIER' : i % 5 === 0 ? 'PARTNER' : 'STORE',
        supplierId: suppliers[i % 10].id,
        status: st,
        issue: 'Thiết bị không ổn định, cần kiểm tra bảo hành theo serial',
        resolution: ['COMPLETED', 'REPLACED'].includes(st) ? 'Đã xử lý và bàn giao lại cho khách hàng' : null,
        receivedAt: daysAgo(randInt(1, 30)),
      },
    })
    await prisma.warrantyHistory.create({
      data: {
        warrantyTicketId: wTicket.id,
        toStatus: st,
        actorName: techUsers[0].name,
        note: `Khởi tạo phiếu bảo hành ${wTicket.warrantyCode}`,
      },
    })
  }

  // 12. 30 B2B Inter-Company Transactions
  const b2bTypes = ['PURCHASE_ORDER', 'RFQ', 'WARRANTY_CLAIM', 'REPAIR_REQUEST', 'PAYMENT_REQUEST', 'RETURN']
  const b2bStatuses = ['SUBMITTED', 'PENDING_APPROVAL', 'REVISION_REQUESTED', 'APPROVED', 'PROCESSING', 'SHIPPED', 'RECEIVED', 'COMPLETED', 'REJECTED', 'DRAFT']
  for (let i = 0; i < 30; i++) {
    const isOutgoing = i % 2 === 0
    const sender = isOutgoing ? c0 : i % 4 === 1 ? c1 : c2
    const receiver = isOutgoing ? (i % 4 === 0 ? c1 : c2) : c0
    const type = b2bTypes[i % b2bTypes.length]
    const status = b2bStatuses[i % b2bStatuses.length]
    const prod = productsC0[i % 25]
    const qty = randInt(5, 25)
    const unitPrice = prod.wholesalePrice
    const total = unitPrice * BigInt(qty)
    const txCode = `B2B-${String(2026001 + i)}`

    const tx = await prisma.businessTransaction.create({
      data: {
        txCode,
        sharedRef: `REF-${String(90001 + i)}`,
        type,
        senderCompanyId: sender.id,
        receiverCompanyId: receiver.id,
        status,
        priority: i % 5 === 0 ? 'URGENT' : i % 3 === 0 ? 'HIGH' : 'NORMAL',
        subject: `${type === 'RFQ' ? 'Báo giá' : type === 'WARRANTY_CLAIM' ? 'Yêu cầu bảo hành' : 'Đơn hàng'} ${qty} ${prod.name}`,
        subtotal: total,
        totalAmount: total,
        partnerNote: 'Đề nghị xác nhận tiến độ và thời gian giao hàng.',
        internalNote: 'Ghi chú nội bộ: kiểm tra biên lợi nhuận trước khi duyệt.',
        senderRead: true,
        receiverRead: status !== 'PENDING_APPROVAL' && status !== 'SUBMITTED',
        submittedAt: status !== 'DRAFT' ? daysAgo(randInt(1, 20)) : null,
        approvedAt: ['APPROVED', 'PROCESSING', 'SHIPPED', 'RECEIVED', 'COMPLETED'].includes(status) ? daysAgo(randInt(1, 10)) : null,
        rejectReason: status === 'REJECTED' ? 'Không đủ tồn kho đáp ứng tiến độ' : null,
        items: {
          create: [
            {
              sku: prod.sku,
              name: prod.name,
              unit: prod.unit,
              qtyRequested: qty,
              qtyApproved: ['APPROVED', 'PROCESSING', 'SHIPPED', 'RECEIVED', 'COMPLETED'].includes(status) ? qty : 0,
              qtyShipped: ['SHIPPED', 'RECEIVED', 'COMPLETED'].includes(status) ? qty : 0,
              qtyReceived: ['RECEIVED', 'COMPLETED'].includes(status) ? qty : 0,
              unitPrice,
              internalCostPrice: prod.costPrice, // Server strips this before showing partner!
              lineTotal: total,
            },
          ],
        },
        history: {
          create: [
            {
              toStatus: status,
              actorCompanyId: sender.id,
              actorUserId: usersByCompany[0][0].id,
              actorName: sender.name,
              reason: 'Khởi tạo giao dịch B2B mẫu',
            },
          ],
        },
        messages: {
          create: [
            {
              authorCompanyId: sender.id,
              authorUserId: usersByCompany[0][0].id,
              authorName: sender.name,
              body: `Đã gửi chứng từ ${txCode}. Nhờ quý công ty kiểm tra và phản hồi sớm.`,
              isInternal: false,
            },
          ],
        },
      },
    })
    void tx
  }

  // 13. Operating Expenses across 12 months
  const expCats = [
    { cat: 'RENT', title: 'Thuê mặt bằng chi nhánh', amt: 28_000_000 },
    { cat: 'SALARY', title: 'Chi phí lương & thưởng nhân viên', amt: 95_000_000 },
    { cat: 'UTILITIES', title: 'Điện nước & Internet', amt: 6_500_000 },
    { cat: 'MARKETING', title: 'Quảng cáo & marketing', amt: 12_000_000 },
    { cat: 'SHIPPING', title: 'Chi phí vận chuyển & đóng gói', amt: 4_800_000 },
  ]
  let expSeq = 1
  for (let m = 0; m < 12; m++) {
    for (const ec of expCats) {
      const amt = BigInt(Math.round(ec.amt * (0.9 + rand() * 0.2)))
      await prisma.expense.create({
        data: {
          companyId: c0.id,
          branchId: c0.branches[expSeq % c0.branches.length].id,
          code: `CP${String(expSeq++).padStart(4, '0')}`,
          category: ec.cat,
          title: `${ec.title} (tháng -${m})`,
          amount: amt,
          status: 'APPROVED',
          incurredAt: daysAgo(m * 30 + randInt(1, 20)),
          createdById: usersByCompany[0].find((u) => u.role === 'ACCOUNTANT')!.id,
        },
      })
    }
  }

  // 14. Sample PC Build
  const cpuProd = productsC0.find((p) => p.name.includes('i5-12400F'))!
  const mbProd = productsC0.find((p) => p.name.includes('B760M-A WIFI DDR4'))!
  const ramProd = productsC0.find((p) => p.name.includes('16GB DDR4 3200MHz'))!
  const gpuProd = productsC0.find((p) => p.name.includes('RTX 4060 OC'))!
  const ssdProd = productsC0.find((p) => p.name.includes('NV2 500GB'))!
  const psuProd = productsC0.find((p) => p.name.includes('CX650'))!
  const caseProd = productsC0.find((p) => p.name.includes('CH370'))!
  const coolerProd = productsC0.find((p) => p.name.includes('AK400'))!
  const buildParts = [
    { slot: 'CPU', prod: cpuProd, qty: 1 },
    { slot: 'MAINBOARD', prod: mbProd, qty: 1 },
    { slot: 'RAM', prod: ramProd, qty: 2 },
    { slot: 'GPU', prod: gpuProd, qty: 1 },
    { slot: 'SSD', prod: ssdProd, qty: 1 },
    { slot: 'PSU', prod: psuProd, qty: 1 },
    { slot: 'CASE', prod: caseProd, qty: 1 },
    { slot: 'COOLER', prod: coolerProd, qty: 1 },
  ]
  const totalBuildCost = buildParts.reduce((s, p) => s + p.prod.costPrice * BigInt(p.qty), 0n)
  const totalBuildPrice = buildParts.reduce((s, p) => s + p.prod.retailPrice * BigInt(p.qty), 0n)
  await prisma.pCBuild.create({
    data: {
      companyId: c0.id,
      branchId: c0.branches[0].id,
      buildCode: 'PC-2026001',
      name: 'PC Gaming Quốc dân RTX 4060',
      description: 'Cấu hình cân bằng hiệu năng 1080p High / đồ họa cơ bản',
      status: 'QUOTED',
      totalCost: totalBuildCost,
      totalPrice: totalBuildPrice,
      finalPrice: totalBuildPrice - 500_000n,
      discountAmount: 500_000n,
      estimatedWattage: 340,
      items: {
        create: buildParts.map((bp) => ({
          slot: bp.slot,
          productId: bp.prod.id,
          qty: bp.qty,
          unitCost: bp.prod.costPrice,
          unitPrice: bp.prod.retailPrice,
        })),
      },
    },
  })

  // 15. Notifications & Audit Logs
  await prisma.notification.createMany({
    data: [
      { companyId: c0.id, type: 'b2b.received', title: 'Đơn giao dịch B2B mới', body: 'Hoàng Gia Computer đã gửi yêu cầu đơn hàng mới trong hộp đơn đến.', link: '/b2b' },
      { companyId: c0.id, type: 'inventory.low_stock', title: 'Cảnh báo sắp hết hàng', body: 'Một số linh kiện tại Chi nhánh Quận 3 đã giảm dưới định mức tối thiểu.', link: '/inventory' },
      { companyId: c0.id, type: 'repair.overdue', title: 'Phiếu sửa chữa trễ hẹn', body: 'Có phiếu sửa chữa đã quá ngày hẹn trả cần cập nhật tiến độ.', link: '/repairs' },
      { companyId: c0.id, type: 'debt.overdue', title: 'Công nợ quá hạn thanh toán', body: 'Có khoản công nợ khách hàng quá hạn cần liên hệ đối soát.', link: '/finance' },
      { companyId: c1.id, type: 'company.connection_requested', title: 'Yêu cầu kết nối đối tác', body: 'Có lời mời kết nối doanh nghiệp mới cần phê duyệt.', link: '/directory' },
    ],
  })

  await prisma.auditLog.create({
    data: {
      organizationId: c0.orgId,
      companyId: c0.id,
      userName: 'Hệ thống',
      action: 'SYSTEM_SEED',
      entityType: 'DATABASE',
      reason: 'Khởi tạo dữ liệu mẫu phục vụ phát triển và kiểm thử',
    },
  })

  console.log('Seed completed successfully!')
  console.log(`Demo account password (dev only): ${DEMO_PASSWORD}`)
  console.log('Accounts: admin@demo.local | sales1@demo.local | tech1@demo.local | accountant@demo.local | purchaser@demo.local | hoanggia@demo.local | namviet@demo.local')
}

main()
  .catch((e) => {
    console.error('Seed failed:', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
