'use client'

import { useRef, useState } from 'react'
import Link from 'next/link'
import { useErp } from './ErpProvider'

export function RepairIntake() {
  const { session, toast } = useErp()
  const [deviceType, setDeviceType] = useState('')
  const [busy, setBusy] = useState(false)
  const pending = useRef(false)
  const [saved, setSaved] = useState('')

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending.current || !deviceType) return
    const form = event.currentTarget
    const fields = Object.fromEntries(new FormData(form))
    pending.current = true
    setBusy(true)
    setSaved('')
    try {
      const response = await fetch('/api/repairs', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...fields, deviceType, laborFee: Number(fields.laborFee || 0) }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Không lưu được phiếu.')
      setSaved(result.data.ticketCode)
      form.reset()
      setDeviceType('')
      toast(`Đã tiếp nhận phiếu ${result.data.ticketCode}.`, 'success')
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Lỗi kết nối. Vui lòng thử lại.', 'error')
    } finally {
      pending.current = false
      setBusy(false)
    }
  }

  return <section className="erp-card p-4 sm:p-6 space-y-4">
    <div><h2 className="text-base font-semibold">Tạo phiếu sửa chữa</h2>
      <p className="text-sm text-[var(--erp-muted)] mt-1">Chọn dịch vụ, rồi nhập thông tin máy khách gửi sửa. Mỗi phiếu tiếp nhận một máy.</p></div>
    {saved && <p role="status" className="text-sm text-emerald-700">Đã lưu phiếu <strong>{saved}</strong>. <Link className="underline" href="/repairs">Mở danh sách sửa chữa</Link></p>}
    <div className="flex flex-wrap gap-2" role="group" aria-label="Chọn dịch vụ sửa chữa">
      {[['Máy tính để bàn', 'Sửa chữa PC (Lần)'], ['Laptop', 'Sửa chữa Laptop (Lần)']].map(([value, label]) =>
        <button key={value} type="button" disabled={busy} aria-pressed={deviceType === value} onClick={() => setDeviceType(value)} className={`erp-btn ${deviceType === value ? 'erp-btn-primary' : 'erp-btn-outline'}`}>{label}</button>)}
    </div>
    {deviceType && <form onSubmit={save} className="space-y-4">
      <fieldset disabled={busy} className="space-y-4 text-sm">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-2xl">
          <label>Khách hàng *<input name="customerName" required maxLength={200} className="erp-input w-full mt-1" /></label>
          <label>Số điện thoại *<input name="customerPhone" type="tel" required minLength={8} maxLength={20} className="erp-input w-full mt-1" /></label>
        </div>
        <div className="overflow-x-auto rounded border border-[var(--erp-border)]">
          <table className="w-full min-w-[850px] text-xs text-left">
            <thead className="bg-[var(--erp-surface-subtle)]"><tr>{['Tên hàng', 'Ghi chú hàng sửa chữa', 'Số lượng', 'Trạng thái sửa chữa', 'Người nhận', 'Ngày hoàn thành', 'Tổng phí'].map(h => <th key={h} className="p-3 font-medium">{h}</th>)}</tr></thead>
            <tbody><tr className="align-top">
              <td className="p-3 min-w-[190px]">{deviceType === 'Laptop' ? 'Sửa chữa Laptop (Lần)' : 'Sửa chữa PC (Lần)'}</td>
              <td className="p-3 min-w-[240px]"><textarea aria-label="Ghi chú hàng sửa chữa" name="issue" required minLength={2} maxLength={2000} rows={4} placeholder="Tình trạng máy, lỗi khách báo, phụ kiện kèm theo…" className="erp-input w-full" /></td>
              <td className="p-3 text-center">1</td><td className="p-3">Đã nhận</td><td className="p-3">{session?.user.name}</td><td className="p-3">—</td>
              <td className="p-3"><input aria-label="Tổng phí dự kiến" name="laborFee" type="number" min={0} max={1000000000} step={1} defaultValue={0} className="erp-input w-28 text-right" /></td>
            </tr><tr><td colSpan={7} className="px-3 pb-3"><input aria-label="Tên máy / cấu hình" name="deviceName" required maxLength={300} placeholder="Tên máy / cấu hình — ví dụ: LAPTOP ASUS NOTEBOOK A512F" className="erp-input w-full" /></td></tr></tbody>
          </table>
        </div>
        <details><summary className="cursor-pointer text-[var(--erp-muted)]">Thông tin thêm</summary><div className="grid sm:grid-cols-2 gap-3 mt-3">
          <label>Số serial<input name="serialNumber" maxLength={100} className="erp-input w-full mt-1" /></label>
          <label>Ghi chú nội bộ<input name="internalNote" maxLength={2000} className="erp-input w-full mt-1" /></label>
        </div></details>
      </fieldset>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--erp-border)] pt-4">
        <p className="text-xs text-[var(--erp-muted)]">Lưu phiếu công việc tại ứng dụng. Hóa đơn và thu tiền vẫn thực hiện trên KiotViet.</p>
        <button disabled={busy} className="erp-btn erp-btn-primary">{busy ? 'Đang lưu…' : 'Lưu phiếu sửa chữa'}</button>
      </div>
    </form>}
  </section>
}
