# Tiến độ triển khai (PROGRESS.md)

## Đã hoàn thành — Giai đoạn Nền tảng ERP (`feat/erp-upgrade`)
- Thiết kế schema Prisma đầy đủ 40+ model (Multi-tenant, RBAC, Sản phẩm, Serial, Stock Ledger, Bán hàng/POS, Mua hàng, B2B, Workflow phê duyệt, Sửa chữa, Bảo hành, Build PC, Tài chính/Công nợ, Thông báo, AuditLog, Webhook).
- Seed dữ liệu mẫu thực tế: 3 doanh nghiệp độc lập, 20 nhân viên, 100 sản phẩm (có thông số Build PC), 200 serial, 100 khách hàng, 20 nhà cung cấp, 300 đơn bán, 100 đơn mua, 50 phiếu sửa chữa, 30 phiếu bảo hành, 30 giao dịch B2B, chi phí 12 tháng.
- Xây dựng đầy đủ API Route kiểm tra Auth, RBAC, tenant isolation và validate Zod.
- Bộ test tự động Vitest (15/15 test pass: unit + DB integration).

## Đã hoàn thành — Complete UI/UX Overhaul (`feat/ui-ux-overhaul`)
- Xây dựng Design System mới ([DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md)) theo phong cách Linear / Stripe / Vercel: light neutral canvas, dark slate dark mode, accent xanh dương, typography `Be Vietnam Pro` + `tabular-nums` + `font-mono`.
- Chuẩn hóa component `DataTable` tái sử dụng (`@tanstack/react-table@8`): tìm kiếm, sắp xếp, ẩn/hiện cột, sticky header, phân trang client/server, xuất Excel, skeleton loading, empty & error state.
- Thiết kế lại Application Shell (`ErpShell.tsx`): sidebar phân nhóm 7 khu vực theo quyền RBAC, indicator trái `3px`, thu gọn & mobile drawer, breadcrumb, `Ctrl+K`, company/branch switcher, notification popover, account menu.
- Thiết kế lại Dashboard BI dạng 5 tab: **Tổng quan, Bán hàng, Tài chính, Kho hàng, Kỹ thuật** với sparkline, tooltip công thức, preset `12 tháng` mặc định (tránh trống dữ liệu đầu năm), heatmap và action queues.
- Thiết kế lại POS console (lọc danh mục, phím tắt `F2`/`F9`, tính tiền thừa, khổ in A4/80mm/58mm, xác nhận QR thủ công) và Sửa chữa Kanban kéo thả kiểm soát theo state machine.
- Chuẩn hóa toàn bộ các trang danh sách: `/sales`, `/products`, `/inventory`, `/serials`, `/purchases`, `/warranty`, `/crm`, `/finance`, `/reports`, `/admin`, `/audit`, `/b2b`, `/directory`, `/pc-builder`.
- Kiểm thử trình duyệt thật bằng Playwright Chromium tại 5 kích thước (`1920x1080`, `1440x900`, `1366x768`, `768x1024`, `390x844`), kiểm tra dark mode, RBAC và lưu screenshot trong `docs/screenshots/`.
- Sửa 3 lỗi phát hiện qua screenshot thực tế: (1) icon tìm kiếm đè chữ trong `DataTable` do CSS chưa bọc `@layer components`; (2) Dashboard mặc định `"Năm nay"` trống dữ liệu vào ngày 01/01/2027 (bổ sung preset `"12 tháng"`); (3) lỗi 404 favicon (bổ sung `app/icon.svg`).

## Đã hoàn thành — Nâng cấp Hàng DIRECT & hoàn thiện nghiệp vụ (`feat/ui-ux-overhaul`)
- Mở rộng phân hệ **Hàng DIRECT** (`/direct`) giữ nguyên UI/sidebar/header/theme hiện có:
  - Schema Prisma `DirectItem` (đã sync cả SQLite `dev.db` và `prisma/schema.postgresql.prisma`): bổ sung `productId`, `sku`, `receivedQty`, `warehouseId`, `paidAmount`, `paymentMethod`, `serialNumbers`, `warrantyMonths`, `expectedAt`, `imagesJson`, `cancelReason`, `cancelledFrom`, cùng nhóm trạng thái đồng bộ độc lập (`syncStatus`, `syncError`, `syncRetries`, `lastSyncAt`).
  - Xử lý độc lập từng dòng sản phẩm (hỗ trợ tạo hàng loạt nhiều sản phẩm trong 1 phiếu `DH`/`YCSC` qua `prisma.$transaction`), nhập hàng một phần (`receivedQty`), thanh toán một phần/toàn bộ (kiểm soát không vượt tổng tiền), hủy kèm lý do (`cancelReason` + `cancelledFrom`), kiểm soát phiên bản (`version`) chống xung đột, tùy chọn đồng bộ tồn kho nguyên tử (`syncToStock=true`).
  - Bổ sung adapter `lib/kiotviet-adapter.ts` đọc biến môi trường (`KIOTVIET_CLIENT_ID`, `KIOTVIET_CLIENT_SECRET`, `KIOTVIET_RETAILER`), trả trạng thái `NOT_CONFIGURED` rõ ràng và **không giả lập đồng bộ thành công**.
  - Bổ sung xuất Excel (`app/api/direct/export/route.ts`) kiểm tra quyền `reports:export` và `cost:view`.
  - Nâng cấp `app/direct/page.tsx`: 8 thẻ thống kê bấm lọc, thanh lọc đa tiêu chí, bảng dữ liệu dày thông tin, khung chi tiết bên phải có timeline 6 bước + lịch sử + thao tác theo trạng thái + liên kết xem chi tiết sản phẩm.
- Đồng bộ nhân sự theo danh sách mới, đổi tên chi nhánh sang `Vũ Trang 115` (`VT-115`) & `Vũ Trang 90` (`VT-90`), Việt hóa nhãn giao diện qua `lib/vi-labels.ts`.
- Bổ sung upload/lưu ảnh sản phẩm trực tiếp trong CSDL (`/api/uploads`, `/api/uploads/[id]`), `ProductPhotoPicker`, `ProductDetailDrawer`, form tạo đơn mua hàng nhiều sản phẩm (`/purchases`) và trường ghi chú nội bộ trên `/repairs`.
- Sửa triệt để lỗi chồng lớp (stacking context / `z-index`) của Drawer & Modal trên `/direct`, `/purchases`, `ProductDetailDrawer`, `CommandPalette`, `ErpShell` và `ErpProvider`: thêm `components/erp/Portal.tsx` (mount qua `createPortal(..., document.body)` + khóa cuộn nền + phím `Escape`), bổ sung hệ thống biến `--z-*` thống nhất trong `app/globals.css`, sửa cắt chữ timeline ở mobile/laptop.
- Tạo bộ seed dữ liệu DEMO an toàn, idempotent (`prisma/seed-direct.ts`, `prisma/seed-demo.ts`, `prisma/seed-performance.ts`, `prisma/cleanup-demo.ts` + scripts `db:seed:demo`, `db:seed:direct`, `db:seed:performance`, `db:cleanup:demo`): **502 dòng Hàng DIRECT** đúng theo số liệu ảnh cũ (`NEEDED: 4`, `ORDERED: 15`, `RECEIVED: 35`, `INVOICED: 260`, `DONE: 161`, `CANCELLED: 27`), **8 lỗi đồng bộ mô phỏng** nằm trong 502 dòng đó, **32 mã phiếu nhiều sản phẩm** xử lý độc lập, case nhập hàng một phần (6/10), thanh toán một phần (4tr/10tr), hàng quá hạn, 6 lý do hủy, cùng **3 kho chuyên dụng DEMO** (`Kho hàng cũ`, `Kho linh kiện sửa chữa`, `Kho bảo hành`) và **80 sản phẩm kho cũ**. Bảo toàn toàn bộ dữ liệu hiện có (bao gồm `DH01113`).
- Sửa fixture `tests/direct-api.test.ts` sử dụng `User` thật trong DB và assert ghi `AuditLog` thành công (hết hẳn cảnh báo foreign key constraint).
- Sửa nhãn hiển thị trên trang đăng nhập `/login` sang **Admin**, **Quản lý**, **Nhân viên** (giữ nguyên tên thật nhân viên trong hệ thống).
- Kiểm thử trình duyệt thật Playwright Chromium trên `http://127.0.0.1:3005` (`scripts/verify-direct-and-ui.mjs`): `dialogParentIsBody=true`, `dialogZ=110 > headerZ=30 > thZ=10`, `topHitInsideDrawer=true`, `midHitInsideDrawer=true`, `drawerRightClipped=false`, `pageHorizontalOverflow=false`, `mobileOverflow=false`, lưu screenshots tại `artifacts/screenshots/ui-fixes/`.
- Đo hiệu năng API thực tế (503 dòng DIRECT): list `47ms`, lọc `ORDERED` `32ms`, `INVOICED` `29ms`, `SYNC_ERROR` `21ms`, tìm `Brother` `27ms`, `/api/dashboard` `591ms`.
- Kiểm tra thực tế sau chỉnh sửa: `npm run typecheck` PASS, `npm test` PASS (7/7 file, 22/22 test), `npm run build` PASS (55/55 route).

## Hạng mục có thể mở rộng tiếp
- Cấu hình thông tin API KiotViet thật trong `.env` để kích hoạt đồng bộ hai chiều.
- Nhập sản phẩm hàng loạt từ file Excel (.xlsx) trên giao diện `/products`.
- Tích hợp Socket.IO / SSE server đẩy thông báo realtime tức thời.
- Tích hợp cổng ngân hàng / hóa đơn điện tử khi có API chính thức. (Tạm thời không triển khai Zalo OA và GMF.)
