'use client'

import React, { useEffect, useState, useCallback } from 'react'
import { Save, Building2, GitBranch, Webhook, Plus } from 'lucide-react'
import { ErpShell } from '@/components/erp/ErpShell'
import { PageHeader, LoadingState, StatusBadge, formatMoney } from '@/components/erp/ui'
import { WORKFLOW_MODE_LABEL, viLabel } from '@/lib/vi-labels'
import { useErp } from '@/components/erp/ErpProvider'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyObj = Record<string, any>

export default function SettingsPage() {
  const { session, toast, refreshSession } = useErp()
  const [data, setData] = useState<{ company: AnyObj; branches: AnyObj[]; workflows: AnyObj[]; webhooks: AnyObj[]; webhookEvents: string[] } | null>(null)
  const [form, setForm] = useState<AnyObj>({})
  const [loading, setLoading] = useState(true)
  const [hookForm, setHookForm] = useState({ name: '', url: '', event: 'order.created' })

  const load = useCallback(async () => {
    setLoading(true)
    const res = await fetch('/api/admin/settings')
    if (res.ok) {
      const d = (await res.json()).data
      setData(d)
      setForm({
        name: d.company.name || '',
        legalName: d.company.legalName || '',
        taxCode: d.company.taxCode || '',
        address: d.company.address || '',
        phone: d.company.phone || '',
        email: d.company.email || '',
        representative: d.company.representative || '',
        bankName: d.company.bankName || '',
        bankAccount: d.company.bankAccount || '',
        warrantyPolicy: d.company.warrantyPolicy || '',
        isPublicInDirectory: Boolean(d.company.isPublicInDirectory),
        defaultTaxRate: Number(d.company.defaultTaxRate || 0),
      })
    }
    setLoading(false)
  }, [session?.company.id])

  useEffect(() => {
    if (session) load()
  }, [session, load])

  const saveCompany = async (e: React.FormEvent) => {
    e.preventDefault()
    const res = await fetch('/api/admin/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'UPDATE_COMPANY', ...form }),
    })
    const json = await res.json()
    if (!res.ok) return toast(json.error || 'Lỗi lưu cấu hình.', 'error')
    toast('Đã lưu thông tin doanh nghiệp.', 'success')
    await refreshSession()
  }

  const addWebhook = async (e: React.FormEvent) => {
    e.preventDefault()
    const res = await fetch('/api/admin/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'CREATE_WEBHOOK', name: hookForm.name, url: hookForm.url, events: [hookForm.event] }),
    })
    const json = await res.json()
    if (!res.ok) return toast(json.error || 'Không tạo được webhook.', 'error')
    toast(`Đã tạo webhook. Secret (lưu ngay): ${json.data.signingSecretOnce}`, 'success')
    setHookForm({ name: '', url: '', event: 'order.created' })
    load()
  }

  return (
    <ErpShell>
      <PageHeader title="Cấu hình doanh nghiệp & Tích hợp" subtitle="Quản lý hồ sơ công ty, chi nhánh, quy trình duyệt đơn và webhook n8n" />

      {loading || !data ? <LoadingState /> : (
        <div className="space-y-5">
          <form onSubmit={saveCompany} className="erp-card p-5 space-y-4">
            <div className="text-sm font-semibold flex items-center gap-2 border-b border-[var(--erp-border)] pb-2.5">
              <Building2 className="w-4 h-4 text-blue-600" /> Thông tin doanh nghiệp ({data.company.companyCode})
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
              <label>Tên hiển thị *<input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="erp-input w-full mt-1" /></label>
              <label>Tên pháp lý<input value={form.legalName} onChange={(e) => setForm({ ...form, legalName: e.target.value })} className="erp-input w-full mt-1" /></label>
              <label>Mã số thuế<input value={form.taxCode} onChange={(e) => setForm({ ...form, taxCode: e.target.value })} className="erp-input w-full mt-1" /></label>
              <label>Điện thoại<input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="erp-input w-full mt-1" /></label>
              <label>Email<input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="erp-input w-full mt-1" /></label>
              <label>Người đại diện<input value={form.representative} onChange={(e) => setForm({ ...form, representative: e.target.value })} className="erp-input w-full mt-1" /></label>
              <label className="md:col-span-2">Địa chỉ<input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="erp-input w-full mt-1" /></label>
              <label>Thuế VAT mặc định (%)<input type="number" min={0} max={100} value={form.defaultTaxRate} onChange={(e) => setForm({ ...form, defaultTaxRate: Number(e.target.value) })} className="erp-input w-full mt-1" /></label>
              <label>Ngân hàng<input value={form.bankName} onChange={(e) => setForm({ ...form, bankName: e.target.value })} className="erp-input w-full mt-1" /></label>
              <label>Số tài khoản<input value={form.bankAccount} onChange={(e) => setForm({ ...form, bankAccount: e.target.value })} className="erp-input w-full mt-1" /></label>
              <label className="flex items-center gap-2 pt-5"><input type="checkbox" checked={form.isPublicInDirectory} onChange={(e) => setForm({ ...form, isPublicInDirectory: e.target.checked })} /> Hiển thị trên Danh bạ doanh nghiệp</label>
              <label className="md:col-span-3">Chính sách bảo hành<textarea rows={2} value={form.warrantyPolicy} onChange={(e) => setForm({ ...form, warrantyPolicy: e.target.value })} className="erp-input w-full mt-1" /></label>
            </div>
            <div className="flex justify-end">
              <button type="submit" className="erp-btn erp-btn-primary text-xs"><Save className="w-3.5 h-3.5" /> Lưu cấu hình</button>
            </div>
          </form>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Workflows */}
            <div className="erp-card p-5 space-y-3">
              <div className="text-sm font-semibold flex items-center gap-2"><GitBranch className="w-4 h-4 text-blue-600" /> Quy trình duyệt đơn</div>
              <div className="space-y-2 text-xs">
                {data.workflows.map((wf) => (
                  <div key={wf.id} className="p-3 rounded-lg border border-[var(--erp-border)] space-y-1">
                    <div className="font-semibold flex items-center justify-between">
                      <span>{wf.name}</span>
                      <StatusBadge label={viLabel(WORKFLOW_MODE_LABEL, wf.mode)} tone="purple" />
                    </div>
                    <div className="text-[11px] text-[var(--erp-muted)]">
                      Ngưỡng: {formatMoney(wf.minAmount)} → {wf.maxAmount ? formatMoney(wf.maxAmount) : 'Không giới hạn'}
                    </div>
                    <div className="text-[11px] text-[var(--erp-muted)]">
                      Các bước: {wf.steps.map((s: AnyObj) => `${s.stepOrder}. ${s.name}`).join(' → ')}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Webhooks n8n */}
            <div className="erp-card p-5 space-y-3">
              <div className="text-sm font-semibold flex items-center gap-2"><Webhook className="w-4 h-4 text-blue-600" /> Tích hợp Webhook / n8n</div>
              <form onSubmit={addWebhook} className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                <input required placeholder="Tên webhook" value={hookForm.name} onChange={(e) => setHookForm({ ...hookForm, name: e.target.value })} className="erp-input" />
                <input required type="url" placeholder="https://n8n.example/webhook/..." value={hookForm.url} onChange={(e) => setHookForm({ ...hookForm, url: e.target.value })} className="erp-input" />
                <div className="flex gap-1">
                  <select value={hookForm.event} onChange={(e) => setHookForm({ ...hookForm, event: e.target.value })} className="erp-input flex-1">
                    {data.webhookEvents.map((ev) => <option key={ev} value={ev}>{ev}</option>)}
                  </select>
                  <button type="submit" className="erp-btn erp-btn-primary px-2.5"><Plus className="w-3.5 h-3.5" /></button>
                </div>
              </form>
              <div className="divide-y divide-[var(--erp-border)] text-xs">
                {data.webhooks.length === 0 ? (
                  <p className="text-[var(--erp-muted)] py-4">Chưa cấu hình webhook nào. Hệ thống không tự gửi dữ liệu ra ngoài khi chưa có webhook kích hoạt.</p>
                ) : data.webhooks.map((wh) => (
                  <div key={wh.id} className="py-2 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-medium truncate">{wh.name}</div>
                      <div className="text-[11px] font-mono text-[var(--erp-muted)] truncate">{wh.url}</div>
                    </div>
                    <StatusBadge label={wh.isActive ? 'Bật' : 'Tắt'} tone={wh.isActive ? 'green' : 'neutral'} />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </ErpShell>
  )
}
