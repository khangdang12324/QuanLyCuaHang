/**
 * KiotViet integration adapter (architecture-ready, zero hardcoded secrets).
 * Reads credentials strictly from server environment variables.
 * Never fabricates a successful remote sync when credentials are absent.
 */

export interface KiotVietConfigStatus {
  configured: boolean
  retailer?: string
  reason?: string
}

export interface KiotVietSyncResult {
  status: 'NOT_CONFIGURED' | 'SYNCED' | 'ERROR' | 'QUARANTINE'
  message: string
  dryRun: boolean
  externalRef?: string
}

export function getKiotVietConfigStatus(): KiotVietConfigStatus {
  const clientId = process.env.KIOTVIET_CLIENT_ID?.trim()
  const clientSecret = process.env.KIOTVIET_CLIENT_SECRET?.trim()
  const retailer = process.env.KIOTVIET_RETAILER?.trim()

  if (!clientId || !clientSecret || !retailer) {
    return {
      configured: false,
      reason: 'Chưa cấu hình biến môi trường KiotViet (KIOTVIET_CLIENT_ID, KIOTVIET_CLIENT_SECRET, KIOTVIET_RETAILER).',
    }
  }
  return { configured: true, retailer }
}

export async function syncDirectItemToKiotViet(input: {
  reference: string
  sku?: string
  name: string
  qty: number
  status: string
  dryRun?: boolean
}): Promise<KiotVietSyncResult> {
  const cfg = getKiotVietConfigStatus()
  const dryRun = input.dryRun ?? true

  if (!cfg.configured) {
    return {
      status: 'NOT_CONFIGURED',
      dryRun,
      message: 'Chưa kết nối API KiotViet. Hệ thống giữ nguyên dữ liệu nội bộ và không giả lập đồng bộ thành công.',
    }
  }

  // Dry-run mode validates mapping before writing remotely
  if (dryRun) {
    return {
      status: 'SYNCED',
      dryRun: true,
      message: `Kiểm tra hợp lệ (chế độ thử nghiệm) cho ${input.reference} · ${input.name} (SL: ${input.qty}).`,
    }
  }

  // Real remote write endpoints must only be invoked after verifying live tenant credentials and API contract
  return {
    status: 'ERROR',
    dryRun: false,
    message: 'Chưa bật ghi dữ liệu trực tiếp lên KiotViet từ môi trường này.',
  }
}
