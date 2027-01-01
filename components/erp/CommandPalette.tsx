'use client'

import React, { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Search, X, ArrowRight, Loader2 } from 'lucide-react'
import { useErp } from './ErpProvider'

interface SearchGroup {
  key: string
  label: string
  items: Array<{ id: string; title: string; subtitle: string; meta: string; href: string }>
}

export function CommandPalette() {
  const { commandOpen, setCommandOpen } = useErp()
  const [q, setQ] = useState('')
  const [groups, setGroups] = useState<SearchGroup[]>([])
  const [busy, setBusy] = useState(false)
  const router = useRouter()

  useEffect(() => {
    if (!commandOpen) {
      setQ('')
      setGroups([])
      return
    }
  }, [commandOpen])

  useEffect(() => {
    if (!commandOpen || !q.trim()) {
      setGroups([])
      return
    }
    const timer = setTimeout(async () => {
      setBusy(true)
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(q.trim())}`)
        if (res.ok) {
          const json = await res.json()
          setGroups(json.data.groups ?? [])
        }
      } finally {
        setBusy(false)
      }
    }, 220)
    return () => clearTimeout(timer)
  }, [q, commandOpen])

  if (!commandOpen) return null

  const quickLinks = [
    { label: 'Tổng quan', href: '/' },
    { label: 'Bán hàng tại quầy', href: '/pos' },
    { label: 'Tiếp nhận sửa chữa', href: '/repairs' },
    { label: 'Lắp ráp máy tính thông minh', href: '/pc-builder' },
    { label: 'Hộp đơn giao dịch đối tác', href: '/b2b' },
    { label: 'Danh bạ doanh nghiệp', href: '/directory' },
    { label: 'Tồn kho & chuyển kho', href: '/inventory' },
    { label: 'Sổ quỹ & Công nợ', href: '/finance' },
  ]

  const go = (href: string) => {
    setCommandOpen(false)
    router.push(href)
  }

  return (
    <div
      className="fixed inset-0 z-[100] bg-slate-950/50 backdrop-blur-[1px] flex items-start justify-center pt-[10vh] px-4"
      onClick={() => setCommandOpen(false)}
    >
      <div
        role="dialog"
        aria-label="Tìm kiếm toàn hệ thống"
        className="erp-card w-full max-w-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-[var(--erp-border)]">
          <Search className="w-4 h-4 text-[var(--erp-muted)]" />
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Tìm sản phẩm, mã hàng, số sê-ri, khách hàng, SĐT, đơn hàng, phiếu sửa chữa, đối tác…"
            className="flex-1 bg-transparent outline-none text-sm text-[var(--erp-ink)]"
          />
          {busy && <Loader2 className="w-4 h-4 animate-spin text-[var(--erp-muted)]" />}
          <button
            type="button"
            aria-label="Đóng tìm kiếm"
            onClick={() => setCommandOpen(false)}
            className="text-[var(--erp-muted)] hover:text-[var(--erp-ink)] p-1 rounded"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-2">
          {!q.trim() ? (
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--erp-muted)] px-3 py-1.5">
                Truy cập nhanh
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                {quickLinks.map((lk) => (
                  <button
                    key={lk.href}
                    type="button"
                    onClick={() => go(lk.href)}
                    className="flex items-center justify-between text-left px-3 py-2 rounded-md text-sm hover:bg-[var(--erp-surface-muted)]"
                  >
                    <span>{lk.label}</span>
                    <ArrowRight className="w-3.5 h-3.5 text-[var(--erp-muted)]" />
                  </button>
                ))}
              </div>
            </div>
          ) : groups.length === 0 && !busy ? (
            <div className="text-center py-8 text-sm text-[var(--erp-muted)]">
              Không tìm thấy kết quả phù hợp với “{q}”.
            </div>
          ) : (
            groups.map((g) => (
              <div key={g.key} className="mb-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--erp-muted)] px-3 py-1">
                  {g.label}
                </p>
                {g.items.map((it) => (
                  <button
                    key={it.id}
                    type="button"
                    onClick={() => go(it.href)}
                    className="w-full flex items-center justify-between gap-3 text-left px-3 py-2 rounded-md hover:bg-[var(--erp-surface-muted)]"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium truncate">{it.title}</div>
                      <div className="text-xs text-[var(--erp-muted)] truncate">{it.subtitle}</div>
                    </div>
                    {it.meta && (
                      <span className="text-xs text-[var(--erp-muted)] shrink-0">{it.meta}</span>
                    )}
                  </button>
                ))}
              </div>
            ))
          )}
        </div>
        <div className="flex items-center justify-between px-4 py-2 border-t border-[var(--erp-border)] bg-[var(--erp-surface-muted)] text-[11px] text-[var(--erp-muted)]">
          <span>Dữ liệu được lọc theo quyền và công ty đang chọn</span>
          <span>ESC để đóng</span>
        </div>
      </div>
    </div>
  )
}
