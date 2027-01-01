import '@fontsource/be-vietnam-pro/400.css'
import '@fontsource/be-vietnam-pro/500.css'
import '@fontsource/be-vietnam-pro/600.css'
import '@fontsource/be-vietnam-pro/700.css'
import './globals.css'
import type { Metadata } from 'next'
import { ErpProvider } from '@/components/erp/ErpProvider'

export const runtime = 'nodejs'

export const metadata: Metadata = {
  title: 'QuanLyCuaHang ERP • Hệ thống quản trị doanh nghiệp máy tính',
  description:
    'Nền tảng ERP, POS, kho serial, giao dịch B2B, sửa chữa, bảo hành và Build PC đa doanh nghiệp.',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" suppressHydrationWarning>
      <body>
        <ErpProvider>{children}</ErpProvider>
      </body>
    </html>
  )
}
