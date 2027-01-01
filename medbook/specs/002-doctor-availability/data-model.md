# Phase 1 Data Model: Quản lý lịch làm việc của bác sĩ (F04)

Lý do của từng lựa chọn nằm ở [research.md](./research.md). Mọi thay đổi nằm trong `src/db/migrate.js`, chạy lại nhiều lần không lỗi.

## 1. `users` (sửa)

| Thay đổi | Chi tiết |
| --- | --- |
| CHECK `role` | Thêm `'doctor'` |
| `doctor_id` | integer, null, FK → `doctors(id)` |
| Index `one_account_per_doctor` | unique (`doctor_id`) khi khác null — mỗi hồ sơ tối đa một tài khoản |

Tài khoản `doctor` chưa có `doctor_id` là dữ liệu sai; service từ chối mọi thao tác lịch (Edge Cases, DA-FR-001).

## 2. `doctor_shifts` (mới) — Ca làm việc

| Cột | Kiểu | Ghi chú |
| --- | --- | --- |
| `id` | serial | PK |
| `doctor_id` | integer, not null | FK → `doctors(id)` |
| `weekday` | smallint, not null | 1–7, 1 = thứ Hai (`isodow`) |
| `start_time`, `end_time` | time, not null | CHECK `end_time > start_time` |
| `slot_minutes` | smallint, not null, mặc định 30 | CHECK 10–120 (DA-BR-09) |

`no_overlapping_shifts`: EXCLUDE theo bác sĩ, thứ và khoảng giờ (DA-FR-006). Điều kiện "ca không ngắn hơn một khung" do service kiểm tra.

## 3. `doctor_leaves` (mới) — Kỳ nghỉ

| Cột | Kiểu | Ghi chú |
| --- | --- | --- |
| `id` | serial | PK |
| `doctor_id` | integer, not null | FK → `doctors(id)` |
| `kind` | varchar(10), not null | `time_off` (thời gian nghỉ) hoặc `day_off` (ngày nghỉ) |
| `starts_at`, `ends_at` | timestamp, not null | CHECK `ends_at > starts_at`; không kèm múi giờ, như `slots` |
| `reason` | varchar(255), null | Tùy chọn |
| `created_at` | timestamptz | `now()` |

- Ngày nghỉ từ D1 đến D2 được lưu thành `[D1 00:00, D2+1 00:00)`. Hai loại dùng chung một phép so chồng lấn.
- `no_overlapping_leaves`: EXCLUDE theo bác sĩ và khoảng thời gian (DA-BR-10).
- Hủy kỳ nghỉ là xóa dòng, sau khi đã xử lý mọi khung trỏ tới nó.

## 4. `slots` (sửa, chỉ thêm cột)

| Cột | Kiểu | Ghi chú |
| --- | --- | --- |
| `origin` | varchar(10), not null, mặc định `'manual'` | `manual` hoặc `shift` |
| `source_shift_id` | integer, null | FK → `doctor_shifts(id)` `on delete set null` |
| `closed_by_leave_id` | integer, null | FK → `doctor_leaves(id)` |
| `removed_at` | timestamptz, null | Khác null = đã gỡ |

| Ràng buộc | Nội dung |
| --- | --- |
| `closed_slot_not_available` | `status = 'booked'`, hoặc cả `closed_by_leave_id` và `removed_at` đều null |
| `no_overlapping_generated_slots` | EXCLUDE theo bác sĩ và khoảng giờ, khi `origin='shift'` và chưa gỡ |
| `slots_doctor_date` | index (`doctor_id`, `date`) |

CHECK của `status` **không đổi**. Khung cũ tự nhận `origin='manual'`.

### Tình trạng của khung

| Tình trạng | Dấu hiệu | Hiện cho bác sĩ |
| --- | --- | --- |
| Trống | `status='available'` | `available` |
| Đã đặt | có lịch hẹn đang hoạt động | `booked` |
| Đóng do nghỉ | `closed_by_leave_id` khác null | `on_leave` |
| Nhân viên chặn | `status='booked'`, không thuộc các dòng trên | `blocked` |
| Đã gỡ | `removed_at` khác null | không hiện |

### Chuyển tình trạng

```text
trống          → đóng do nghỉ  : tạo kỳ nghỉ chồng lấn
đóng do nghỉ   → trống         : hủy kỳ nghỉ, ngày từ hôm nay, không còn kỳ nghỉ nào chồng lấn
đóng do nghỉ   → đóng do nghỉ  : hủy kỳ nghỉ nhưng còn kỳ nghỉ khác chồng lấn (chuyển liên kết)
đóng do nghỉ   → nhân viên chặn: nhân viên gửi lệnh chặn (DA-BR-17); hoặc hủy kỳ nghỉ khi khung đã ở ngày quá khứ
trống, đóng do nghỉ → đã gỡ    : sửa/xóa ca nguồn, ngày từ hôm nay, khung không còn khớp
nhân viên chặn → đã gỡ         : sửa/xóa ca nguồn, ngày từ hôm nay, khung không còn khớp, không có lịch hẹn đang hoạt động (DA-BR-19)
đã đặt         → đã gỡ         : hủy lịch hẹn, origin='shift', không khớp ca nào
đã đặt         → trống         : hủy lịch hẹn, mọi trường hợp còn lại (như hiện nay)
đã gỡ          → (kết thúc)
```

Nhân viên đổi giờ khung bất kỳ: `origin='manual'`, `source_shift_id=null`. Gửi lại đúng giờ cũ không tính là đổi giờ. Nhân viên đổi giờ một khung
đang đóng ra ngoài kỳ nghỉ: trạng thái giữ nguyên như hành vi hiện có; khung mở khi nhân viên mở lại hoặc kỳ nghỉ bị hủy (DA-BR-20).

## 5. Định nghĩa dùng chung

**Chồng lấn** (khung `s`, kỳ nghỉ `l`, cùng bác sĩ): `s.date + s.start_time < l.ends_at` và `s.date + s.end_time > l.starts_at`.

**Khớp ca** (khung `s`, ca `h`): cùng thứ; nằm trọn trong ca; độ dài bằng `slot_minutes`; khoảng cách từ đầu ca chia hết cho `slot_minutes`.

- Sửa ca: so với **chính ca đó** sau khi sửa. Xóa ca: luôn không khớp.
- Hủy lịch hẹn: so với **mọi ca** của bác sĩ. Nếu khớp một ca khác thì gán `source_shift_id` sang ca đó.

**Lịch hẹn vướng**: `status in ('booked','confirmed')` trên khung chồng lấn. Lịch hẹn sáng nay vẫn tính là đang hoạt động (HT-BR-07), nên xin nghỉ cả
ngày hôm nay sẽ bị từ chối; bác sĩ dùng thời gian nghỉ cho phần còn lại của ngày.

## 6. Quy tắc → nơi thực hiện

Mỗi quy tắc có **một** nơi chịu trách nhiệm (nguyên tắc VI); nơi khác chỉ gọi tới, không viết lại luật.

| Mã | Nơi chịu trách nhiệm | Lớp phòng thủ ở CSDL |
| --- | --- | --- |
| DA-BR-01 | `services/doctorAccess.js`: hàm dùng chung ở tầng service, không phải service, không SQL. `scheduleService` và `leaveService` gọi sau khi đọc dữ liệu (research §11) | `one_account_per_doctor` |
| DA-BR-02 | `appointmentService.cancelAppointment` | – |
| DA-BR-03, 07, 13 | `scheduleService.generateSlots` | `no_overlapping_generated_slots` |
| DA-BR-04, 05, 10, 11 | `leaveService.createLeave` | `no_overlapping_leaves`, `closed_slot_not_available` |
| DA-BR-06 | `leaveService.createLeave` | **Không có** ràng buộc cho khung trong kỳ nghỉ; chỉ dựa vào khóa và test. `closed_slot_not_available` chỉ giữ khung đã đóng không trống lại (research §3, ngoại lệ V) |
| DA-BR-08 | `leaveService.cancelLeave`: quyết định khung nào và thứ tự. Route chỉ chuyển danh sách đó cho `offerService` | `one_pending_offer_per_patient` (có sẵn) |
| DA-BR-09 | `scheduleService` | CHECK `slot_minutes` |
| DA-BR-12 | `scheduleService.updateShift`, `deleteShift` | – |
| DA-BR-14, 16, 17, 20 | `slotService` | `closed_slot_not_available` |
| DA-BR-15 | `appointmentService.cancelAppointment` | `closed_slot_not_available` |
| DA-BR-18 | `scheduleService.getSchedule` | – |
| DA-BR-19 | `scheduleService.updateShift`, `deleteShift` | – |

## 7. Dữ liệu mẫu

| `users.id` | Email | Hồ sơ bác sĩ |
| --- | --- | --- |
| 9 | `hung.bs@medbook.local` | 1 – BS. Phạm Mạnh Hùng |
| 10 | `mai.bs@medbook.local` | 2 – BS. Nguyễn Thu Mai |
| 11 | `quan.bs@medbook.local` | 3 – BS. Lê Minh Quân |
| 12 | `tuan.bs@medbook.local` | 4 – BS. Hoàng Anh Tuấn |
| 13 | `ha.bs@medbook.local` | 5 – BS. Vũ Ngọc Hà |
| 14 | `bao.bs@medbook.local` | 6 – BS. Đặng Quốc Bảo |

Mật khẩu là mật khẩu demo chung. `resetData` không cần sửa: `truncate … cascade` đã xóa cả hai bảng mới vì chúng trỏ tới `doctors`.
