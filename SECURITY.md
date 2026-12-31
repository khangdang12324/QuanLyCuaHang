# Chính sách bảo mật (SECURITY.md)

- Mật khẩu băm bằng `scrypt` với salt ngẫu nhiên 16 bytes, xác minh bằng `crypto.timingSafeEqual`.
- Cookie phiên `HttpOnly`, `SameSite=Lax`, tự bật `Secure` trên production HTTPS.
- Chống truy cập chéo tenant (IDOR): Mọi truy vấn API đều gắn điều kiện `companyId: ctx.companyId` lấy từ session server.
- Chống chỉnh giá từ client: Khi bán hàng POS với `productId`, server tự lấy giá bán và giá vốn từ database.
- Bảo mật dữ liệu đối tác B2B: `internalCostPrice`, `internalNote` và tin nhắn `isInternal` bị lọc hoàn toàn trước khi trả cho công ty đối tác.
- Trang tra cứu bảo hành công khai (`/warranty-lookup`) chỉ trả mã BH, tên sản phẩm, serial và trạng thái — tuyệt đối không lộ tên, SĐT hay địa chỉ khách hàng.
- Rate limiting in-memory trên `/api/auth/login` và `/api/warranty/public`.
- Nhật ký AuditLog tự động che các trường nhạy cảm (`password`, `passwordHash`, `token`, `secret`).
