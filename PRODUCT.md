# Công việc cửa hàng · DIRECT

App thay VT Sync DIRECT, tiếp tục sử dụng KiotViet cho kho, hóa đơn và thu tiền. Chưa có API KiotViet.
Người dùng theo dõi từng món hàng theo mã DH/YCSC: cần đặt, đã đặt, đã nhập, đã hóa đơn, hoàn tất hoặc hủy có lý do.
Mọi xác nhận trong DIRECT là thủ công, lưu người thực hiện, thời gian và chứng từ; không ghi vào sổ kho hay thu chi độc lập.
Giữ hệ thống giao diện hiện hữu trong DESIGN_SYSTEM.md. Màn hình phục vụ thao tác hàng ngày trên desktop và điện thoại.
Chỉ dùng dữ liệu công ty được cung cấp; không suy diễn dữ liệu thật từ ảnh minh họa.

## Tài khoản dùng thử và nhân sự
- Màn đăng nhập local chỉ có ba tài khoản chung: Nhân viên, Quản lý, Admin. Các tài khoản demo thừa đã được khóa, không xóa dữ liệu lịch sử.
- Danh sách nhân sự là hồ sơ độc lập với tài khoản đăng nhập, lưu theo doanh nghiệp ở `SystemSetting` khóa `staff-roster`, hiển thị tại `/staff`.
- Nhân sự từ ảnh: Minh Trang và Nguyen Anh Vu là Sếp; Hoàng Long và Thái Máy Tính Đà Lạt là Quản lý; bảy người còn lại là Nhân viên. “Minh Trang” bị cắt tên và “Bạn” là tên hiển thị trong ảnh, chưa tự suy đoán danh tính.
- Giao diện ưu tiên nhãn tiếng Việt; mã nội bộ vẫn giữ nguyên để bảo toàn dữ liệu.
