# QuanLyCuaHang ERP

## DIRECT — thay VT Sync, tiếp tục dùng KiotViet

Mở `/direct` hoặc chọn **DIRECT · Đặt hàng** trong menu. Mỗi yêu cầu là một món hàng, gắn mã DH/YCSC; nhiều món có thể dùng chung mã phiếu.

Luồng: Chờ đặt → Đã đặt/chờ nhập → Đã nhập/chờ hóa đơn → Đã hóa đơn/chờ thanh toán → Hoàn tất. Hủy/từ chối phải có lý do. Nhật ký lưu người thao tác, thời gian và chứng từ; cập nhật đồng thời được kiểm soát bằng phiên bản phiếu.

**Chưa kết nối API KiotViet.** Nhân viên thực hiện nhập kho, lập hóa đơn và thu tiền trên KiotViet rồi nhập mã chứng từ vào app. DIRECT không tự thay đổi tồn kho, sổ quỹ hoặc dữ liệu KiotViet. Chưa có nhập Excel trong màn hình này. Dữ liệu ERP mẫu không phải dữ liệu công ty thật.

Quyền xem: `purchase:view`, `repair:view` hoặc `sales:view`. Quyền tạo yêu cầu: `purchase:create`, `repair:edit` hoặc `sales:create`. Xác nhận đặt NCC cần `purchase:create`, nhận hàng cần `purchase:receive`, hóa đơn/thanh toán cần `finance:create`, hủy cần `purchase:approve`. Giá nhập chỉ trả về với `cost:view`. Dữ liệu giới hạn theo công ty và chi nhánh đang làm việc.

### Chạy local để sử dụng hằng ngày

Dừng server dev trước khi build. Dùng bản đã biên dịch để không phải chờ biên dịch mỗi lần mở trang:

```sh
npm run build
npm run start:local
```

Mở `http://127.0.0.1:3000/direct`. Những lần sau chỉ cần `npm run start:local`; sau khi thay mã nguồn cần build lại. Dùng `npm.cmd` nếu PowerShell chặn `npm.ps1`. Khi nâng cấp schema, dừng server trước `npm run db:generate` trên Windows để tránh khóa DLL; sao lưu DB trước `npm run db:push`. Không chạy seed trên dữ liệu công việc đang dùng.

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

### Đổi tài khoản demo khi chạy local

Đặt `LOCAL_DEMO_LOGIN=true` trong `.env`, rồi khởi động lại server. Mở `/login` và bấm tài khoản để đăng nhập ngay; menu người dùng có mục **Đổi tài khoản**. Chế độ này chỉ áp dụng email `@demo.local` trên `localhost` hoặc `127.0.0.1`. Đặt lại `LOCAL_DEMO_LOGIN=false` để tắt; mật khẩu tài khoản không bị thay đổi.
