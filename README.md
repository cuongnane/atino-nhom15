# Atino – Nhóm 15

Website bán hàng thời trang nam phục vụ bài tập lớn môn **Quản lý dự án Công nghệ thông tin**.

- **Khách hàng** có thể lọc sản phẩm theo màu và size, áp mã giảm giá, đặt hàng, theo dõi đơn và đánh giá sản phẩm.
- **Quản trị viên** có thể quản lý sản phẩm, tồn kho theo SKU, voucher, đơn hàng và doanh thu.

Dự án sử dụng React, TypeScript, Node.js, Express và PostgreSQL nhúng qua PGlite.

## Chạy trên máy

Cài Node.js 24, sau đó chạy các lệnh sau trong thư mục dự án.

```bash
npm ci
npm start
```

Mở [localhost:3015](http://localhost:3015). Trên Windows, bạn cũng có thể nhấp đúp `CHAY-ATINO.cmd`. Dữ liệu mẫu được tạo tự động khi chạy lần đầu.

## Tài khoản demo

| Vai trò | Email | Mật khẩu |
| --- | --- | --- |
| Khách hàng | khach@atino.test | AtinoKhach15! |
| Quản trị viên | admin@atino.test | AtinoAdmin15! |

Thử đặt hàng bằng mã `ATINO10` và chọn thanh toán khi nhận hàng (COD). VNPay Demo chỉ mô phỏng thanh toán. VNPay Sandbox và email cần cấu hình riêng.

Chạy `npm test` để kiểm thử API trên cơ sở dữ liệu tạm.

> Bản demo chỉ dành cho localhost. Dùng dữ liệu giả và không dùng tài khoản mẫu cho hệ thống thật.
