import { NextRequest } from 'next/server'
import { prisma } from '@/lib/db'
import { requireAuth, resolveBranchScope } from '@/lib/auth'
import { hasPermission } from '@/lib/permissions'
import { ok, handleApiError } from '@/lib/api'

export async function GET(req: NextRequest) {
  try {
    const ctx = await requireAuth()
    const q = (req.nextUrl.searchParams.get('q') || '').trim()
    if (!q || q.length < 1) {
      return ok({ groups: [] })
    }
    const branchId = resolveBranchScope(ctx)

    const [products, serials, customers, salesOrders, repairTickets, warrantyTickets, suppliers, companies] =
      await Promise.all([
        hasPermission(ctx.permissions, 'products:view')
          ? prisma.product.findMany({
              where: {
                companyId: ctx.companyId,
                deletedAt: null,
                OR: [
                  { name: { contains: q } },
                  { sku: { contains: q } },
                  { barcode: { contains: q } },
                ],
              },
              select: { id: true, sku: true, name: true, retailPrice: true },
              take: 5,
            })
          : [],
        hasPermission(ctx.permissions, 'products:view')
          ? prisma.productSerial.findMany({
              where: {
                companyId: ctx.companyId,
                serialNumber: { contains: q },
              },
              include: { product: { select: { name: true } } },
              take: 5,
            })
          : [],
        hasPermission(ctx.permissions, 'crm:view')
          ? prisma.customer.findMany({
              where: {
                companyId: ctx.companyId,
                deletedAt: null,
                OR: [
                  { name: { contains: q } },
                  { phone: { contains: q } },
                  { code: { contains: q } },
                ],
              },
              select: { id: true, code: true, name: true, phone: true },
              take: 5,
            })
          : [],
        hasPermission(ctx.permissions, 'sales:view')
          ? prisma.salesOrder.findMany({
              where: {
                companyId: ctx.companyId,
                ...(branchId ? { branchId } : {}),
                OR: [
                  { orderCode: { contains: q } },
                  { customerName: { contains: q } },
                  { customerPhone: { contains: q } },
                ],
              },
              select: { id: true, orderCode: true, customerName: true, totalAmount: true, status: true },
              take: 5,
            })
          : [],
        hasPermission(ctx.permissions, 'repair:view')
          ? prisma.repairTicket.findMany({
              where: {
                companyId: ctx.companyId,
                ...(branchId ? { branchId } : {}),
                ...(!hasPermission(ctx.permissions, 'repair:view_all')
                  ? { technicianId: ctx.userId }
                  : {}),
                OR: [
                  { ticketCode: { contains: q } },
                  { customerName: { contains: q } },
                  { customerPhone: { contains: q } },
                  { deviceName: { contains: q } },
                  { serialNumber: { contains: q } },
                ],
              },
              select: { id: true, ticketCode: true, deviceName: true, customerName: true, status: true },
              take: 5,
            })
          : [],
        hasPermission(ctx.permissions, 'warranty:manage')
          ? prisma.warrantyTicket.findMany({
              where: {
                companyId: ctx.companyId,
                OR: [
                  { warrantyCode: { contains: q } },
                  { serialNumber: { contains: q } },
                  { customerPhone: { contains: q } },
                ],
              },
              select: { id: true, warrantyCode: true, productName: true, serialNumber: true },
              take: 5,
            })
          : [],
        hasPermission(ctx.permissions, 'crm:view')
          ? prisma.supplier.findMany({
              where: {
                companyId: ctx.companyId,
                deletedAt: null,
                OR: [{ name: { contains: q } }, { code: { contains: q } }, { phone: { contains: q } }],
              },
              select: { id: true, code: true, name: true, phone: true },
              take: 5,
            })
          : [],
        prisma.company.findMany({
          where: {
            isPublicInDirectory: true,
            isActive: true,
            OR: [{ name: { contains: q } }, { companyCode: { contains: q } }, { taxCode: { contains: q } }],
          },
          select: { id: true, companyCode: true, name: true, region: true },
          take: 5,
        }),
      ])

    const groups = [
      { key: 'products', label: 'Sản phẩm', href: '/products', items: products.map((p) => ({ id: p.id, title: p.name, subtitle: p.sku, meta: `${Number(p.retailPrice).toLocaleString('vi-VN')} ₫`, href: `/products?q=${encodeURIComponent(p.sku)}` })) },
      { key: 'serials', label: 'Serial thiết bị', href: '/serials', items: serials.map((s) => ({ id: s.id, title: s.serialNumber, subtitle: s.product.name, meta: s.status, href: `/serials?q=${encodeURIComponent(s.serialNumber)}` })) },
      { key: 'customers', label: 'Khách hàng', href: '/crm', items: customers.map((c) => ({ id: c.id, title: c.name, subtitle: `${c.code} · ${c.phone}`, meta: '', href: `/crm?q=${encodeURIComponent(c.phone)}` })) },
      { key: 'sales', label: 'Đơn bán hàng', href: '/sales', items: salesOrders.map((o) => ({ id: o.id, title: o.orderCode, subtitle: o.customerName, meta: `${Number(o.totalAmount).toLocaleString('vi-VN')} ₫`, href: `/sales?q=${encodeURIComponent(o.orderCode)}` })) },
      { key: 'repairs', label: 'Phiếu sửa chữa', href: '/repairs', items: repairTickets.map((r) => ({ id: r.id, title: r.ticketCode, subtitle: `${r.deviceName} · ${r.customerName}`, meta: r.status, href: `/repairs?q=${encodeURIComponent(r.ticketCode)}` })) },
      { key: 'warranty', label: 'Bảo hành', href: '/warranty', items: warrantyTickets.map((w) => ({ id: w.id, title: w.warrantyCode, subtitle: w.productName, meta: w.serialNumber || '', href: `/warranty?q=${encodeURIComponent(w.warrantyCode)}` })) },
      { key: 'suppliers', label: 'Nhà cung cấp', href: '/crm?tab=suppliers', items: suppliers.map((s) => ({ id: s.id, title: s.name, subtitle: s.code, meta: s.phone || '', href: `/crm?tab=suppliers&q=${encodeURIComponent(s.code)}` })) },
      { key: 'companies', label: 'Danh bạ doanh nghiệp', href: '/directory', items: companies.map((c) => ({ id: c.id, title: c.name, subtitle: c.companyCode, meta: c.region, href: `/directory?q=${encodeURIComponent(c.companyCode)}` })) },
    ].filter((g) => g.items.length > 0)

    return ok({ groups })
  } catch (err) {
    return handleApiError(err)
  }
}
