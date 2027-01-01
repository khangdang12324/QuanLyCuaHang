'use client'

import React, { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'
import {
  LayoutDashboard,
  BarChart3,
  ShoppingCart,
  ReceiptText,
  Users,
  Package,
  Warehouse,
  Barcode,
  Truck,
  ArrowLeftRight,
  Wrench,
  ShieldCheck,
  Cpu,
  Building2,
  Inbox,
  Clock,
  Wallet,
  CreditCard,
  TrendingUp,
  UserCog,
  Shield,
  History,
  Settings,
  Search,
  Bell,
  Sun,
  Moon,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  X,
  Store,
  Layers,
  Check,
  ChevronDown,
  ExternalLink,
} from 'lucide-react'
import { useErp } from './ErpProvider'
import { CommandPalette } from './CommandPalette'
import { LoadingState, formatDateTimeShort } from './ui'

interface NavItem {
  label: string
  href: string
  matchPath?: string
  icon: React.ComponentType<{ className?: string }>
  perm?: string | string[]
  badgeKey?: 'pendingB2B'
}

interface NavGroup {
  label: string
  items: NavItem[]
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Tổng quan',
    items: [
      { label: 'Hàng DIRECT', href: '/direct', icon: Truck, perm: ['purchase:view', 'repair:view', 'sales:view'] },
      { label: 'Tổng quan', href: '/', icon: LayoutDashboard, perm: 'dashboard:view' },
      { label: 'Báo cáo', href: '/reports', icon: BarChart3, perm: 'reports:view' },
    ],
  },
  {
    label: 'Kinh doanh',
    items: [
      { label: 'Bán hàng tại quầy', href: '/pos', icon: ShoppingCart, perm: 'sales:create' },
      { label: 'Đơn bán hàng', href: '/sales', icon: ReceiptText, perm: 'sales:view' },
      { label: 'Khách hàng', href: '/crm', icon: Users, perm: 'crm:view' },
    ],
  },
  {
    label: 'Kho hàng',
    items: [
      { label: 'Sản phẩm', href: '/products', icon: Package, perm: 'products:view' },
      { label: 'Tồn kho', href: '/inventory', icon: Warehouse, perm: 'inventory:view' },
      { label: 'Số sê-ri', href: '/serials', icon: Barcode, perm: 'products:view' },
      { label: 'Nhập hàng', href: '/purchases', icon: Truck, perm: 'purchase:view' },
      { label: 'Chuyển kho', href: '/inventory?tab=transfers', matchPath: '/inventory?tab=transfers', icon: ArrowLeftRight, perm: 'inventory:view' },
    ],
  },
  {
    label: 'Kỹ thuật',
    items: [
      { label: 'Sửa chữa', href: '/repairs', icon: Wrench, perm: 'repair:view' },
      { label: 'Bảo hành', href: '/warranty', icon: ShieldCheck, perm: 'warranty:manage' },
      { label: 'Lắp ráp máy tính', href: '/pc-builder', icon: Cpu, perm: 'pcbuild:manage' },
    ],
  },
  {
    label: 'Doanh nghiệp',
    items: [
      { label: 'Nhân sự', href: '/staff', icon: Users },
      { label: 'Danh bạ doanh nghiệp', href: '/directory', icon: Building2 },
      { label: 'Giao dịch đối tác', href: '/b2b', icon: Inbox, perm: 'b2b:view', badgeKey: 'pendingB2B' },
      { label: 'Đơn chờ duyệt', href: '/b2b?box=pending', matchPath: '/b2b?box=pending', icon: Clock, perm: 'b2b:approve' },
    ],
  },
  {
    label: 'Tài chính',
    items: [
      { label: 'Sổ quỹ', href: '/finance?tab=cashbook', matchPath: '/finance?tab=cashbook', icon: Wallet, perm: ['finance:view', 'debt:view'] },
      { label: 'Thu chi', href: '/finance?tab=expenses', matchPath: '/finance?tab=expenses', icon: CreditCard, perm: ['finance:view', 'debt:view'] },
      { label: 'Công nợ', href: '/finance?tab=debts', matchPath: '/finance?tab=debts', icon: ReceiptText, perm: ['finance:view', 'debt:view'] },
      { label: 'Lợi nhuận', href: '/reports?type=profit', matchPath: '/reports?type=profit', icon: TrendingUp, perm: 'profit:view' },
    ],
  },
  {
    label: 'Hệ thống',
    items: [
      { label: 'Nhân viên', href: '/admin', icon: UserCog, perm: 'admin:users' },
      { label: 'Phân quyền', href: '/admin?tab=roles', matchPath: '/admin?tab=roles', icon: Shield, perm: 'admin:users' },
      { label: 'Nhật ký hoạt động', href: '/audit', icon: History, perm: 'admin:audit' },
      { label: 'Cài đặt', href: '/settings', icon: Settings, perm: 'admin:settings' },
    ],
  },
]

function ShellInner({ children }: { children: React.ReactNode }) {
  const { session, loading, dark, toggleDark, switchContext, logout, hasPerm, setCommandOpen, refreshSession } = useErp()
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const [accountOpen, setAccountOpen] = useState(false)
  const [notifs, setNotifs] = useState<Array<{ id: string; title: string; body: string; isRead: boolean; createdAt: string; link: string | null }>>([])
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const notifRef = useRef<HTMLDivElement>(null)
  const accRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setMobileOpen(false)
    setNotifOpen(false)
    setAccountOpen(false)
  }, [pathname, searchParams])

  // Close popovers on outside click
  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setNotifOpen(false)
      if (accRef.current && !accRef.current.contains(e.target as Node)) setAccountOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [])

  const loadNotifications = async () => {
    const res = await fetch('/api/notifications')
    if (res.ok) {
      const json = await res.json()
      setNotifs(json.data.items ?? [])
    }
  }

  const toggleNotifs = async () => {
    const next = !notifOpen
    setNotifOpen(next)
    setAccountOpen(false)
    if (next) await loadNotifications()
  }

  const markAllRead = async () => {
    await fetch('/api/notifications', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ markAll: true }),
    })
    setNotifs((p) => p.map((n) => ({ ...n, isRead: true })))
    await refreshSession()
  }

  if (loading || !session) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--erp-bg)]">
        <div className="w-72">
          <LoadingState label="Đang xác thực phiên làm việc…" rows={3} />
        </div>
      </div>
    )
  }

  const activeGroups = NAV_GROUPS.map((g) => ({
    ...g,
    items: g.items.filter((it) => !it.perm || hasPerm(it.perm)),
  })).filter((g) => g.items.length > 0)

  const currentQuery = searchParams?.toString() ? `?${searchParams.toString()}` : ''
  const fullPath = `${pathname}${currentQuery}`

  const isItemActive = (item: NavItem) => {
    if (item.matchPath) return fullPath === item.matchPath
    if (item.href === '/') return pathname === '/'
    if (pathname === item.href) {
      // Avoid double-highlighting base route when a specific tab query matches another sibling
      const hasSiblingQueryMatch = NAV_GROUPS.flatMap((g) => g.items).some(
        (other) => other.matchPath && other.matchPath === fullPath && other.href !== item.href
      )
      return !hasSiblingQueryMatch
    }
    return false
  }

  const currentMeta = NAV_GROUPS.flatMap((g) => g.items.map((it) => ({ group: g.label, item: it }))).find(
    (x) => isItemActive(x.item)
  ) ?? NAV_GROUPS.flatMap((g) => g.items.map((it) => ({ group: g.label, item: it }))).find(
    (x) => x.item.href !== '/' && pathname.startsWith(x.item.href.split('?')[0])
  )

  const initials = session.user.name
    .split(' ')
    .filter(Boolean)
    .slice(-2)
    .map((w) => w[0])
    .join('')
    .toUpperCase()

  const renderNav = (isMobile = false) => (
    <div className="flex flex-col h-full bg-[var(--erp-sidebar-bg)] text-[var(--erp-sidebar-ink)]">
      {/* Brand header */}
      <div className="h-13 flex items-center justify-between px-3 border-b border-[var(--erp-sidebar-border)] shrink-0">
        <Link href="/" className="flex items-center gap-2.5 min-w-0 group">
          <div className="w-7 h-7 rounded-md bg-blue-600 flex items-center justify-center shrink-0 shadow-xs">
            <Layers className="w-3.5 h-3.5 text-white" />
          </div>
          {(!collapsed || isMobile) && (
            <div className="truncate leading-tight">
              <div className="text-[13px] font-semibold tracking-tight text-[var(--erp-ink)]">
                QuanLyCuaHang
              </div>
              <div className="text-[10px] text-[var(--erp-muted)] font-medium">
                Quản lý cửa hàng
              </div>
            </div>
          )}
        </Link>
        {isMobile && (
          <button
            type="button"
            aria-label="Đóng menu"
            onClick={() => setMobileOpen(false)}
            className="erp-btn erp-btn-ghost p-1"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Navigation groups */}
      <nav aria-label="Điều hướng chính" className="flex-1 overflow-y-auto px-2 py-2.5 space-y-3.5">
        {activeGroups.map((group) => (
          <div key={group.label}>
            {(!collapsed || isMobile) && (
              <div className="px-2.5 mb-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--erp-sidebar-label)]">
                {group.label}
              </div>
            )}
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon
                const active = isItemActive(item)
                const badge = item.badgeKey ? session.badges[item.badgeKey] : 0
                return (
                  <Link
                    key={item.href + item.label}
                    href={item.href}
                    title={collapsed && !isMobile ? item.label : undefined}
                    className={`relative flex items-center gap-2.5 px-2.5 py-[6px] rounded-md text-[12.5px] transition-colors ${
                      active
                        ? 'bg-[var(--erp-sidebar-active-bg)] text-[var(--erp-sidebar-active-ink)] font-medium'
                        : 'text-[var(--erp-sidebar-ink)] hover:bg-[var(--erp-sidebar-hover)] hover:text-[var(--erp-sidebar-ink-active)]'
                    }`}
                  >
                    {active && (
                      <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r bg-blue-600" />
                    )}
                    <Icon className={`w-[15px] h-[15px] shrink-0 ${active ? 'text-blue-600 dark:text-blue-400' : 'opacity-75'}`} />
                    {(!collapsed || isMobile) && (
                      <span className="truncate flex-1">{item.label}</span>
                    )}
                    {(!collapsed || isMobile) && badge > 0 && (
                      <span className="text-[10px] font-semibold px-1.5 py-[1px] rounded-full bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300 tabular-nums">
                        {badge}
                      </span>
                    )}
                  </Link>
                )
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Footer */}
      {(!collapsed || isMobile) && (
        <div className="p-2 border-t border-[var(--erp-sidebar-border)] shrink-0">
          <Link
            href="/warranty-lookup"
            className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md text-[11.5px] text-[var(--erp-muted)] hover:text-[var(--erp-ink)] hover:bg-[var(--erp-sidebar-hover)] transition-colors"
          >
            <span className="flex items-center gap-2 truncate">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              Tra cứu BH công khai
            </span>
            <ExternalLink className="w-3 h-3 shrink-0 opacity-60" />
          </Link>
        </div>
      )}
    </div>
  )

  return (
    <div className="min-h-screen flex bg-[var(--erp-bg)] text-[var(--erp-ink)] overflow-x-clip">
      {/* Desktop Sidebar */}
      <aside
        className={`no-print hidden lg:flex flex-col shrink-0 border-r border-[var(--erp-sidebar-border)] transition-[width] duration-150 sticky top-0 h-screen ${
          collapsed ? 'w-[54px]' : 'w-[228px]'
        }`}
      >
        {renderNav(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-950/45 backdrop-blur-[1px]" onClick={() => setMobileOpen(false)} />
          <aside className="relative w-[248px] max-w-[82vw] h-full border-r border-[var(--erp-sidebar-border)] z-10 shadow-xl">
            {renderNav(true)}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="no-print sticky top-0 z-30 h-13 bg-[var(--erp-surface)]/95 backdrop-blur-sm border-b border-[var(--erp-border)] px-3 sm:px-4 flex items-center gap-2">
          <button
            type="button"
            aria-label="Mở menu"
            onClick={() => setMobileOpen(true)}
            className="lg:hidden erp-btn erp-btn-ghost p-1.5"
          >
            <Menu className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="Thu gọn thanh bên"
            onClick={() => setCollapsed((c) => !c)}
            className="hidden lg:inline-flex erp-btn erp-btn-ghost p-1.5"
          >
            {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>

          {/* Breadcrumb */}
          <div className="hidden md:flex items-center gap-1.5 text-xs text-[var(--erp-muted)] min-w-0 shrink">
            {currentMeta && (
              <>
                <span className="truncate hidden xl:inline">{currentMeta.group}</span>
                <span className="hidden xl:inline text-[var(--erp-border-strong)]">/</span>
              </>
            )}
            <span className="font-medium text-[var(--erp-ink)] truncate">
              {currentMeta?.item.label ?? 'ERP'}
            </span>
          </div>

          <div className="flex-1 min-w-[8px]" />

          {/* Command Palette Trigger */}
          <button
            type="button"
            onClick={() => setCommandOpen(true)}
            className="flex items-center gap-2 px-2.5 py-1.5 rounded-md border border-[var(--erp-border)] bg-[var(--erp-surface-subtle)] text-xs text-[var(--erp-muted)] hover:border-[var(--erp-border-strong)] hover:text-[var(--erp-ink)] transition-colors w-auto sm:w-52 md:w-60"
          >
            <Search className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline truncate">Tìm kiếm…</span>
            <span className="hidden sm:inline-flex items-center gap-0.5 ml-auto">
              <kbd className="erp-kbd">Ctrl</kbd>
              <kbd className="erp-kbd">K</kbd>
            </span>
          </button>

          {/* Company Switcher */}
          {session.companies.length > 1 && (
            <div className="hidden xl:flex items-center gap-1.5 pl-1">
              <Building2 className="w-3.5 h-3.5 text-[var(--erp-muted)] shrink-0" />
              <select
                aria-label="Chuyển đổi công ty"
                value={session.company.id}
                onChange={(e) => switchContext({ companyId: e.target.value })}
                className="erp-input py-1 text-xs max-w-[155px]"
              >
                {session.companies.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
          )}

          {/* Branch Switcher */}
          <div className="hidden sm:flex items-center gap-1.5">
            <Store className="w-3.5 h-3.5 text-[var(--erp-muted)] shrink-0" />
            <select
              aria-label="Chuyển đổi chi nhánh"
              disabled={!session.canAccessAllBranches}
              value={session.activeBranchId ?? 'ALL'}
              onChange={(e) => switchContext({ branchId: e.target.value === 'ALL' ? null : e.target.value })}
              className="erp-input py-1 text-xs max-w-[155px]"
            >
              {session.canAccessAllBranches && <option value="ALL">Tất cả chi nhánh</option>}
              {session.branches.map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
          </div>

          {/* Notifications Popover */}
          <div className="relative" ref={notifRef}>
            <button
              type="button"
              aria-label="Trung tâm thông báo"
              onClick={toggleNotifs}
              className="erp-btn erp-btn-ghost p-1.5 relative"
            >
              <Bell className="w-4 h-4" />
              {session.badges.unreadNotifications > 0 && (
                <span className="absolute top-0.5 right-0.5 min-w-[14px] h-3.5 px-1 rounded-full bg-red-600 text-white text-[9px] font-semibold flex items-center justify-center tabular-nums">
                  {session.badges.unreadNotifications}
                </span>
              )}
            </button>
            {notifOpen && (
              <div className="absolute right-0 mt-2 w-80 sm:w-96 erp-card shadow-lg z-50 overflow-hidden">
                <div className="flex items-center justify-between px-3 py-2 border-b border-[var(--erp-border)] bg-[var(--erp-surface-subtle)]">
                  <span className="text-xs font-semibold">Thông báo</span>
                  <button type="button" onClick={markAllRead} className="text-[11px] text-blue-600 hover:underline flex items-center gap-1">
                    <Check className="w-3 h-3" /> Đọc tất cả
                  </button>
                </div>
                <div className="max-h-80 overflow-y-auto divide-y divide-[var(--erp-border)]">
                  {notifs.length === 0 ? (
                    <div className="p-6 text-center text-xs text-[var(--erp-muted)]">Không có thông báo mới.</div>
                  ) : (
                    notifs.map((n) => (
                      <Link
                        key={n.id}
                        href={n.link || '/'}
                        onClick={() => setNotifOpen(false)}
                        className={`block px-3 py-2.5 hover:bg-[var(--erp-surface-hover)] transition-colors ${
                          n.isRead ? 'opacity-65' : 'bg-[var(--erp-primary-soft)]/50'
                        }`}
                      >
                        <div className="text-xs font-medium text-[var(--erp-ink)]">{n.title}</div>
                        <div className="text-[11px] text-[var(--erp-muted)] mt-0.5">{n.body}</div>
                        <div className="text-[10px] text-[var(--erp-muted)] mt-1 tabular-nums">{formatDateTimeShort(n.createdAt)}</div>
                      </Link>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Theme Toggle */}
          <button
            type="button"
            aria-label="Đổi chế độ sáng tối"
            onClick={toggleDark}
            className="erp-btn erp-btn-ghost p-1.5"
          >
            {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          {/* Account Menu */}
          <div className="relative pl-1.5 border-l border-[var(--erp-border)]" ref={accRef}>
            <button
              type="button"
              onClick={() => { setAccountOpen((v) => !v); setNotifOpen(false) }}
              className="flex items-center gap-2 px-1.5 py-1 rounded-md hover:bg-[var(--erp-surface-hover)] transition-colors"
              aria-expanded={accountOpen}
            >
              <div className="w-7 h-7 rounded-full bg-blue-600/10 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300 border border-blue-200/70 dark:border-blue-800/70 flex items-center justify-center text-[11px] font-semibold shrink-0">
                {initials}
              </div>
              <div className="hidden md:block text-left leading-tight">
                <div className="text-xs font-medium max-w-[115px] truncate">{session.user.name}</div>
                <div className="text-[10px] text-[var(--erp-muted)] truncate">{session.user.roleName}</div>
              </div>
              <ChevronDown className="w-3 h-3 text-[var(--erp-muted)] hidden md:block" />
            </button>

            {accountOpen && (
              <div className="absolute right-0 mt-2 w-60 erp-card shadow-lg z-50 overflow-hidden py-1 text-xs">
                <div className="px-3 py-2 border-b border-[var(--erp-border)]">
                  <div className="font-semibold text-[var(--erp-ink)] truncate">{session.user.name}</div>
                  <div className="text-[11px] text-[var(--erp-muted)] truncate">{session.user.email}</div>
                  <div className="text-[10px] text-blue-600 dark:text-blue-400 font-medium mt-0.5">
                    {session.user.roleName} · {session.company.name}
                  </div>
                </div>
                {session.companies.length > 1 && (
                  <div className="px-2 py-1.5 border-b border-[var(--erp-border)]">
                    <div className="px-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--erp-muted)] mb-1">
                      Chuyển doanh nghiệp
                    </div>
                    {session.companies.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => switchContext({ companyId: c.id })}
                        className={`w-full text-left px-2 py-1.5 rounded flex items-center justify-between hover:bg-[var(--erp-surface-hover)] ${
                          c.id === session.company.id ? 'text-blue-600 font-medium' : ''
                        }`}
                      >
                        <span className="truncate">{c.name}</span>
                        {c.id === session.company.id && <Check className="w-3 h-3 shrink-0" />}
                      </button>
                    ))}
                  </div>
                )}
                <Link href="/settings" className="flex items-center gap-2 px-3 py-2 hover:bg-[var(--erp-surface-hover)]">
                  <Settings className="w-3.5 h-3.5 text-[var(--erp-muted)]" /> Cài đặt doanh nghiệp
                </Link>
                <Link href="/login" className="flex items-center gap-2 px-3 py-2 hover:bg-[var(--erp-surface-hover)]">
                  <LogOut className="w-3.5 h-3.5" /> Đổi tài khoản
                </Link>
                <button
                  type="button"
                  onClick={logout}
                  className="w-full flex items-center gap-2 px-3 py-2 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
                >
                  <LogOut className="w-3.5 h-3.5" /> Đăng xuất
                </button>
              </div>
            )}
          </div>
        </header>

        <main className="flex-1 p-3.5 sm:p-5 max-w-[1600px] w-full mx-auto min-w-0">
          {children}
        </main>
      </div>

      <CommandPalette />
    </div>
  )
}

export function ErpShell({ children }: { children: React.ReactNode }) {
  return (
    <React.Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[var(--erp-bg)]">
          <div className="w-72">
            <LoadingState label="Đang tải giao diện…" rows={3} />
          </div>
        </div>
      }
    >
      <ShellInner>{children}</ShellInner>
    </React.Suspense>
  )
}
