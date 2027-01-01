# Triển khai Vercel

Local vẫn dùng SQLite. Vercel dùng PostgreSQL; `build:vercel` tạo Prisma Client từ `prisma/postgresql/schema.prisma`. Chỉ khi là build production trên Vercel và `DEMO_ROLE_LOGIN=true`, script sẽ áp migration rồi tạo dữ liệu DEMO nếu database trống.

## Cấu hình dự án

- Framework: Next.js; build command đã đặt trong `vercel.json`.
- `DATABASE_URL`: chuỗi kết nối PostgreSQL do nhà cung cấp cấp, đặt trong Environment Variables của Vercel.
- `DEMO_ROLE_LOGIN=true` chỉ bật selector không mật khẩu cho ba tài khoản/tổ chức DEMO; trên production, bật cờ này cũng khởi tạo schema và dữ liệu giả lập nếu database trống. Không bật với dữ liệu doanh nghiệp thật.
- `LOCAL_DEMO_LOGIN=false`, `ALLOW_DEMO_MODE=false`, `FORCE_INSECURE_COOKIE=false`.
- `WEBHOOK_SIGNING_SECRET`: giá trị bí mật riêng cho bản online.
- Preview phải dùng cơ sở dữ liệu riêng nếu cần thử thao tác ghi.

## Trước lần triển khai đầu tiên

1. Kết nối Vercel với PostgreSQL riêng dành cho DEMO và đặt `DEMO_ROLE_LOGIN=true` trong Production.
2. Khi build, ứng dụng tự chạy migration trên database mới rồi seed dữ liệu tổng hợp. Bootstrap dừng nếu phát hiện bảng ứng dụng chưa được quản lý bởi migration, dữ liệu có sẵn chưa có dấu seed DEMO, hoặc tích hợp KiotViet thật đang bật; không dùng reset hay ghi đè dữ liệu.
3. Để triển khai dùng mật khẩu doanh nghiệp, giữ `DEMO_ROLE_LOGIN` tắt. Không bật selector DEMO trên database doanh nghiệp thật hoặc database đang dùng chung.
4. Kiểm tra chọn vai trò, đăng nhập và thao tác dữ liệu trên URL production.

Không đưa `.env`, tệp SQLite hoặc bản sao lưu vào gói triển khai. `.vercelignore` loại các tệp này khỏi lần tải lên qua CLI. Không lưu dữ liệu lâu dài vào ổ đĩa của Vercel Function.
