import crypto from 'crypto'
import { cookies } from 'next/headers'
import { prisma } from './db'
import { type PermissionCode, hasPermission } from './permissions'

export const SESSION_COOKIE_NAME = process.env.SESSION_COOKIE_NAME || 'qlch_session'
const SESSION_TTL_DAYS = Number(process.env.SESSION_TTL_DAYS || '7')

// ============================================================
// PASSWORD HASHING (Node crypto scrypt — zero native deps)
// ============================================================

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex')
  const derived = crypto.scryptSync(password, salt, 64).toString('hex')
  return `scrypt:${salt}:${derived}`
}

export function verifyPassword(password: string, storedHash: string): boolean {
  if (!storedHash || !storedHash.startsWith('scrypt:')) return false
  const parts = storedHash.split(':')
  if (parts.length !== 3) return false
  const [, salt, hashHex] = parts
  const derived = crypto.scryptSync(password, salt, 64)
  const expected = Buffer.from(hashHex, 'hex')
  if (derived.length !== expected.length) return false
  return crypto.timingSafeEqual(derived, expected)
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex')
}

// ============================================================
// SESSION CONTEXT
// ============================================================

export interface AuthContext {
  sessionId: string
  userId: string
  email: string
  userName: string
  isSuperAdmin: boolean
  organizationId: string
  companyId: string
  companyCode: string
  companyName: string
  branchId: string | null // null = all branches in company (when permitted)
  membershipBranchId: string | null // fixed branch scope if restricted
  roleCode: string
  roleName: string
  permissions: Set<string>
  canAccessAllBranches: boolean
  companies: Array<{
    id: string
    companyCode: string
    name: string
    roleCode: string
    roleName: string
    branchId: string | null
  }>
}

export async function createSession(
  userId: string,
  companyId: string | null,
  branchId: string | null,
  ipAddress?: string | null,
  userAgent?: string | null
): Promise<{ token: string; expiresAt: Date }> {
  const rawToken = crypto.randomBytes(32).toString('base64url')
  const tokenHash = hashToken(rawToken)
  const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000)

  await prisma.session.create({
    data: {
      tokenHash,
      userId,
      activeCompanyId: companyId,
      activeBranchId: branchId,
      ipAddress: ipAddress ?? null,
      userAgent: userAgent?.slice(0, 255) ?? null,
      expiresAt,
    },
  })

  return { token: rawToken, expiresAt }
}

export async function setSessionCookie(token: string, expiresAt: Date): Promise<void> {
  const store = await cookies()
  store.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.VERCEL === '1' || (process.env.NODE_ENV === 'production' && process.env.FORCE_INSECURE_COOKIE !== 'true'),
    path: '/',
    expires: expiresAt,
  })
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies()
  const rawToken = store.get(SESSION_COOKIE_NAME)?.value
  if (rawToken) {
    await prisma.session.deleteMany({ where: { tokenHash: hashToken(rawToken) } }).catch(() => {})
  }
  store.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    secure: process.env.VERCEL === '1' || (process.env.NODE_ENV === 'production' && process.env.FORCE_INSECURE_COOKIE !== 'true'),
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  })
}

export async function getAuthContext(explicitToken?: string): Promise<AuthContext | null> {
  let rawToken = explicitToken
  if (!rawToken) {
    const store = await cookies()
    rawToken = store.get(SESSION_COOKIE_NAME)?.value
  }
  if (!rawToken) return null

  const tokenHash = hashToken(rawToken)
  const session = await prisma.session.findUnique({
    where: { tokenHash },
    include: {
      user: {
        include: {
          memberships: {
            where: { isActive: true },
            include: {
              company: true,
              role: {
                include: {
                  permissions: {
                    include: { permission: true },
                  },
                },
              },
            },
          },
        },
      },
    },
  })

  if (!session || !session.user.isActive || session.expiresAt < new Date()) {
    return null
  }

  const memberships = session.user.memberships.filter((m) => m.company.isActive)
  if (memberships.length === 0) return null

  const activeMembership =
    memberships.find((m) => m.companyId === session.activeCompanyId) ?? memberships[0]

  const perms = new Set<string>(
    activeMembership.role.permissions.map((rp) => rp.permission.code)
  )
  const canAccessAllBranches =
    activeMembership.branchId === null || perms.has('admin:branches_all')

  let resolvedBranchId: string | null = session.activeBranchId ?? activeMembership.branchId ?? null
  if (!canAccessAllBranches && activeMembership.branchId) {
    // Hard enforce branch scope on server regardless of session or query params
    resolvedBranchId = activeMembership.branchId
  }

  return {
    sessionId: session.id,
    userId: session.user.id,
    email: session.user.email,
    userName: session.user.name,
    isSuperAdmin: session.user.isSuperAdmin,
    organizationId: activeMembership.organizationId,
    companyId: activeMembership.companyId,
    companyCode: activeMembership.company.companyCode,
    companyName: activeMembership.company.name,
    branchId: resolvedBranchId,
    membershipBranchId: activeMembership.branchId,
    roleCode: activeMembership.role.code,
    roleName: activeMembership.role.name,
    permissions: perms,
    canAccessAllBranches,
    companies: memberships.map((m) => ({
      id: m.company.id,
      companyCode: m.company.companyCode,
      name: m.company.name,
      roleCode: m.role.code,
      roleName: m.role.name,
      branchId: m.branchId,
    })),
  }
}

export class AuthError extends Error {
  status: number
  constructor(message: string, status = 401) {
    super(message)
    this.status = status
  }
}

export async function requireAuth(required?: PermissionCode | PermissionCode[]): Promise<AuthContext> {
  const ctx = await getAuthContext()
  if (!ctx) {
    throw new AuthError('Chưa đăng nhập hoặc phiên làm việc đã hết hạn.', 401)
  }
  if (required && !hasPermission(ctx.permissions, required)) {
    throw new AuthError('Bạn không có quyền thực hiện thao tác này.', 403)
  }
  return ctx
}

/**
 * Resolves the effective branch filter for queries.
 * Prevents users restricted to Branch A from reading Branch B via query parameters.
 */
export function resolveBranchScope(ctx: AuthContext, requestedBranchId?: string | null): string | undefined {
  if (!ctx.canAccessAllBranches && ctx.membershipBranchId) {
    return ctx.membershipBranchId
  }
  if (requestedBranchId && requestedBranchId !== 'ALL') {
    return requestedBranchId
  }
  if (ctx.branchId && ctx.branchId !== 'ALL') {
    return ctx.branchId
  }
  return undefined
}
