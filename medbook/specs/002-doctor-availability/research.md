# Phase 0 Research: Quản lý lịch làm việc của bác sĩ (F04)

**Ngày**: 2027-01-01 | **Nguồn**: `spec.md`, constitution 1.1.0, `context/boi-canh-chung/`, mã nguồn hiện có

Mỗi mục gồm quyết định, lý do và phương án đã loại. Không còn `NEEDS CLARIFICATION`.

## 1. Cơ chế khóa cho thao tác đồng thời (DA-FR-019)

### Vấn đề

Khóa dòng của khung giờ bảo vệ được khung **đã tồn tại**. Nó không bảo vệ được khung **chưa tồn tại**: trong lúc
bác sĩ lưu kỳ nghỉ, một lượt sinh khung hoặc nhân viên có thể thêm khung mới vào đúng khoảng đó.

### So sánh

| Phương án | Cách làm | Ưu điểm | Nhược điểm |
| --- | --- | --- | --- |
| **A. Khóa dòng bác sĩ + khóa dòng khung giờ** *(chọn)* | Mọi thao tác ghi lịch khóa dòng `doctors` của bác sĩ đó trước, rồi khóa các khung liên quan | Dùng đúng kiểu khóa dòng đã có; chặn được cả khung chưa tồn tại; đặt lịch không phải sửa; bác sĩ khác không bị ảnh hưởng | Các thao tác ghi lịch của **cùng một** bác sĩ chạy lần lượt |
| B. Giao dịch `SERIALIZABLE` | PostgreSQL tự phát hiện xung đột, bên thua nhận lỗi `40001` | Không cần tự định thứ tự khóa | Mọi luồng liên quan, kể cả đặt lịch và nhận đề xuất, phải chuyển mức cô lập và có vòng thử lại; phải sửa nhiều code cũ |
| C. Advisory lock theo mã bác sĩ | `pg_advisory_xact_lock(doctor_id)` | Nhẹ, không đụng bảng | Khóa không gắn với dữ liệu, dễ bị quên; nguyên tắc V yêu cầu **khóa dòng** |
| D. Chỉ dùng ràng buộc ở CSDL | `EXCLUDE` giữa các khoảng giờ | Chặn ở lớp thấp nhất | Không biểu diễn được quan hệ giữa hai bảng khung giờ và kỳ nghỉ; không áp được cho khung tạo tay vì HT-GAP-05 cho phép chồng giờ |

**Quyết định**: A, cộng với ràng buộc ở CSDL làm lớp phòng thủ cuối (mục 3).

Dùng `select … for no key update` trên `doctors`, không dùng `for update`. Hai lệnh loại trừ nhau như nhau, nhưng
`for update` còn chặn cả việc thêm khóa ngoại trỏ tới bác sĩ, ví dụ thêm lượt chờ chọn bác sĩ đó.

### Thứ tự khóa

| Thao tác | Bác sĩ | Lịch hẹn | Khung giờ | Đề xuất |
| --- | :---: | :---: | :---: | :---: |
| Tạo kỳ nghỉ | 1 | đọc, không khóa | 2 (theo `id`) | 3 (bỏ qua dòng đang khóa) |
| Hủy kỳ nghỉ | 1 | – | 2 (theo `id`) | – |
| Sửa/xóa ca | 1 | – | 2 (theo `id`) | 3 (bỏ qua dòng đang khóa) |
| Thêm ca | 1 | – | – | – |
| Sinh khung giờ | 1 | – | thêm mới | – |
| Nhân viên thêm khung | 1 | – | thêm mới | – |
| Nhân viên sửa khung | 1 | đọc, không khóa | 2 | – |
| Hủy lịch hẹn *(sửa nhẹ)* | 1 | 2 | 3 | 4 (bỏ qua dòng đang khóa) |
| Đặt lịch *(không sửa)* | – | thêm mới | 1 | – |
| Nhận đề xuất *(không sửa)* | – | thêm mới | 2 | 1 |
| Xét danh sách chờ *(không sửa)* | – | – | 1 | thêm mới |

Nhận đề xuất khóa **đề xuất → khung**, ngược với tạo kỳ nghỉ (**khung → đề xuất**). Nếu tạo kỳ nghỉ chờ khóa đề xuất
thì hai bên chờ nhau mãi. Cách xử lý:

1. Trong giao dịch, chỉ đổi những đề xuất lấy được khóa ngay (`for update skip locked`).
2. Đề xuất bị bỏ qua đang được xử lý ở nơi khác. Nếu đó là lượt đồng ý, nó chờ khóa khung giờ, rồi thấy khung không
   còn trống và tự chuyển đề xuất sang `superseded`; đây là code sẵn có.
3. Sau commit, chạy thêm một lệnh cập nhật có điều kiện cho **từng khung**. Lệnh này bắt trường hợp bên kia bỏ dở,
   ví dụ người không sở hữu gọi đồng ý rồi nhận 403. Lúc này không còn giữ khóa khung giờ nên không thể khóa chéo.
   Lỗi ở bước này chỉ ghi log: đề xuất còn sót không đặt được khung và sẽ hết hạn.

### Vì sao không thể có lịch hẹn trong kỳ nghỉ

| Cặp thao tác | Ai lấy khóa khung trước | Kết quả |
| --- | --- | --- |
| Báo nghỉ / đặt lịch | Đặt lịch | Báo nghỉ chờ, sau đó đọc thấy lịch hẹn → 409 kèm danh sách |
| | Báo nghỉ | Đặt lịch chờ, sau đó thấy khung không trống → 409 |
| Báo nghỉ / nhận đề xuất | như trên | như trên; đề xuất thua thành `superseded` |
| Báo nghỉ / sinh khung, báo nghỉ / nhân viên thêm hoặc sửa khung | Loại trừ nhau bằng khóa bác sĩ | Bên đến sau thấy dữ liệu đã commit của bên trước |
| Xóa ca / đặt lịch | Đặt lịch | Khung đã đặt nên được giữ |
| | Xóa ca | Khung bị gỡ, đặt lịch nhận 409 |
| Sửa, xóa ca / hủy lịch hẹn | Loại trừ nhau bằng khóa bác sĩ | Hủy trước: khung trống trở lại, sau đó sửa ca gỡ nó. Sửa ca trước: hủy lịch đọc ca mới, gỡ khung |

**Vì sao hủy lịch hẹn cũng khóa bác sĩ** (bổ sung khi chia task, 01/01/2027): hủy lịch so khung với **mọi ca** của bác sĩ, còn sửa/xóa ca
chỉ khóa các khung có `source_shift_id` là ca đó. Ví dụ ca A đã xóa, khung còn lịch hẹn, ca B mới phủ đúng giờ. Nếu hủy lịch và xóa ca B chạy
cùng lúc mà không có khóa chung, hủy lịch thấy ca B còn và mở khung, trong khi xóa ca B không biết tới khung này: khung trống nằm ngoài lịch làm
việc. `cancelAppointment` tra bác sĩ của lịch hẹn (đọc thường), khóa bác sĩ, rồi mới khóa lịch hẹn và khung. Không tìm thấy lịch hẹn vẫn trả 404 như cũ.

Điều kiện để lập luận này đúng: sau khi có khóa khung giờ, việc đọc lịch hẹn và đọc ca phải là **câu lệnh riêng**. Ở mức
`READ COMMITTED`, mỗi câu lệnh mới nhìn thấy dữ liệu vừa commit. Việc khóa khung khi sửa ca cũng không được lọc theo
trạng thái, vì trạng thái có thể đổi trong lúc chờ.

## 2. Cách đóng khung giờ khi nghỉ (DA-FR-014, 016)

| Phương án | Cách làm | Ưu điểm | Nhược điểm |
| --- | --- | --- | --- |
| **A. Giữ `status = 'booked'`, thêm cột đánh dấu** *(chọn)* | Đóng: `status='booked'`, `closed_by_leave_id = <kỳ nghỉ>` | Mọi luồng cũ đều hỏi "có `available` không" nên tự từ chối đúng, không phải sửa; phân biệt được với khung nhân viên chặn; biết chính xác cần mở lại khung nào | `booked` mang nhiều nghĩa, phải đọc thêm cột mới hiểu (hệ thống cũ đã vậy: nhân viên chặn giờ cũng là `booked`) |
| B. Thêm trạng thái `closed` vào `slots.status` | Mở rộng CHECK của `status` | Tên rõ nghĩa | `GET /api/slots` trả giá trị mới, phá hợp đồng cũ (nguyên tắc I); giao diện nhân viên và code đang giả định hai giá trị |
| C. Không đổi khung, tính lúc đọc | Mọi truy vấn thêm điều kiện "không nằm trong kỳ nghỉ" | Hủy kỳ nghỉ không phải mở lại gì | Phải sửa mọi truy vấn cũ và ba luồng đặt lịch, nhận đề xuất, xét danh sách chờ; sót một chỗ là bệnh nhân đặt được giờ nghỉ |
| D. Xóa khung, hủy nghỉ thì sinh lại | `delete` | Không thêm cột | Khung có lịch sử không xóa được vì khóa ngoại; mất khung tạo tay; không khôi phục đúng khung cũ |

**Quyết định**: A. Ràng buộc `closed_slot_not_available` bảo đảm khung đã đóng hoặc đã gỡ không thể mang trạng thái
`available`, kể cả khi code sai.

**Hai kỳ nghỉ liền nhau**: khung 09:15–09:45 chồng lấn cả 09:00–09:30 và 09:30–10:00. Kỳ nghỉ tạo trước là bên đóng
khung. Khi hủy nó, nếu còn kỳ nghỉ khác chồng lấn thì chuyển `closed_by_leave_id` sang kỳ nghỉ đó thay vì mở khung.

## 3. Ràng buộc ở cơ sở dữ liệu (nguyên tắc V)

**Quyết định**: ba ràng buộc `EXCLUDE USING gist` cho ca, kỳ nghỉ và khung **được sinh**; unique index cho "một tài khoản
mỗi hồ sơ bác sĩ".

- Nguyên tắc V nói "unique index". Unique index chỉ so sánh **bằng nhau**, không so sánh được **chồng lấn**. `EXCLUDE` cùng
  vai trò và cũng dựa trên index, nhưng khác câu chữ của nguyên tắc, nên được ghi là ngoại lệ trong plan (Complexity Tracking).
- Thông thường cách này cần extension `btree_gist`. Thiết kế dùng `int4range(doctor_id, doctor_id, '[]')` để chạy chỉ bằng
  kiểu có sẵn, không cài thêm gì.
- Khung tạo tay không thuộc ràng buộc này vì HT-GAP-05 vẫn cho phép chồng giờ.

**Ranh giới bảo vệ** (ngoại lệ của nguyên tắc V):

| Sai sót | CSDL chặn? | Bằng gì |
| --- | :---: | --- |
| Hai ca chồng lấn | Có | `EXCLUDE no_overlapping_shifts` |
| Hai kỳ nghỉ chồng lấn | Có | `EXCLUDE no_overlapping_leaves` |
| Hai khung sinh từ ca chồng lấn | Có | `EXCLUDE no_overlapping_generated_slots` |
| Khung đã đánh dấu đóng hoặc gỡ lại thành trống | Có | CHECK `closed_slot_not_available` |
| Hai lịch hẹn đang hoạt động trên một khung | Có | unique index `one_active_appointment_per_slot` (có sẵn) |
| Khung trống nằm trong kỳ nghỉ mà chưa được đóng | **Không** | Chỉ khóa (mục 1) và test T037–T039 |
| Lưu kỳ nghỉ phủ lên lịch hẹn đang hoạt động | **Không** | như trên |

Hai dòng cuối so dữ liệu giữa hai bảng, nên unique index, `EXCLUDE` và CHECK đều không biểu diễn được.

| Phương án bị loại | Lý do |
| --- | --- |
| Unique index trên (bác sĩ, thứ, giờ bắt đầu) | Đơn giản hơn `EXCLUDE`, nhưng vẫn nhận 08:00–10:00 cùng 09:00–11:00 |
| Chỉ kiểm tra ở service, không có ràng buộc CSDL | Đơn giản nhất, nhưng bỏ luôn phần CSDL chặn được |
| Kiểm kỳ nghỉ mà không khóa bác sĩ | Ít code hơn, nhưng khung được thêm đúng lúc báo nghỉ sẽ lọt |
| Trigger so `slots` với `doctor_leaves` | Chặn được ở CSDL, nhưng giấu luật nghiệp vụ trong CSDL và vẫn phải tự khóa mới đúng khi đồng thời |

**Đã thử ngày 01/01/2027** trên PGlite (PostgreSQL 19, một kết nối), cùng `migrate.js` và `seed.js` hiện có: DDL chạy hai lần không
lỗi; ca chồng lấn, kỳ nghỉ chồng lấn và khung sinh chồng lấn đều bị từ chối (`23P01`); hai ca chạm mốc được nhận; sinh lần
hai tạo 0 khung. **Chưa thử** trên PostgreSQL 16 và chưa thử đồng thời; hai việc này thuộc bước test khi implement.

## 4. Phân biệt khung sinh từ ca và khung tạo tay; gỡ khung

**Quyết định**: thêm `slots.origin` (`manual`/`shift`) và `slots.source_shift_id`. Cần cả hai: khi ca bị xóa, `source_shift_id` thành
`null` nhưng vẫn phải biết khung từng được sinh (DA-AC-1.10). Nhân viên đổi giờ thì `origin` về `manual` (DA-BR-16).

**Gỡ khung** là gỡ mềm: đặt `removed_at`, `status='booked'`.

| Phương án | Kết luận |
| --- | --- |
| **Gỡ mềm** *(chọn)* | Giữ được lịch sử lịch hẹn và đề xuất; kết quả trả về khi hủy lịch không đổi vì khung vẫn đọc được |
| Xóa hẳn | Loại: lịch hẹn đã hủy và đề xuất cũ còn trỏ tới khung bằng khóa ngoại |
| Xóa hẳn nếu chưa có gì trỏ tới, còn lại gỡ mềm | Loại: hai đường xử lý cho một việc, khó kiểm thử hơn |

**Sửa, xóa ca và khung bị nhân viên chặn** (DA-BR-19, nhóm chốt 01/01/2027): gỡ cả khung `origin='shift'` của ca đó đang bị chặn nếu
không còn khớp; khung còn khớp vẫn bị chặn. Khung bị chặn và khung đã đặt cùng mang `status='booked'`, nên `updateShift` và `deleteShift` phải kiểm tra lịch hẹn đang hoạt động
sau khi khóa khung rồi mới gỡ. Hệ quả: lệnh chặn mất theo khung; nếu bác sĩ khôi phục giờ làm và sinh khung, khung mới sẽ trống.

Truy vấn cũ duy nhất cần thêm `removed_at is null` là danh sách khung giờ của nhân viên. Các danh sách cho bệnh nhân đã lọc
`available`.

## 5. Hai ngoại lệ của nguyên tắc I

### 5.1 Hủy lịch hẹn trên khung không còn khớp ca (DA-FR-007, DA-BR-15)

- **Đổi**: sau khi hủy, khung bị gỡ thay vì trống trở lại; danh sách chờ không được xét.
- **Không đổi**: đường dẫn, dữ liệu gửi, mã HTTP, nội dung trả về, mọi thông báo lỗi.
- **Phạm vi**: chỉ khung `origin='shift'` không khớp ca nào. Khung này không thể có trước F04, nên dữ liệu cũ không bị ảnh hưởng.
- **Lý do**: nếu mở lại, bệnh nhân đặt được giờ bác sĩ đã bỏ khỏi lịch.
- **Phương án đơn giản hơn đã loại**: để `cancelAppointment` như cũ rồi dọn sau. Giữa hai bước, khung trống và đặt được.
- **Cách làm**: nhánh mới nằm trong giao dịch của `cancelAppointment`. Route không đổi: bước xét danh sách chờ vẫn được gọi, thấy
  khung không trống và tự dừng.

### 5.2 Nhân viên thêm, đổi giờ, mở lại khung trong kỳ nghỉ (DA-FR-018, DA-BR-14)

- **Đổi**: thêm một lỗi `409 Bác sĩ đang nghỉ trong khoảng thời gian này` ở `POST /api/slots` và `PUT /api/slots/:id`.
- **Không đổi**: mọi trường hợp bác sĩ không có kỳ nghỉ chồng lấn. Trước F04 không có kỳ nghỉ, nên nhánh mới không chạy với dữ liệu cũ.
- **Lý do**: nếu chấp nhận, nhân viên tưởng đã mở giờ trong khi bác sĩ vắng, hoặc bệnh nhân đặt được giờ nghỉ (vi phạm DA-BR-06).
- **Phương án đơn giản hơn đã loại**: nhận yêu cầu rồi tự đóng khung. Nhân viên nhận "thành công" nhưng khung không mở, tức là
  báo sai kết quả. Nhóm đã chốt từ chối ở Clarifications 31/12/2026.
- **Giữ nguyên lỗi cũ**: ghi khung trước rồi mới kiểm kỳ nghỉ trong cùng giao dịch; chồng lấn thì rollback. Nhờ vậy giờ sai định
  dạng hay bác sĩ không tồn tại vẫn cho đúng lỗi như hiện nay (HT-GAP-05).

Giao dịch ở `updateSlot` đồng thời đóng khe hở HT-GAP-10. Kết quả trả về không đổi.

## 6. Múi giờ (HT-GAP-23)

| Phương án | Đánh giá |
| --- | --- |
| **A. Dùng đồng hồ CSDL như hệ thống hiện có** *(chọn)* | Một mốc thời gian duy nhất; đúng giả định của đặc tả |
| B. Đặt CSDL về `Asia/Ho_Chi_Minh` | Sửa được gốc, nhưng đổi hành vi của đặt lịch và danh sách chờ; ngoài phạm vi |
| C. Chỉ F04 dùng giờ Việt Nam | Hai mốc "hôm nay" trong một hệ thống: F04 coi khung đã qua, phần đặt lịch vẫn cho đặt |

Quy tắc khi viết code:

1. "Hôm nay" là `current_date`, "bây giờ" là `localtimestamp`, **tính trong SQL**. Không dùng `new Date()` ở service cho hai việc này.
2. Ngày trả về bằng `to_char`, không để `pg` đổi sang đối tượng `Date`.
3. Màn hình bác sĩ lấy ngày mặc định từ trường `today` do máy chủ trả về, không từ máy người dùng. Trước khi có API xem lịch (US5), các form
   để trống ngày.

**Hệ quả chấp nhận**, với CSDL chạy UTC:

- Từ 00:00 đến 07:00 giờ Việt Nam, hệ thống coi "hôm nay" là ngày hôm trước.
- Khi sinh khung cho hôm nay, giờ chỉ bị coi là "đã qua" muộn hơn 7 tiếng. Ví dụ lúc 14:00 giờ Việt Nam, khung 08:00 cùng ngày vẫn
  được sinh. Hệ thống hiện cũng cho đặt những khung như vậy.

Việc sinh khung, kỳ nghỉ và chồng lấn từ ngày mai trở đi không phụ thuộc đồng hồ nên không bị ảnh hưởng.

## 7. Tài khoản bác sĩ và danh sách 8 tài khoản demo (DA-FR-001, 020)

**Quyết định**: thêm 6 dòng vào `users` với `role='doctor'` và `doctor_id`; `GET /api/demo-users` chỉ lấy `role in ('patient','staff')`.

| Phương án | Đánh giá |
| --- | --- |
| **A. Cùng bảng `users`, lọc ở danh sách công bố** *(chọn)* | Dùng lại nguyên đăng nhập và `X-Demo-User-Id`; danh sách vẫn đúng 8 |
| B. Bảng `doctor_accounts` riêng | Phải viết lại đăng nhập và xác thực; mã người dùng hai bảng có thể trùng |
| C. Hiện cả 14 tài khoản | Hỏng test hiện có và DA-FR-020 |

- Response người dùng giữ đúng 5 trường `id, name, email, role, patientId`. `doctor_id` không lộ ra; service tự tra từ tài khoản đang đăng nhập.
- Dữ liệu mẫu dùng `on conflict do nothing`, không ghi đè.
- Màn hình đăng nhập thêm một dòng ghi chú tĩnh về email bác sĩ, vì ô chọn nhanh không liệt kê họ.
- Không nạp sẵn ca hay kỳ nghỉ, để số liệu mà test cũ dựa vào không đổi.

## 8. Dữ liệu mẫu khi khởi động lại (DA-FR-021)

`seed.js` chạy mỗi lần khởi động: dời 12 khung mẫu về hôm nay, ngày mai hoặc ngày kia, đặt lại trạng thái và đặt lại 2 lịch hẹn mẫu. Với F04,
việc này có thể mở lại khung đang đóng, dời khung trống **vào** kỳ nghỉ, hoặc tạo lại lịch hẹn trong kỳ nghỉ.

**Quyết định**: giữ cách làm mới dữ liệu mẫu, thêm điều kiện bỏ qua khi khung đang đóng hoặc đã gỡ, hoặc khi ngày giờ đích chồng lấn
kỳ nghỉ hay khung được sinh. Lịch hẹn mẫu chỉ được đặt lại khi khung của nó vừa được làm mới.

**Phương án loại**: đổi toàn bộ sang `do nothing`. Sạch hơn, nhưng sau một ngày bản demo không còn khung mẫu nào cho hôm nay. Khi chưa có kỳ
nghỉ hay khung sinh, kết quả nạp dữ liệu giống hệt hiện nay.

## 9. Xét danh sách chờ sau khi hủy kỳ nghỉ (DA-FR-017, DA-BR-08)

**Quyết định**: `leaveService` commit xong thì trả về danh sách khung đã mở, xếp theo ngày giờ. **Route** gọi `offerService.triggerForSlot` lần
lượt cho từng khung, mỗi lần có `try/catch` riêng.

- Giữ nguyên tắc III: service không gọi service. Đây là cách hai điểm nối của đặc tả 001 đang làm.
- Phải chạy lần lượt: chạy song song thì bệnh nhân có thể nhận khung muộn hơn (sai DA-AC-5.6).
- Đánh đổi: kỳ nghỉ dài có nhiều khung thì phản hồi chậm hơn theo số khung. Phương án chạy nền bị loại vì mất việc khi ứng dụng dừng và khó kiểm thử.

## 10. Sinh khung giờ

**Quyết định**: một câu `insert … select` dùng `generate_series`, chạy sau khi khóa bác sĩ, trả về số khung đã tạo và đã bỏ qua.

**Phương án loại**: tính bằng vòng lặp JavaScript rồi thêm từng khung. Nhiều lượt truy vấn hơn và phải tính giờ ở hai nơi.

**Cách đếm**: "bỏ qua" là khung trọn vẹn nhưng đã qua giờ, chồng lấn kỳ nghỉ hoặc chồng lấn khung có sẵn. Phần dư cuối ca không phải một khung nên
không được đếm. Khung đã gỡ (`removed_at` khác null) không tính là khung có sẵn (DA-AC-2.9).

## 11. Kiểm quyền sở hữu dùng chung (DA-BR-01, nguyên tắc III và VI)

**Quyết định**: `src/services/doctorAccess.js` là **hàm dùng chung ở tầng service, không phải service**. Nó chỉ nhận dữ liệu đã đọc sẵn rồi báo lỗi 403
khi tài khoản chưa gắn hồ sơ hoặc bản ghi không thuộc bác sĩ. Nó không có SQL, không mở giao dịch, không gọi repository hay service nào.

- **Nguyên tắc III** cấm service gọi service để tránh vòng phụ thuộc. File này không phụ thuộc service hay repository nào nên không thể tạo vòng. Hai
  service tự đọc dữ liệu qua repository rồi gọi hàm kiểm.
- **Ràng buộc quyền sở hữu** phải nằm ở tầng service, nên file đặt trong `src/services/`. Tên không có đuôi `Service` để phân biệt.
- **Nguyên tắc VI**: luật chỉ viết một nơi. Test 403 vẫn viết riêng cho ca làm việc (T012) và kỳ nghỉ (T033), vì mỗi service có thể quên gọi hàm.

| Phương án bị loại | Lý do |
| --- | --- |
| Viết phép kiểm ở cả hai service | Hai nơi giữ một luật, sửa một nơi dễ quên nơi kia |
| `leaveService` gọi `scheduleService` | Vi phạm nguyên tắc III |
| Đặt trong `src/utils/` | Kiểm quyền là luật nghiệp vụ, constitution yêu cầu ở tầng service |
| Middleware ở route | Kiểm quyền rời tầng service, và route phải đọc dữ liệu |
