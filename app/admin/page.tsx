'use client'

import React, { useEffect, useState, useCallback } from 'react'
import { Plus, Shield } from 'lucide-react'
import { ErpShell } from '@/components/erp/ErpShell'
import { PageHeader, LoadingState, StatusBadge, formatDateTimeShort } from '@/components/erp/ui'
import { useErp } from '@/components/erp/ErpProvider'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyRow = Record<string, any>

export default function AdminPage() {
  const { session, toast } = useErp()
  const [data, setData] = useState<{ memberships: AnyRow[]; roles: AnyRow[]; branches: AnyRow[] } | null>(null)
  const [loading, setLoading] = useState(true)
  const [showAdd, setShowAdd] = useState(false)
  const [form, setForm] = useState({ email: '', name: '', password: '', roleId: '', branchId: '', position: '' })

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

  return (
    <ErpShell>
      <PageHeader
        title="Nhân viên & Phân quyền (RBAC)"
        subtitle="Phân quyền chi tiết theo module, chi nhánh, xem giá vốn, lợi nhuận và duyệt chứng từ"
        actions={
          <button type="button" onClick={() => setShowAdd(true)} className="erp-btn erp-btn-primary text-xs">
            <Plus className="w-3.5 h-3.5" /> Thêm nhân viên
          </button>
        }
      />

      {loading || !data ? <LoadingState /> : (
        <div className="space-y-5">
          <div className="erp-card overflow-hidden">
            <div className="px-4 py-3 border-b border-[var(--erp-border)] text-sm font-semibold">Danh sách nhân viên ({data.memberships.length})</div>
            <div className="overflow-x-auto">
              <table className="erp-table">
                <thead><tr><th>Nhân viên</th><th>Vai trò</th><th>Phạm vi chi nhánh</th><th>Đăng nhập gần nhất</th><th>Trạng thái</th></tr></thead>
                <tbody>
                  {data.memberships.map((m) => (
                    <tr key={m.id}>
                      <td>
                        <div className="font-medium text-xs">{m.user.name}</div>
                        <div className="text-[11px] text-[var(--erp-muted)]">{m.user.email} · {m.position || '—'}</div>
                      </td>
                      <td><StatusBadge label={m.role.name} tone="blue" /></td>
                      <td className="text-xs">{m.branch?.name ?? 'Tất cả chi nhánh'}</td>
                      <td className="text-xs text-[var(--erp-muted)]">{formatDateTimeShort(m.user.lastLoginAt)}</td>
                      <td><StatusBadge label={m.isActive ? 'Hoạt động' : 'Tạm khóa'} tone={m.isActive ? 'green' : 'red'} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="erp-card p-4 space-y-3">
            <div className="text-sm font-semibold flex items-center gap-2"><Shield className="w-4 h-4 text-blue-600" /> Ma trận vai trò & quyền hạn</div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {data.roles.map((r) => (
                <div key={r.id} className="p-3 rounded-lg border border-[var(--erp-border)] space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-xs">{r.name}</span>
                    <StatusBadge label={`${r.permissions.length} quyền`} tone="neutral" />
                  </div>
                  <p className="text-[11px] text-[var(--erp-muted)]">{r.description}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {showAdd && data && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={() => setShowAdd(false)}>
          <form onSubmit={invite} onClick={(e) => e.stopPropagation()} className="erp-card w-full max-w-md p-5 space-y-3 text-xs">
            <h3 className="text-sm font-semibold">Thêm nhân viên vào doanh nghiệp</h3>
            <label className="block">Họ tên *<input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="erp-input w-full mt-1" /></label>
            <label className="block">Email *<input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="erp-input w-full mt-1" /></label>
            <label className="block">Mật khẩu tạm (tối thiểu 8 ký tự) *<input type="password" required minLength={8} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="erp-input w-full mt-1" /></label>
            <label className="block">Vai trò *<select required value={form.roleId} onChange={(e) => setForm({ ...form, roleId: e.target.value })} className="erp-input w-full mt-1"><option value="">Chọn vai trò</option>{data.roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></label>
            <label className="block">Chi nhánh<select value={form.branchId} onChange={(e) => setForm({ ...form, branchId: e.target.value })} className="erp-input w-full mt-1"><option value="">Tất cả chi nhánh</option>{data.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowAdd(false)} className="erp-btn erp-btn-outline">Hủy</button>
              <button type="submit" className="erp-btn erp-btn-primary">Cấp quyền</button>
            </div>
          </form>
        </div>
      )}
    </ErpShell>
  )
}
