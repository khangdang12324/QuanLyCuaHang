'use client'

import React, { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Layers, Lock, Mail, ArrowRight, ShieldCheck, Loader2 } from 'lucide-react'
import { useErp } from '@/components/erp/ErpProvider'

interface DemoAcc {
  email: string
  name: string
  roleName: string
  companyName: string
  branchName: string
}

export default function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [demoAccounts, setDemoAccounts] = useState<DemoAcc[]>([])
  const { refreshSession, toast } = useErp()
  const router = useRouter()

  useEffect(() => {
    fetch('/api/auth/demo-accounts')
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (j?.data?.accounts) setDemoAccounts(j.data.accounts)
      })
      .catch(() => {})
  }, [])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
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
            Thiết kế đa doanh nghiệp (multi-tenant), phân quyền chi tiết theo vai trò và chi nhánh,
            đối soát công nợ, kiểm soát tương thích Build PC và nhật ký hoạt động bảo mật.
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
            <h2 className="text-2xl font-semibold tracking-tight">Đăng nhập hệ thống</h2>
            <p className="text-sm text-[var(--erp-muted)] mt-1">
              Sử dụng tài khoản doanh nghiệp được cấp quyền.
            </p>
          </div>

          <form onSubmit={submit} className="erp-card p-6 space-y-4">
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

          {demoAccounts.length > 0 && (
            <div className="erp-card p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[var(--erp-ink)]">Tài khoản thử nghiệm (Dev Only)</span>
                <span className="text-[11px] text-[var(--erp-muted)]">Mật khẩu: <code className="font-mono">Demo@2026!</code></span>
              </div>
              <div className="max-h-48 overflow-y-auto divide-y divide-[var(--erp-border)]">
                {demoAccounts.slice(0, 8).map((acc) => (
                  <button
                    key={acc.email}
                    type="button"
                    onClick={() => {
                      setEmail(acc.email)
                      setPassword('Demo@2026!')
                    }}
                    className="w-full py-1.5 text-left flex items-center justify-between gap-2 hover:bg-[var(--erp-surface-muted)] px-1.5 rounded text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-medium truncate">{acc.name} · <span className="text-blue-600">{acc.roleName}</span></div>
                      <div className="text-[11px] text-[var(--erp-muted)] truncate">{acc.email} — {acc.companyName}</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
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
