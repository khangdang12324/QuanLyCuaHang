# Vũ Trang Computer • Quản lý cửa hàng

## Mở trong VS Code

1. Cài Node.js 22 hoặc 24 LTS kèm npm.
2. Giải nén và mở thư mục quanlycuahang có chứa package.json bằng File → Open Folder. Bạn cũng có thể mở quanlycuahang.code-workspace.
3. Chọn Terminal → New Terminal và chạy lần lượt hai lệnh sau. Lần đầu cần kết nối Internet để cài thư viện.

```sh
npm ci
npm run dev
```

Mở http://127.0.0.1:3000 hoặc địa chỉ hiện trong Terminal nếu cổng 3000 đang bận. Nhấn Ctrl+C để dừng. Những lần sau chỉ cần npm run dev hoặc nhấn F5 khi mở thư mục dự án.

Nếu PowerShell chặn npm.ps1 trên Windows, chọn terminal Command Prompt trong VS Code hoặc dùng npm.cmd thay cho npm.

## Kiểm tra

- Chạy npm test để kiểm tra các phép tính, phân vai, đặt hàng, ảnh và báo cáo.
- Chạy npm run build để tạo bản web tĩnh trong thư mục out.

## Mã nguồn

- app/page.tsx điều khiển các màn hình và dữ liệu trong phiên.
- app/direct.tsx và app/purchase.tsx quản lý đặt hàng và hộp đơn công ty.
- app/repair.tsx, app/photos.tsx và app/invoices.tsx xử lý sửa chữa, hình ảnh và hóa đơn.
- app/revenue.tsx và app/analytics.tsx hiển thị doanh thu và biểu đồ.
- app/style.css và app/modern.css định dạng giao diện.
- services/demo.ts chứa dữ liệu thử nghiệm.

## Phạm vi bản demo

Quản trị viên mặc định là Phúc Khang. Chọn Đổi vai trò để thử giao diện khác. Dữ liệu và ảnh chỉ tồn tại trong phiên, tải lại trang sẽ mất thay đổi. Chưa có cơ sở dữ liệu, đăng nhập thực, đồng bộ KiotViet hay gửi đơn tới đối tác thật. Hóa đơn PDF dùng để minh họa nội bộ. Chỉnh sửa bản này trên máy không tự cập nhật website đang chạy.
