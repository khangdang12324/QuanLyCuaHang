# Triển khai Vercel

Local vẫn dùng SQLite. Vercel dùng PostgreSQL riêng; `build:vercel` tạo Prisma Client từ `prisma/schema.postgresql.prisma`, rồi build Next.js. Không chạy seed hoặc sửa dữ liệu trong lúc build.

## Cấu hình dự án

- Framework: Next.js; build command đã đặt trong `vercel.json`.
- `DATABASE_URL`: chuỗi kết nối PostgreSQL do nhà cung cấp cấp, đặt trong Environment Variables của Vercel.
- `LOCAL_DEMO_LOGIN=false`, `ALLOW_DEMO_MODE=false`, `FORCE_INSECURE_COOKIE=false`.
- `WEBHOOK_SIGNING_SECRET`: giá trị bí mật riêng cho bản online.
- Preview phải dùng cơ sở dữ liệu riêng nếu cần thử thao tác ghi.

## Trước lần triển khai đầu tiên

1. Kết nối tài khoản Vercel và tạo/kết nối PostgreSQL.
2. Khởi tạo schema ở database mới bằng `npx prisma db push --schema=prisma/schema.postgresql.prisma` sau khi kiểm tra đúng database đích. Không dùng `--force-reset` hoặc `--accept-data-loss`.
3. Chuyển dữ liệu cần sử dụng từ local hoặc tạo dữ liệu công ty và tài khoản ban đầu. Schema trống chưa đủ để đăng nhập. Không chạy seed demo lên dữ liệu thật; không sao chép phiên đăng nhập cũ hoặc giữ mật khẩu demo cho bản công khai.
4. Triển khai bằng `vercel --prod`, kiểm tra đăng nhập và lưu/đọc dữ liệu trên URL được trả về.

Không đưa `.env`, tệp SQLite hoặc bản sao lưu vào gói triển khai. `.vercelignore` loại các tệp này khỏi lần tải lên qua CLI. Không lưu dữ liệu lâu dài vào ổ đĩa của Vercel Function.
