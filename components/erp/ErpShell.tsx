'use client'

import React, { useState, useEffect } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  LayoutDashboard,
  ShoppingCart,
  ReceiptText,
  Truck,
  Inbox,
  Building2,
  Package,
  Warehouse,
  Barcode,
  Wrench,
  ShieldCheck,
  Cpu,
  Users,
  Wallet,
  BarChart3,
  UserCog,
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
} from 'lucide-react'
import { useErp } from './ErpProvider'
import { CommandPalette } from './CommandPalette'
import { LoadingState, formatDateTimeShort } from './ui'

interface NavItem {
  label: string
  href: string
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
      { label: 'Dashboard', href: '/', icon: LayoutDashboard, perm: 'dashboard:view' },
    ],
  },
  {
    label: 'Bán hàng',
    items: [
      { label: 'Bán hàng POS', href: '/pos', icon: ShoppingCart, perm: 'sales:create' },
      { label: 'Đơn bán & Hóa đơn', href: '/sales', icon: ReceiptText, perm: 'sales:view' },
    ],
  },
  {
    label: 'Mua hàng',
    items: [
      { label: 'Đơn đặt hàng', href: '/purchases', icon: Truck, perm: 'purchase:view' },
    ],
  },
  {
    label: 'Giao dịch doanh nghiệp',
    items: [
      { label: 'Hộp đơn B2B', href: '/b2b', icon: Inbox, perm: 'b2b:view', badgeKey: 'pendingB2B' },
      { label: 'Danh bạ đối tác', href: '/directory', icon: Building2 },
    ],
  },
  {
    label: 'Hàng hóa & kho',
    items: [
      { label: 'Sản phẩm', href: '/products', icon: Package, perm: 'products:view' },
      { label: 'Tồn kho & Chuyển kho', href: '/inventory', icon: Warehouse, perm: 'inventory:view' },
      { label: 'Quản lý Serial', href: '/serials', icon: Barcode, perm: 'products:view' },
    ],
  },
  {
    label: 'Dịch vụ kỹ thuật',
    items: [
      { label: 'Phiếu sửa chữa', href: '/repairs', icon: Wrench, perm: 'repair:view' },
      { label: 'Bảo hành', href: '/warranty', icon: ShieldCheck, perm: 'warranty:manage' },
      { label: 'Build PC thông minh', href: '/pc-builder', icon: Cpu, perm: 'pcbuild:manage' },
    ],
  },
  {
    label: 'Đối tượng',
    items: [
      { label: 'Khách hàng & NCC', href: '/crm', icon: Users, perm: 'crm:view' },
    ],
  },
  {
    label: 'Tài chính',
    items: [
      { label: 'Sổ quỹ & Công nợ', href: '/finance', icon: Wallet, perm: ['finance:view', 'debt:view'] },
    ],
  },
  {
    label: 'Báo cáo',
    items: [
      { label: 'Báo cáo & Xuất Excel', href: '/reports', icon: BarChart3, perm: 'reports:view' },
    ],
  },
  {
    label: 'Quản trị',
    items: [
      { label: 'Nhân viên & Quyền', href: '/admin', icon: UserCog, perm: 'admin:users' },
      { label: 'Nhật ký hoạt động', href: '/audit', icon: History, perm: 'admin:audit' },
      { label: 'Cấu hình hệ thống', href: '/settings', icon: Settings, perm: 'admin:settings' },
    ],
  },
]

export function ErpShell({ children }: { children: React.ReactNode }) {
  const { session, loading, dark, toggleDark, switchContext, logout, hasPerm, setCommandOpen, refreshSession } = useErp()
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const [notifs, setNotifs] = useState<Array<{ id: string; title: string; body: string; isRead: boolean; createdAt: string; link: string | null }>>([])
  const pathname = usePathname()

  useEffect(() => {
    setMobileOpen(false)
  }, [pathname])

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
        <LoadingState label="Đang xác thực phiên làm việc…" />
      </div>
    )
  }

  const activeGroups = NAV_GROUPS.map((g) => ({
    ...g,
    items: g.items.filter((it) => !it.perm || hasPerm(it.perm)),
  })).filter((g) => g.items.length > 0)

  const currentTitle =
    NAV_GROUPS.flatMap((g) => g.items).find((it) => (it.href === '/' ? pathname === '/' : pathname.startsWith(it.href)))?.label ?? 'ERP'

  const renderNav = (isMobile = false) => (
    <div className="flex flex-col h-full">
      <div className="h-14 flex items-center justify-between px-3 border-b border-[var(--erp-sidebar-border)] shrink-0">
        <Link href="/" className="flex items-center gap-2.5 min-w-0 text-white font-semibold tracking-tight">
          <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center shrink-0">
            <Layers className="w-4 h-4 text-white" />
          </div>
          {(!collapsed || isMobile) && (
            <div className="truncate leading-tight">
              <div className="text-sm font-semibold">QuanLyCuaHang</div>
              <div className="text-[10px] text-blue-300 font-normal tracking-wider uppercase">ERP Platform</div>
            </div>
          )}
        </Link>
        {isMobile && (
          <button type="button" onClick={() => setMobileOpen(false)} className="text-slate-400 hover:text-white p-1">
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto px-2 py-3 space-y-4">
        {activeGroups.map((group) => (
          <div key={group.label}>
            {(!collapsed || isMobile) && (
              <div className="px-2.5 mb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                {group.label}
              </div>
            )}
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon
                const active = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href)
                const badge = item.badgeKey ? session.badges[item.badgeKey] : 0
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    title={collapsed && !isMobile ? item.label : undefined}
                    className={`flex items-center gap-2.5 px-2.5 py-2 rounded-md text-[13px] transition-colors ${
                      active
                        ? 'bg-blue-600 text-white font-medium'
                        : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    {(!collapsed || isMobile) && <span className="truncate flex-1">{item.label}</span>}
                    {(!collapsed || isMobile) && badge > 0 && (
                      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-500 text-slate-950">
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

      <div className="p-2 border-t border-[var(--erp-sidebar-border)] shrink-0">
        {!collapsed || isMobile ? (
          <Link
            href="/warranty-lookup"
            className="flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Trang tra cứu BH công khai</span>
          </Link>
        ) : null}
      </div>
    </div>
  )

  return (
    <div className="min-h-screen flex bg-[var(--erp-bg)] text-[var(--erp-ink)]">
      {/* Desktop Sidebar */}
      <aside
        className={`no-print hidden lg:flex flex-col shrink-0 bg-[var(--erp-sidebar-bg)] border-r border-[var(--erp-sidebar-border)] transition-all duration-200 sticky top-0 h-screen ${
          collapsed ? 'w-[60px]' : 'w-[244px]'
        }`}
      >
        {renderNav(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/50" onClick={() => setMobileOpen(false)} />
          <aside className="relative w-64 max-w-[82vw] h-full bg-[var(--erp-sidebar-bg)] z-10">
            {renderNav(true)}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="no-print sticky top-0 z-30 h-14 bg-[var(--erp-surface)] border-b border-[var(--erp-border)] px-3 sm:px-5 flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            aria-label="Mở menu"
            onClick={() => setMobileOpen(true)}
            className="lg:hidden erp-btn erp-btn-ghost p-1.5"
          >
            <Menu className="w-5 h-5" />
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
          <div className="hidden md:flex items-center gap-1.5 text-xs text-[var(--erp-muted)] min-w-0">
            <span className="truncate">{session.company.name}</span>
            <span>/</span>
            <span className="font-medium text-[var(--erp-ink)] truncate">{currentTitle}</span>
          </div>

          {/* Global Search Trigger */}
          <button
            type="button"
            onClick={() => setCommandOpen(true)}
            className="flex-1 max-w-md ml-auto md:ml-2 flex items-center gap-2 px-3 py-1.5 rounded-md border border-[var(--erp-border)] bg-[var(--erp-surface-muted)] text-xs text-[var(--erp-muted)] hover:border-[var(--erp-primary)] transition-colors"
          >
            <Search className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Tìm kiếm toàn hệ thống…</span>
            <kbd className="hidden sm:inline-block ml-auto px-1.5 py-0.5 text-[10px] border border-[var(--erp-border)] rounded bg-[var(--erp-surface)]">
              Ctrl K
            </kbd>
          </button>

          {/* Company Switcher */}
          {session.companies.length > 1 && (
            <div className="hidden xl:flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-[var(--erp-muted)]" />
              <select
                aria-label="Chuyển đổi công ty"
                value={session.company.id}
                onChange={(e) => switchContext({ companyId: e.target.value })}
                className="erp-input py-1 text-xs max-w-[170px]"
              >
                {session.companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Branch Switcher */}
          <div className="hidden sm:flex items-center gap-1.5">
            <Store className="w-3.5 h-3.5 text-[var(--erp-muted)]" />
            <select
              aria-label="Chuyển đổi chi nhánh"
              disabled={!session.canAccessAllBranches}
              value={session.activeBranchId ?? 'ALL'}
              onChange={(e) => switchContext({ branchId: e.target.value === 'ALL' ? null : e.target.value })}
              className="erp-input py-1 text-xs max-w-[170px]"
            >
              {session.canAccessAllBranches && <option value="ALL">Tất cả chi nhánh</option>}
              {session.branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>

          {/* Notifications */}
          <div className="relative">
            <button
              type="button"
              aria-label="Trung tâm thông báo"
              onClick={toggleNotifs}
              className="erp-btn erp-btn-ghost p-1.5 relative"
            >
              <Bell className="w-4 h-4" />
              {session.badges.unreadNotifications > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-red-600 text-white text-[10px] font-semibold flex items-center justify-center">
                  {session.badges.unreadNotifications}
                </span>
              )}
            </button>
            {notifOpen && (
              <div className="absolute right-0 mt-2 w-80 sm:w-96 erp-card shadow-xl z-50 overflow-hidden">
                <div className="flex items-center justify-between px-3 py-2.5 border-b border-[var(--erp-border)]">
                  <span className="text-xs font-semibold">Thông báo</span>
                  <button type="button" onClick={markAllRead} className="text-[11px] text-blue-600 hover:underline flex items-center gap-1">
                    <Check className="w-3 h-3" /> Đánh dấu đã đọc
                  </button>
                </div>
                <div className="max-h-80 overflow-y-auto">
                  {notifs.length === 0 ? (
                    <div className="p-6 text-center text-xs text-[var(--erp-muted)]">Không có thông báo mới.</div>
                  ) : (
                    notifs.map((n) => (
                      <Link
                        key={n.id}
                        href={n.link || '/'}
                        onClick={() => setNotifOpen(false)}
                        className={`block px-3 py-2.5 border-b border-[var(--erp-border)] last:border-none hover:bg-[var(--erp-surface-muted)] ${
                          n.isRead ? 'opacity-70' : 'bg-blue-50/40 dark:bg-blue-950/20'
                        }`}
                      >
                        <div className="text-xs font-medium">{n.title}</div>
                        <div className="text-[11px] text-[var(--erp-muted)] mt-0.5">{n.body}</div>
                        <div className="text-[10px] text-[var(--erp-muted)] mt-1">{formatDateTimeShort(n.createdAt)}</div>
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

          {/* Profile & Logout */}
          <div className="flex items-center gap-2 pl-2 border-l border-[var(--erp-border)]">
            <div className="w-7 h-7 rounded-full bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-200 flex items-center justify-center text-xs font-semibold shrink-0">
              {session.user.name
                .split(' ')
                .slice(-2)
                .map((w) => w[0])
                .join('')
                .toUpperCase()}
            </div>
            <div className="hidden md:block leading-tight">
              <div className="text-xs font-medium max-w-[130px] truncate">{session.user.name}</div>
              <div className="text-[10px] text-[var(--erp-muted)] truncate">{session.user.roleName}</div>
            </div>
            <button
              type="button"
              title="Đăng xuất"
              aria-label="Đăng xuất"
              onClick={logout}
              className="erp-btn erp-btn-ghost p-1.5 text-[var(--erp-muted)] hover:text-red-600"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-5 max-w-[1680px] w-full mx-auto">{children}</main>
      </div>

      <CommandPalette />
    </div>
  )
}
