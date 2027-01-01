import { NextRequest, NextResponse } from 'next/server'
import ExcelJS from 'exceljs'
import { prisma } from '@/lib/db'
import { requireAuth, resolveBranchScope } from '@/lib/auth'
import { handleApiError } from '@/lib/api'
import { logAudit } from '@/lib/audit'
import { stageNames, syncStatusNames, type DirectStage } from '@/lib/direct'

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireAuth('reports:export')
    const branchId = resolveBranchScope(ctx, req.nextUrl.searchParams.get('branchId'))
    const status = req.nextUrl.searchParams.get('status') || ''
    const q = (req.nextUrl.searchParams.get('q') || '').trim()
    const canSeeCost = ctx.permissions.has('cost:view')

    const where: Record<string, unknown> = {
      companyId: ctx.companyId,
      ...(branchId ? { branchId } : {}),
      ...(status && status !== 'ACTIVE' && status !== 'SYNC_ERROR' ? { status } : {}),
      ...(status === 'ACTIVE' ? { status: { in: ['NEEDED', 'ORDERED', 'RECEIVED', 'INVOICED'] } } : {}),
      ...(q ? { OR: ['reference', 'customer', 'name', 'sku', 'supplier'].map((k) => ({ [k]: { contains: q } })) } : {}),
    }

    const items = await prisma.directItem.findMany({
      where,
      orderBy: { updatedAt: 'desc' },
      take: 5000,
    })

    const wb = new ExcelJS.Workbook()
    wb.creator = ctx.companyName
    const ws = wb.addWorksheet('Hang_DIRECT')
    const headers = [
      'Mã phiếu',
      'Mã hàng',
      'Tên sản phẩm',
      'Khách hàng',
      'Số ĐT',
      'Nhà cung cấp',
      'Nhân viên phụ trách',
      'SL đặt',
      'SL đã nhập',
      'Giá bán / đv',
      ...(canSeeCost ? ['Giá nhập / đv', 'Lợi nhuận dự kiến'] : []),
      'Đã thanh toán',
      'Trạng thái',
      'Đồng bộ KiotViet',
      'Phiếu nhập',
      'Hóa đơn',
      'Thanh toán',
      'Ghi chú',
      'Cập nhật',
    ]
    ws.addRow(headers)
    ws.getRow(1).font = { bold: true }

    for (const it of items) {
      const sale = Number(it.salePrice)
      const cost = Number(it.costPrice)
      ws.addRow([
        it.reference,
        it.sku,
        it.name,
        it.customer,
        it.phone,
        it.supplier,
        it.assignee,
        it.qty,
        it.receivedQty,
        sale,
        ...(canSeeCost ? [cost, (sale - cost) * it.qty] : []),
        Number(it.paidAmount),
        stageNames[it.status as DirectStage] ?? it.status,
        syncStatusNames[it.syncStatus] ?? it.syncStatus,
        it.receiptRef,
        it.invoiceRef,
        it.paymentRef,
        it.cancelReason || it.note,
        it.updatedAt.toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }),
      ])
    }
    ws.columns.forEach((c) => {
      c.width = 18
    })

    const buf = await wb.xlsx.writeBuffer()
    await logAudit({ ctx, action: 'DIRECT_EXPORT_XLSX', entityType: 'DIRECT_ITEM', after: { rows: items.length } })

    return new NextResponse(buf as BodyInit, {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': 'attachment; filename="hang-direct.xlsx"',
      },
    })
  } catch (e) {
    return handleApiError(e)
  }
}
