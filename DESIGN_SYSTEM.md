# Design System — QuanLyCuaHang ERP

Phong cách thiết kế lấy cảm hứng từ **Linear, Stripe Dashboard, Vercel Dashboard và Shopify Admin**: tối giản, sắc nét, mật độ dữ liệu cao cho doanh nghiệp, hỗ trợ đầy đủ **Light Mode** và **Dark Mode**.

## 1. Color Tokens (`app/globals.css`)
- **Canvas:** `#f6f7f9` (Light) / `#0a0f1c` (Dark)
- **Surface:** `#ffffff` (Light) / `#111827` (Dark)
- **Primary Accent:** `#2563eb` (Blue 600) / `#3b82f6` (Dark)
- **Sidebar:** Light neutral `#fbfcfd` (Light) / `#0d1322` (Dark) với đường viền `1px` sắc nét và indicator trái `3px`.
- **Semantic:** Success `#059669`, Warning `#d97706`, Danger `#dc2626`.

## 2. Typography
- Font chính: **Be Vietnam Pro** (đầy đủ dấu tiếng Việt), `font-size: 13.5px`.
- Mọi con số tiền tệ VND và chỉ số thống kê sử dụng `tabular-nums` để căn thẳng cột.
- Mã chứng từ (`SO...`, `PO...`, `SC...`, `BH...`, `B2B-...`, `SN-...`) dùng `font-mono`.

## 3. Core Components (`components/erp/`)
- `ErpShell.tsx`: Sidebar phân nhóm 7 khu vực theo quyền RBAC, thu gọn được, mobile drawer, breadcrumb, `Ctrl+K`, company/branch switcher, notification popover, account menu.
- `DataTable.tsx`: Bảng dữ liệu tái sử dụng dựa trên `@tanstack/react-table` — tìm kiếm, sắp xếp, ẩn/hiện cột, sticky header, phân trang client/server, xuất Excel, skeleton loading, empty & error state, hỗ trợ bàn phím.
- `ui.tsx`: `PageHeader`, `StatusBadge` (có status dot), `StatChip`, `EmptyState`, `LoadingState` (skeleton), `ErrorBanner`, helper `formatMoney`/`formatCompactMoney`.
- `CommandPalette.tsx`: Tìm kiếm toàn hệ thống (`Ctrl+K`) có debounce và lọc quyền phía server.

## 4. Layout Principles
- Không nhồi nhét toàn bộ BI chart vào 1 trang — Dashboard tách thành 5 tab: **Tổng quan, Bán hàng, Tài chính, Kho hàng, Kỹ thuật**.
- Không dùng gradient tràn lan, không dùng emoji thay cho icon nghiệp vụ (toàn bộ icon từ `lucide-react`).
- Không hardcode tên công ty/chi nhánh/nhân viên hay số liệu thống kê.
