import { Prisma, PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

export const DEMO_DIRECT_PREFIX = 'demo-dir-'
export const DEMO_DIRECT_TAG = '[DEMO]'

function assertSafeEnv() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Từ chối chạy seed DEMO trên môi trường production (NODE_ENV=production).')
  }
}

// Deterministic PRNG (Mulberry32) so re-runs generate identical data
function createRng(seed: number) {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const NEEDED_ITEMS: Array<{ ref: string; name: string; qty: number; sale: number; cost: number; note?: string }> = [
  { ref: 'DH009908', name: 'Hộp mực máy in Brother 2321D', qty: 1, sale: 260000, cost: 165000, note: 'Khách đặt lấy trong ngày' },
  { ref: 'DH010032', name: 'Mực máy in Brother TN2385-TN2280-TN1010-TN3448-TNB022 (đen, loại tốt)', qty: 2, sale: 195000, cost: 120000 },
  { ref: 'DH010168', name: '20 hộp điện 12x12', qty: 1, sale: 420000, cost: 290000 },
  { ref: 'DH010199', name: 'Touch & Screen HP 14-DW FHD 2TR450 bảo hành 3 tháng', qty: 1, sale: 2450000, cost: 1850000 },
]

const ORDERED_NAMES = [
  { ref: 'YCSC006740', name: 'LCD laptop Dell Latitude 6550', sale: 1650000, cost: 1180000, qty: 1 },
  { ref: '', name: 'Pin laptop Dell Latitude 5490', sale: 780000, cost: 520000, qty: 2 },
  { ref: '', name: 'Màn hình laptop HP 14 inch FHD IPS', sale: 1450000, cost: 1020000, qty: 1 },
  { ref: '', name: 'Bàn phím laptop Asus VivoBook X515', sale: 490000, cost: 310000, qty: 3 },
  { ref: '', name: 'Quạt tản nhiệt laptop Acer Nitro 5', sale: 420000, cost: 260000, qty: 2 },
  { ref: '', name: 'Adapter laptop Dell 65W chân kim nhỏ', sale: 390000, cost: 240000, qty: 5 },
  { ref: '', name: 'SSD Kingston NVMe 500GB NV2 PCIe 4.0', sale: 1150000, cost: 890000, qty: 4 },
  { ref: '', name: 'RAM laptop DDR4 8GB Bus 3200', sale: 520000, cost: 370000, qty: 10 },
  { ref: '', name: 'Mainboard laptop Lenovo ThinkPad T480', sale: 3850000, cost: 2950000, qty: 1 },
  { ref: '', name: 'Cáp màn hình laptop Dell Inspiron 3501', sale: 350000, cost: 210000, qty: 2 },
]

const RECEIVED_NAMES = [
  { name: 'Camera IP Dome 2MP Hikvision DS-2CD1123G0-IUF', sale: 980000, cost: 720000 },
  { name: 'SSD Samsung 870 EVO 500GB SATA III', sale: 1490000, cost: 1180000 },
  { name: 'RAM Kingston DDR4 16GB Bus 3200', sale: 980000, cost: 740000 },
  { name: 'Nguồn Cooler Master MWE 650W Bronze V2', sale: 1390000, cost: 1080000 },
  { name: 'Router WiFi TP-Link Archer C64 AC1200', sale: 820000, cost: 610000 },
  { name: 'Màn hình laptop 15.6 inch FHD 30P', sale: 1550000, cost: 1120000 },
  { name: 'Pin laptop HP Pavilion HT03XL ZIN', sale: 690000, cost: 460000 },
]

const INVOICED_NAMES = [
  { name: 'Pin Acer AC14B7K SF314-52 ZIN BH 6TH', sale: 720000, cost: 490000 },
  { name: 'Router WiFi TP-Link TL-MR6400 4G LTE', sale: 1690000, cost: 1320000 },
  { name: 'Cáp loa Veggieg V-A615 2 đầu 3.5mm dài 1.5m', sale: 65000, cost: 35000 },
  { name: 'Pin laptop Asus Zenbook Flip UX325E UX325J UX363E UX363J C41N1904', sale: 1150000, cost: 820000 },
  { name: 'Pin Surface Pro 5 BH 6TH', sale: 1480000, cost: 1050000 },
  { name: 'LCD 17.3 LED 30P FULL HD BH 6TH', sale: 1950000, cost: 1420000 },
  { name: 'Màn hình laptop 15.6 inch mỏng 30 pin FHD IPS N48', sale: 1620000, cost: 1180000 },
]

const DONE_NAMES = [
  { name: 'Máy in HP LaserJet Pro MFP 4103FDN', sale: 9850000, cost: 8450000 },
  { name: 'Máy Scan HP ScanJet Pro 2600 F1 (20G05A)', sale: 7650000, cost: 6480000 },
  { name: 'Cáp USB Type-C to USB 3.0 Ugreen 20882', sale: 145000, cost: 85000 },
  { name: 'SSD Kioxia Exceria G3 Plus NVMe Gen4x4 2TB', sale: 3290000, cost: 2790000 },
  { name: 'Case Darkflash DY470 màu trắng', sale: 2150000, cost: 1720000 },
  { name: 'Laptop MSI Gaming Thin 15 B13UC-324VN', sale: 18490000, cost: 16650000 },
  { name: 'RAM máy bàn DDR4 8GB Bus 3200', sale: 490000, cost: 345000 },
  { name: 'Màn hình laptop 15.6 inch FHD IPS N48', sale: 1590000, cost: 1160000 },
  { name: 'Ổ cứng Western Digital Red Plus 10TB WD100EFGX', sale: 7850000, cost: 6920000 },
]

const CANCELLED_NAMES = [
  { ref: 'DH010230', name: 'CPU AMD Ryzen 5 5600G BOX chính hãng', sale: 4250000, cost: 3650000 },
  { ref: '', name: 'Bộ chuyển đổi USB Nano Bluetooth TP-Link UB500', sale: 195000, cost: 135000 },
  { ref: '', name: 'Màn hình AIWA MZ270L-Y 27 inch 2K IPS 165Hz', sale: 4890000, cost: 4120000 },
  { ref: '', name: 'Switch TP-Link TL-SG1016D 16 cổng Gigabit', sale: 1650000, cost: 1340000 },
  { ref: '', name: 'Máy Scan Ricoh SP1425', sale: 12900000, cost: 11200000 },
  { ref: '', name: 'Hạt mạng Tenda Cat5E TEH5E010 (hộp 100 hạt)', sale: 120000, cost: 72000 },
  { ref: '', name: 'DIRECT - Balun video thụ động HD-CVI/TVI/AHD', sale: 85000, cost: 45000 },
  { ref: '', name: 'Pin test 1', sale: 450000, cost: 300000 },
]

const FILLER_PRODUCTS = [
  { name: 'Chuột không dây Logitech M185', sale: 260000, cost: 185000 },
  { name: 'Bàn phím cơ DareU EK87S Blue Switch', sale: 590000, cost: 430000 },
  { name: 'Cáp HDMI 2.0 Ugreen 3m bọc dù', sale: 210000, cost: 130000 },
  { name: 'USB Kingston DataTraveler Exodia 64GB', sale: 165000, cost: 115000 },
  { name: 'Keo tản nhiệt Arctic MX-4 4g', sale: 185000, cost: 110000 },
  { name: 'Switch TP-Link TL-SF1008D 8 cổng 10/100', sale: 235000, cost: 165000 },
  { name: 'Bộ kích sóng WiFi Mercusys MW300RE', sale: 290000, cost: 205000 },
  { name: 'Webcam Logitech C270 HD 720p', sale: 540000, cost: 390000 },
  { name: 'Tai nghe có mic Logitech H111', sale: 255000, cost: 175000 },
  { name: 'Màn hình Dell UltraSharp U2424H 24 inch FHD', sale: 5890000, cost: 5120000 },
  { name: 'Màn hình LG 24MR400-B 24 inch IPS 100Hz', sale: 2690000, cost: 2240000 },
  { name: 'Mainboard ASUS Prime B760M-A D4', sale: 3150000, cost: 2680000 },
  { name: 'Mainboard MSI PRO H610M-E DDR4', sale: 1990000, cost: 1650000 },
  { name: 'CPU Intel Core i5-12400F BOX', sale: 3250000, cost: 2820000 },
  { name: 'CPU Intel Core i3-12100F BOX', sale: 2150000, cost: 1820000 },
  { name: 'VGA ASUS Dual GeForce RTX 3060 12GB', sale: 7890000, cost: 6950000 },
  { name: 'HDD Seagate Barracuda 1TB 7200rpm', sale: 1190000, cost: 920000 },
  { name: 'SSD Western Digital Blue SN580 1TB NVMe', sale: 1950000, cost: 1580000 },
  { name: 'Nguồn Corsair CX550 550W 80 Plus Bronze', sale: 1290000, cost: 1020000 },
  { name: 'Pin CMOS CR2032 Maxell (vỉ 5 viên)', sale: 45000, cost: 22000 },
  { name: 'Đế tản nhiệt laptop Cooler Master NotePal', sale: 490000, cost: 340000 },
  { name: 'Túi chống sốc laptop 15.6 inch WiWU', sale: 320000, cost: 200000 },
  { name: 'Adapter laptop HP 65W đầu kim xanh', sale: 380000, cost: 245000 },
  { name: 'Adapter laptop Asus 65W chân vuông Type-C', sale: 590000, cost: 395000 },
  { name: 'Dây nguồn máy tính 3 chấu 1.5m lõi đồng', sale: 45000, cost: 22000 },
  { name: 'Hộp mực in Canon 303 / HP 12A tương thích', sale: 220000, cost: 135000 },
  { name: 'Drum máy in Brother DR-2385', sale: 290000, cost: 180000 },
  { name: 'Card WiFi PCIe TP-Link Archer T4E AC1200', sale: 690000, cost: 495000 },
  { name: 'Bộ chia USB 3.0 4 cổng Orico', sale: 190000, cost: 115000 },
  { name: 'Cáp mạng Cat6 Ugreen đúc sẵn 5m', sale: 95000, cost: 52000 },
]

const CANCEL_REASONS = [
  'Khách hàng không còn nhu cầu',
  'Nhà cung cấp hết hàng',
  'Sai mã sản phẩm',
  'Đặt hàng trùng',
  'Giá nhập vượt dự kiến',
  'Không tìm được linh kiện phù hợp',
]

const SYNC_ERRORS: Array<{ status: string; message: string }> = [
  { status: 'ERROR', message: '[MÔ PHỎNG] Timeout khi gửi yêu cầu đồng bộ KiotViet (quá 15s)' },
  { status: 'ERROR', message: '[MÔ PHỎNG] Lỗi kết nối API nội bộ giả lập (ECONNREFUSED)' },
  { status: 'QUARANTINE', message: '[MÔ PHỎNG] Trùng mã phiếu với giao dịch đã tồn tại' },
  { status: 'QUARANTINE', message: '[MÔ PHỎNG] Chưa ánh xạ mã sản phẩm sang danh mục đối tác' },
  { status: 'ERROR', message: '[MÔ PHỎNG] Sai chi nhánh nhận hàng khi đối chiếu' },
  { status: 'QUARANTINE', message: '[MÔ PHỎNG] Xung đột dữ liệu phiên bản (version mismatch)' },
  { status: 'ERROR', message: '[MÔ PHỎNG] Lỗi xác thực token mô phỏng (401 Unauthorized)' },
  { status: 'ERROR', message: '[MÔ PHỎNG] Lỗi vượt giới hạn API (429 Too Many Requests)' },
]

const DEMO_CUSTOMERS = [
  'Khách DEMO Nguyễn Văn An',
  'Khách DEMO Trần Thị Bình',
  'Khách DEMO Lê Minh Châu',
  'Khách DEMO Phạm Quốc Dũng',
  'Khách DEMO Hoàng Gia Huy',
  'Khách DEMO Vũ Thanh Lan',
  'Khách DEMO Đặng Hải Nam',
  'Khách DEMO Bùi Ngọc Phương',
  'Công ty DEMO Sao Việt',
  'Cửa hàng DEMO Tin Học Ánh Dương',
  'Khách DEMO Ngô Tiến Đạt',
  'Khách DEMO Lý Thu Hà',
]

const DEMO_SUPPLIERS = [
  'NPP Linh Kiện Việt (DEMO)',
  'Công ty Phân Phối Minh Phát (DEMO)',
  'Kho Sỉ Máy Tính Đà Lạt (DEMO)',
  'NPP Thiết Bị Mạng Nam Á (DEMO)',
  'Trung Tâm Linh Kiện Laptop Pro (DEMO)',
  'NPP Mực In & Thiết Bị Văn Phòng (DEMO)',
  'Công ty Công Nghệ Thiên Long (DEMO)',
  'NPP An Khang Computer (DEMO)',
]

export async function seedDirectData() {
  assertSafeEnv()
  const rng = createRng(20270101)

  const company = await prisma.company.findFirst({ where: { isActive: true }, orderBy: { createdAt: 'asc' } })
  if (!company) throw new Error('Không tìm thấy Company trong database. Hãy chạy npm run db:seed trước.')

  const branches = await prisma.branch.findMany({ where: { companyId: company.id, isActive: true }, orderBy: { createdAt: 'asc' } })
  if (branches.length === 0) throw new Error('Không tìm thấy Branch nào cho công ty.')

  const warehouses = await prisma.warehouse.findMany({ where: { companyId: company.id, isActive: true } })
  const products = await prisma.product.findMany({ where: { companyId: company.id, deletedAt: null }, take: 200 })
  const memberships = await prisma.membership.findMany({
    where: { companyId: company.id, isActive: true },
    include: { user: { select: { id: true, name: true } } },
  })
  const assignees = memberships.length > 0
    ? memberships.map((m) => ({ id: m.user.id, name: m.user.name }))
    : [{ id: 'system', name: 'Nhân viên DEMO' }]

  // Clean previous DEMO direct items to guarantee exact 502 counts idempotently
  await prisma.directItem.deleteMany({ where: { id: { startsWith: DEMO_DIRECT_PREFIX } } })

  const now = new Date('2027-01-01T10:00:00+07:00')
  const daysAgo = (d: number) => new Date(now.getTime() - d * 86400000 - Math.floor(rng() * 36000000))

  // Build exact status buckets: 4 + 15 + 35 + 260 + 161 + 27 = 502
  const buckets: Array<{ status: 'NEEDED' | 'ORDERED' | 'RECEIVED' | 'INVOICED' | 'DONE' | 'CANCELLED'; count: number }> = [
    { status: 'NEEDED', count: 4 },
    { status: 'ORDERED', count: 15 },
    { status: 'RECEIVED', count: 35 },
    { status: 'INVOICED', count: 260 },
    { status: 'DONE', count: 161 },
    { status: 'CANCELLED', count: 27 },
  ]

  // Assign 8 sync errors across existing business items (no extra rows!)
  const errorSlots = new Set<number>([1, 5, 18, 42, 95, 180, 320, 480])
  let errorIdx = 0

  // Create 32 multi-item reference codes shared across different statuses to demonstrate per-line independence
  const multiRefs = Array.from({ length: 32 }, (_, i) =>
    i % 3 === 0 ? `YCSC${String(7000 + i).padStart(6, '0')}` : `DH${String(11000 + i).padStart(6, '0')}`
  )

  const rows: Prisma.DirectItemCreateManyInput[] = []
  let seq = 0

  for (const bucket of buckets) {
    for (let i = 0; i < bucket.count; i++) {
      seq++
      const branch = branches[seq % branches.length]
      const wh = warehouses.find((w) => w.branchId === branch.id) ?? warehouses[0]
      const staff = assignees[seq % assignees.length]
      const customer = DEMO_CUSTOMERS[seq % DEMO_CUSTOMERS.length]
      const phone = `0900${String(100000 + (seq * 73) % 899999).slice(0, 6)}`
      const supplier = DEMO_SUPPLIERS[seq % DEMO_SUPPLIERS.length]
      const prod = products.length > 0 && seq % 2 === 0 ? products[seq % products.length] : null

      let ref =
        i < 32 && bucket.status !== 'NEEDED'
          ? multiRefs[i % multiRefs.length]
          : seq % 4 === 0
            ? `YCSC${String(6000 + seq).padStart(6, '0')}`
            : `DH${String(10200 + seq).padStart(6, '0')}`

      let name = ''
      let salePrice = 0
      let costPrice = 0
      let qty = 1 + Math.floor(rng() * 3)
      let note = `${DEMO_DIRECT_TAG} Dữ liệu kiểm thử mô phỏng`

      if (bucket.status === 'NEEDED') {
        const spec = NEEDED_ITEMS[i]
        ref = spec.ref
        name = spec.name
        qty = spec.qty
        salePrice = spec.sale
        costPrice = spec.cost
        if (spec.note) note = `${DEMO_DIRECT_TAG} ${spec.note}`
      } else if (bucket.status === 'ORDERED') {
        if (i < ORDERED_NAMES.length) {
          const spec = ORDERED_NAMES[i]
          if (spec.ref) ref = spec.ref
          name = spec.name
          salePrice = spec.sale
          costPrice = spec.cost
          qty = spec.qty
        } else {
          const f = FILLER_PRODUCTS[(seq + i) % FILLER_PRODUCTS.length]
          name = f.name
          salePrice = f.sale
          costPrice = f.cost
        }
      } else if (bucket.status === 'RECEIVED') {
        const spec = i < RECEIVED_NAMES.length ? RECEIVED_NAMES[i] : FILLER_PRODUCTS[(seq + i) % FILLER_PRODUCTS.length]
        name = spec.name
        salePrice = spec.sale
        costPrice = spec.cost
      } else if (bucket.status === 'INVOICED') {
        const spec = i < INVOICED_NAMES.length ? INVOICED_NAMES[i] : FILLER_PRODUCTS[(seq + i * 3) % FILLER_PRODUCTS.length]
        name = spec.name
        salePrice = spec.sale
        costPrice = spec.cost
      } else if (bucket.status === 'DONE') {
        const spec = i < DONE_NAMES.length ? DONE_NAMES[i] : FILLER_PRODUCTS[(seq + i * 5) % FILLER_PRODUCTS.length]
        name = spec.name
        salePrice = spec.sale
        costPrice = spec.cost
      } else {
        if (i < CANCELLED_NAMES.length) {
          const spec = CANCELLED_NAMES[i]
          if (spec.ref) ref = spec.ref
          name = spec.name
          salePrice = spec.sale
          costPrice = spec.cost
        } else {
          const f = FILLER_PRODUCTS[(seq + i * 7) % FILLER_PRODUCTS.length]
          name = f.name
          salePrice = f.sale
          costPrice = f.cost
        }
      }

      // Special test cases required by spec:
      // 1) Partial receive: RAM ordered 10, received 6
      let receivedQty = 0
      if (bucket.status === 'ORDERED' && i === 7) {
        qty = 10
        receivedQty = 6
        note = `${DEMO_DIRECT_TAG} Nhập hàng một phần: đã nhận 6/10 thanh, còn thiếu 4 thanh`
      } else if (['RECEIVED', 'INVOICED', 'DONE'].includes(bucket.status)) {
        receivedQty = qty
      }

      // 2) Partial payment: 10.000.000đ obligation, 4.000.000đ paid
      let paidAmount = 0
      if (bucket.status === 'INVOICED' && i === 0) {
        qty = 1
        salePrice = 10000000
        costPrice = 7800000
        paidAmount = 4000000
        note = `${DEMO_DIRECT_TAG} Thanh toán một phần: đã thu 4.000.000đ / 10.000.000đ, còn lại 6.000.000đ`
      } else if (bucket.status === 'INVOICED' && i % 9 === 0) {
        paidAmount = Math.round((salePrice * qty) * 0.4)
      } else if (bucket.status === 'DONE') {
        paidAmount = salePrice * qty
      }

      // 3) Overdue items (>= 15 items with expectedAt in the past)
      const isOverdue = (bucket.status === 'ORDERED' && i < 12) || (bucket.status === 'NEEDED' && i < 4)
      const createdAt = daysAgo(bucket.status === 'DONE' ? 10 + Math.floor(rng() * 340) : bucket.status === 'INVOICED' ? 5 + Math.floor(rng() * 180) : 1 + Math.floor(rng() * 30))
      const expectedAt = isOverdue
        ? daysAgo(3 + (i % 14))
        : new Date(createdAt.getTime() + (3 + (seq % 10)) * 86400000)

      const updatedAt = new Date(Math.min(now.getTime(), createdAt.getTime() + (1 + Math.floor(rng() * 5)) * 86400000))
      const receiptRef = ['RECEIVED', 'INVOICED', 'DONE'].includes(bucket.status) || receivedQty > 0 ? `PN-DEMO-${String(seq).padStart(4, '0')}` : ''
      const invoiceRef = ['INVOICED', 'DONE'].includes(bucket.status) ? `HD-DEMO-${String(seq).padStart(4, '0')}` : ''
      const paymentRef = bucket.status === 'DONE' ? `PT-DEMO-${String(seq).padStart(4, '0')}` : paidAmount > 0 ? `PT-PART-${String(seq).padStart(4, '0')}` : ''
      const cancelReason = bucket.status === 'CANCELLED' ? CANCEL_REASONS[i % CANCEL_REASONS.length] : ''
      const cancelledFrom = bucket.status === 'CANCELLED' ? (i % 2 === 0 ? 'NEEDED' : 'ORDERED') : ''

      // Build realistic timeline history
      const history: Array<{ at: string; actor: string; userId: string; status: string; evidence: string }> = [
        { at: createdAt.toISOString(), actor: staff.name, userId: staff.id, status: 'NEEDED', evidence: `${DEMO_DIRECT_TAG} Tạo yêu cầu DIRECT` },
      ]
      if (['ORDERED', 'RECEIVED', 'INVOICED', 'DONE'].includes(bucket.status)) {
        history.push({ at: new Date(createdAt.getTime() + 3600000).toISOString(), actor: staff.name, userId: staff.id, status: 'ORDERED', evidence: `Đã đặt NCC ${supplier}` })
      }
      if (['RECEIVED', 'INVOICED', 'DONE'].includes(bucket.status)) {
        history.push({ at: new Date(createdAt.getTime() + 86400000).toISOString(), actor: staff.name, userId: staff.id, status: 'RECEIVED', evidence: `${receiptRef} · Thực nhập ${receivedQty}/${qty}` })
      }
      if (['INVOICED', 'DONE'].includes(bucket.status)) {
        history.push({ at: new Date(createdAt.getTime() + 172800000).toISOString(), actor: staff.name, userId: staff.id, status: 'INVOICED', evidence: invoiceRef })
      }
      if (bucket.status === 'DONE') {
        history.push({ at: updatedAt.toISOString(), actor: staff.name, userId: staff.id, status: 'DONE', evidence: `${paymentRef} · Đã thanh toán đủ` })
      }
      if (bucket.status === 'CANCELLED') {
        history.push({ at: updatedAt.toISOString(), actor: staff.name, userId: staff.id, status: 'CANCELLED', evidence: cancelReason })
      }

      // Inject 8 simulated sync errors across items
      let syncStatus = 'NOT_CONFIGURED'
      let syncError = ''
      let syncRetries = 0
      let lastSyncAt: Date | null = null
      if (errorSlots.has(seq) && errorIdx < SYNC_ERRORS.length) {
        syncStatus = SYNC_ERRORS[errorIdx].status
        syncError = SYNC_ERRORS[errorIdx].message
        syncRetries = 1 + (errorIdx % 3)
        lastSyncAt = updatedAt
        errorIdx++
      }

      rows.push({
        id: `${DEMO_DIRECT_PREFIX}${String(seq).padStart(4, '0')}`,
        companyId: company.id,
        branchId: branch.id,
        reference: ref,
        customer,
        phone,
        productId: prod?.id ?? '',
        sku: prod?.sku ?? `DIR-DEMO-${String(seq).padStart(4, '0')}`,
        name,
        qty,
        receivedQty,
        supplier: bucket.status === 'NEEDED' ? '' : supplier,
        assignee: staff.name,
        warehouseId: wh?.id ?? '',
        salePrice: BigInt(salePrice),
        costPrice: BigInt(costPrice),
        paidAmount: BigInt(paidAmount),
        paymentMethod: seq % 3 === 0 ? 'CASH' : 'BANK_TRANSFER',
        serialNumbers: bucket.status === 'DONE' && prod?.trackSerial ? `SN-DEMO-${String(seq).padStart(5, '0')}` : '',
        warrantyMonths: seq % 2 === 0 ? 12 : 6,
        expectedAt,
        note,
        imagesJson: '[]',
        status: bucket.status,
        cancelReason,
        cancelledFrom,
        receiptRef,
        invoiceRef,
        paymentRef,
        syncStatus,
        syncError,
        syncRetries,
        lastSyncAt,
        historyJson: JSON.stringify(history),
        version: history.length - 1,
        createdAt,
        updatedAt,
      })
    }
  }

  // Insert in chunks of 100 inside SQLite-friendly batches
  for (let i = 0; i < rows.length; i += 100) {
    await prisma.directItem.createMany({ data: rows.slice(i, i + 100) })
  }

  const finalCounts = await prisma.directItem.groupBy({
    by: ['status'],
    where: { id: { startsWith: DEMO_DIRECT_PREFIX } },
    _count: true,
  })
  const syncErrorCount = await prisma.directItem.count({
    where: { id: { startsWith: DEMO_DIRECT_PREFIX }, syncStatus: { in: ['ERROR', 'QUARANTINE'] } },
  })
  console.log('Seed DIRECT hoàn tất:', {
    total: rows.length,
    byStatus: Object.fromEntries(finalCounts.map((c) => [c.status, c._count])),
    simulatedSyncErrors: syncErrorCount,
  })
}

if (require.main === module) {
  seedDirectData()
    .catch((e) => {
      console.error(e)
      process.exit(1)
    })
    .finally(() => prisma.$disconnect())
}
