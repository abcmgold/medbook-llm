# Contract: API của bác sĩ (mới)

File route: `src/routes/doctor.routes.js`, gắn tại `/api`. Mọi endpoint cần `X-Demo-User-Id` và vai trò `doctor`. Hai kiểm tra này chỉ áp cho
đường dẫn `/api/doctor/…`; API không tồn tại ở ngoài đó vẫn trả `404 Không tìm thấy API` như cũ. Không endpoint nào nhận mã bác sĩ.

## Quy ước lỗi

Thành công `{ "data": … }`, lỗi `{ "error": "<tiếng Việt>" }`. Riêng hai lỗi 409 của `POST /api/doctor/leaves` có thêm `details`.

| HTTP | Khi nào | Thông báo |
| :---: | --- | --- |
| 401 | Thiếu hoặc sai header | như hiện có |
| 403 | Không phải bác sĩ, hoặc ca/kỳ nghỉ của bác sĩ khác | `Không đủ quyền` |
| 403 | Tài khoản chưa gắn hồ sơ | `Tài khoản chưa gắn với hồ sơ bác sĩ` |
| 404 | Không có ca / kỳ nghỉ | `Không tìm thấy ca làm việc` / `Không tìm thấy kỳ nghỉ` |
| 500 | Lỗi ngoài dự kiến | `Lỗi máy chủ` — router này không trả nguyên văn lỗi CSDL |

Ngày là `YYYY-MM-DD`, phải có thật. Giờ là `HH:MM`, từ 00:00 đến 23:59. Trường thiếu: `400 Thiếu <tên trường>`. Lỗi `23P01` từ CSDL được đổi thành
thông báo chồng lấn 409 tương ứng.

## Ca làm việc

**`shift`**: `{ "id": 1, "weekday": 1, "startTime": "08:00", "endTime": "11:30", "slotMinutes": 30 }` — `weekday` 1 = thứ Hai … 7 = Chủ nhật.

| Endpoint | Thành công |
| --- | --- |
| `GET /api/doctor/shifts` | `200`, danh sách theo thứ rồi giờ |
| `POST /api/doctor/shifts` | `201`, `shift`. Thiếu `slotMinutes` → 30 |
| `PUT /api/doctor/shifts/:id` | `200`, `{ shift, removedSlots }`. Gửi đủ các trường như khi tạo |
| `DELETE /api/doctor/shifts/:id` | `200`, `{ id, removedSlots }` |

`removedSlots` là số khung bị gỡ, gồm cả khung sinh từ ca đang bị nhân viên chặn mà không còn khớp (DA-BR-19). Mã lấy từ đường dẫn; `id` trong body bị bỏ qua (không lặp lại HT-GAP-07).

| HTTP | Khi nào | Thông báo |
| :---: | --- | --- |
| 400 | `weekday` ngoài 1–7 | `Thứ trong tuần không hợp lệ` |
| 400 | Giờ sai định dạng | `Giờ không hợp lệ` |
| 400 | Kết thúc không sau bắt đầu | `Giờ kết thúc phải sau giờ bắt đầu` |
| 400 | Thời lượng không phải số nguyên 10–120 | `Thời lượng khung giờ phải là số phút nguyên từ 10 đến 120` |
| 400 | Ca ngắn hơn một khung | `Ca làm việc ngắn hơn thời lượng một khung giờ` |
| 409 | Chồng lấn ca khác | `Trùng với ca 08:00–11:30` |

## Sinh khung giờ

`POST /api/doctor/slots/generate` với `{ "from": "2027-01-04", "to": "2027-01-10" }` → `201`, `{ "created": 24, "skipped": 7 }`.

`created` có thể bằng 0. Không gửi đề xuất danh sách chờ.

| HTTP | Khi nào | Thông báo |
| :---: | --- | --- |
| 400 | Ngày sai | `Ngày không hợp lệ` |
| 400 | `to` trước `from` | `Ngày kết thúc không được trước ngày bắt đầu` |
| 400 | `from` ở quá khứ | `Ngày bắt đầu không được ở quá khứ` |
| 400 | Quá 28 ngày, tính cả hai đầu | `Mỗi lần chỉ sinh được tối đa 28 ngày` |
| 409 | Chưa có ca nào | `Bạn chưa có lịch làm việc` |

## Kỳ nghỉ

**`leave`**: `{ "id": 3, "kind": "time_off", "startDate": "2027-01-05", "endDate": "2027-01-05", "startTime": "09:00", "endTime": "11:00", "reason": null }`

Với `day_off`, `startTime` và `endTime` là `null`; `endDate` là ngày nghỉ cuối cùng.

| Endpoint | Thành công |
| --- | --- |
| `GET /api/doctor/leaves` | `200`, các kỳ nghỉ chưa kết thúc, theo thời gian tăng dần |
| `POST /api/doctor/leaves` | `201`, `{ leave, closedSlots }` |
| `DELETE /api/doctor/leaves/:id` | `200`, `{ id, reopenedSlots }` |

Body khi tạo: `kind`, `startDate`; thêm `startTime`, `endTime` với `time_off`, hoặc `endDate` với `day_off`; `reason` tùy chọn, tối đa 255 ký tự.

| HTTP | Khi nào | Thông báo |
| :---: | --- | --- |
| 400 | `kind` sai | `Loại kỳ nghỉ không hợp lệ` |
| 400 | Ngày, giờ hoặc thứ tự sai | dùng các thông báo ở trên |
| 400 | Ngày bắt đầu ở quá khứ | `Ngày bắt đầu không được ở quá khứ` |
| 400 | Lý do quá dài | `Lý do tối đa 255 ký tự` |
| 409 | Chồng lấn kỳ nghỉ đã có | `Trùng với kỳ nghỉ đã có`, `details.leaves`: danh sách `leave` |
| 409 | Vướng lịch hẹn | `Có 2 lịch hẹn trong khoảng nghỉ`, `details.appointments` |

```json
{
  "error": "Có 2 lịch hẹn trong khoảng nghỉ",
  "details": {
    "appointments": [
      { "id": 12, "date": "2027-01-05", "startTime": "09:00", "endTime": "09:30", "patientName": "Nguyễn Minh An", "status": "confirmed" }
    ]
  }
}
```

Danh sách lịch hẹn luôn đầy đủ, xếp theo ngày giờ, **không có số điện thoại**. Kỳ nghỉ chồng lấn được kiểm tra trước lịch hẹn. Khi hủy kỳ nghỉ, lỗi ở
bước xét danh sách chờ không đổi kết quả trả về.

## Xem lịch

`GET /api/doctor/schedule?from=&to=` → `200`:

```json
{
  "today": "2027-01-01", "from": "2027-01-04", "to": "2027-01-10",
  "slots": [{ "id": 40, "date": "2027-01-04", "startTime": "08:00", "endTime": "08:30", "state": "on_leave" }]
}
```

`state`: `available`, `booked`, `blocked`, `on_leave`. Không có thông tin bệnh nhân (DA-BR-18). Bỏ trống `from`/`to` thì lấy từ hôm nay đến 6 ngày sau
`from`. Ngày sai hoặc đảo thứ tự trả 400.
