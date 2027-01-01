'use client'

import { useRef, useState } from 'react'
import Link from 'next/link'
import { useErp } from './ErpProvider'

export function DirectIntake() {
  const { session, toast } = useErp()
  const [busy, setBusy] = useState(false)
  const pending = useRef(false)
  const [saved, setSaved] = useState(false)
  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending.current) return
    const form = event.currentTarget
    const fields = Object.fromEntries(new FormData(form))
    pending.current = true
    setBusy(true)
    setSaved(false)
    try {
      const response = await fetch('/api/direct', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...fields, qty: Number(fields.qty), salePrice: Number(fields.salePrice), assignee: session?.user.name }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Không lưu được yêu cầu.')
      form.reset()
      setSaved(true)
      toast('Đã thêm hàng vào DIRECT · Chờ đặt hàng.', 'success')
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Lỗi kết nối. Vui lòng thử lại.', 'error')
    } finally { pending.current = false; setBusy(false) }
  }
  return <form onSubmit={save} className="erp-card p-4 sm:p-6 space-y-4">
    <div><h2 className="text-base font-semibold">Tự nhập hàng cần đặt</h2><p className="text-sm text-[var(--erp-muted)] mt-1">Gõ thông tin từng mặt hàng để theo dõi trong DIRECT. Không cần tạo sản phẩm trong danh mục.</p></div>
    {saved && <p role="status" className="text-sm text-emerald-700">Đã lưu yêu cầu. <Link href="/direct" className="underline">Mở DIRECT</Link></p>}
    <fieldset disabled={busy} className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
      <label>Chi nhánh *<select name="branchId" required defaultValue={session?.activeBranchId || ''} className="erp-input w-full mt-1"><option value="">Chọn chi nhánh</option>{session?.branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
      <label>Mã phiếu KiotViet (DH / YCSC) *<input name="reference" required maxLength={100} pattern="(DH|YCSC|dh|ycsc)[A-Za-z0-9\-]+" placeholder="Ví dụ: YCSC007264" className="erp-input w-full mt-1" /></label>
      <label>Khách hàng *<input name="customer" required maxLength={500} className="erp-input w-full mt-1" /></label>
      <label>Số điện thoại<input name="phone" type="tel" maxLength={30} className="erp-input w-full mt-1" /></label>
      <label className="sm:col-span-2">Tên hàng / dịch vụ *<input name="name" required maxLength={500} placeholder="Ví dụ: Màn hình laptop Dell Latitude 6550" className="erp-input w-full mt-1" /></label>
      <label>Số lượng *<input name="qty" required type="number" min={1} max={10000} step={1} defaultValue={1} className="erp-input w-full mt-1" /></label>
      <label>Đơn giá bán dự kiến (₫) *<input name="salePrice" required type="number" min={0} max={1000000000000} step={1} defaultValue={0} className="erp-input w-full mt-1" /></label>
      <label className="sm:col-span-2">Ghi chú hàng cần đặt<textarea name="note" rows={3} maxLength={500} placeholder="Thông số, loại hàng, yêu cầu của khách…" className="erp-input w-full mt-1" /></label>
    </fieldset>
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--erp-border)] pt-4"><p className="text-xs text-[var(--erp-muted)]">Lưu ở trạng thái Chờ đặt hàng. Nhập kho và hóa đơn thực hiện trên KiotViet.</p><button disabled={busy} className="erp-btn erp-btn-primary">{busy ? 'Đang lưu…' : 'Lưu yêu cầu DIRECT'}</button></div>
  </form>
}
