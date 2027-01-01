import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

const STAFF_SPEC = [
  { id: 'st-minh-trang', email: 'admin@demo.local', name: 'Minh Trang', roleLabel: 'Chủ doanh nghiệp', roleCode: 'OWNER', note: 'Trưởng nhóm' },
  { id: 'st-nguyen-anh-vu', email: 'manager.q3@demo.local', name: 'Nguyễn Anh Vũ', roleLabel: 'Chủ doanh nghiệp', roleCode: 'OWNER', note: 'Phó nhóm' },
  { id: 'st-tuan-anh', email: 'sales1@demo.local', name: 'Tuấn Anh', roleLabel: 'Kỹ thuật', roleCode: 'TECHNICIAN', note: 'Kỹ thuật viên' },
  { id: 'st-khang-dang', email: 'tech1@demo.local', name: 'Khang Đặng', roleLabel: 'Kỹ thuật', roleCode: 'TECHNICIAN', note: 'Kỹ thuật viên' },
  { id: 'st-duong-phi-long', email: 'manager.td@demo.local', name: 'Dương Phi Long', roleLabel: 'Kỹ thuật', roleCode: 'TECHNICIAN', note: 'Kỹ thuật viên' },
  { id: 'st-ngo-tuyen', email: 'accountant@demo.local', name: 'Ngô Tuyền', roleLabel: 'Kỹ thuật', roleCode: 'TECHNICIAN', note: 'Kỹ thuật viên' },
  { id: 'st-thai', email: 'tech3@demo.local', name: 'Anh Thái', roleLabel: 'Admin', roleCode: 'COMPANY_ADMIN', note: 'Quản trị hệ thống' },
  { id: 'st-hoang-long', email: 'sales2@demo.local', name: 'Hoàng Long', roleLabel: 'Admin', roleCode: 'COMPANY_ADMIN', note: 'Quản trị hệ thống' },
  { id: 'st-hoang-phuc', email: 'warehouse1@demo.local', name: 'Hoàng Phúc', roleLabel: 'Sale', roleCode: 'SALES', note: 'Nhân viên kinh doanh' },
  { id: 'st-khuong-duy', email: 'tech2@demo.local', name: 'Khương Duy', roleLabel: 'Sale', roleCode: 'SALES', note: 'Nhân viên kinh doanh' },
  { id: 'st-sy-ngoc', email: 'purchaser@demo.local', name: 'Sỹ Ngọc', roleLabel: 'Sale', roleCode: 'SALES', note: 'Nhân viên kinh doanh' },
]

async function main() {
  const company = await prisma.company.findFirst({ where: { isActive: true }, orderBy: { createdAt: 'asc' } })
  if (!company) throw new Error('Không tìm thấy Company')

  const roles = await prisma.role.findMany({ where: { companyId: company.id } })
  const roleByCode = new Map(roles.map((r) => [r.code, r]))

  for (const s of STAFF_SPEC) {
    const user = await prisma.user.findUnique({ where: { email: s.email } })
    const role = roleByCode.get(s.roleCode)
    if (user) {
      await prisma.user.update({ where: { id: user.id }, data: { name: s.name, isActive: true } })
      await prisma.membership.updateMany({
        where: { userId: user.id, companyId: company.id },
        data: {
          position: s.roleLabel,
          isActive: true,
          ...(role ? { roleId: role.id } : {}),
        },
      })
    }
  }

  const rosterPayload = STAFF_SPEC.map((s) => ({
    id: s.id,
    name: s.name,
    role: s.roleLabel,
    note: s.note,
  }))

  await prisma.systemSetting.upsert({
    where: { companyId_key: { companyId: company.id, key: 'staff-roster' } },
    update: { valueJson: JSON.stringify(rosterPayload) },
    create: {
      companyId: company.id,
      key: 'staff-roster',
      valueJson: JSON.stringify(rosterPayload),
    },
  })

  await prisma.directItem.updateMany({ where: { assignee: 'Thái' }, data: { assignee: 'Anh Thái' } })
  await prisma.repairLog.updateMany({ where: { authorName: 'Thái' }, data: { authorName: 'Anh Thái' } })
  await prisma.warrantyHistory.updateMany({ where: { actorName: 'Thái' }, data: { actorName: 'Anh Thái' } })
  await prisma.auditLog.updateMany({ where: { userName: 'Thái' }, data: { userName: 'Anh Thái' } })
  await prisma.approvalHistory.updateMany({ where: { actorName: 'Thái' }, data: { actorName: 'Anh Thái' } })

  console.log('Đã đồng bộ danh sách 11 nhân sự cho công ty:', company.name)
  console.table(STAFF_SPEC.map((s) => ({ name: s.name, role: s.roleLabel, roleCode: s.roleCode, email: s.email })))
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
