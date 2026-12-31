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

## Hạng mục có thể mở rộng tiếp
- Nhập sản phẩm hàng loạt từ file Excel (.xlsx) trên giao diện `/products`.
- Tải lên & lưu trữ ảnh trước/sau sửa chữa trên server/object storage thật.
- Tích hợp Socket.IO / SSE server đẩy thông báo realtime tức thời.
- Tích hợp cổng ngân hàng / hóa đơn điện tử khi có API chính thức. (Tạm thời không triển khai Zalo OA và GMF.)
