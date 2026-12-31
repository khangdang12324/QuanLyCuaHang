import { NextRequest } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/db'
import { requireAuth } from '@/lib/auth'
import { hasPermission } from '@/lib/permissions'
import { ok, fail, handleApiError } from '@/lib/api'
import { checkPCCompatibility } from '@/lib/pc-compat'
import { toBigInt } from '@/lib/money'
import { generateCode } from '@/lib/format'
import { logAudit } from '@/lib/audit'

const PC_TYPES = ['CPU', 'MAINBOARD', 'RAM', 'VGA', 'SSD', 'HDD', 'PSU', 'CASE', 'COOLER', 'MONITOR', 'KEYBOARD', 'MOUSE', 'ACCESSORY']

export async function GET() {
  try {
    const ctx = await requireAuth('pcbuild:manage')
    const canSeeCost = hasPermission(ctx.permissions, 'cost:view')

    const [builds, parts] = await Promise.all([
      prisma.pCBuild.findMany({
        where: { companyId: ctx.companyId },
        include: {
          items: { include: { product: { select: { id: true, sku: true, name: true, productType: true, retailPrice: true, specsJson: true } } } },
        },
        orderBy: { createdAt: 'desc' },
        take: 30,
      }),
      prisma.product.findMany({
        where: { companyId: ctx.companyId, deletedAt: null, isActive: true, productType: { in: PC_TYPES } },
        include: { balances: { select: { onHand: true, reserved: true } } },
        orderBy: { retailPrice: 'asc' },
      }),
    ])

    return ok({
      builds: builds.map((b) => ({
        ...b,
        totalCost: canSeeCost ? Number(b.totalCost) : null,
        compatibility: (() => {
          try {
            return JSON.parse(b.compatibilityJson || '{}')
          } catch {
            return {}
          }
        })(),
      })),
      catalog: parts.map((p) => ({
        id: p.id,
        sku: p.sku,
        name: p.name,
        productType: p.productType,
        costPrice: canSeeCost ? Number(p.costPrice) : null,
        retailPrice: Number(p.retailPrice),
        stock: p.balances.reduce((s, b) => s + (b.onHand - b.reserved), 0),
        specs: (() => {
          try {
            return JSON.parse(p.specsJson || '{}')
          } catch {
            return {}
          }
        })(),
      })),
    })
  } catch (err) {
    return handleApiError(err)
  }
}

const createSchema = z.object({
  name: z.string().min(2),
  description: z.string().optional(),
  discountAmount: z.number().min(0).default(0),
  items: z
    .array(
      z.object({
        slot: z.string(),
        productId: z.string(),
        qty: z.number().int().positive().default(1),
      })
    )
    .min(1),
})

export async function POST(req: NextRequest) {
  try {
    const ctx = await requireAuth('pcbuild:manage')
    const body = createSchema.parse(await req.json())
    const branch = await prisma.branch.findFirst({ where: { companyId: ctx.companyId, isActive: true } })
    if (!branch) return fail('Không tìm thấy chi nhánh.', 400)

    const prodIds = body.items.map((i) => i.productId)
    const products = await prisma.product.findMany({ where: { id: { in: prodIds }, companyId: ctx.companyId } })
    const pMap = new Map(products.map((p) => [p.id, p]))

    let totalCost = 0n
    let totalPrice = 0n
    const compatInputs = []
    const itemRows = []

    for (const line of body.items) {
      const p = pMap.get(line.productId)
      if (!p) return fail('Có linh kiện không tồn tại trong kho công ty.', 404)
      totalCost += p.costPrice * BigInt(line.qty)
      totalPrice += p.retailPrice * BigInt(line.qty)
      itemRows.push({
        slot: line.slot,
        productId: p.id,
        qty: line.qty,
        unitCost: p.costPrice,
        unitPrice: p.retailPrice,
      })
      compatInputs.push({
        slot: line.slot === 'VGA' ? 'GPU' : line.slot,
        productId: p.id,
        name: p.name,
        qty: line.qty,
        specs: JSON.parse(p.specsJson || '{}'),
      })
    }

    const compat = checkPCCompatibility(compatInputs)
    const discount = toBigInt(body.discountAmount)
    const finalPrice = totalPrice > discount ? totalPrice - discount : 0n
    const buildCode = generateCode('PC')

    const created = await prisma.pCBuild.create({
      data: {
        companyId: ctx.companyId,
        branchId: branch.id,
        buildCode,
        name: body.name.trim(),
        description: body.description || null,
        status: 'QUOTED',
        totalCost,
        totalPrice,
        discountAmount: discount,
        finalPrice,
        estimatedWattage: compat.estimatedWattage,
        compatibilityJson: JSON.stringify(compat),
        createdById: ctx.userId,
        items: { create: itemRows },
      },
      include: { items: true },
    })

    await logAudit({ ctx, action: 'PC_BUILD_CREATE', entityType: 'PC_BUILD', entityId: created.id, after: { buildCode, finalPrice: Number(finalPrice) } })
    return ok({ build: created, compatibility: compat }, 201)
  } catch (err) {
    return handleApiError(err)
  }
}
