# Tiến độ triển khai (PROGRESS.md)

## Đã hoàn thành
- Khởi tạo Git, sao lưu bản gốc tại commit `main` và phát triển trên nhánh `feat/erp-upgrade`.
- Thiết kế schema Prisma đầy đủ 40+ model (Multi-tenant, RBAC, Sản phẩm, Serial, Stock Ledger, Bán hàng/POS, Mua hàng, B2B, Workflow phê duyệt, Sửa chữa, Bảo hành, Build PC, Tài chính/Công nợ, Thông báo, AuditLog, Webhook).
- Seed dữ liệu mẫu thực tế: 3 doanh nghiệp độc lập, 20 nhân viên, 100 sản phẩm (có thông số Build PC), 200 serial, 100 khách hàng, 20 nhà cung cấp, 300 đơn bán, 100 đơn mua, 50 phiếu sửa chữa, 30 phiếu bảo hành, 30 giao dịch B2B, chi phí 12 tháng.
- Xây dựng đầy đủ API Route kiểm tra Auth, RBAC, tenant isolation và validate Zod.
- Giao diện SaaS ERP responsive (sáng/tối, sidebar thu gọn, Ctrl+K Global Search, chuyển đổi công ty/chi nhánh, trung tâm thông báo).
- Dashboard doanh thu với 20 KPI, 14 biểu đồ & heatmap, bảng tổng hợp và bộ lọc đồng bộ dữ liệu thật từ DB.
- Các trang nghiệp vụ đầy đủ: `/login`, `/`, `/pos`, `/sales`, `/purchases`, `/b2b`, `/directory`, `/products`, `/inventory`, `/serials`, `/repairs`, `/warranty`, `/warranty-lookup`, `/pc-builder`, `/crm`, `/finance`, `/reports`, `/admin`, `/audit`, `/settings`.
- Bộ test tự động Vitest (unit + DB integration).

## Hạng mục có thể mở rộng tiếp
- Chạy Playwright E2E test tự động trên trình duyệt thật.
- Tích hợp Socket.IO / SSE server riêng cho thông báo đẩy realtime tức thời.
- Kết nối cổng ngân hàng / hóa đơn điện tử / Zalo OA khi có thông tin hợp đồng API chính thức.
- Tích hợp AI phân tích doanh thu & dự báo nhập hàng khi cấu hình LLM API.
- Import sản phẩm hàng loạt từ file Excel (.xlsx) trên giao diện `/products`.
