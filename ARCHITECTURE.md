# Kiến trúc hệ thống (Modular Monolith)

- **Frontend / Fullstack:** Next.js 16 App Router, React 19, TypeScript strict mode, Tailwind CSS v4, Lucide Icons, Recharts.
- **Database:** Prisma ORM 6 (`prisma/schema.prisma` SQLite cho local zero-config; `prisma/schema.postgresql.prisma` đồng bộ sẵn cho PostgreSQL production).
- **Xác thực & RBAC:** Session lưu DB (`Session` table) + cookie `HttpOnly`, `SameSite=Lax`, mật khẩu băm bằng Node `crypto.scrypt` + `timingSafeEqual`.
- **Multi-tenant:** Mọi bảng nghiệp vụ đều gắn `companyId` (và `branchId` khi cần). Server luôn xác minh `companyId`/`branchId` từ `AuthContext`, không tin tưởng ID từ client.
- **Nghiệp vụ chính:**
  - `lib/inventory-service.ts`: Stock Ledger nguyên tử trong database transaction, giá vốn bình quân gia quyền, chặn tồn kho âm.
  - `lib/state-machines.ts`: Kiểm soát chuyển trạng thái hợp lệ cho B2B, Sửa chữa, Bảo hành.
  - `lib/pc-compat.ts`: Kiểm tra tương thích phần cứng Build PC (ERROR / WARNING / UNKNOWN).
  - `lib/webhook.ts`: Sẵn sàng tích hợp n8n với chữ ký HMAC-SHA256.
  - `lib/audit.ts`: Nhật ký hoạt động & trung tâm thông báo lưu DB.
