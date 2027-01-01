# Contract: Ảnh hưởng tới endpoint hiện có

Không đổi đường dẫn, dữ liệu gửi hay dạng dữ liệu trả về của endpoint nào. Các endpoint không có trong bảng không bị chạm tới.

| Endpoint | Thay đổi | Ngoại lệ nguyên tắc I | Chứng minh không đổi (G5) |
| --- | --- | :---: | --- |
| `POST /api/appointments/:id/cancel` | Khung sinh từ ca không còn khớp: gỡ thay vì mở lại. Kết quả trả về giữ nguyên | **Có** (DA-FR-007) | So sánh response khi khung khớp và không khớp; DA-AC-1.10, 1.11 |
| `POST /api/appointments/:id/cancel` | Vai trò `doctor`: `403 Không đủ quyền` | Không: vai trò này trước đây không tồn tại | DA-AC-1.6 |
| `POST /api/slots` | Chồng lấn kỳ nghỉ: `409 Bác sĩ đang nghỉ trong khoảng thời gian này` | **Có** (DA-FR-018) | DA-AC-4.7, 4.8 và test hồi quy |
| `PUT /api/slots/:id` | Cùng lỗi 409, khi đổi giờ hoặc mở lại | **Có** (DA-FR-018) | như trên |
| `PUT /api/slots/:id` | Khung đã gỡ: `404 Không tìm thấy khung giờ` | Không: chỉ khung sinh từ ca mới bị gỡ | test riêng |
| `GET /api/slots` | Không liệt kê khung đã gỡ | Không: như trên | test riêng |
| `GET /api/doctors`, `GET /api/doctors/:id/slots`, `GET /api/slots/available` | Không đổi. Tài khoản bác sĩ cũng dùng được, như mọi tài khoản (DA-FR-002) | Không | T012 |
| `GET /api/demo-users` | Lọc vai trò để vẫn trả đúng 8 tài khoản | Không | test hồi quy hiện có |

## Thứ tự kiểm tra của `PUT /api/slots/:id`

1. Trạng thái không hợp lệ → 400 *(cũ)*
2. Mở lại khung đang có lịch hẹn → 409 *(cũ)*
3. Không tìm thấy khung → 404 *(cũ)*
4. Ghi khung; giờ sai định dạng cho lỗi như hiện nay *(cũ)*
5. Nếu yêu cầu **đổi giờ hoặc mở lại** và khung chồng lấn kỳ nghỉ → rollback, 409 *(mới)*

Lệnh chỉ chặn khung, không đổi giờ, luôn được nhận kể cả trong kỳ nghỉ (DA-BR-17). Lệnh chỉ đổi giờ một khung đang đóng ra ngoài kỳ nghỉ được nhận, khung vẫn đóng (DA-BR-20).

Trên màn hình nhân viên, khung đóng do nghỉ trông giống khung bị chặn vì response giữ nguyên. Bấm "Mở lại" sẽ nhận thông báo bác sĩ đang nghỉ.
