import { NextRequest } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/db'
import { verifyPassword, createSession, setSessionCookie } from '@/lib/auth'
import { ok, fail, handleApiError, getClientIp } from '@/lib/api'
import { logAudit } from '@/lib/audit'
import { checkRateLimit } from '@/lib/rate-limit'
import {
  CLOUD_DEMO_ROLE_ACCOUNTS,
  CLOUD_DEMO_ID,
  isIsolatedCloudDemoMembership,
  passwordlessDemoAccount,
} from '@/lib/local-demo-login'

const loginSchema = z.object({
  email: z.string().email('Email không hợp lệ'),
  password: z.string().default(''),
  localDemo: z.boolean().default(false),
})

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req)
    if (!checkRateLimit(`login:${ip}`, 20, 60_000)) {
      return fail('Quá nhiều lần đăng nhập. Vui lòng thử lại sau 1 phút.', 429)
    }

    const body = loginSchema.parse(await req.json())
    const email = body.email.trim().toLowerCase()
    const demoAccount = body.localDemo ? passwordlessDemoAccount(req, email) : undefined
    const localDemo = Boolean(demoAccount)

    const user = await prisma.user.findUnique({
      where: { email },
      include: {
        memberships: {
          where: { isActive: true },
          include: {
            company: { include: { organization: true } },
            role: true,
          },
        },
      },
    })

    if (localDemo && process.env.VERCEL === '1') {
      const cloudDemoAccount = CLOUD_DEMO_ROLE_ACCOUNTS.find((account) => account.email === email)
      const isolated = isIsolatedCloudDemoMembership(cloudDemoAccount, user?.id ?? '', user?.memberships ?? [])
      const seed = await prisma.systemSetting.findUnique({
        where: { companyId_key: { companyId: CLOUD_DEMO_ID, key: 'cloud-demo-seed-v1' } },
        select: { valueJson: true },
      })
      let seededWithSyntheticData = false
      try {
        const marker = JSON.parse(seed?.valueJson ?? 'null')
        seededWithSyntheticData = marker?.version === 1 && marker?.synthetic === true
      } catch {
        seededWithSyntheticData = false
      }
      if (!isolated || !user?.isActive || !seededWithSyntheticData) {
        return fail('Dữ liệu DEMO an toàn chưa được khởi tạo. Hãy kiểm tra PostgreSQL và chạy seed DEMO.', 503)
      }
    }

    if (!user || !user.isActive || (!localDemo && !verifyPassword(body.password, user.passwordHash))) {
      await logAudit({
        userName: email,
        action: 'AUTH_LOGIN_FAILED',
        entityType: 'USER',
        reason: 'Sai email hoặc mật khẩu',
        ipAddress: ip,
      })
      return fail('Email hoặc mật khẩu không đúng.', 401)
    }

    const activeMemberships = user.memberships.filter((m) => m.company.isActive)
    if (activeMemberships.length === 0) {
      return fail('Tài khoản chưa được phân quyền vào doanh nghiệp nào.', 403)
    }

    const first = activeMemberships[0]
    const { token, expiresAt } = await createSession(
      user.id,
      first.companyId,
      first.branchId,
      ip,
      req.headers.get('user-agent')
    )
    await setSessionCookie(token, expiresAt)

    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    })

    await logAudit({
      organizationId: first.organizationId,
      companyId: first.companyId,
      branchId: first.branchId,
      userId: user.id,
      userName: user.name,
      action: 'AUTH_LOGIN',
      entityType: 'USER',
      entityId: user.id,
      ipAddress: ip,
    })

    return ok({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        companyId: first.companyId,
        companyName: first.company.name,
        roleCode: first.role.code,
        roleName: first.role.name,
      },
    })
  } catch (err) {
    return handleApiError(err)
  }
}
