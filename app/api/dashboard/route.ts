import { NextRequest } from 'next/server'
import { prisma } from '@/lib/db'
import { requireAuth, resolveBranchScope } from '@/lib/auth'
import { hasPermission } from '@/lib/permissions'
import { ok, handleApiError } from '@/lib/api'
import { calcGrowthPct } from '@/lib/format'

function resolveDateRange(preset: string, customFrom?: string | null, customTo?: string | null) {
  const now = new Date()
  const end = new Date(now)
  end.setHours(23, 59, 59, 999)
  let start = new Date(now)
  start.setHours(0, 0, 0, 0)

  switch (preset) {
    case 'today':
      break
    case 'yesterday':
      start.setDate(start.getDate() - 1)
      end.setDate(end.getDate() - 1)
      break
    case '7d':
      start.setDate(start.getDate() - 6)
      break
    case '30d':
      start.setDate(start.getDate() - 29)
      break
    case 'week': {
      const day = start.getDay() || 7
      start.setDate(start.getDate() - (day - 1))
      break
    }
    case 'month':
      start.setDate(1)
      break
    case 'quarter': {
      const qMonth = Math.floor(start.getMonth() / 3) * 3
      start.setMonth(qMonth, 1)
      break
    }
    case 'year':
      start.setMonth(0, 1)
      break
    case '12m':
      start.setDate(start.getDate() - 364)
      break
    case 'custom':
      if (customFrom) start = new Date(`${customFrom}T00:00:00+07:00`)
      if (customTo) end.setTime(new Date(`${customTo}T23:59:59+07:00`).getTime())
      break
    default:
      start.setDate(start.getDate() - 29)
  }

  const durationMs = Math.max(86_400_000, end.getTime() - start.getTime())
  const prevEnd = new Date(start.getTime() - 1)
  const prevStart = new Date(prevEnd.getTime() - durationMs)

  return { start, end, prevStart, prevEnd }
}

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireAuth('dashboard:view')
    const url = req.nextUrl
    const preset = url.searchParams.get('preset') || '30d'
    const requestedBranch = url.searchParams.get('branchId')
    const warehouseId = url.searchParams.get('warehouseId') || undefined
    const categoryId = url.searchParams.get('categoryId') || undefined
    const staffId = url.searchParams.get('staffId') || undefined
    const paymentMethod = url.searchParams.get('paymentMethod') || undefined
    const { start, end, prevStart, prevEnd } = resolveDateRange(
      preset,
      url.searchParams.get('from'),
      url.searchParams.get('to')
    )

    const branchId = resolveBranchScope(ctx, requestedBranch)
    const canSeeCost = hasPermission(ctx.permissions, 'cost:view')
    const canSeeProfit = hasPermission(ctx.permissions, 'profit:view')
    const canSeeDebt = hasPermission(ctx.permissions, 'debt:view')

    const baseOrderWhere = {
      companyId: ctx.companyId,
      isInternal: false, // Prevent double-counting inter-company internal transfers!
      ...(branchId ? { branchId } : {}),
      ...(warehouseId ? { warehouseId } : {}),
      ...(staffId ? { createdById: staffId } : {}),
    }

    const [
      currentOrders,
      prevOrders,
      currentPayments,
      prevPayments,
      currentExpenses,
      prevExpenses,
      branches,
      categories,
      inventoryBalances,
      debtEntries,
      repairTickets,
      warrantyTickets,
      pendingB2B,
      pendingPOs,
      users,
      allCustomerOrdersBefore,
    ] = await Promise.all([
      prisma.salesOrder.findMany({
        where: { ...baseOrderWhere, orderedAt: { gte: start, lte: end } },
        include: {
          items: { include: { product: { select: { categoryId: true, sku: true, name: true } } } },
          branch: { select: { id: true, name: true } },
          createdBy: { select: { id: true, name: true } },
          payments: { select: { method: true, amount: true, direction: true } },
        },
      }),
      prisma.salesOrder.findMany({
        where: { ...baseOrderWhere, orderedAt: { gte: prevStart, lte: prevEnd } },
        select: {
          status: true,
          subtotal: true,
          discountAmount: true,
          totalAmount: true,
          totalCost: true,
          paidAmount: true,
          debtAmount: true,
          channel: true,
          customerId: true,
        },
      }),
      prisma.payment.findMany({
        where: {
          companyId: ctx.companyId,
          ...(branchId ? { branchId } : {}),
          ...(paymentMethod ? { method: paymentMethod } : {}),
          status: 'COMPLETED',
          paidAt: { gte: start, lte: end },
        },
      }),
      prisma.payment.findMany({
        where: {
          companyId: ctx.companyId,
          ...(branchId ? { branchId } : {}),
          status: 'COMPLETED',
          paidAt: { gte: prevStart, lte: prevEnd },
        },
      }),
      prisma.expense.findMany({
        where: {
          companyId: ctx.companyId,
          ...(branchId ? { branchId } : {}),
          status: { not: 'VOIDED' },
          incurredAt: { gte: start, lte: end },
        },
      }),
      prisma.expense.findMany({
        where: {
          companyId: ctx.companyId,
          ...(branchId ? { branchId } : {}),
          status: { not: 'VOIDED' },
          incurredAt: { gte: prevStart, lte: prevEnd },
        },
      }),
      prisma.branch.findMany({ where: { companyId: ctx.companyId, isActive: true } }),
      prisma.productCategory.findMany({ where: { companyId: ctx.companyId } }),
      prisma.inventoryBalance.findMany({
        where: {
          companyId: ctx.companyId,
          ...(branchId ? { branchId } : {}),
          ...(warehouseId ? { warehouseId } : {}),
        },
        include: {
          product: {
            select: {
              id: true,
              sku: true,
              name: true,
              categoryId: true,
              minStock: true,
              costPrice: true,
              retailPrice: true,
              updatedAt: true,
            },
          },
        },
      }),
      prisma.debtEntry.findMany({
        where: {
          companyId: ctx.companyId,
          ...(branchId ? { branchId } : {}),
          status: { in: ['OPEN', 'PARTIAL', 'OVERDUE'] },
        },
        orderBy: { dueDate: 'asc' },
      }),
      prisma.repairTicket.findMany({
        where: {
          companyId: ctx.companyId,
          ...(branchId ? { branchId } : {}),
        },
        select: {
          id: true,
          ticketCode: true,
          deviceName: true,
          customerName: true,
          status: true,
          dueAt: true,
          totalAmount: true,
          paidAmount: true,
          receivedAt: true,
          completedAt: true,
          technician: { select: { id: true, name: true } },
        },
      }),
      prisma.warrantyTicket.findMany({
        where: {
          companyId: ctx.companyId,
          ...(branchId ? { branchId } : {}),
          warrantyEndAt: {
            gte: new Date(),
            lte: new Date(Date.now() + 30 * 86_400_000),
          },
        },
        select: { id: true, warrantyCode: true, productName: true, serialNumber: true, warrantyEndAt: true, status: true },
        take: 15,
      }),
      prisma.businessTransaction.findMany({
        where: {
          OR: [{ senderCompanyId: ctx.companyId }, { receiverCompanyId: ctx.companyId }],
          status: { in: ['SUBMITTED', 'PENDING_APPROVAL'] },
        },
        include: {
          senderCompany: { select: { name: true } },
          receiverCompany: { select: { name: true } },
        },
        take: 10,
      }),
      prisma.purchaseOrder.findMany({
        where: {
          companyId: ctx.companyId,
          ...(branchId ? { branchId } : {}),
          status: { in: ['SUBMITTED', 'PENDING_APPROVAL'] },
        },
        take: 10,
      }),
      prisma.user.findMany({
        where: { memberships: { some: { companyId: ctx.companyId, isActive: true } } },
        select: { id: true, name: true },
      }),
      prisma.salesOrder.findMany({
        where: { companyId: ctx.companyId, orderedAt: { lt: start }, status: 'COMPLETED', customerId: { not: null } },
        select: { customerId: true },
        distinct: ['customerId'],
      }),
    ])

    // Filter by category/paymentMethod if requested
    const orders = currentOrders.filter((o) => {
      if (categoryId && !o.items.some((i) => i.product?.categoryId === categoryId)) return false
      if (paymentMethod && !o.payments.some((p) => p.method === paymentMethod)) return false
      return true
    })

    const calcMetrics = (
      list: Array<{
        status: string
        subtotal: bigint
        discountAmount: bigint
        totalAmount: bigint
        totalCost: bigint
        paidAmount: bigint
        debtAmount: bigint
        channel: string
      }>,
      expList: Array<{ amount: bigint }>
    ) => {
      const valid = list.filter((o) => o.status !== 'CANCELLED')
      const completed = valid.filter((o) => o.status === 'COMPLETED')
      const returned = valid.filter((o) => o.status === 'RETURNED' || o.status === 'PARTIALLY_RETURNED')
      const grossRevenue = valid.reduce((s, o) => s + Number(o.subtotal), 0)
      const netRevenue = completed.reduce((s, o) => s + Number(o.totalAmount), 0)
      const cogs = completed.reduce((s, o) => s + Number(o.totalCost), 0)
      const grossProfit = netRevenue - cogs
      const grossMargin = netRevenue > 0 ? Number(((grossProfit / netRevenue) * 100).toFixed(1)) : 0
      const operatingExpense = expList.reduce((s, e) => s + Number(e.amount), 0)
      const netProfit = grossProfit - operatingExpense
      const totalOrders = valid.length
      const avgOrderValue = completed.length > 0 ? Math.round(netRevenue / completed.length) : 0
      const totalCollected = completed.reduce((s, o) => s + Number(o.paidAmount), 0)
      const totalUncollected = completed.reduce((s, o) => s + Number(o.debtAmount), 0)
      const repairRevenue = completed.filter((o) => o.channel === 'REPAIR').reduce((s, o) => s + Number(o.totalAmount), 0)
      const completionRate = list.length > 0 ? Number(((completed.length / list.length) * 100).toFixed(1)) : 0
      const returnRate = valid.length > 0 ? Number(((returned.length / valid.length) * 100).toFixed(1)) : 0
      return {
        grossRevenue,
        netRevenue,
        cogs,
        grossProfit,
        grossMargin,
        operatingExpense,
        netProfit,
        totalOrders,
        avgOrderValue,
        totalCollected,
        totalUncollected,
        repairRevenue,
        completionRate,
        returnRate,
      }
    }

    const cur = calcMetrics(orders, currentExpenses)
    const prev = calcMetrics(prevOrders, prevExpenses)

    // Customers new vs returning
    const oldCustIds = new Set(allCustomerOrdersBefore.map((x) => x.customerId!))
    const currentCustIds = new Set(orders.filter((o) => o.status === 'COMPLETED' && o.customerId).map((o) => o.customerId!))
    let newCustomers = 0
    let returningCustomers = 0
    for (const cid of currentCustIds) {
      if (oldCustIds.has(cid)) returningCustomers++
      else newCustomers++
    }

    // Debts
    const now = new Date()
    const receivables = debtEntries.filter((d) => d.type === 'RECEIVABLE')
    const payables = debtEntries.filter((d) => d.type === 'PAYABLE')
    const totalReceivable = receivables.reduce((s, d) => s + Number(d.remainingAmount), 0)
    const totalPayable = payables.reduce((s, d) => s + Number(d.remainingAmount), 0)

    // Inventory value
    const inventoryValue = inventoryBalances.reduce(
      (s, b) => s + Math.max(0, b.onHand) * Number(b.avgCost || b.product.costPrice),
      0
    )

    // Cashflow In/Out from Payments + Expenses
    const totalCashIn = currentPayments.filter((p) => p.direction === 'IN').reduce((s, p) => s + Number(p.amount), 0)
    const totalCashOut =
      currentPayments.filter((p) => p.direction === 'OUT').reduce((s, p) => s + Number(p.amount), 0) +
      cur.operatingExpense
    const prevCashIn = prevPayments.filter((p) => p.direction === 'IN').reduce((s, p) => s + Number(p.amount), 0)

    // ============================================================
    // 14 CHARTS DATA
    // ============================================================
    const completedOrders = orders.filter((o) => o.status === 'COMPLETED')
    const bucketByMonth = (end.getTime() - start.getTime()) / 86_400_000 > 62
    const timelineMap = new Map<string, { label: string; revenue: number; profit: number; expense: number; cashIn: number; cashOut: number; orders: number }>()

    const getBucketKey = (dt: Date) => {
      const iso = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }).format(dt)
      return bucketByMonth ? iso.slice(0, 7) : iso.slice(0, 10)
    }
    const ensureBucket = (key: string) => {
      if (!timelineMap.has(key)) {
        const label = bucketByMonth
          ? `${key.slice(5, 7)}/${key.slice(0, 4)}`
          : `${key.slice(8, 10)}/${key.slice(5, 7)}`
        timelineMap.set(key, { label, revenue: 0, profit: 0, expense: 0, cashIn: 0, cashOut: 0, orders: 0 })
      }
      return timelineMap.get(key)!
    }

    for (const o of completedOrders) {
      const b = ensureBucket(getBucketKey(o.orderedAt))
      b.revenue += Number(o.totalAmount)
      b.profit += Number(o.totalAmount) - Number(o.totalCost)
      b.orders += 1
    }
    for (const e of currentExpenses) {
      const b = ensureBucket(getBucketKey(e.incurredAt))
      b.expense += Number(e.amount)
      b.cashOut += Number(e.amount)
    }
    for (const p of currentPayments) {
      const b = ensureBucket(getBucketKey(p.paidAt))
      if (p.direction === 'IN') b.cashIn += Number(p.amount)
      else b.cashOut += Number(p.amount)
    }
    const timeline = [...timelineMap.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, v]) => ({
        ...v,
        profit: canSeeProfit ? v.profit : 0,
      }))

    // Chart 4: Branch comparison
    const branchStats = branches.map((br) => {
      const list = completedOrders.filter((o) => o.branchId === br.id)
      const rev = list.reduce((s, o) => s + Number(o.totalAmount), 0)
      const prof = list.reduce((s, o) => s + Number(o.totalAmount) - Number(o.totalCost), 0)
      return { name: br.name, revenue: rev, profit: canSeeProfit ? prof : 0, orders: list.length }
    })

    // Chart 5: Revenue by category
    const catNameMap = new Map(categories.map((c) => [c.id, c.name]))
    const catRevMap = new Map<string, number>()
    for (const o of completedOrders) {
      for (const item of o.items) {
        const cname = (item.product?.categoryId && catNameMap.get(item.product.categoryId)) || 'Khác'
        catRevMap.set(cname, (catRevMap.get(cname) ?? 0) + Number(item.lineTotal))
      }
    }
    const byCategory = [...catRevMap.entries()]
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 8)

    // Chart 6: Payment methods
    const pmLabels: Record<string, string> = {
      CASH: 'Tiền mặt',
      BANK_TRANSFER: 'Chuyển khoản',
      QR: 'QR thanh toán',
      CARD: 'Thẻ',
      DEBT: 'Công nợ',
    }
    const pmMap = new Map<string, number>()
    for (const p of currentPayments.filter((x) => x.direction === 'IN')) {
      const lbl = pmLabels[p.method] ?? p.method
      pmMap.set(lbl, (pmMap.get(lbl) ?? 0) + Number(p.amount))
    }
    if (cur.totalUncollected > 0) {
      pmMap.set('Công nợ', (pmMap.get('Công nợ') ?? 0) + cur.totalUncollected)
    }
    const byPaymentMethod = [...pmMap.entries()].map(([name, value]) => ({ name, value }))

    // Chart 7: Revenue by hour
    const byHour = Array.from({ length: 14 }, (_, i) => ({ hour: `${i + 8}h`, revenue: 0, orders: 0 }))
    for (const o of completedOrders) {
      const h = new Date(o.orderedAt.toLocaleString('en-US', { timeZone: 'Asia/Ho_Chi_Minh' })).getHours()
      const idx = h - 8
      if (idx >= 0 && idx < byHour.length) {
        byHour[idx].revenue += Number(o.totalAmount)
        byHour[idx].orders += 1
      }
    }

    // Chart 9: Staff performance
    const staffMap = new Map<string, { name: string; revenue: number; orders: number; profit: number }>()
    for (const o of completedOrders) {
      const key = o.createdBy?.id ?? 'unassigned'
      const name = o.createdBy?.name ?? 'Chưa gán'
      const curRow = staffMap.get(key) ?? { name, revenue: 0, orders: 0, profit: 0 }
      curRow.revenue += Number(o.totalAmount)
      curRow.orders += 1
      curRow.profit += Number(o.totalAmount) - Number(o.totalCost)
      staffMap.set(key, curRow)
    }
    const byStaff = [...staffMap.values()]
      .sort((a, b) => b.revenue - a.revenue)
      .map((s) => ({ ...s, profit: canSeeProfit ? s.profit : 0 }))

    // Chart 10: Repair completion status breakdown
    const repairDone = repairTickets.filter((r) => ['COMPLETED', 'READY_PICKUP', 'DELIVERED'].includes(r.status)).length
    const repairInProgress = repairTickets.filter((r) => ['INSPECTING', 'DIAGNOSED', 'WAITING_QUOTE', 'WAITING_CUSTOMER', 'WAITING_PARTS', 'REPAIRING', 'TESTING'].includes(r.status)).length
    const repairNew = repairTickets.filter((r) => r.status === 'NEW').length
    const repairUnrep = repairTickets.filter((r) => ['UNREPAIRABLE', 'CANCELLED'].includes(r.status)).length
    const repairBreakdown = [
      { name: 'Hoàn thành / Đã trả', value: repairDone },
      { name: 'Đang xử lý', value: repairInProgress },
      { name: 'Mới tiếp nhận', value: repairNew },
      { name: 'Không sửa / Hủy', value: repairUnrep },
    ]

    // Chart 11: Debt aging buckets
    const agingBuckets = [
      { bucket: 'Chưa đến hạn', receivable: 0, payable: 0 },
      { bucket: '1-30 ngày', receivable: 0, payable: 0 },
      { bucket: '31-60 ngày', receivable: 0, payable: 0 },
      { bucket: '61-90 ngày', receivable: 0, payable: 0 },
      { bucket: '> 90 ngày', receivable: 0, payable: 0 },
    ]
    for (const d of debtEntries) {
      const overdueDays = d.dueDate ? Math.floor((now.getTime() - d.dueDate.getTime()) / 86_400_000) : 0
      const idx = overdueDays <= 0 ? 0 : overdueDays <= 30 ? 1 : overdueDays <= 60 ? 2 : overdueDays <= 90 ? 3 : 4
      if (d.type === 'RECEIVABLE') agingBuckets[idx].receivable += Number(d.remainingAmount)
      else agingBuckets[idx].payable += Number(d.remainingAmount)
    }

    // Chart 12: Inventory value by category
    const invCatMap = new Map<string, number>()
    for (const b of inventoryBalances) {
      const cname = (b.product.categoryId && catNameMap.get(b.product.categoryId)) || 'Khác'
      const val = Math.max(0, b.onHand) * Number(b.avgCost || b.product.costPrice)
      invCatMap.set(cname, (invCatMap.get(cname) ?? 0) + val)
    }
    const inventoryByCategory = [...invCatMap.entries()]
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 8)

    // Chart 13: Sales Heatmap (weekday x hour slot)
    const dayLabels = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']
    const heatmap: Array<{ day: string; slot: string; value: number; count: number }> = []
    const heatMapLookup = new Map<string, { value: number; count: number }>()
    for (const o of completedOrders) {
      const local = new Date(o.orderedAt.toLocaleString('en-US', { timeZone: 'Asia/Ho_Chi_Minh' }))
      const dIdx = local.getDay()
      const h = local.getHours()
      const slot = h < 11 ? '8-11h' : h < 14 ? '11-14h' : h < 17 ? '14-17h' : '17-21h'
      const k = `${dIdx}-${slot}`
      const curCell = heatMapLookup.get(k) ?? { value: 0, count: 0 }
      curCell.value += Number(o.totalAmount)
      curCell.count += 1
      heatMapLookup.set(k, curCell)
    }
    for (let d = 1; d <= 7; d++) {
      const dIdx = d % 7
      for (const slot of ['8-11h', '11-14h', '14-17h', '17-21h']) {
        const cell = heatMapLookup.get(`${dIdx}-${slot}`) ?? { value: 0, count: 0 }
        heatmap.push({ day: dayLabels[dIdx], slot, ...cell })
      }
    }

    // Chart 14: Revenue by sales channel/source
    const chLabels: Record<string, string> = {
      POS: 'Bán tại quầy POS',
      DIRECT: 'Đơn trực tiếp',
      ONLINE: 'Online',
      B2B: 'Đối tác B2B',
      REPAIR: 'Dịch vụ sửa chữa',
    }
    const chMap = new Map<string, number>()
    for (const o of completedOrders) {
      const lbl = chLabels[o.channel] ?? o.channel
      chMap.set(lbl, (chMap.get(lbl) ?? 0) + Number(o.totalAmount))
    }
    const bySource = [...chMap.entries()].map(([name, value]) => ({ name, value }))

    // ============================================================
    // 12 SUMMARY TABLES
    // ============================================================
    const prodAgg = new Map<string, { sku: string; name: string; qty: number; revenue: number; profit: number }>()
    for (const o of completedOrders) {
      for (const it of o.items) {
        const key = it.productId || it.name
        const row = prodAgg.get(key) ?? { sku: it.sku || '', name: it.name, qty: 0, revenue: 0, profit: 0 }
        row.qty += it.qty
        row.revenue += Number(it.lineTotal)
        row.profit += Number(it.lineTotal) - Number(it.lineCost)
        prodAgg.set(key, row)
      }
    }
    const topSellingProducts = [...prodAgg.values()]
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 10)
      .map((p) => ({ ...p, profit: canSeeProfit ? p.profit : null }))
    const topProfitProducts = canSeeProfit
      ? [...prodAgg.values()].sort((a, b) => b.profit - a.profit).slice(0, 10)
      : []

    const custAgg = new Map<string, { name: string; phone: string; orders: number; revenue: number }>()
    for (const o of completedOrders) {
      const k = o.customerId || o.customerName
      const row = custAgg.get(k) ?? { name: o.customerName, phone: o.customerPhone || '', orders: 0, revenue: 0 }
      row.orders += 1
      row.revenue += Number(o.totalAmount)
      custAgg.set(k, row)
    }
    const topCustomers = [...custAgg.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 10)

    // Slow moving / aging stock / low stock
    const lowStock = inventoryBalances
      .filter((b) => b.product.minStock > 0 && b.onHand <= b.product.minStock)
      .map((b) => ({
        sku: b.product.sku,
        name: b.product.name,
        onHand: b.onHand,
        minStock: b.product.minStock,
      }))
      .slice(0, 12)

    const slowMovingProducts = inventoryBalances
      .filter((b) => b.onHand > 5 && !prodAgg.has(b.productId))
      .map((b) => ({
        sku: b.product.sku,
        name: b.product.name,
        onHand: b.onHand,
        stockValue: canSeeCost ? b.onHand * Number(b.avgCost || b.product.costPrice) : null,
      }))
      .slice(0, 10)

    const overdueDebts = canSeeDebt
      ? debtEntries
          .filter((d) => d.dueDate && d.dueDate < now)
          .slice(0, 10)
          .map((d) => ({
            code: d.referenceCode,
            partyName: d.partyName,
            type: d.type,
            remaining: Number(d.remainingAmount),
            dueDate: d.dueDate,
            overdueDays: d.dueDate ? Math.floor((now.getTime() - d.dueDate.getTime()) / 86_400_000) : 0,
          }))
      : []

    const overdueRepairs = repairTickets
      .filter((r) => r.dueAt && r.dueAt < now && !['COMPLETED', 'READY_PICKUP', 'DELIVERED', 'CANCELLED', 'UNREPAIRABLE'].includes(r.status))
      .slice(0, 10)

    return ok({
      meta: {
        preset,
        start,
        end,
        prevStart,
        prevEnd,
        permissions: { canSeeCost, canSeeProfit, canSeeDebt },
        filterOptions: { branches, categories, users },
      },
      kpis: {
        grossRevenue: { value: cur.grossRevenue, prev: prev.grossRevenue, growth: calcGrowthPct(cur.grossRevenue, prev.grossRevenue) },
        netRevenue: { value: cur.netRevenue, prev: prev.netRevenue, growth: calcGrowthPct(cur.netRevenue, prev.netRevenue) },
        cogs: canSeeCost ? { value: cur.cogs, prev: prev.cogs, growth: calcGrowthPct(cur.cogs, prev.cogs) } : null,
        grossProfit: canSeeProfit ? { value: cur.grossProfit, prev: prev.grossProfit, growth: calcGrowthPct(cur.grossProfit, prev.grossProfit) } : null,
        grossMargin: canSeeProfit ? { value: cur.grossMargin, prev: prev.grossMargin, growth: calcGrowthPct(cur.grossMargin, prev.grossMargin) } : null,
        operatingExpense: canSeeProfit ? { value: cur.operatingExpense, prev: prev.operatingExpense, growth: calcGrowthPct(cur.operatingExpense, prev.operatingExpense) } : null,
        netProfit: canSeeProfit ? { value: cur.netProfit, prev: prev.netProfit, growth: calcGrowthPct(cur.netProfit, prev.netProfit) } : null,
        totalOrders: { value: cur.totalOrders, prev: prev.totalOrders, growth: calcGrowthPct(cur.totalOrders, prev.totalOrders) },
        avgOrderValue: { value: cur.avgOrderValue, prev: prev.avgOrderValue, growth: calcGrowthPct(cur.avgOrderValue, prev.avgOrderValue) },
        totalCollected: { value: cur.totalCollected, prev: prev.totalCollected, growth: calcGrowthPct(cur.totalCollected, prev.totalCollected) },
        totalUncollected: { value: cur.totalUncollected, prev: prev.totalUncollected, growth: calcGrowthPct(cur.totalUncollected, prev.totalUncollected) },
        receivable: canSeeDebt ? { value: totalReceivable, prev: totalReceivable, growth: 0 } : null,
        payable: canSeeDebt ? { value: totalPayable, prev: totalPayable, growth: 0 } : null,
        inventoryValue: canSeeCost ? { value: inventoryValue, prev: inventoryValue, growth: 0 } : null,
        repairRevenue: { value: cur.repairRevenue, prev: prev.repairRevenue, growth: calcGrowthPct(cur.repairRevenue, prev.repairRevenue) },
        newCustomers: { value: newCustomers, prev: 0, growth: null },
        returningCustomers: { value: returningCustomers, prev: 0, growth: null },
        completionRate: { value: cur.completionRate, prev: prev.completionRate, growth: calcGrowthPct(cur.completionRate, prev.completionRate) },
        returnRate: { value: cur.returnRate, prev: prev.returnRate, growth: calcGrowthPct(cur.returnRate, prev.returnRate) },
        cashFlow: { in: totalCashIn, out: totalCashOut, prevIn: prevCashIn },
      },
      charts: {
        timeline,
        branchStats,
        byCategory,
        byPaymentMethod,
        byHour,
        byStaff,
        repairBreakdown,
        agingBuckets: canSeeDebt ? agingBuckets : [],
        inventoryByCategory: canSeeCost ? inventoryByCategory : [],
        heatmap,
        bySource,
      },
      tables: {
        topSellingProducts,
        topProfitProducts,
        topCustomers,
        topStaff: byStaff.slice(0, 10),
        bestBranches: [...branchStats].sort((a, b) => b.revenue - a.revenue),
        slowMovingProducts,
        lowStock,
        overdueDebts,
        pendingApprovals: [
          ...pendingB2B.map((t) => ({ id: t.id, code: t.txCode, type: 'B2B', label: `${t.senderCompany.name} → ${t.receiverCompany.name}`, amount: Number(t.totalAmount), href: '/b2b' })),
          ...pendingPOs.map((p) => ({ id: p.id, code: p.poCode, type: 'PO', label: p.supplierName, amount: Number(p.totalAmount), href: '/purchases' })),
        ],
        overdueRepairs,
        expiringWarranties: warrantyTickets,
      },
    })
  } catch (err) {
    return handleApiError(err)
  }
}
