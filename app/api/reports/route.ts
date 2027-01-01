import { NextRequest, NextResponse } from 'next/server'
import ExcelJS from 'exceljs'
import { prisma } from '@/lib/db'
import { requireAuth, resolveBranchScope } from '@/lib/auth'
import { hasPermission } from '@/lib/permissions'
import { ok, handleApiError } from '@/lib/api'
import { logAudit } from '@/lib/audit'

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireAuth('reports:view')
    const url = req.nextUrl
    const type = url.searchParams.get('type') || 'revenue'
    const format = url.searchParams.get('format') || 'json'
    const from = url.searchParams.get('from')
    const to = url.searchParams.get('to')
    const branchId = resolveBranchScope(ctx, url.searchParams.get('branchId'))
    const canSeeProfit = hasPermission(ctx.permissions, 'profit:view')
    const canSeeCost = hasPermission(ctx.permissions, 'cost:view')

    const start = from ? new Date(`${from}T00:00:00+07:00`) : new Date(Date.now() - 90 * 86_400_000)
    const end = to ? new Date(`${to}T23:59:59+07:00`) : new Date()

    let headers: string[] = []
    let rows: Array<Array<string | number>> = []

    if (type === 'revenue' || type === 'profit' || type === 'sales') {
      const orders = await prisma.salesOrder.findMany({
        where: {
          companyId: ctx.companyId,
          isInternal: false,
          ...(branchId ? { branchId } : {}),
          status: 'COMPLETED',
          orderedAt: { gte: start, lte: end },
        },
        include: { branch: { select: { name: true } }, createdBy: { select: { name: true } } },
        orderBy: { orderedAt: 'desc' },
        take: 1000,
      })
      headers = ['Mã đơn', 'Ngày', 'Chi nhánh', 'Kênh', 'Khách hàng', 'Nhân viên', 'Doanh thu', ...(canSeeCost ? ['Giá vốn'] : []), ...(canSeeProfit ? ['Lợi nhuận gộp'] : []), 'Đã thu', 'Còn nợ']
      rows = orders.map((o) => [
        o.orderCode,
        o.orderedAt.toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }),
        o.branch.name,
        o.channel,
        o.customerName,
        o.createdBy?.name ?? '',
        Number(o.totalAmount),
        ...(canSeeCost ? [Number(o.totalCost)] : []),
        ...(canSeeProfit ? [Number(o.totalAmount - o.totalCost)] : []),
        Number(o.paidAmount),
        Number(o.debtAmount),
      ])
    } else if (type === 'inventory') {
      const bals = await prisma.inventoryBalance.findMany({
        where: { companyId: ctx.companyId, ...(branchId ? { branchId } : {}) },
        include: { product: true, warehouse: true, branch: true },
        orderBy: { onHand: 'desc' },
        take: 1000,
      })
      headers = ['SKU', 'Tên sản phẩm', 'Chi nhánh', 'Kho', 'Tồn thực tế', 'Đã giữ', 'Khả dụng', ...(canSeeCost ? ['Giá vốn BQ', 'Giá trị tồn'] : [])]
      rows = bals.map((b) => [
        b.product.sku,
        b.product.name,
        b.branch.name,
        b.warehouse.name,
        b.onHand,
        b.reserved,
        b.onHand - b.reserved,
        ...(canSeeCost ? [Number(b.avgCost), b.onHand * Number(b.avgCost)] : []),
      ])
    } else if (type === 'repairs') {
      const tickets = await prisma.repairTicket.findMany({
        where: { companyId: ctx.companyId, ...(branchId ? { branchId } : {}), receivedAt: { gte: start, lte: end } },
        include: { branch: true, technician: true },
        orderBy: { receivedAt: 'desc' },
        take: 1000,
      })
      headers = ['Mã phiếu', 'Ngày nhận', 'Chi nhánh', 'Thiết bị', 'Khách hàng', 'Kỹ thuật viên', 'Trạng thái', 'Tổng tiền', 'Đã thu']
      rows = tickets.map((t) => [
        t.ticketCode,
        t.receivedAt.toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }),
        t.branch.name,
        t.deviceName,
        t.customerName,
        t.technician?.name ?? 'Chưa phân công',
        t.status,
        Number(t.totalAmount),
        Number(t.paidAmount),
      ])
    } else if (type === 'debt') {
      const debts = await prisma.debtEntry.findMany({
        where: { companyId: ctx.companyId, ...(branchId ? { branchId } : {}) },
        orderBy: { dueDate: 'asc' },
        take: 1000,
      })
      headers = ['Loại', 'Mã chứng từ', 'Đối tượng', 'Giá trị gốc', 'Đã thanh toán', 'Còn lại', 'Hạn thanh toán', 'Trạng thái']
      rows = debts.map((d) => [
        d.type === 'RECEIVABLE' ? 'Phải thu' : 'Phải trả',
        d.referenceCode,
        d.partyName,
        Number(d.originalAmount),
        Number(d.paidAmount),
        Number(d.remainingAmount),
        d.dueDate ? d.dueDate.toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }) : '',
        d.status,
      ])
    } else {
      const exps = await prisma.expense.findMany({
        where: { companyId: ctx.companyId, ...(branchId ? { branchId } : {}), incurredAt: { gte: start, lte: end } },
        include: { branch: true },
        orderBy: { incurredAt: 'desc' },
        take: 1000,
      })
      headers = ['Mã chi phí', 'Ngày', 'Chi nhánh', 'Hạng mục', 'Nội dung', 'Số tiền', 'Trạng thái']
      rows = exps.map((e) => [
        e.code,
        e.incurredAt.toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }),
        e.branch.name,
        e.category,
        e.title,
        Number(e.amount),
        e.status,
      ])
    }

    if (format === 'xlsx') {
      if (!hasPermission(ctx.permissions, 'reports:export')) {
        return NextResponse.json({ ok: false, error: 'Không có quyền xuất dữ liệu.' }, { status: 403 })
      }
      const wb = new ExcelJS.Workbook()
      wb.creator = ctx.companyName
      const ws = wb.addWorksheet(`BaoCao_${type}`)
      ws.addRow(headers)
      ws.getRow(1).font = { bold: true }
      for (const r of rows) ws.addRow(r)
      ws.columns.forEach((c) => {
        c.width = 18
      })
      const buffer = await wb.xlsx.writeBuffer()
      await logAudit({ ctx, action: 'REPORT_EXPORT_XLSX', entityType: 'REPORT', after: { type, rows: rows.length } })
      return new NextResponse(buffer as BodyInit, {
        status: 200,
        headers: {
          'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'Content-Disposition': `attachment; filename="bao-cao-${type}.xlsx"`,
        },
      })
    }

    return ok({ type, headers, rows, totalRows: rows.length })
  } catch (err) {
    return handleApiError(err)
  }
}
