# QuanLyCuaHang ERP

Hệ thống quản trị doanh nghiệp (ERP), bán hàng (POS), quản lý kho & serial, giao dịch B2B hai chiều, dịch vụ sửa chữa, bảo hành và Build PC thông minh dành cho các doanh nghiệp kinh doanh máy tính, laptop, linh kiện và phụ kiện.

## Khởi chạy nhanh trên máy tính

Yêu cầu: **Node.js 22+** (hoặc 24 LTS).

```bash
npm ci
cp .env.example .env
npx prisma generate
npx prisma db push
npm run db:seed
npm run dev
```

Mở trình duyệt tại: `http://127.0.0.1:3000`

## Tài khoản demo (chỉ dùng cho môi trường phát triển)

Mật khẩu chung cho tất cả tài khoản demo: `Demo@2026!`

| Email | Vai trò | Doanh nghiệp |
| --- | --- | --- |
| `admin@demo.local` | Chủ doanh nghiệp (đa công ty) | Minh Phát Tech + Hoàng Gia |
| `manager.q3@demo.local` | Quản lý chi nhánh Q.3 | Minh Phát Tech |
| `sales1@demo.local` | Nhân viên bán hàng (ẩn giá vốn/LN) | Minh Phát Tech |
| `warehouse1@demo.local` | Thủ kho | Minh Phát Tech |
| `tech1@demo.local` | Kỹ thuật viên | Minh Phát Tech |
| `accountant@demo.local` | Kế toán trưởng | Minh Phát Tech |
| `purchaser@demo.local` | Chuyên viên mua hàng | Minh Phát Tech |
| `hoanggia@demo.local` | Chủ doanh nghiệp | Hoàng Gia Computer |
| `namviet@demo.local` | Chủ doanh nghiệp | Nam Việt Digital |

> **Lưu ý:** Không chạy `db:seed` trên môi trường production. Script seed tự động từ chối chạy khi `NODE_ENV=production`.

## Lệnh kiểm thử & Build

```bash
npm run typecheck    # Kiểm tra TypeScript strict mode
npm test             # Chạy bộ test Vitest (unit + DB integration)
npm run build        # Build production Next.js
```

## Triển khai Docker & PostgreSQL

```bash
npm run db:sync-pg   # Đồng bộ prisma/schema.postgresql.prisma
docker compose up -d
```

## Tài liệu chi tiết

- [ARCHITECTURE.md](./ARCHITECTURE.md)
- [DATABASE.md](./DATABASE.md)
- [API.md](./API.md)
- [SECURITY.md](./SECURITY.md)
- [PROGRESS.md](./PROGRESS.md)
- [CHANGELOG.md](./CHANGELOG.md)
