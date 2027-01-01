'use client'

import React, { useEffect, useState, useCallback } from 'react'
import { Building2, Search, Link2, QrCode, Check, X } from 'lucide-react'
import { ErpShell } from '@/components/erp/ErpShell'
import { PageHeader, LoadingState, StatusBadge } from '@/components/erp/ui'
import { CONNECTION_STATUS_LABEL, viLabel } from '@/lib/vi-labels'
import { useErp } from '@/components/erp/ErpProvider'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyObj = Record<string, any>

export default function DirectoryPage() {
  const { session, hasPerm, toast } = useErp()
  const [data, setData] = useState<{ myCompany: AnyObj; qrCode: string | null; companies: AnyObj[] } | null>(null)
  const [q, setQ] = useState('')
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    const res = await fetch(`/api/directory?q=${encodeURIComponent(q)}`)
    if (res.ok) {
      const json = await res.json()
      setData(json.data)
    }
    setLoading(false)
  }, [q, session?.company.id])

  useEffect(() => {
    if (session) load()
  }, [session, load])

  const act = async (payload: Record<string, unknown>, okMsg: string) => {
    const res = await fetch('/api/directory', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    const json = await res.json()
    if (!res.ok) return toast(json.error || 'Thao tác thất bại.', 'error')
    toast(okMsg, 'success')
    load()
  }

  return (
    <ErpShell>
      <PageHeader title="Danh bạ doanh nghiệp" subtitle="Tìm kiếm đối tác, chia sẻ mã doanh nghiệp / mã QR và quản lý kết nối đối tác an toàn" />

      {loading || !data ? <LoadingState /> : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* My company QR card */}
          <div className="lg:col-span-4 erp-card p-5 space-y-3 text-center">
            <div className="text-xs font-semibold uppercase tracking-wider text-[var(--erp-muted)]">Hồ sơ công khai của doanh nghiệp</div>
            <div className="text-lg font-semibold">{data.myCompany?.name}</div>
            <div className="font-mono text-sm text-blue-600 font-semibold">{data.myCompany?.companyCode}</div>
            {data.qrCode && (
              <img src={data.qrCode} alt="QR kết nối doanh nghiệp" className="w-40 h-40 mx-auto rounded-lg border border-[var(--erp-border)] bg-white p-1" />
            )}
            <div className="text-[11px] text-[var(--erp-muted)] flex items-center justify-center gap-1">
              <QrCode className="w-3.5 h-3.5" /> Quét QR hoặc nhập mã để kết nối nhanh
            </div>
          </div>

          {/* Directory listing */}
          <div className="lg:col-span-8 space-y-3">
            <div className="erp-card p-3 flex items-center gap-2">
              <Search className="w-4 h-4 text-[var(--erp-muted)]" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm theo tên công ty, mã doanh nghiệp, mã số thuế…" className="flex-1 bg-transparent outline-none text-sm" />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {data.companies.map((c) => {
                const conn = c.connection
                return (
                  <div key={c.id} className="erp-card p-4 space-y-3 flex flex-col justify-between">
                    <div className="space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-700 dark:bg-blue-950 flex items-center justify-center shrink-0">
                            <Building2 className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="font-semibold text-sm truncate">{c.name}</div>
                            <div className="font-mono text-[11px] text-[var(--erp-muted)]">{c.companyCode}</div>
                          </div>
                        </div>
                        {conn && <StatusBadge label={viLabel(CONNECTION_STATUS_LABEL, conn.status)} tone={conn.status === 'ACCEPTED' ? 'green' : conn.status === 'PENDING' ? 'amber' : 'red'} />}
                      </div>
                      <p className="text-xs text-[var(--erp-muted)] line-clamp-2">{c.description}</p>
                      <div className="text-[11px] text-[var(--erp-muted)] space-y-0.5 pt-1">
                        <div>Khu vực: {c.region} · Ngành: {c.industry}</div>
                        {c.taxCode && <div>MST: {c.taxCode}</div>}
                        {c.phone && <div>SĐT: {c.phone}</div>}
                      </div>
                    </div>

                    {hasPerm('directory:manage') && (
                      <div className="pt-2 border-t border-[var(--erp-border)] flex gap-2">
                        {!conn || ['REJECTED', 'DISCONNECTED'].includes(conn.status) ? (
                          <button type="button" onClick={() => act({ action: 'CONNECT', targetCompanyId: c.id }, 'Đã gửi lời mời kết nối.')} className="erp-btn erp-btn-primary text-xs w-full">
                            <Link2 className="w-3.5 h-3.5" /> Gửi lời mời kết nối
                          </button>
                        ) : conn.status === 'PENDING' && conn.direction === 'IN' ? (
                          <>
                            <button type="button" onClick={() => act({ action: 'ACCEPT', connectionId: conn.id }, 'Đã chấp nhận kết nối.')} className="erp-btn erp-btn-primary text-xs flex-1"><Check className="w-3.5 h-3.5" /> Chấp nhận</button>
                            <button type="button" onClick={() => act({ action: 'REJECT', connectionId: conn.id }, 'Đã từ chối kết nối.')} className="erp-btn erp-btn-outline text-xs"><X className="w-3.5 h-3.5" /></button>
                          </>
                        ) : conn.status === 'ACCEPTED' ? (
                          <button type="button" onClick={() => act({ action: 'DISCONNECT', connectionId: conn.id }, 'Đã hủy kết nối.')} className="erp-btn erp-btn-outline text-xs w-full">Hủy kết nối</button>
                        ) : (
                          <span className="text-[11px] text-[var(--erp-muted)]">Đang chờ đối tác phản hồi…</span>
                        )}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      )}
    </ErpShell>
  )
}
