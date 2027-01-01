import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

const UPDATES = [
  { email: 'admin@demo.local', oldName: 'Nguyễn Minh Phát', newName: 'Minh Trang', pos: 'Chủ doanh nghiệp' },
  { email: 'manager.q3@demo.local', oldName: 'Trần Quốc Bảo', newName: 'Nguyễn Anh Vũ', pos: 'Chủ doanh nghiệp' },
  { email: 'manager.td@demo.local', oldName: 'Lê Thanh Tâm', newName: 'Dương Phi Long', pos: 'Quản lý chi nhánh' },
  { email: 'sales1@demo.local', oldName: 'Phạm Hoàng Yến', newName: 'Tuấn Anh', pos: 'Nhân viên bán hàng' },
  { email: 'sales2@demo.local', oldName: 'Võ Đức Thịnh', newName: 'Hoàng Long', pos: 'Nhân viên bán hàng' },
  { email: 'warehouse1@demo.local', oldName: 'Đặng Văn Hải', newName: 'Hoàng Phúc', pos: 'Thủ kho' },
  { email: 'tech1@demo.local', oldName: 'Bùi Anh Khoa', newName: 'Khang Đặng', pos: 'Kỹ thuật viên phần cứng' },
  { email: 'tech2@demo.local', oldName: 'Hoàng Gia Huy', newName: 'Khương Duy', pos: 'Kỹ thuật viên laptop' },
  { email: 'tech3@demo.local', oldName: 'Ngô Tấn Đạt', newName: 'Thái', pos: 'Kỹ thuật viên lắp ráp PC' },
  { email: 'accountant@demo.local', oldName: 'Đỗ Thu Trang', newName: 'Ngô Tuyền', pos: 'Kế toán trưởng' },
  { email: 'purchaser@demo.local', oldName: 'Huỳnh Quốc Tuấn', newName: 'Sỹ Ngọc', pos: 'Chuyên viên mua hàng' },
  { email: 'viewer@demo.local', oldName: 'Mai Lan Phương', newName: 'Kiểm soát nội bộ', pos: 'Kiểm soát nội bộ' },
]

async function main() {
  for (const u of UPDATES) {
    const user = await prisma.user.findUnique({ where: { email: u.email } })
    if (user) {
      await prisma.user.update({ where: { id: user.id }, data: { name: u.newName } })
      await prisma.membership.updateMany({ where: { userId: user.id }, data: { position: u.pos } })
    }
    await prisma.repairLog.updateMany({ where: { authorName: u.oldName }, data: { authorName: u.newName } })
    await prisma.warrantyHistory.updateMany({ where: { actorName: u.oldName }, data: { actorName: u.newName } })
    await prisma.auditLog.updateMany({ where: { userName: u.oldName }, data: { userName: u.newName } })
    await prisma.approvalHistory.updateMany({ where: { actorName: u.oldName }, data: { actorName: u.newName } })
  }

  const rows = await prisma.user.findMany({
    where: { email: { in: UPDATES.map((x) => x.email) } },
    select: { email: true, name: true, memberships: { select: { position: true, role: { select: { name: true } } } } },
    orderBy: { email: 'asc' },
  })
  console.table(
    rows.map((r) => ({
      email: r.email,
      name: r.name,
      role: r.memberships[0]?.role.name ?? '',
      position: r.memberships[0]?.position ?? '',
    }))
  )
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
