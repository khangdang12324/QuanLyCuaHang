# Triển khai Vercel

Local vẫn dùng SQLite. Vercel dùng PostgreSQL riêng; `build:vercel` tạo Prisma Client từ `prisma/schema.postgresql.prisma`, rồi build Next.js. Không chạy seed hoặc sửa dữ liệu trong lúc build.

## Cấu hình dự án

- Framework: Next.js; build command đã đặt trong `vercel.json`.
- `DATABASE_URL`: chuỗi kết nối PostgreSQL do nhà cung cấp cấp, đặt trong Environment Variables của Vercel.
- `DEMO_ROLE_LOGIN=true` chỉ bật selector không mật khẩu cho ba tài khoản/tổ chức DEMO được seed riêng; không bật với dữ liệu doanh nghiệp thật.
- `LOCAL_DEMO_LOGIN=false`, `ALLOW_DEMO_MODE=false`, `FORCE_INSECURE_COOKIE=false`.
- `WEBHOOK_SIGNING_SECRET`: giá trị bí mật riêng cho bản online.
- Preview phải dùng cơ sở dữ liệu riêng nếu cần thử thao tác ghi.

## Trước lần triển khai đầu tiên

1. Kết nối tài khoản Vercel và tạo/kết nối PostgreSQL.
2. Khởi tạo schema ở database mới bằng `npx prisma db push --schema=prisma/schema.postgresql.prisma` sau khi kiểm tra đúng database đích. Không dùng `--force-reset` hoặc `--accept-data-loss`.
3. Để chạy bản trình diễn không mật khẩu, dùng PostgreSQL riêng chỉ chứa dữ liệu giả lập và chạy `npm run db:demo:cloud` sau khi cấu hình các biến xác nhận seed trong `.env`. Script từ chối dữ liệu không khớp tenant DEMO, không ghi đè user khác và không seed khi có thông tin tích hợp KiotViet thật. Sau khi seed thành công mới bật `DEMO_ROLE_LOGIN=true`.
4. Để triển khai dùng mật khẩu doanh nghiệp, giữ `DEMO_ROLE_LOGIN` tắt và tự tạo/cấp quyền tài khoản ban đầu. Không bật selector DEMO trên dữ liệu công ty thật hoặc cơ sở dữ liệu đang dùng chung.
5. Triển khai bằng `vercel --prod`, kiểm tra đăng nhập và lưu/đọc dữ liệu trên URL được trả về.

Không đưa `.env`, tệp SQLite hoặc bản sao lưu vào gói triển khai. `.vercelignore` loại các tệp này khỏi lần tải lên qua CLI. Không lưu dữ liệu lâu dài vào ổ đĩa của Vercel Function.
