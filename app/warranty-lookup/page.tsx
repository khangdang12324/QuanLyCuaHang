'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { ShieldCheck, Search, ArrowLeft, Loader2 } from 'lucide-react'
import { formatDateShort, StatusBadge } from '@/components/erp/ui'

interface WarrantyResult {
  warrantyCode: string
  companyName: string
  productName: string
  serialNumber: string | null
  replacementSerialNumber: string | null
  statusLabel: string
  warrantyEndAt: string | null
  receivedAt: string
  completedAt: string | null
}

export default function WarrantyLookupPage() {
  const [code, setCode] = useState('')
  const [result, setResult] = useState<WarrantyResult | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const search = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setResult(null)
    setBusy(true)
    try {
      const res = await fetch(`/api/warranty/public?code=${encodeURIComponent(code.trim())}`)
      const json = await res.json()
      if (!res.ok) setError(json.error || 'Không tìm thấy thông tin bảo hành.')
      else setResult(json.data)
    } catch {
      setError('Không thể kết nối máy chủ.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="min-h-screen bg-[var(--erp-bg)] flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-lg space-y-5">
        <div className="text-center space-y-2">
          <div className="w-11 h-11 rounded-xl bg-blue-600 text-white flex items-center justify-center mx-auto">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-semibold">Tra cứu bảo hành thiết bị</h1>
          <p className="text-xs text-[var(--erp-muted)]">
            Nhập mã phiếu bảo hành (ví dụ: BH2001) hoặc số serial thiết bị. Trang này không hiển thị thông tin cá nhân khách hàng.
          </p>
        </div>

        <form onSubmit={search} className="erp-card p-4 flex gap-2">
          <input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            required
            placeholder="Nhập mã BH hoặc số Serial…"
            className="erp-input flex-1"
          />
          <button type="submit" disabled={busy} className="erp-btn erp-btn-primary">
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
            Tra cứu
          </button>
        </form>

        {error && (
          <div className="erp-card p-4 text-sm text-red-700 border-red-200 bg-red-50 dark:bg-red-950/30 dark:border-red-900 dark:text-red-300">
            {error}
          </div>
        )}

        {result && (
          <div className="erp-card p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-[var(--erp-border)] pb-3">
              <div>
                <div className="text-xs text-[var(--erp-muted)]">{result.companyName}</div>
                <div className="text-base font-semibold">{result.warrantyCode}</div>
              </div>
              <StatusBadge label={result.statusLabel} tone="blue" />
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <div className="text-[var(--erp-muted)]">Sản phẩm</div>
                <div className="font-medium mt-0.5">{result.productName}</div>
              </div>
              <div>
                <div className="text-[var(--erp-muted)]">Số serial</div>
                <div className="font-mono font-medium mt-0.5">{result.serialNumber || '—'}</div>
              </div>
              <div>
                <div className="text-[var(--erp-muted)]">Ngày tiếp nhận</div>
                <div className="font-medium mt-0.5">{formatDateShort(result.receivedAt)}</div>
              </div>
              <div>
                <div className="text-[var(--erp-muted)]">Hạn bảo hành</div>
                <div className="font-medium mt-0.5">{formatDateShort(result.warrantyEndAt)}</div>
              </div>
              {result.replacementSerialNumber && (
                <div className="col-span-2">
                  <div className="text-[var(--erp-muted)]">Serial đổi mới</div>
                  <div className="font-mono font-medium text-emerald-700 dark:text-emerald-400 mt-0.5">
                    {result.replacementSerialNumber}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        <div className="text-center">
          <Link href="/login" className="text-xs text-[var(--erp-muted)] hover:text-blue-600 inline-flex items-center gap-1">
            <ArrowLeft className="w-3.5 h-3.5" /> Quay lại đăng nhập ERP
          </Link>
        </div>
      </div>
    </div>
  )
}
