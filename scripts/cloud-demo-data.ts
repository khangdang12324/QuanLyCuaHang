import { Prisma, PrismaClient } from '@prisma/client'
import { randomBytes, scryptSync } from 'node:crypto'
import { PERMISSIONS, SYSTEM_ROLES } from '../lib/permissions'
import { CLOUD_DEMO_ID } from '../lib/local-demo-login'

export const DEMO_ID = CLOUD_DEMO_ID
export const DIRECT_COUNTS = { NEEDED: 4, ORDERED: 15, RECEIVED: 35, INVOICED: 260, DONE: 161, CANCELLED: 27 }
export const DEMO_ACCOUNTS = [
  { key: 'admin', email: 'admin@demo.local', name: 'Quản trị DEMO', role: 'OWNER' },
  { key: 'manager', email: 'manager@demo.local', name: 'Quản lý DEMO', role: 'BRANCH_MANAGER' },
  { key: 'tech', email: 'tech@demo.local', name: 'Nhân viên DEMO', role: 'TECHNICIAN' },
]
export function assertCloudDemoEnvironment(env: NodeJS.ProcessEnv) {
  if (!/^postgres(ql)?:\/\//.test(env.DATABASE_URL || '')) throw new Error('Demo cloud chỉ sử dụng PostgreSQL.')
  const target = new URL(env.DATABASE_URL!)
  if (env.DEMO_DATABASE_CONFIRM !== `${target.hostname}${target.pathname}`) throw new Error('DEMO_DATABASE_CONFIRM phải khớp hostname/database đích.')
  if (env.CONFIRM_DEMO_SEED !== DEMO_ID) throw new Error(`Cần CONFIRM_DEMO_SEED=${DEMO_ID}.`)
  const password = env.DEMO_SEED_PASSWORD || ''
  if (password.length < 16 || /Demo@2026|CHANGE_ME/i.test(password)) throw new Error('Cần DEMO_SEED_PASSWORD riêng, ít nhất 16 ký tự; không dùng mật khẩu mẫu.')
  if (['LOCAL_DEMO_LOGIN', 'FORCE_INSECURE_COOKIE', 'ALLOW_DEMO_MODE'].some(k => env[k] === 'true')) throw new Error('Phải tắt các chế độ demo không mật khẩu/insecure cookie.')
  if (env.KIOTVIET_CLIENT_SECRET || env.KIOTVIET_CLIENT_ID || env.KIOTVIET_RETAILER) throw new Error('Không seed DEMO khi có kết nối KiotViet thật.')
}

// Create-only, stable keys, one transaction. Never imports the destructive local seed scripts.
export async function seedCloudDemo(db: PrismaClient, password: string) {
  for (const a of DEMO_ACCOUNTS) {
    const user = await db.user.findUnique({ where: { email: a.email }, include: { memberships: true } })
    if (user && (user.id !== `${DEMO_ID}-${a.key}` || user.memberships.some(m => m.companyId !== DEMO_ID))) {
      throw new Error(`Tài khoản ${a.email} đã tồn tại ngoài bộ DEMO này; không ghi đè hoặc cấp thêm quyền.`)
    }
  }
  const org = await db.organization.findUnique({ where: { code: 'CLOUD-DEMO' } })
  const company = await db.company.findUnique({ where: { companyCode: 'CLOUD-DEMO' } })
  if ((org && org.id !== DEMO_ID) || (company && company.id !== DEMO_ID)) throw new Error('Mã doanh nghiệp DEMO đã được sử dụng. Dừng để bảo toàn dữ liệu.')
  const salt = randomBytes(16).toString('hex')
  const passwordHash = `scrypt:${salt}:${scryptSync(password, salt, 64).toString('hex')}`
  const id = (kind: string, n: string | number = 0) => `${DEMO_ID}-${kind}-${n}`
  const branchId = id('branch'), warehouseId = id('warehouse'), companyId = DEMO_ID
  const adminId = `${DEMO_ID}-admin`, techId = `${DEMO_ID}-tech`
  const scope = { companyId, branchId }
  const now = new Date()
  const ago = (n: number) => new Date(now.getTime() - n * 86400000)

  await db.$transaction(async tx => {
    await tx.organization.upsert({ where: { id: DEMO_ID }, update: {}, create: { id: DEMO_ID, code: 'CLOUD-DEMO', name: 'Tổ chức giả lập DEMO' } })
    await tx.company.upsert({ where: { id: companyId }, update: {}, create: { id: companyId, organizationId: DEMO_ID, companyCode: 'CLOUD-DEMO', name: 'Cửa hàng máy tính DEMO', description: 'Dữ liệu giả lập để trình diễn; không phải số liệu công ty.', email: 'shop@example.invalid', isPublicInDirectory: false } })
    await tx.company.upsert({ where: { id: id('partner') }, update: {}, create: { id: id('partner'), organizationId: DEMO_ID, companyCode: 'CLOUD-DEMO-PARTNER', name: 'Đối tác giả lập DEMO', isPublicInDirectory: false } })
    for (let n = 0; n < 2; n++) {
      await tx.branch.upsert({ where: { id: id('branch', n) }, update: {}, create: { id: id('branch', n), companyId, code: `DEMO-CN-${n}`, name: `Chi nhánh DEMO ${n + 1}`, isMain: n === 0 } })
    }
    for (let n = 0; n < 2; n++) {
      await tx.warehouse.upsert({ where: { id: id('warehouse', n) }, update: {}, create: { id: id('warehouse', n), ...scope, code: `DEMO-KHO-${n}`, name: n ? 'Kho cũ DEMO' : 'Kho mới DEMO', isDefault: n === 0 } })
    }
    for (const p of PERMISSIONS) await tx.permission.upsert({ where: { code: p.code }, update: {}, create: p })
    const permissions = await tx.permission.findMany()
    for (const a of DEMO_ACCOUNTS) {
      const definition = SYSTEM_ROLES[a.role]
      const roleId = id('role', a.key)
      await tx.role.upsert({ where: { id: roleId }, update: {}, create: { id: roleId, companyId, code: a.role, name: definition.name } })
      for (const code of definition.permissions) {
        const permissionId = permissions.find(p => p.code === code)!.id
        await tx.rolePermission.upsert({ where: { roleId_permissionId: { roleId, permissionId } }, update: {}, create: { roleId, permissionId } })
      }
      const userId = `${DEMO_ID}-${a.key}`
      await tx.user.upsert({ where: { email: a.email }, update: {}, create: { id: userId, email: a.email, name: a.name, passwordHash } })
      await tx.membership.upsert({ where: { userId_companyId: { userId, companyId } }, update: {}, create: { userId, companyId, organizationId: DEMO_ID, roleId, branchId: a.key === 'admin' ? null : branchId } })
    }
    await tx.systemSetting.upsert({ where: { companyId_key: { companyId, key: 'staff-roster' } }, update: {}, create: { companyId, key: 'staff-roster', valueJson: JSON.stringify(Array.from({ length: 11 }, (_, n) => ({ id: id('staff', n), name: `Nhân sự DEMO ${n + 1}`, role: n < 2 ? 'Sếp' : n < 4 ? 'Quản lý' : 'Nhân viên', note: 'Nhân vật giả lập' }))) } })
    await tx.productCategory.upsert({ where: { id: id('category') }, update: {}, create: { id: id('category'), companyId, code: 'DEMO-LK', name: 'Linh kiện DEMO' } })
    for (let n = 0; n < 20; n++) {
      await tx.customer.upsert({ where: { id: id('customer', n) }, update: {}, create: { id: id('customer', n), companyId, code: `DEMO-KH-${n}`, name: `Khách giả lập ${n + 1}`, phone: '', email: `customer${n}@example.invalid`, notes: '[DEMO] Không có số điện thoại thật' } })
    }
    for (let n = 0; n < 5; n++) await tx.supplier.upsert({ where: { id: id('supplier', n) }, update: {}, create: { id: id('supplier', n), companyId, code: `DEMO-NCC-${n}`, name: `Nhà cung cấp DEMO ${n + 1}`, email: `supplier${n}@example.invalid` } })
    const productNames = ['RAM DDR4 8GB', 'SSD NVMe 512GB', 'Laptop cấu hình mẫu', 'Màn hình 24 inch', 'Bàn phím USB', 'Chuột không dây', 'Nguồn máy tính', 'Hộp mực máy in', 'Pin laptop', 'Adapter laptop']
    for (let n = 0; n < 40; n++) {
      const productId = id('product', n), wh = id('warehouse', n >= 20 ? 1 : 0), qty = 10 + n
      await tx.product.upsert({ where: { id: productId }, update: {}, create: { id: productId, companyId, categoryId: id('category'), supplierId: id('supplier', n % 5), sku: `DEMO-SP-${n}`, name: `[DEMO${n >= 20 ? ' kho cũ' : ''}] ${productNames[n % 10]} ${n + 1}`, costPrice: BigInt(200000 + n * 10000), retailPrice: BigInt(350000 + n * 15000), warrantyMonths: n >= 20 ? 3 : 12 } })
      await tx.inventoryBalance.upsert({ where: { warehouseId_productId: { warehouseId: wh, productId } }, update: {}, create: { ...scope, warehouseId: wh, productId, onHand: qty, avgCost: BigInt(200000 + n * 10000) } })
      await tx.stockMovement.upsert({ where: { id: id('opening-stock', n) }, update: {}, create: { id: id('opening-stock', n), ...scope, warehouseId: wh, productId, movementType: 'ADJUST_IN', qtyDelta: qty, unitCost: BigInt(200000 + n * 10000), balanceAfter: qty, note: '[DEMO] Tồn đầu kỳ giả lập', referenceType: 'DEMO_OPENING', referenceCode: `DEMO-OPEN-${n}` } })
    }
    const products = await tx.product.findMany({ where: { companyId, id: { startsWith: `${DEMO_ID}-product-` } }, orderBy: { sku: 'asc' } })
    let seq = 0
    const directRows: Prisma.DirectItemCreateManyInput[] = []
    for (const [status, count] of Object.entries(DIRECT_COUNTS)) for (let n = 0; n < count; n++) {
      const num = seq++, p = products[num % products.length]
      const received = ['RECEIVED', 'INVOICED', 'DONE'].includes(status)
      directRows.push({ id: id('direct', num), ...scope, reference: `${num % 4 ? 'DH' : 'YCSC'}-DEMO-${String(num).padStart(4, '0')}`, customer: `Khách giả lập ${num % 20 + 1}`, phone: '', productId: p.id, sku: p.sku, name: p.name, qty: 1, receivedQty: received ? 1 : 0, assignee: 'Nhân viên DEMO', supplier: `Nhà cung cấp DEMO ${num % 5 + 1}`, warehouseId, salePrice: p.retailPrice, costPrice: p.costPrice, paidAmount: status === 'DONE' ? p.retailPrice : 0n, status, receiptRef: received ? `PN-DEMO-${num}` : '', invoiceRef: ['INVOICED', 'DONE'].includes(status) ? `HD-DEMO-${num}` : '', paymentRef: status === 'DONE' ? `PT-DEMO-${num}` : '', cancelReason: status === 'CANCELLED' ? 'Hủy yêu cầu giả lập' : '', cancelledFrom: status === 'CANCELLED' ? 'NEEDED' : '', note: '[DEMO] Chứng từ giả lập; không đồng bộ KiotViet', syncStatus: 'NOT_CONFIGURED', createdAt: ago(num % 30), updatedAt: ago(num % 14), historyJson: JSON.stringify([{ at: now.toISOString(), actor: 'Khởi tạo DEMO', action: 'CREATE', note: 'Dữ liệu giả lập' }]) })
    }
    // Filter by stable ID: rerunning never resets a ticket that a demonstrator edited.
    const oldDirect = new Set((await tx.directItem.findMany({ where: { id: { in: directRows.map(r => r.id!) } }, select: { id: true } })).map(r => r.id))
    await tx.directItem.createMany({ data: directRows.filter(r => !oldDirect.has(r.id!)) })
    await tx.cashAccount.upsert({ where: { id: id('cash') }, update: {}, create: { id: id('cash'), ...scope, code: 'DEMO-CASH', name: 'Quỹ giả lập DEMO' } })
    for (let n = 0; n < 36; n++) {
      const date = ago(n === 0 ? 0 : n * 9), p = products[n % products.length], customerId = id('customer', n % 20), customerName = `Khách giả lập ${n % 20 + 1}`
      const salesOrderId = id('sale', n), paid = n % 3 ? p.retailPrice : p.retailPrice / 2n, debt = p.retailPrice - paid
      await tx.salesOrder.upsert({ where: { id: salesOrderId }, update: {}, create: { id: salesOrderId, ...scope, warehouseId, orderCode: `DEMO-DH-${n}`, customerId, customerName, subtotal: p.retailPrice, totalAmount: p.retailPrice, totalCost: p.costPrice, paidAmount: paid, debtAmount: debt, paymentStatus: debt ? 'PARTIAL' : 'PAID', orderedAt: date, completedAt: date, createdById: adminId, note: '[DEMO] Đơn bán giả lập, không xuất kho thật' } })
      await tx.salesOrderItem.upsert({ where: { id: id('sale-item', n) }, update: {}, create: { id: id('sale-item', n), salesOrderId, productId: p.id, sku: p.sku, name: p.name, qty: 1, unitPrice: p.retailPrice, unitCost: p.costPrice, lineTotal: p.retailPrice, lineCost: p.costPrice } })
      await tx.invoice.upsert({ where: { id: id('invoice', n) }, update: {}, create: { id: id('invoice', n), ...scope, invoiceCode: `DEMO-HD-${n}`, salesOrderId, customerName, subtotal: p.retailPrice, totalAmount: p.retailPrice, paidAmount: paid, issuedAt: date, note: '[DEMO] Không phải hóa đơn thật', itemsJson: JSON.stringify([{ name: p.name, qty: 1, unitPrice: String(p.retailPrice), lineTotal: String(p.retailPrice) }]) } })
      await tx.payment.upsert({ where: { id: id('payment', n) }, update: {}, create: { id: id('payment', n), ...scope, paymentCode: `DEMO-PT-${n}`, salesOrderId, amount: paid, paidAt: date, note: '[DEMO]' } })
      await tx.cashTransaction.upsert({ where: { id: id('cash-tx', n) }, update: {}, create: { id: id('cash-tx', n), ...scope, accountId: id('cash'), code: `DEMO-TQ-${n}`, type: 'RECEIPT', category: 'SALES', amount: paid, referenceType: 'SALES_ORDER', referenceId: salesOrderId, transactedAt: date, note: '[DEMO]' } })
      if (debt) await tx.debtEntry.upsert({ where: { id: id('debt', n) }, update: {}, create: { id: id('debt', n), ...scope, customerId, partyName: customerName, type: 'RECEIVABLE', referenceType: 'SALES_ORDER', referenceId: salesOrderId, referenceCode: `DEMO-DH-${n}`, originalAmount: p.retailPrice, paidAmount: paid, remainingAmount: debt, status: 'PARTIAL', dueDate: ago(-7), note: '[DEMO]' } })
    }
    for (let n = 0; n < 12; n++) {
      const p = products[n], purchaseOrderId = id('purchase', n), date = ago(n * 27)
      await tx.purchaseOrder.upsert({ where: { id: purchaseOrderId }, update: {}, create: { id: purchaseOrderId, ...scope, warehouseId, poCode: `DEMO-PN-${n}`, supplierId: id('supplier', n % 5), supplierName: `Nhà cung cấp DEMO ${n % 5 + 1}`, status: 'ORDERED', subtotal: p.costPrice * 2n, totalAmount: p.costPrice * 2n, orderedAt: date, createdById: adminId, note: '[DEMO] Chờ nhập kho; chưa ghi nhận công nợ' } })
      await tx.purchaseOrderItem.upsert({ where: { id: id('purchase-item', n) }, update: {}, create: { id: id('purchase-item', n), purchaseOrderId, productId: p.id, sku: p.sku, name: p.name, qtyOrdered: 2, unitCost: p.costPrice, lineTotal: p.costPrice * 2n } })
      await tx.expense.upsert({ where: { id: id('expense', n) }, update: {}, create: { id: id('expense', n), ...scope, code: `DEMO-CP-${n}`, category: 'OTHER', title: 'Chi phí giả lập DEMO', amount: 50000n, incurredAt: date, note: '[DEMO]' } })
      await tx.cashTransaction.upsert({ where: { id: id('expense-cash', n) }, update: {}, create: { id: id('expense-cash', n), ...scope, accountId: id('cash'), code: `DEMO-CHI-${n}`, type: 'PAYMENT', category: 'EXPENSE', amount: 50000n, transactedAt: date, note: '[DEMO]' } })
      await tx.repairTicket.upsert({ where: { id: id('repair', n) }, update: {}, create: { id: id('repair', n), ...scope, warehouseId, ticketCode: `DEMO-YCSC-${n}`, customerId: id('customer', n), customerName: `Khách giả lập ${n + 1}`, customerPhone: '', deviceType: n % 2 ? 'PC' : 'LAPTOP', deviceName: n % 2 ? 'Máy tính bàn DEMO' : 'Laptop DEMO', issue: '[DEMO] Máy không lên nguồn, kiểm tra linh kiện', receiverId: adminId, technicianId: techId, status: ['NEW', 'INSPECTING', 'WAITING_PARTS', 'REPAIRING'][n % 4], laborFee: 150000n, totalAmount: 150000n, receivedAt: ago(n), dueAt: ago(-3) } })
      await tx.warrantyTicket.upsert({ where: { id: id('warranty', n) }, update: {}, create: { id: id('warranty', n), ...scope, warrantyCode: `DEMO-BH-${n}`, customerId: id('customer', n), customerName: `Khách giả lập ${n + 1}`, customerPhone: '', productId: p.id, productName: p.name, issue: '[DEMO] Kiểm tra sản phẩm', status: 'RECEIVED', warrantyEndAt: ago(-20), serialNumber: `DEMO-SERIAL-${n}` } })
      await tx.businessTransaction.upsert({ where: { id: id('b2b', n) }, update: {}, create: { id: id('b2b', n), txCode: `DEMO-B2B-${n}`, sharedRef: `CLOUD-DEMO-REF-${n}`, senderCompanyId: id('partner'), receiverCompanyId: companyId, receiverBranchId: branchId, type: 'RFQ', subject: `[DEMO] Yêu cầu báo giá ${n + 1}`, status: 'SUBMITTED', submittedAt: date, createdById: adminId } })
      await tx.businessTransactionItem.upsert({ where: { id: id('b2b-item', n) }, update: {}, create: { id: id('b2b-item', n), transactionId: id('b2b', n), name: p.name, sku: p.sku, qtyRequested: 2 } })
    }
    await tx.systemSetting.upsert({ where: { companyId_key: { companyId, key: 'cloud-demo-seed-v1' } }, update: {}, create: { companyId, key: 'cloud-demo-seed-v1', valueJson: JSON.stringify({ version: 1, createdAt: now.toISOString(), synthetic: true }) } })
  }, { maxWait: 15000, timeout: 180000 })
  return { direct: await db.directItem.groupBy({ by: ['status'], where: { companyId }, _count: true }), products: await db.product.count({ where: { companyId } }), sales: await db.salesOrder.count({ where: { companyId } }), accounts: DEMO_ACCOUNTS.map(a => a.email) }
}
