'use client'

import React, { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Layers, Lock, Mail, ArrowRight, ShieldCheck, Loader2, Shield, UserCog, User } from 'lucide-react'
import { useErp } from '@/components/erp/ErpProvider'
import { CLOUD_DEMO_ROLE_ACCOUNTS, LOCAL_DEMO_ROLE_ACCOUNTS } from '@/lib/local-demo-login'

interface DemoAcc {
  email: string
  name: string
  roleName: string
  companyName: string
  branchName: string
}

const DEMO_DISPLAY_MAP: Record<string, { label: string; desc: string; order: number; icon: 'admin' | 'manager' | 'staff' }> = {
  'admin@demo.local': { label: 'Admin', desc: 'Toàn quyền quản trị hệ thống', order: 0, icon: 'admin' },
  'manager@demo.local': { label: 'Quản lý', desc: 'Quản lý hoạt động cửa hàng', order: 1, icon: 'manager' },
  'manager.td@demo.local': { label: 'Quản lý', desc: 'Quản lý hoạt động cửa hàng', order: 1, icon: 'manager' },
  'sales1@demo.local': { label: 'Nhân viên', desc: 'Thực hiện công việc hằng ngày', order: 2, icon: 'staff' },
  'tech@demo.local': { label: 'Nhân viên', desc: 'Thực hiện công việc hằng ngày', order: 2, icon: 'staff' },
}

export default function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [passwordless, setPasswordless] = useState(process.env.NODE_ENV === 'production')
  const [demoAccounts, setDemoAccounts] = useState<DemoAcc[]>(
    (process.env.NODE_ENV === 'production' ? CLOUD_DEMO_ROLE_ACCOUNTS : LOCAL_DEMO_ROLE_ACCOUNTS).map((account) => ({
      email: account.email,
      name: account.label,
      roleName: account.label,
      companyName: 'DEMO',
      branchName: 'DEMO',
    }))
  )
  const { refreshSession, toast } = useErp()
  const router = useRouter()

  useEffect(() => {
    fetch('/api/auth/demo-accounts')
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (j?.data?.accounts) { setDemoAccounts(j.data.accounts); setPasswordless(j.data.passwordless === true) }
        else setPasswordless(false)
      })
      .catch(() => {
        if (process.env.NODE_ENV !== 'production') setPasswordless(false)
        else setError('Không thể kết nối dịch vụ DEMO. Hãy thử lại sau.')
      })
  }, [])

  const login = async (accountEmail: string, localDemo = false) => {
    if (busy) return
    setError('')
    setBusy(true)
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: accountEmail, password: localDemo ? undefined : password, localDemo }),
      })
      const json = await res.json()
      if (!res.ok) {
        setError(json.error || 'Đăng nhập thất bại.')
        return
      }
      await refreshSession()
      toast(`Xin chào ${json.data.user.name}`, 'success')
      router.replace('/')
    } catch {
      setError('Không thể kết nối máy chủ.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="min-h-screen flex bg-[var(--erp-bg)]">
      {/* Left branding panel */}
      <div className="hidden lg:flex lg:w-[44%] bg-slate-950 text-white p-12 flex-col justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-blue-600 flex items-center justify-center">
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <div className="font-semibold text-base tracking-tight">QuanLyCuaHang ERP</div>
            <div className="text-[11px] text-slate-400">Nền tảng quản trị doanh nghiệp máy tính</div>
          </div>
        </div>

        <div className="space-y-4">
          <h1 className="text-3xl font-semibold tracking-tight leading-tight">
            Vận hành chuỗi cửa hàng, kho serial, sửa chữa & B2B trên một nền tảng.
          </h1>
          <p className="text-sm text-slate-400 leading-relaxed max-w-md">
            Quản lý nhiều doanh nghiệp, phân quyền chi tiết theo vai trò và chi nhánh,
            đối soát công nợ, kiểm soát tương thích Lắp ráp máy tính và nhật ký hoạt động bảo mật.
          </p>
        </div>

        <div className="text-xs text-slate-500 flex items-center justify-between">
          <span>Múi giờ Asia/Ho_Chi_Minh • VND</span>
          <Link href="/warranty-lookup" className="text-blue-400 hover:underline flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5" /> Tra cứu bảo hành công khai
          </Link>
        </div>
      </div>

      {/* Right form panel */}
      <div className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-md space-y-6">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">
              {passwordless ? 'Chọn vai trò để vào hệ thống' : 'Đăng nhập hệ thống'}
            </h2>
            <p className="text-sm text-[var(--erp-muted)] mt-1">
              {passwordless
                ? 'Chế độ DEMO dùng dữ liệu giả lập. Chọn vai trò để vào Dashboard.'
                : 'Sử dụng tài khoản doanh nghiệp được cấp quyền.'}
            </p>
          </div>

          {passwordless && error && (
            <div role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 dark:bg-red-950/40 dark:border-red-900 dark:text-red-300 px-3 py-2 rounded-md">
              {error}
            </div>
          )}

          {passwordless && (
            <p className="text-[11px] text-[var(--erp-muted)]">
              Dữ liệu DEMO là giả lập, không phải dữ liệu công ty thật.
            </p>
          )}

          {passwordless && demoAccounts.length > 0 ? (
            <div className="space-y-3">
              {[...demoAccounts]
                .sort((a, b) => (DEMO_DISPLAY_MAP[a.email]?.order ?? 99) - (DEMO_DISPLAY_MAP[b.email]?.order ?? 99))
                .map((acc) => {
                  const meta = DEMO_DISPLAY_MAP[acc.email]
                  const label = meta?.label ?? acc.roleName ?? acc.name
                  const desc = meta?.desc ?? 'Thực hiện công việc hằng ngày'
                  const Icon = meta?.icon === 'admin' ? Shield : meta?.icon === 'manager' ? UserCog : User
                  const badgeCls =
                    meta?.icon === 'admin'
                      ? 'bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400'
                      : meta?.icon === 'manager'
                        ? 'bg-violet-50 text-violet-600 dark:bg-violet-950/60 dark:text-violet-400'
                        : 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400'
                  return (
                    <button
                      key={acc.email}
                      type="button"
                      disabled={busy}
                      onClick={() => login(acc.email, true)}
                      className="w-full erp-card p-4 text-left flex items-center gap-3.5 hover:border-blue-500/70 hover:bg-[var(--erp-surface-hover)] transition-all cursor-pointer disabled:opacity-60"
                    >
                      <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${badgeCls}`}>
                        <Icon className="w-5 h-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-semibold text-[var(--erp-ink)]">{label}</div>
                        <div className="text-xs text-[var(--erp-muted)] truncate mt-0.5">{desc}</div>
                      </div>
                      {busy ? (
                        <Loader2 className="w-4 h-4 animate-spin text-[var(--erp-muted)] shrink-0" />
                      ) : (
                        <ArrowRight className="w-4 h-4 text-[var(--erp-muted)] shrink-0" />
                      )}
                    </button>
                  )
                })}
            </div>
          ) : (
            <form onSubmit={(e) => { e.preventDefault(); login(email) }} className="erp-card p-6 space-y-4">
              {error && (
                <div role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 dark:bg-red-950/40 dark:border-red-900 dark:text-red-300 px-3 py-2 rounded-md">
                  {error}
                </div>
              )}

              <label className="block space-y-1.5">
                <span className="text-xs font-medium">Email đăng nhập</span>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[var(--erp-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@demo.local"
                    className="erp-input w-full pl-9"
                  />
                </div>
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium">Mật khẩu</span>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[var(--erp-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="erp-input w-full pl-9"
                  />
                </div>
              </label>

              <button type="submit" disabled={busy} className="erp-btn erp-btn-primary w-full py-2.5">
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowRight className="w-4 h-4" />}
                {busy ? 'Đang xác thực…' : 'Đăng nhập'}
              </button>
            </form>
          )}

          <div className="text-center lg:hidden">
            <Link href="/warranty-lookup" className="text-xs text-blue-600 hover:underline">
              Tra cứu bảo hành công khai →
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
