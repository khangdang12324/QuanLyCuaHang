import { NextResponse } from 'next/server'
import { ZodError } from 'zod'
import { AuthError } from './auth'
import { serializeJson } from './money'

export function ok<T>(data: T, status = 200) {
  return NextResponse.json({ ok: true, data: serializeJson(data) }, { status })
}

export function paginated<T>(items: T[], total: number, page: number, pageSize: number) {
  return NextResponse.json({
    ok: true,
    data: serializeJson(items),
    meta: {
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    },
  })
}

export function fail(message: string, status = 400, details?: unknown) {
  return NextResponse.json(
    { ok: false, error: message, ...(details ? { details } : {}) },
    { status }
  )
}

export function handleApiError(err: unknown) {
  if (err instanceof AuthError) {
    return fail(err.message, err.status)
  }
  if (err instanceof ZodError) {
    const first = err.issues[0]
    return fail(
      first ? `Dữ liệu không hợp lệ: ${first.path.join('.')} - ${first.message}` : 'Dữ liệu không hợp lệ.',
      400,
      err.issues.map((i) => ({ path: i.path.join('.'), message: i.message }))
    )
  }
  if (err && typeof err === 'object' && 'code' in err) {
    const code = (err as { code?: string }).code
    if (['P1000', 'P1001', 'P1002', 'P1003', 'P1010', 'P1011', 'P2021', 'P2022'].includes(code ?? '')) {
      return fail('PostgreSQL chưa sẵn sàng hoặc schema cần migration. Thao tác chưa hoàn tất; hãy kiểm tra cấu hình database.', 503)
    }
    if (code === 'P2002') {
      return fail('Mã hoặc dữ liệu duy nhất đã tồn tại trong hệ thống.', 409)
    }
    if (code === 'P2025') {
      return fail('Không tìm thấy bản ghi yêu cầu.', 404)
    }
  }
  if (err instanceof Error && err.name === 'PrismaClientInitializationError') {
    return fail('Không thể kết nối PostgreSQL. Thao tác chưa hoàn tất; hãy kiểm tra cấu hình database.', 503)
  }
  if (err instanceof Error && err.message.startsWith('BUSINESS:')) {
    return fail(err.message.replace('BUSINESS:', '').trim(), 400)
  }
  console.error('[API_ERROR]', err)
  return fail('Đã xảy ra lỗi hệ thống. Vui lòng thử lại sau.', 500)
}

export function getPaginationParams(url: URL) {
  const page = Math.max(1, Number(url.searchParams.get('page') || '1') || 1)
  const pageSize = Math.min(100, Math.max(1, Number(url.searchParams.get('pageSize') || '20') || 20))
  const skip = (page - 1) * pageSize
  return { page, pageSize, skip }
}

export function getClientIp(req: Request): string {
  return req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || '127.0.0.1'
}
