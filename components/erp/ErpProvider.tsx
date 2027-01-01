'use client'

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { CheckCircle2, AlertTriangle, XCircle, Info, X } from 'lucide-react'

export interface SessionInfo {
  user: {
    id: string
    email: string
    name: string
    isSuperAdmin: boolean
    roleCode: string
    roleName: string
  }
  company: {
    id: string
    companyCode: string
    name: string
  }
  activeBranchId: string | null
  canAccessAllBranches: boolean
  permissions: string[]
  companies: Array<{
    id: string
    companyCode: string
    name: string
    roleCode: string
    roleName: string
    branchId: string | null
  }>
  branches: Array<{ id: string; code: string; name: string; isMain: boolean }>
  warehouses: Array<{ id: string; code: string; name: string; branchId: string; isDefault: boolean }>
  badges: {
    unreadNotifications: number
    pendingB2B: number
  }
}

interface ToastItem {
  id: number
  type: 'success' | 'error' | 'warning' | 'info'
  message: string
}

interface ErpContextValue {
  session: SessionInfo | null
  loading: boolean
  dark: boolean
  toggleDark: () => void
  refreshSession: () => Promise<void>
  switchContext: (payload: { companyId?: string; branchId?: string | null }) => Promise<void>
  logout: () => Promise<void>
  hasPerm: (code: string | string[]) => boolean
  toast: (message: string, type?: ToastItem['type']) => void
  commandOpen: boolean
  setCommandOpen: (v: boolean) => void
}

const ErpContext = createContext<ErpContextValue | null>(null)

const PUBLIC_PATHS = ['/login', '/warranty-lookup']

export function ErpProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<SessionInfo | null>(null)
  const [loading, setLoading] = useState(true)
  const [dark, setDark] = useState(false)
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const [commandOpen, setCommandOpen] = useState(false)
  const pathname = usePathname()
  const router = useRouter()

  const toast = useCallback((message: string, type: ToastItem['type'] = 'info') => {
    const id = Date.now() + Math.random()
    setToasts((prev) => [...prev.slice(-4), { id, type, message }])
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id))
    }, 4200)
  }, [])

  const toggleDark = useCallback(() => {
    setDark((prev) => {
      const next = !prev
      document.documentElement.classList.toggle('dark', next)
      try {
        window.localStorage.setItem('qlch_theme', next ? 'dark' : 'light')
      } catch {
        // ignore storage restrictions
      }
      return next
    })
  }, [])

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem('qlch_theme')
      if (saved === 'dark') {
        setDark(true)
        document.documentElement.classList.add('dark')
      }
    } catch {
      // ignore
    }
  }, [])

  // Ctrl+K global shortcut for Command Palette
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setCommandOpen((o) => !o)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const refreshSession = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/me', { cache: 'no-store' })
      if (res.ok) {
        const json = await res.json()
        setSession(json.data)
      } else {
        setSession(null)
      }
    } catch {
      setSession(null)
    } finally {
      setLoading(false)
    }
  }, [router])

  useEffect(() => {
    refreshSession()
  }, [refreshSession])

  useEffect(() => {
    if (!loading && !session && !PUBLIC_PATHS.includes(pathname)) router.replace('/login')
  }, [loading, session, pathname, router])

  const switchContext = useCallback(
    async (payload: { companyId?: string; branchId?: string | null }) => {
      const res = await fetch('/api/auth/switch-context', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const json = await res.json()
      if (!res.ok) {
        toast(json.error || 'Không thể chuyển đổi ngữ cảnh.', 'error')
        return
      }
      await refreshSession()
      router.refresh()
      toast('Đã chuyển đổi ngữ cảnh làm việc.', 'success')
    },
    [refreshSession, router, toast]
  )

  const logout = useCallback(async () => {
    await fetch('/api/auth/logout', { method: 'POST' })
    setSession(null)
    router.replace('/login')
  }, [router])

  const hasPerm = useCallback(
    (code: string | string[]) => {
      if (!session) return false
      const set = new Set(session.permissions)
      if (Array.isArray(code)) return code.some((c) => set.has(c))
      return set.has(code)
    },
    [session]
  )

  return (
    <ErpContext.Provider
      value={{
        session,
        loading,
        dark,
        toggleDark,
        refreshSession,
        switchContext,
        logout,
        hasPerm,
        toast,
        commandOpen,
        setCommandOpen,
      }}
    >
      {children}
      {/* Toast stack */}
      <div className="fixed bottom-4 right-4 z-[9999] flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0">
        {toasts.map((t) => {
          const Icon =
            t.type === 'success'
              ? CheckCircle2
              : t.type === 'error'
                ? XCircle
                : t.type === 'warning'
                  ? AlertTriangle
                  : Info
          const colorCls =
            t.type === 'success'
              ? 'border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
              : t.type === 'error'
                ? 'border-red-500/40 text-red-700 dark:text-red-300'
                : t.type === 'warning'
                  ? 'border-amber-500/40 text-amber-700 dark:text-amber-300'
                  : 'border-blue-500/40 text-blue-700 dark:text-blue-300'
          return (
            <div
              key={t.id}
              role="status"
              className={`pointer-events-auto erp-card flex items-start gap-2.5 p-3 shadow-lg text-sm border ${colorCls}`}
            >
              <Icon className="w-4 h-4 mt-0.5 shrink-0" />
              <span className="flex-1 text-[var(--erp-ink)]">{t.message}</span>
              <button
                type="button"
                aria-label="Đóng thông báo"
                onClick={() => setToasts((p) => p.filter((x) => x.id !== t.id))}
                className="text-[var(--erp-muted)] hover:text-[var(--erp-ink)]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )
        })}
      </div>
    </ErpContext.Provider>
  )
}

export function useErp() {
  const ctx = useContext(ErpContext)
  if (!ctx) throw new Error('useErp must be used within ErpProvider')
  return ctx
}
