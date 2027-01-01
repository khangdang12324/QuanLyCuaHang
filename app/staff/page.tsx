'use client'
import { useEffect, useState } from 'react'
import { ErpShell } from '@/components/erp/ErpShell'
import { PageHeader, StatusBadge } from '@/components/erp/ui'
import { useErp } from '@/components/erp/ErpProvider'
type Staff = { id: string; name: string; role: string; note?: string }
export default function StaffPage() {
  const { session } = useErp()
  const [items, setItems] = useState<Staff[]>([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    if (!session) return
    const controller = new AbortController()
    setLoading(true)
    fetch('/api/staff', { signal: controller.signal }).then(async r => { if (!r.ok) throw Error(); setItems((await r.json()).data.items); setError('') }).catch(() => { if (!controller.signal.aborted) setError('Không tải được danh sách nhân sự.') }).finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [session?.company.id])
  return <ErpShell><PageHeader title="Nhân sự cửa hàng" subtitle="Danh sách người làm việc và chức vụ. Đăng nhập dùng ba tài khoản: Admin, Quản lý, Nhân viên." />
    {error ? <p role="alert">{error}</p> : loading ? <p>Đang tải…</p> : <div className="erp-card overflow-x-auto"><table className="w-full text-sm text-left"><thead><tr className="border-b border-[var(--erp-border)]"><th className="p-3">Tên hiển thị</th><th className="p-3">Chức vụ</th><th className="p-3">Ghi chú</th></tr></thead><tbody>{items.map(person=><tr key={person.id} className="border-b border-[var(--erp-border)]"><td className="p-3 font-medium">{person.name}</td><td className="p-3"><StatusBadge label={person.role} tone={person.role==='Sếp'||person.role==='Chủ doanh nghiệp'?'purple':person.role==='Admin'||person.role==='Quản lý'?'blue':person.role==='Kỹ thuật'?'amber':'green'} /></td><td className="p-3 text-xs text-[var(--erp-muted)]">{person.note || '—'}</td></tr>)}</tbody></table>{!items.length && <p className="p-4">Chưa có nhân sự.</p>}</div>}
  </ErpShell>
}
