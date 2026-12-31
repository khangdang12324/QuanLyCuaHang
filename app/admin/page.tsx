'use client'

import React, { useEffect, useState, useCallback, useMemo } from 'react'
import { useSearchParams } from 'next/navigation'
import { Plus, Shield, X } from 'lucide-react'
import type { ColumnDef } from '@tanstack/react-table'
import { ErpShell } from '@/components/erp/ErpShell'
import { DataTable } from '@/components/erp/DataTable'
import { PageHeader, LoadingState, StatusBadge, formatDateTimeShort } from '@/components/erp/ui'
import { useErp } from '@/components/erp/ErpProvider'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyRow = Record<string, any>

function AdminInner() {
  const { session, toast } = useErp()
  const sp = useSearchParams()
  const [tab, setTab] = useState<'users' | 'roles'>(sp.get('tab') === 'roles' ? 'roles' : 'users')
  const [data, setData] = useState<{ memberships: AnyRow[]; roles: AnyRow[]; branches: AnyRow[] } | null>(null)
  const [loading, setLoading] = useState(true)
  const [showAdd, setShowAdd] = useState(false)
  const [form, setForm] = useState({ email: '', name: '', password: '', roleId: '', branchId: '', position: '' })

  useEffect(() => {
    const t = sp.get('tab')
    if (t === 'users' || t === 'roles') setTab(t)
  }, [sp])

  const load = useCallback(async () => {
    setLoading(true)
    const res = await fetch('/api/admin/users')
    if (res.ok) setData((await res.json()).data)
    setLoading(false)
  }, [session?.company.id])

  useEffect(() => {
    if (session) load()
  }, [session, load])

  const invite = async (e: React.FormEvent) => {
    e.preventDefault()
    const res = await fetch('/api/admin/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...form, branchId: form.branchId || null }),
    })
    const json = await res.json()
    if (!res.ok) return toast(json.error || 'Không thêm được nhân viên.', 'error')
    toast('Đã cấp quyền nhân viên mới.', 'success')
    setShowAdd(false)
    setForm({ email: '', name: '', password: '', roleId: '', branchId: '', position: '' })
    load()
  }

  const columns = useMemo<ColumnDef<AnyRow>[]>(() => [
    {
      id: 'user',
      accessorFn: (r) => r.user.name,
      header: 'Nhân viên',
      cell: ({ row }) => (
        <div>
          <div className="font-medium text-xs">{row.original.user.name}</div>
          <div className="text-[11px] text-[var(--erp-muted)]">{row.original.user.email} · {row.original.position || '—'}</div>
        </div>
      ),
    },
    { id: 'role', accessorFn: (r) => r.role.name, header: 'Vai trò', cell: ({ row }) => <StatusBadge label={row.original.role.name} tone="blue" /> },
    { id: 'branch', accessorFn: (r) => r.branch?.name ?? 'Tất cả chi nhánh', header: 'Phạm vi chi nhánh' },
    { id: 'login', accessorFn: (r) => r.user.lastLoginAt, header: 'Đăng nhập gần nhất', cell: ({ row }) => <span className="text-xs text-[var(--erp-muted)] tabular-nums">{formatDateTimeShort(row.original.user.lastLoginAt)}</span> },
    { accessorKey: 'isActive', header: 'Trạng thái', cell: ({ row }) => <StatusBadge label={row.original.isActive ? 'Hoạt động' : 'Tạm khóa'} tone={row.original.isActive ? 'green' : 'red'} dot /> },
  ], [])

  return (
    <ErpShell>
      <PageHeader
        title="Nhân viên & Phân quyền (RBAC)"
        subtitle="Phân quyền chi tiết theo module, chi nhánh, xem giá vốn, lợi nhuận và duyệt chứng từ"
        actions={
          <button type="button" onClick={() => setShowAdd(true)} className="erp-btn erp-btn-primary erp-btn-sm">
            <Plus className="w-3.5 h-3.5" /> Thêm nhân viên
          </button>
        }
      />

      <div className="erp-tabs mb-4">
        <button type="button" onClick={() => setTab('users')} className={`erp-tab ${tab === 'users' ? 'erp-tab-active' : ''}`}>Nhân viên ({data?.memberships.length ?? 0})</button>
        <button type="button" onClick={() => setTab('roles')} className={`erp-tab ${tab === 'roles' ? 'erp-tab-active' : ''}`}><Shield className="w-3.5 h-3.5" /> Ma trận phân quyền</button>
      </div>

      {tab === 'users' ? (
        <DataTable data={data?.memberships ?? []} columns={columns} loading={loading} searchPlaceholder="Tìm tên, email, vai trò…" />
      ) : loading || !data ? (
        <div className="erp-card"><LoadingState rows={4} /></div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {data.roles.map((r) => (
            <div key={r.id} className="erp-card p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-sm">{r.name}</span>
                <StatusBadge label={`${r.permissions.length} quyền`} tone="blue" />
              </div>
              <p className="text-xs text-[var(--erp-muted)] leading-relaxed">{r.description}</p>
            </div>
          ))}
        </div>
      )}

      {showAdd && data && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-[1px] flex items-center justify-center p-4" onClick={() => setShowAdd(false)}>
          <form onSubmit={invite} onClick={(e) => e.stopPropagation()} className="erp-card w-full max-w-md p-5 space-y-3 text-xs shadow-xl">
            <div className="flex items-center justify-between border-b border-[var(--erp-border)] pb-2.5">
              <h3 className="text-sm font-semibold">Thêm nhân viên</h3>
              <button type="button" onClick={() => setShowAdd(false)} className="erp-btn erp-btn-ghost p-1"><X className="w-4 h-4" /></button>
            </div>
            <label className="block">Họ tên *<input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="erp-input w-full mt-1" /></label>
            <label className="block">Email *<input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="erp-input w-full mt-1" /></label>
            <label className="block">Mật khẩu tạm (tối thiểu 8 ký tự) *<input type="password" required minLength={8} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="erp-input w-full mt-1" /></label>
            <label className="block">Vai trò *<select required value={form.roleId} onChange={(e) => setForm({ ...form, roleId: e.target.value })} className="erp-input w-full mt-1"><option value="">Chọn vai trò</option>{data.roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></label>
            <label className="block">Chi nhánh<select value={form.branchId} onChange={(e) => setForm({ ...form, branchId: e.target.value })} className="erp-input w-full mt-1"><option value="">Tất cả chi nhánh</option>{data.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--erp-border)]">
              <button type="button" onClick={() => setShowAdd(false)} className="erp-btn erp-btn-outline">Hủy</button>
              <button type="submit" className="erp-btn erp-btn-primary">Cấp quyền</button>
            </div>
          </form>
        </div>
      )}
    </ErpShell>
  )
}

export default function AdminPage() {
  return <React.Suspense fallback={null}><AdminInner /></React.Suspense>
}
