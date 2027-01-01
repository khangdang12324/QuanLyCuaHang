# Changelog

## v2.2.0 — 2027-01-01 (`feat/ui-ux-overhaul`)
- Hoàn thiện phân hệ **Hàng DIRECT** (`/direct`) giữ nguyên UI/sidebar/header/theme hiện có:
  - Mở rộng `DirectItem` trong `prisma/schema.prisma` và `prisma/schema.postgresql.prisma` (số lượng thực nhập, kho nhận, thanh toán, serial, bảo hành, ảnh, lý do hủy, trạng thái đồng bộ KiotViet độc lập).
  - Thêm `lib/kiotviet-adapter.ts` (đọc env, không hardcode secret, không giả lập đồng bộ).
  - Nâng cấp `app/api/direct/route.ts` (lọc server-side, tạo đơn nhiều dòng), `app/api/direct/[id]/route.ts` (nhập một phần, giới hạn thanh toán, sync/quarantine, `syncToStock`, `logAudit`), và thêm `app/api/direct/export/route.ts` (xuất `.xlsx`).
  - Nâng cấp `app/direct/page.tsx` với 8 thẻ KPI lọc, bộ lọc đầy đủ, drawer chi tiết bên phải, timeline 6 bước, modal tạo nhiều dòng có đính kèm ảnh, và modal chuyển bước.
- Thêm lưu/phục vụ ảnh sản phẩm trong CSDL (`/api/uploads`, `/api/uploads/[id]`), `ProductPhotoPicker`, `ProductDetailDrawer`, nâng cấp `/purchases` & `/products`, thêm ghi chú nội bộ trên `/repairs`.
- Đồng bộ nhân sự, cập nhật chi nhánh `Vũ Trang 115` / `Vũ Trang 90`, Việt hóa nhãn UI qua `lib/vi-labels.ts`.

## v2.1.0 — 2027-01-01 (`feat/ui-ux-overhaul`)
- Complete UI/UX Overhaul theo phong cách Enterprise SaaS (Linear / Stripe / Vercel).
- Thêm `DESIGN_SYSTEM.md`, design tokens mới trong `app/globals.css` (`@layer components`), light/dark mode hoàn chỉnh.
- Thêm `components/erp/DataTable.tsx` (`@tanstack/react-table@8`) và áp dụng đồng bộ cho toàn bộ trang danh sách.
- Thiết kế lại `ErpShell.tsx` với sidebar phân nhóm 7 khu vực theo RBAC, account menu, notification popover, mobile drawer.
- Thiết kế lại Dashboard BI dạng 5 tab với sparklines và preset cuộn `12 tháng`.
- Thiết kế lại POS (category pills, phím tắt `F2`/`F9`, tính tiền thừa) và Sửa chữa Kanban kéo thả theo state machine.
- Thêm `app/icon.svg` để xử lý lỗi 404 favicon.
- Kiểm thử trình duyệt thật bằng Playwright và lưu 24+ screenshots tại `docs/screenshots/`.

## v2.0.0 — 2026-12-31 (`feat/erp-upgrade`)
- Nâng cấp toàn diện từ bản demo tĩnh lên kiến trúc ERP Full-stack Next.js App Router + Prisma ORM.
- Thêm Multi-tenant (3 công ty demo độc lập), RBAC 40+ quyền, Session DB, AuditLog.
- Thêm Stock Ledger nguyên tử, quản lý Serial & vòng đời thiết bị.
- Thêm POS, Đơn bán, Mua hàng, B2B Inbox + Company Directory có QR kết nối.
- Thêm Dashboard doanh thu 20 KPI & 14 biểu đồ, Sửa chữa Kanban, Bảo hành công khai, Build PC thông minh, Tài chính/Công nợ và Xuất Excel (.xlsx).
