# Quickstart: Kiểm chứng F04

Chi tiết request và response: [contracts/doctor-api.md](./contracts/doctor-api.md).

## Chuẩn bị

Cần Node.js 20 và Docker đang chạy. Test **xóa sạch** cơ sở dữ liệu, nên dùng CSDL riêng (HT-GAP-14).

```bash
npm ci
docker compose up -d db
docker compose exec db createdb -U medbook medbook_test
docker compose exec db createdb -U medbook medbook_e2e
```

Nếu báo CSDL đã tồn tại thì bỏ qua.

## 1. Kiểm tra tự động

```bash
export DATABASE_URL="postgres://medbook:medbook@localhost:55432/medbook_test"
npm run lint
npm run test:legacy
npm test
npm run test:trace
node scripts/check-da-traceability.js
git diff --stat main -- tests/api.test.js tests/waitlist.test.js tests/regression tests/e2e package.json
```

Kết quả mong đợi: mọi lệnh đạt; lệnh cuối không cho thấy test cũ nào bị sửa và `dependencies` không đổi. File E2E mới có thể xuất hiện trong danh sách.

E2E, không đặt `DATABASE_URL` để Playwright dùng `medbook_e2e`:

```bash
env -u DATABASE_URL npm run test:e2e
```

## 2. Chạy tay

Chạy `docker compose up --build`, mở <http://localhost:4300>. Nhập tay email `hung.bs@medbook.local`, mật khẩu demo chung.

| # | Thao tác | Mong đợi | Truy vết |
| --- | --- | --- | --- |
| 1 | Thêm ca 13:00–15:00, 30 phút, cho thứ của ngày kia | Ca hiện trong lịch tuần | DA-AC-1.1 |
| 2 | Thêm ca 14:00–16:00 cùng thứ | Từ chối, nêu ca 13:00–15:00 | DA-AC-1.2 |
| 3 | Sinh khung cho ngày kia | Tạo 4, bỏ qua 0 | DA-AC-2.1 |
| 4 | Sinh lại | Tạo 0, bỏ qua 4 | DA-AC-2.6 |
| 5 | Đăng nhập An, đặt khung 13:00 ngày kia | Thành công | DA-FR-011 |
| 6 | Bác sĩ báo nghỉ cả ngày kia | Từ chối, liệt kê lịch của An, không có số điện thoại | DA-AC-3.2 |
| 7 | Bác sĩ báo nghỉ 14:00–15:00 ngày kia | Thành công, đóng 2 khung | DA-AC-3.1 |
| 8 | Nhân viên Mai mở lại khung 14:00 | Từ chối vì bác sĩ đang nghỉ | DA-AC-4.7 |
| 9 | Khởi động lại `app`, xem lịch bác sĩ | Ca, kỳ nghỉ và khung đóng còn nguyên | DA-FR-021 |
| 10 | Mai thêm Linh vào danh sách chờ Tim mạch; bác sĩ hủy kỳ nghỉ | Linh nhận đúng một đề xuất, khung 14:00 | DA-AC-5.6 |
| 11 | Bác sĩ xóa ca | Khung trống bị gỡ, lịch của An còn | DA-AC-1.7 |
| 12 | An hủy lịch | Hủy thành công; khung 13:00 không trống lại; lịch đã hủy vẫn hiện | DA-AC-1.10 |

Ở bước 10, Linh không được có lịch hẹn khác lúc 14:00 ngày kia.

## 3. Đồng thời

Các test đồng thời chạy trong `npm test`, mỗi cặp ít nhất 20 lần (DA-SC-003): báo nghỉ/đặt lịch, báo nghỉ/nhận đề xuất, báo nghỉ/sinh khung, hai kỳ nghỉ
chồng lấn, hai lượt sinh, hai ca chồng lấn, xóa ca/đặt lịch, xóa ca/hủy lịch, báo nghỉ/nhân viên mở khung. Sau mỗi lần kiểm tra hai điều: không có response 500; không có lịch hẹn đang hoạt
động hay khung trống nào chồng lấn kỳ nghỉ.
