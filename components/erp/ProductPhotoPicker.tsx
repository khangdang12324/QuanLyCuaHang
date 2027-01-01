'use client'

import React, { useRef, useState } from 'react'
import { Camera, ImagePlus, Loader2, Star, Trash2 } from 'lucide-react'
import { useErp } from './ErpProvider'

async function compressToWebP(file: File): Promise<{ dataUrl: string; mimeType: string }> {
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    const maxDim = 1200
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round((img.naturalWidth || 1) * scale))
    canvas.height = Math.max(1, Math.round((img.naturalHeight || 1) * scale))
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Canvas unavailable')
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
    const dataUrl = canvas.toDataURL('image/webp', 0.82)
    return { dataUrl, mimeType: 'image/webp' }
  } finally {
    URL.revokeObjectURL(url)
  }
}

export function ProductPhotoPicker({
  images,
  onChange,
  entityType = 'PRODUCT',
  entityId = 'temp',
  compact = false,
  disabled = false,
}: {
  images: string[]
  onChange: (next: string[]) => void
  entityType?: string
  entityId?: string
  compact?: boolean
  disabled?: boolean
}) {
  const { toast } = useErp()
  const fileRef = useRef<HTMLInputElement>(null)
  const camRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0 || busy || disabled) return
    setBusy(true)
    const uploaded: string[] = []
    let failed = 0
    try {
      for (const file of Array.from(files)) {
        try {
          const { dataUrl, mimeType } = await compressToWebP(file)
          const res = await fetch('/api/uploads', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              entityType,
              entityId,
              fileName: file.name || `photo-${Date.now()}.webp`,
              mimeType,
              dataUrl,
            }),
          })
          const json = await res.json()
          if (!res.ok) throw new Error(json.error || 'Tải ảnh thất bại')
          uploaded.push(json.data.url)
        } catch {
          failed++
        }
      }
      if (uploaded.length > 0) {
        onChange([...images, ...uploaded].slice(0, 12))
        toast(`Đã lưu ${uploaded.length} ảnh vào cơ sở dữ liệu.`, 'success')
      }
      if (failed > 0) {
        toast(`Không tải được ${failed} ảnh. Vui lòng thử ảnh JPG hoặc PNG.`, 'warning')
      }
    } finally {
      setBusy(false)
    }
  }

  const makePrimary = (idx: number) => {
    if (idx <= 0) return
    const target = images[idx]
    onChange([target, ...images.filter((_, i) => i !== idx)])
  }

  const removeAt = (idx: number) => {
    onChange(images.filter((_, i) => i !== idx))
  }

  return (
    <div className="space-y-2">
      <input
        ref={fileRef}
        hidden
        type="file"
        accept="image/*"
        multiple
        onChange={(e) => {
          handleFiles(e.target.files)
          e.target.value = ''
        }}
      />
      <input
        ref={camRef}
        hidden
        type="file"
        accept="image/*"
        capture="environment"
        onChange={(e) => {
          handleFiles(e.target.files)
          e.target.value = ''
        }}
      />

      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          disabled={busy || disabled}
          onClick={() => camRef.current?.click()}
          className="erp-btn erp-btn-outline erp-btn-sm"
        >
          {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Camera className="w-3.5 h-3.5" />}
          Chụp ảnh
        </button>
        <button
          type="button"
          disabled={busy || disabled}
          onClick={() => fileRef.current?.click()}
          className="erp-btn erp-btn-outline erp-btn-sm"
        >
          <ImagePlus className="w-3.5 h-3.5" />
          Chọn ảnh
        </button>
        {!compact && (
          <span className="text-[11px] text-[var(--erp-muted)]">
            Ảnh được nén WebP và lưu trực tiếp vào cơ sở dữ liệu
          </span>
        )}
      </div>

      {images.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {images.map((src, i) => (
            <div
              key={`${src}-${i}`}
              className={`relative group rounded-md overflow-hidden border ${
                i === 0 ? 'border-blue-500 ring-1 ring-blue-500/30' : 'border-[var(--erp-border)]'
              } ${compact ? 'w-14 h-14' : 'w-20 h-20'} bg-[var(--erp-surface-muted)]`}
            >
              <img src={src} alt={`Ảnh ${i + 1}`} className="w-full h-full object-cover" />
              {i === 0 && (
                <span
                  title="Ảnh đại diện"
                  className="absolute top-1 left-1 w-4 h-4 rounded-full bg-blue-600 text-white flex items-center justify-center"
                >
                  <Star className="w-2.5 h-2.5 fill-current" />
                </span>
              )}
              {!disabled && (
                <div className="absolute inset-x-0 bottom-0 bg-slate-950/65 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1 py-0.5">
                  {i !== 0 && (
                    <button
                      type="button"
                      title="Đặt làm ảnh đại diện"
                      onClick={() => makePrimary(i)}
                      className="text-white hover:text-amber-300 p-0.5"
                    >
                      <Star className="w-3 h-3" />
                    </button>
                  )}
                  <button
                    type="button"
                    title="Xóa ảnh"
                    onClick={() => removeAt(i)}
                    className="text-white hover:text-red-400 p-0.5"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
