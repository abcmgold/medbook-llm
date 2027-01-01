# Tasks: Quản lý lịch làm việc của bác sĩ (F04)

**Input**: Tài liệu thiết kế trong `specs/002-doctor-availability/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md)

**Tests**: Bắt buộc (nguyên tắc VIII, DA-SC-007). Viết test từ tiêu chí chấp nhận **trước** code và thấy nó đỏ. Tiêu đề test chứa mã, ví dụ `[DA-AC-1.1] …`. Không dùng `.skip`/`.only`/`.todo`.

**Cổng trước khi code**: `/speckit-analyze` không còn finding CRITICAL/HIGH (Gate 1).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: làm song song được: khác file và không phụ thuộc task chưa xong
- **[USn]**: user story trong `spec.md`
- **Mã**: các yêu cầu DA-FR và quy tắc DA-BR mà task thực hiện hoặc kiểm chứng; task không có dòng này là việc chung
- Đường dẫn tính từ thư mục `medbook/`; `../` là gốc repo

## Quy ước cho mọi task

- Không sửa test cũ: `tests/api.test.js`, `tests/waitlist.test.js`, `tests/regression/`, các file có sẵn trong `tests/e2e/`. Không thêm dependency.
- Service không gọi service (`doctorAccess.js` là hàm dùng chung, không phải service); SQL tham số hóa; quyền sở hữu kiểm ở service; lỗi tiếng Việt đúng nguyên văn trong `contracts/`.
- "Hôm nay", "bây giờ" tính bằng `current_date`, `localtimestamp` trong SQL (research §6).
- Thứ tự khóa theo bảng ở research §1. Sau khi có khóa khung, đọc lịch hẹn và ca bằng câu lệnh riêng.
- Tài liệu sai hoặc thiếu thì dừng, sửa tài liệu trước (nguyên tắc VII).
- Test dùng chung một CSDL và xóa sạch dữ liệu: không chạy hai lượt test cùng lúc trên một CSDL.

---

## Phase 1: Setup

- [ ] T001 Chuẩn bị `medbook_test` và `medbook_e2e` trên PostgreSQL 16 theo `specs/002-doctor-availability/quickstart.md`, rồi chạy `npm run lint`, `npm test`, `npm run test:trace`, `npm run test:e2e` trên code chưa đổi. Ghi số test đạt/hỏng làm mốc so sánh; có test đỏ sẵn thì báo nhóm trước khi làm tiếp
- [ ] T002 [P] Tạo `scripts/check-da-traceability.js`: đọc mọi mã `**DA-AC-x.y**` trong `specs/002-doctor-availability/spec.md`, đối chiếu với tiêu đề test trong `tests/doctor-availability.test.js`, `tests/doctor-concurrency.test.js`, `tests/e2e/doctor.spec.js`; thoát mã 1 khi có AC thiếu test, mã lạ, hoặc test dùng skip/only/todo (G1, DA-SC-007)

---

## Phase 2: Foundational (chặn mọi user story)

**Mục tiêu**: schema, tài khoản bác sĩ và khung router. Hành vi cũ không đổi.

- [ ] T003 Mở rộng `src/db/migrate.js` theo data-model §1–4: vai trò `doctor`, `users.doctor_id`, `one_account_per_doctor`; bảng `doctor_shifts`, `doctor_leaves`; bốn cột mới của `slots`; các CHECK, ba ràng buộc EXCLUDE dùng `int4range(doctor_id, doctor_id, '[]')`, index `slots_doctor_date`. Chạy lại nhiều lần không lỗi, chạy được trên CSDL đã có dữ liệu cũ, không cài extension
  - Mã: DA-FR-001, DA-FR-005, DA-FR-006, DA-FR-010, DA-FR-012, DA-FR-015, DA-BR-01, DA-BR-03, DA-BR-09, DA-BR-10
- [ ] T004 Thêm 6 tài khoản bác sĩ (`users.id` 9–14, data-model §7) vào `src/db/seed.js` bằng `on conflict do nothing`, đặt sau phần nạp `doctors` (depends on T003)
  - Mã: DA-FR-001, DA-FR-020
- [ ] T005 [P] Tạo `src/services/doctorAccess.js`: hàm dùng chung ở tầng service, không phải service (research §11), kiểm tài khoản đã gắn hồ sơ và bản ghi thuộc đúng bác sĩ, sai thì 403. Đây là nơi duy nhất giữ DA-BR-01; không SQL, không giao dịch, không `require` repository hay service nào. Sửa `src/repositories/userRepository.js`: `listDemoUsers` chỉ lấy `role in ('patient','staff')`; thêm `findDoctorIdByUserId(userId)`. Giữ nguyên 5 trường công khai (research §7; depends on T003)
  - Mã: DA-FR-001, DA-FR-002, DA-FR-020, DA-BR-01
- [ ] T006 [P] Cho `httpError(statusCode, message, details)` trong `src/errors.js`; error handler trong `server.js` trả thêm `details` chỉ khi lỗi có trường này
  - Mã: DA-FR-013, DA-FR-015
- [ ] T007 [P] Thêm hàm kiểm ngày `YYYY-MM-DD` có thật, giờ `HH:MM` và số nguyên chặt vào `src/utils/validate.js`; không đổi `toInt` và `required`
  - Mã: DA-FR-005, DA-FR-008, DA-FR-012
- [ ] T008 [P] Thêm `lockById(client, doctorId)` vào `src/repositories/doctorRepository.js` bằng `select … for no key update`
  - Mã: DA-FR-019, DA-BR-06
- [ ] T009 [P] Thêm vào `src/repositories/offerRepository.js`: `supersedePendingForSlots(client, slotIds)` dùng `for update skip locked`, và `supersedePendingForSlot(slotId)` là một câu cập nhật chạy sau commit, chỉ đổi khi đề xuất còn `pending` và khung vẫn đang đóng hoặc đã gỡ (research §1)
  - Mã: DA-FR-017, DA-BR-05
- [ ] T010 Tạo `src/routes/doctor.routes.js` với `router.use("/doctor", demoAuth, requireRole("doctor"))`. Không gọi `router.use(demoAuth)` không kèm đường dẫn: router gắn ở `/api`, nên làm vậy thì mọi API không tồn tại sẽ trả 401/403 thay vì `404 Không tìm thấy API` (test hồi quy `tests/regression/auth-rbac.test.js`). Thêm error handler riêng của router: lỗi không có `statusCode` trả `500 Lỗi máy chủ`, không lộ lỗi CSDL. Gắn vào `server.js` tại `/api` trước handler 404 (depends on T006)
  - Mã: DA-FR-002, DA-FR-003, DA-FR-020, DA-BR-01
- [ ] T011 Tạo `tests/doctor-availability.test.js` dùng `tests/helpers/harness.js` (không sửa file này), có helper dựng ca, khung sinh, kỳ nghỉ bằng SQL và chọn ngày tương lai theo thứ. Viết test nền: migrate và seed chạy hai lần; đăng nhập bác sĩ trả đúng 5 trường; `GET /api/demo-users` vẫn đúng 8 tài khoản (DA-FR-020); `/api/khong-ton-tai` vẫn trả `404 Không tìm thấy API` khi không có header, với bệnh nhân và với bác sĩ; `/api/doctor/shifts` trả 401 khi không có header; hồ sơ không có hai tài khoản; từng ràng buộc EXCLUDE và CHECK từ chối dữ liệu sai khi ghi thẳng bằng SQL (phần CSDL chặn được, ngoại lệ V) (depends on T003–T010)
  - Mã: DA-FR-001, DA-FR-005, DA-FR-006, DA-FR-010, DA-FR-015, DA-FR-020, DA-BR-01, DA-BR-03, DA-BR-09, DA-BR-10

**Checkpoint**: `npm test` có toàn bộ test cũ vẫn xanh. Đây là lần đầu schema mới chạy trên PostgreSQL 16; lỗi thì dừng và sửa research §3.

---

## Phase 3: User Story 1 - Bác sĩ thiết lập lịch làm việc hằng tuần (P1) 🎯

**Mục tiêu**: bác sĩ thêm, xem, sửa, xóa ca; khung không còn khớp được gỡ, lịch hẹn được giữ.

**Kiểm thử độc lập**: đăng nhập bác sĩ, thêm hai ca thứ Hai, tải lại thấy đủ; bác sĩ khác không sửa được. Khung sinh từ ca được dựng bằng SQL nên không cần US2.

### Tests

- [ ] T012 [US1] Viết test DA-AC-1.1…1.5 và 1.12 trong `tests/doctor-availability.test.js`, gồm 403 khi bác sĩ B sửa và xóa ca của A (G3), tài khoản bác sĩ chưa gắn hồ sơ, 403 khi bác sĩ đặt hoặc xác nhận lịch hẹn, và bác sĩ vẫn tra cứu được khung trống công khai của bác sĩ khác
  - Mã: DA-FR-001, DA-FR-002, DA-FR-003, DA-FR-004, DA-FR-005, DA-FR-006, DA-BR-01, DA-BR-09
- [ ] T013 [US1] Viết test DA-AC-1.6, 1.7, 1.8, 1.10, 1.11, 1.13, 1.14 trong `tests/doctor-availability.test.js`. Gồm: so sánh response hủy lịch khi khung khớp và không khớp (G5); khung bị chặn còn khớp vẫn bị chặn; khung bị gỡ có đề xuất đang chờ thì đề xuất thành `superseded`, không chuyển người kế tiếp; khung đã gỡ không có trong `GET /api/slots` và `PUT` trả 404
  - Mã: DA-FR-003, DA-FR-007, DA-FR-017, DA-FR-020, DA-BR-02, DA-BR-12, DA-BR-15, DA-BR-16, DA-BR-19
- [ ] T014 [P] [US1] Tạo `tests/doctor-concurrency.test.js` với helper lặp ít nhất 20 lần, mỗi lần kiểm không có response 500. Viết DA-AC-1.9 (xóa ca / đặt lịch), hai ca chồng lấn thêm đồng thời, và hủy lịch / xóa ca khác đang phủ cùng khung (research §1)
  - Mã: DA-FR-006, DA-FR-007, DA-FR-019, DA-BR-12, DA-BR-15

### Implementation

- [ ] T015 [P] [US1] Tạo `src/repositories/shiftRepository.js`: danh sách, tìm, tìm ca chồng lấn, thêm, sửa, xóa ca; truy vấn "khớp ca" với một ca và với mọi ca của bác sĩ (data-model §5)
  - Mã: DA-FR-004, DA-FR-006, DA-FR-007, DA-BR-12, DA-BR-15
- [ ] T016 [US1] Thêm vào `src/repositories/slotRepository.js`: khóa khung từ hôm nay theo `source_shift_id`, xếp theo `id`, không lọc trạng thái; gỡ mềm (`removed_at`, `status='booked'`, xóa `closed_by_leave_id`); gán lại `source_shift_id`; lọc `removed_at is null` trong danh sách của nhân viên
  - Mã: DA-FR-007, DA-BR-12, DA-BR-19
- [ ] T017 [US1] Tạo `src/services/scheduleService.js`: tra hồ sơ bằng `findDoctorIdByUserId`, kiểm quyền bằng `src/services/doctorAccess.js`, `listShifts`, `createShift`, `updateShift`, `deleteShift`. Sửa/xóa: khóa bác sĩ, khóa khung, đọc lịch hẹn đang hoạt động, ghi ca, gỡ khung trống, đóng do nghỉ hoặc bị chặn không còn khớp (DA-BR-12, DA-BR-19), chuyển đề xuất, commit, rồi cập nhật đề xuất từng khung. Đổi `23P01` thành 409 (depends on T005, T015, T016)
  - Mã: DA-FR-002, DA-FR-004, DA-FR-005, DA-FR-006, DA-FR-007, DA-FR-017, DA-FR-019, DA-BR-01, DA-BR-09, DA-BR-12, DA-BR-19
- [ ] T018 [US1] Thêm 4 endpoint `/doctor/shifts` vào `src/routes/doctor.routes.js` theo `contracts/doctor-api.md` (depends on T017)
  - Mã: DA-FR-002, DA-FR-003, DA-FR-004, DA-BR-01
- [ ] T019 [US1] Sửa `cancelAppointment` trong `src/services/appointmentService.js`: vai trò `doctor` nhận 403; khóa bác sĩ, lịch hẹn rồi khung; khung `origin='shift'` không khớp ca nào thì gỡ, khớp ca khác thì gán lại ca nguồn, còn lại mở như cũ. Thêm truy vấn tra bác sĩ vào `src/repositories/appointmentRepository.js`. Thứ tự và nội dung lỗi cũ không đổi (ngoại lệ 1, DA-BR-02, DA-BR-15; depends on T015, T016)
  - Mã: DA-FR-003, DA-FR-007, DA-FR-019, DA-FR-020, DA-BR-02, DA-BR-15
- [ ] T020 [US1] Chuyển `updateSlot` trong `src/services/slotService.js` và `src/repositories/slotRepository.js` sang một giao dịch: khóa bác sĩ, khóa khung, khung đã gỡ trả 404; giờ thực sự đổi thì `origin='manual'`, `source_shift_id=null` (DA-BR-16). Giữ thứ tự kiểm tra trong `contracts/existing-endpoints.md`
  - Mã: DA-FR-007, DA-FR-019, DA-FR-020, DA-BR-16
- [ ] T021 [US1] Dựng màn hình bác sĩ: `#doctorView` trong `public/index.html`, kiểu trong `public/styles.css`, nhãn trong `public/js/state.js`, điều hướng và nhánh vai trò `doctor` trong `public/js/main.js` (không gọi API của nhân viên), ghi chú email bác sĩ ở màn đăng nhập. Tạo `public/js/views/doctor.js` với form và danh sách ca; mọi dữ liệu qua `escapeHtml` (depends on T018)
  - Mã: DA-FR-001, DA-FR-004

**Checkpoint**: 14 AC của US1 xanh; toàn bộ test cũ xanh.

---

## Phase 4: User Story 2 - Sinh khung giờ từ lịch làm việc (P1)

**Mục tiêu**: bác sĩ chọn tối đa 28 ngày và sinh khung cho bệnh nhân đặt.

**Kiểm thử độc lập**: ca 08:00–10:00, 30 phút sinh đúng 4 khung, bệnh nhân đặt được một khung. Kỳ nghỉ được dựng bằng SQL nên không cần US3.

### Tests

- [ ] T022 [US2] Viết test DA-AC-2.1…2.5, 2.7, 2.8, 2.9 trong `tests/doctor-availability.test.js`, thêm: khung sinh được tìm, đặt và hủy như khung tạo tay; chưa có ca trả 409; 28 ngày được nhận, 29 bị từ chối; sinh cho hôm nay không tạo khung đã qua; mọi khung sinh nằm trọn trong ca và không chồng lấn (DA-SC-002)
  - Mã: DA-FR-008, DA-FR-009, DA-FR-010, DA-FR-011, DA-FR-017, DA-BR-03, DA-BR-07, DA-BR-13
- [ ] T023 [US2] Viết test DA-AC-2.6 trong `tests/doctor-concurrency.test.js`: sinh lại tuần tự tạo 0 khung; hai lượt sinh đồng thời không tạo khung trùng
  - Mã: DA-FR-010, DA-FR-019, DA-BR-03

### Implementation

- [ ] T024 [US2] Thêm câu `insert … select` dùng `generate_series` vào `src/repositories/shiftRepository.js`, trả `created` và `skipped` theo cách đếm ở DA-FR-008; khi so chồng lấn phải bỏ qua khung có `removed_at` (DA-AC-2.9)
  - Mã: DA-FR-008, DA-FR-009, DA-FR-010, DA-FR-011, DA-BR-03
- [ ] T025 [US2] Thêm `generateSlots` vào `src/services/scheduleService.js`: kiểm khoảng ngày theo đồng hồ CSDL, khóa bác sĩ, sinh khung, không gọi danh sách chờ (DA-BR-07, DA-BR-13; depends on T024)
  - Mã: DA-FR-008, DA-FR-010, DA-FR-017, DA-FR-019, DA-BR-03, DA-BR-07, DA-BR-13
- [ ] T026 [US2] Thêm `POST /doctor/slots/generate` vào `src/routes/doctor.routes.js` (depends on T025)
  - Mã: DA-FR-008
- [ ] T027 [US2] Thêm form sinh khung và dòng kết quả "đã tạo / bỏ qua" vào `public/index.html` và `public/js/views/doctor.js`; để trống ngày mặc định cho tới T046 (depends on T026)
  - Mã: DA-FR-008

**Checkpoint**: bác sĩ tự mở lịch, bệnh nhân đặt được. Đây là mốc demo đầu tiên có ích cho bệnh nhân.

---

## Phase 5: User Story 3 - Khai báo thời gian nghỉ và ngày nghỉ (P1)

**Mục tiêu**: lưu kỳ nghỉ và đóng khung trống; vướng lịch hẹn thì từ chối kèm danh sách; hủy kỳ nghỉ thì mở lại khung.

**Kiểm thử độc lập**: ngày không có lịch hẹn thì nghỉ được và khung không đặt được nữa; ngày có lịch hẹn thì bị từ chối kèm danh sách. Khung tạo tay là đủ.

### Tests

- [ ] T028 [US3] Viết test DA-AC-3.1…3.6 trong `tests/doctor-availability.test.js`, gồm: danh sách liệt kê đủ mọi lịch hẹn vướng (DA-SC-004); response không chứa số điện thoại; lỗi trùng kỳ nghỉ có ngày giờ của kỳ nghỉ đã có; lý do quá 255 ký tự bị từ chối; nghỉ nhiều ngày vướng một ngày thì không lưu gì; hủy lịch hẹn vướng rồi báo nghỉ lại được
  - Mã: DA-FR-012, DA-FR-013, DA-FR-014, DA-FR-015, DA-BR-04, DA-BR-05, DA-BR-10, DA-BR-11
- [ ] T029 [US3] Viết test hai yêu cầu nghỉ chồng lấn gửi đồng thời trong `tests/doctor-concurrency.test.js`: đúng một yêu cầu thành công (DA-FR-019)
  - Mã: DA-FR-015, DA-FR-019, DA-BR-10

### Implementation

- [ ] T030 [P] [US3] Tạo `src/repositories/leaveRepository.js`: danh sách chưa kết thúc, tìm, tìm kỳ nghỉ chồng lấn, liệt kê lịch hẹn vướng (không chọn cột số điện thoại), thêm, xóa. Ngày nghỉ lưu dạng `[D1 00:00, D2+1 00:00)` (data-model §3)
  - Mã: DA-FR-012, DA-FR-013, DA-FR-015, DA-BR-04, DA-BR-10, DA-BR-11
- [ ] T031 [US3] Thêm vào `src/repositories/slotRepository.js`: khóa khung chồng lấn theo `id`; đóng khung trống với `closed_by_leave_id`; khóa khung theo kỳ nghỉ; mở lại khung; chuyển liên kết sang kỳ nghỉ khác còn chồng lấn
  - Mã: DA-FR-014, DA-FR-016, DA-BR-05
- [ ] T032 [US3] Tạo `src/services/leaveService.js` với `listLeaves` và `createLeave`: tra hồ sơ và kiểm quyền như T017 (không gọi `scheduleService`), khóa bác sĩ, kiểm kỳ nghỉ chồng lấn trước, khóa khung, đọc lịch hẹn vướng, lưu, đóng khung, chuyển đề xuất sang `superseded`, commit, rồi cập nhật đề xuất từng khung. Lỗi 409 có `details`; đổi `23P01` thành 409 (depends on T005, T030, T031)
  - Mã: DA-FR-012, DA-FR-013, DA-FR-014, DA-FR-015, DA-FR-017, DA-FR-019, DA-BR-04, DA-BR-05, DA-BR-06, DA-BR-10, DA-BR-11
- [ ] T033 [US3] Viết test hủy kỳ nghỉ trong `tests/doctor-availability.test.js` và thấy đỏ trước khi làm T034: DA-AC-3.7 (403 khi bác sĩ B hủy kỳ nghỉ của A, G3), DA-AC-5.2, 5.3, 5.5, và hai kỳ nghỉ liền nhau cùng phủ một khung (khung chỉ mở khi cả hai đã hủy)
  - Mã: DA-FR-002, DA-FR-012, DA-FR-016, DA-BR-01, DA-BR-17
- [ ] T034 [US3] Thêm `cancelLeave` vào `src/services/leaveService.js`: kiểm chủ sở hữu bằng `src/services/doctorAccess.js`, khóa bác sĩ và khung, mở lại khung từ hôm nay do kỳ nghỉ này đóng, chuyển liên kết nếu còn kỳ nghỉ khác chồng lấn, khung quá khứ chỉ bỏ liên kết, xóa kỳ nghỉ; trả danh sách khung đã mở xếp theo ngày giờ (depends on T032, T033)
  - Mã: DA-FR-002, DA-FR-012, DA-FR-016, DA-FR-019, DA-BR-01, DA-BR-17
- [ ] T035 [US3] Thêm `GET`, `POST /doctor/leaves` và `DELETE /doctor/leaves/:id` vào `src/routes/doctor.routes.js` (depends on T034)
  - Mã: DA-FR-012
- [ ] T036 [US3] Giữ `details` trong lỗi ở `public/js/api.js`; thêm form kỳ nghỉ, danh sách kỳ nghỉ, nút hủy, bảng lịch hẹn vướng (`details.appointments`) và ngày giờ kỳ nghỉ bị trùng (`details.leaves`, DA-FR-015) vào `public/index.html` và `public/js/views/doctor.js`; để trống ngày mặc định cho tới T046 (depends on T035)
  - Mã: DA-FR-012, DA-FR-013, DA-FR-015, DA-BR-04, DA-BR-11

**Checkpoint**: 7 AC của US3 và DA-AC-5.2, 5.3, 5.5 xanh. Việc gửi đề xuất sau khi hủy kỳ nghỉ thuộc US5.

---

## Phase 6: User Story 4 - Khung trong kỳ nghỉ không đến tay bệnh nhân (P1)

**Mục tiêu**: giữ bảo đảm qua đặt lịch, đề xuất, nhân viên, khởi động lại và thao tác đồng thời.

**Kiểm thử độc lập**: báo nghỉ và đặt cùng một khung đồng thời, lặp ít nhất 20 lần, mỗi lần đúng một bên thành công. **Cần US2 và US3.**

### Tests

- [ ] T037 [US4] Viết test DA-AC-4.1, 4.3, 4.5, 4.7, 4.8, 4.9 trong `tests/doctor-availability.test.js`. 4.7 gồm thêm, đổi giờ và mở lại khung, kiểm dữ liệu không đổi; 4.8 so sánh response khi có và không có kỳ nghỉ ở nơi khác (G5), và khung chồng khung vẫn được nhận (HT-GAP-05)
  - Mã: DA-FR-014, DA-FR-016, DA-FR-017, DA-FR-018, DA-FR-020, DA-BR-05, DA-BR-14, DA-BR-20
- [ ] T038 [US4] Viết test DA-AC-4.2, 4.4, 4.6 và báo nghỉ / nhân viên mở khung trong `tests/doctor-concurrency.test.js`, mỗi cặp ít nhất 20 lần; sau mỗi lần không có lịch hẹn hoạt động hay khung trống trong kỳ nghỉ (DA-SC-003, DA-SC-005). Đây là lớp kiểm chính cho phần CSDL không chặn được (ngoại lệ V), không được giảm số lần lặp
  - Mã: DA-FR-014, DA-FR-017, DA-FR-019, DA-BR-05, DA-BR-06
- [ ] T039 [US4] Viết test DA-FR-021 trong `tests/doctor-availability.test.js`: gọi `migrateAndSeed()` không reset khi đã có ca, kỳ nghỉ phủ khung mẫu và khung sinh; ca, kỳ nghỉ, khung đóng còn nguyên và không có lịch hẹn mẫu nào quay lại trong kỳ nghỉ. Khi chưa có dữ liệu F04, kết quả seed như cũ
  - Mã: DA-FR-021

### Implementation

- [ ] T040 [US4] Sửa `createSlot` và `updateSlot` trong `src/services/slotService.js`, `src/repositories/slotRepository.js` (ngoại lệ 2, DA-BR-14): ghi trước, kiểm kỳ nghỉ sau trong cùng giao dịch, chồng lấn thì rollback 409 `Bác sĩ đang nghỉ trong khoảng thời gian này`. Gửi `available` hoặc `booked` thì xóa `closed_by_leave_id` trong cùng câu cập nhật; chỉ gửi `booked` không đổi giờ thì luôn được nhận (DA-BR-17); chỉ đổi giờ mà không gửi trạng thái thì giữ `closed_by_leave_id` (DA-BR-20). Lỗi cũ giữ nguyên, kể cả bác sĩ không tồn tại (depends on T020, T030)
  - Mã: DA-FR-016, DA-FR-018, DA-FR-019, DA-FR-020, DA-BR-14, DA-BR-17, DA-BR-20
- [ ] T041 [US4] Thêm điều kiện bỏ qua khi làm mới khung và lịch hẹn mẫu trong `src/db/seed.js` theo research §8 (depends on T004)
  - Mã: DA-FR-021

**Checkpoint**: 9 AC của US4 xanh. Không có deadlock hay response 500 trong test đồng thời.

---

## Phase 7: User Story 5 - Xem lịch và hủy kỳ nghỉ (P2)

**Mục tiêu**: bác sĩ xem bốn tình trạng khung; khung mở lại được đề xuất cho danh sách chờ.

**Kiểm thử độc lập**: tạo rồi hủy kỳ nghỉ, khung do kỳ nghỉ đóng đặt lại được, khung nhân viên chặn vẫn bị chặn. **Cần US3 và US4.**

### Tests

- [ ] T042 [US5] Viết test DA-AC-5.1, 5.4, 5.6, 5.7 trong `tests/doctor-availability.test.js`, thêm: lỗi khi gửi đề xuất không làm hỏng việc hủy kỳ nghỉ; lịch không có thông tin bệnh nhân và không có khung của bác sĩ khác
  - Mã: DA-FR-002, DA-FR-016, DA-FR-017, DA-BR-08, DA-BR-17, DA-BR-18

### Implementation

- [ ] T043 [US5] Nối `DELETE /doctor/leaves/:id` trong `src/routes/doctor.routes.js` với `offerService.triggerForSlot`: gọi lần lượt theo đúng danh sách `cancelLeave` trả về, route không tự chọn hay sắp xếp, mỗi lần `try/catch` riêng (research §9, DA-BR-08)
  - Mã: DA-FR-017, DA-BR-08
- [ ] T044 [US5] Thêm truy vấn lịch kèm `state` vào `src/repositories/slotRepository.js` và `getSchedule` vào `src/services/scheduleService.js`, trả `today`, `from`, `to` theo đồng hồ CSDL (DA-BR-18)
  - Mã: DA-FR-002, DA-BR-18
- [ ] T045 [US5] Thêm `GET /doctor/schedule` vào `src/routes/doctor.routes.js` (depends on T043, T044)
  - Mã: DA-FR-002, DA-BR-18
- [ ] T046 [US5] Thêm phần xem lịch vào `public/index.html`, `public/js/views/doctor.js`, `public/styles.css`: bốn tình trạng có nhãn chữ, không chỉ dựa vào màu; ngày mặc định của mọi form lấy từ `today` do máy chủ trả (depends on T045)
  - Mã: DA-FR-002, DA-BR-18

**Checkpoint**: đủ 46 AC có test xanh.

---

## Phase 8: Polish & kiểm chứng

- [ ] T047 Tạo `tests/e2e/doctor.spec.js`, dùng `tests/e2e/fixtures.js` mà không sửa: nhập tay email bác sĩ, thêm ca, sinh khung, bệnh nhân đặt, báo nghỉ bị từ chối kèm danh sách, báo nghỉ thành công, hủy kỳ nghỉ, xóa ca
  - Mã: DA-FR-001, DA-FR-004, DA-FR-007, DA-FR-008, DA-FR-011, DA-FR-013, DA-FR-014, DA-FR-016
- [ ] T048 Thêm bước `node scripts/check-da-traceability.js` vào job `static`, ngay sau bước `npm run test:trace`, giống nhau ở `.github/workflows/ci.yml` và `../.github/workflows/medbook-ci.yml` (file ở gốc repo mới là file GitHub chạy). Làm sau khi đủ 46 AC có test, vì bước này báo đỏ khi còn AC thiếu test. Kiểm bằng cách tạm đổi mã một test: script phải thoát mã 1, rồi hoàn lại (G1, DA-SC-007; depends on T002, T047)
- [ ] T049 [P] Cập nhật `doc/data-model.md` và `doc/backend-flows.md` cho bảng, cột, thứ tự khóa và hai ngoại lệ
- [ ] T050 [P] Tạo `specs/002-doctor-availability/checklists/pre-merge.md` theo mẫu của `specs/001-waitlist-management/checklists/pre-merge.md`, gồm Gate 1–3 và G1, G2, G3 (403 cho cả ca làm việc và kỳ nghỉ), G5, G8, cùng việc xác nhận ngoại lệ V; mỗi mục có lệnh hoặc file chứng minh
- [ ] T051 Chạy toàn bộ kiểm tra tự động và `node scripts/check-da-traceability.js` theo `specs/002-doctor-availability/quickstart.md` mục 1 và 3; so với mốc T001; xác nhận test cũ và `dependencies` không đổi (Gate 2, DA-SC-006)
  - Mã: DA-FR-020
- [ ] T052 Chạy tay 12 bước trong `specs/002-doctor-availability/quickstart.md` mục 2 trên `docker compose up --build`, khởi động lại `app` để kiểm DA-FR-021, và bấm giờ thiết lập 5 ngày × 2 ca (DA-SC-001: dưới 5 phút)
  - Mã: DA-FR-001, DA-FR-021
- [ ] T053 Cập nhật `../README.md` ở gốc repo: giới thiệu F04 và đường dẫn `specs/002-doctor-availability/`; bảng 9 endpoint mới; 6 tài khoản bác sĩ, nêu rõ phải nhập tay email vì ô chọn nhanh không liệt kê; cách chạy và kịch bản thử F04; cách chạy test trên CSDL riêng, gồm `node scripts/check-da-traceability.js`. Sửa các chỗ đã cũ (phần tóm tắt, cấu trúc kho mã, bảng nhóm kiểm thử, mục CI); số test lấy từ kết quả thật của T051 (depends on T051, T052)
- [ ] T054 Chạy lại `/speckit-analyze` sau khi code xong (G8), rồi điền `specs/002-doctor-availability/checklists/pre-merge.md` bằng kết quả thật; còn mục "No" thì không merge

---

## Dependencies & Execution Order

```text
Setup → Foundational → US1 → US2 ──────────────┐
                         └──→ US3 → US4 → US5 ─┴→ Polish
```

| Story | Cần trước | Lý do |
| --- | --- | --- |
| US1 | Foundational | – |
| US2 | US1 | Dùng `scheduleService`, `shiftRepository` và màn hình bác sĩ |
| US3 | US1 | Dùng cách tra hồ sơ bác sĩ, router và màn hình bác sĩ; không cần US2 |
| US4 | US2, US3 | DA-AC-4.6 chạy báo nghỉ cùng lúc với sinh khung |
| US5 | US3, US4 | Nối T034 với danh sách chờ; DA-AC-5.7 cần T040 |

Trong mỗi story: test đỏ → repository → service → route → giao diện → test xanh. Riêng US3, T033 đứng ngay trước T034.

## Parallel Opportunities

- **Setup**: T002 cùng lúc với T001.
- **Foundational**: T006, T007, T008, T009 làm được ngay, mỗi task một file riêng; T005 và T004 sau khi T003 xong.
- **US1**: T014 cùng lúc với T012–T013; T015 độc lập với T016.
- **US2 và US3** có thể do hai người làm trên hai nhánh sau US1. Cả hai cùng sửa `doctor.routes.js`, `doctor.js`, `index.html` và hai file test, nên phải gộp nhánh cẩn thận.
- **US3**: T030 độc lập với T031.
- **US4**: không có task [P] vì các test chung file; T040 và T041 khác file nhưng nên làm sau khi test đã đỏ.
- **US5**: làm tuần tự.
- **Polish**: T049, T050.

Ví dụ ở Foundational:

```text
Người 1: T003 → T004 → T011
Người 2: T005, T008, T009 (repository)
Người 3: T006, T007 → T010
```

## Implementation Strategy

1. **MVP kỹ thuật**: Setup + Foundational + US1. Bác sĩ có lịch làm việc, nhưng bệnh nhân chưa thấy gì mới.
2. **Mốc demo nhỏ nhất**: thêm US2. Bác sĩ tự mở khung, bệnh nhân đặt được.
3. **Trước khi merge vào `main`**: đủ US1–US4 (đều P1). Không phát hành US3 mà thiếu US4, vì nhân viên hoặc lần khởi động lại có thể mở khung trong kỳ nghỉ.
4. **US5** rồi Polish.

Commit sau mỗi task hoặc nhóm task nhỏ, ghi mã task trong nội dung commit.

## Truy vết DA-FR → task code → task test

| DA-FR | Nội dung | Task code | Task test |
| --- | --- | --- | --- |
| DA-FR-001 | Vai trò và tài khoản bác sĩ | T003, T004, T005, T021 | T011, T012, T047 |
| DA-FR-002 | Chỉ quản lý lịch của chính mình | T005, T010, T017, T018, T034, T044, T045, T046 | T012, T033, T042 |
| DA-FR-003 | Bác sĩ không hủy, xác nhận, đặt lịch; vai trò khác không đặt ca, kỳ nghỉ | T010, T018, T019 | T012, T013 |
| DA-FR-004 | Thêm, xem, sửa, xóa ca | T015, T017, T018, T021 | T012, T047 |
| DA-FR-005 | Từ chối ca không hợp lệ | T003, T007, T017 | T011, T012 |
| DA-FR-006 | Ca không chồng lấn | T003, T015, T017 | T011, T012, T014 |
| DA-FR-007 | Sửa, xóa ca và hủy lịch trên khung không còn khớp | T015, T016, T017, T019, T020 | T013, T014, T047 |
| DA-FR-008 | Sinh khung tối đa 28 ngày | T007, T024, T025, T026, T027 | T022, T047 |
| DA-FR-009 | Cách chia khung | T024 | T022 |
| DA-FR-010 | Không sinh khung chồng lấn | T003, T024, T025 | T011, T022, T023 |
| DA-FR-011 | Khung sinh dùng như khung tạo tay | T024 | T022, T047 |
| DA-FR-012 | Tạo, xem, hủy kỳ nghỉ | T003, T007, T030, T032, T034, T035, T036 | T028, T033 |
| DA-FR-013 | Từ chối và liệt kê lịch hẹn vướng | T006, T030, T032, T036 | T028, T047 |
| DA-FR-014 | Đóng khung trống trong kỳ nghỉ | T031, T032 | T028, T037, T038, T047 |
| DA-FR-015 | Kỳ nghỉ không chồng lấn | T003, T006, T030, T032, T036 | T011, T028, T029 |
| DA-FR-016 | Mở lại khung khi hủy kỳ nghỉ | T031, T034, T040 | T033, T037, T042, T047 |
| DA-FR-017 | Phối hợp danh sách chờ | T009, T017, T025, T032, T043 | T013, T022, T037, T038, T042 |
| DA-FR-018 | Nhân viên và kỳ nghỉ | T040 | T037 |
| DA-FR-019 | An toàn khi đồng thời | T008, T017, T019, T020, T025, T032, T034, T040 | T014, T023, T029, T038 |
| DA-FR-020 | Giữ nguyên hành vi cũ | T004, T005, T010, T019, T020, T040 | T011, T013, T037 |
| DA-FR-021 | Còn nguyên sau khởi động lại | T041 | T039 |

T051 kiểm lại DA-FR-020 và T052 kiểm lại DA-FR-001, DA-FR-021 ở bước cuối.

## Truy vết DA-BR → task code → task test

| DA-BR | Nội dung | Task code | Task test |
| --- | --- | --- | --- |
| DA-BR-01 | Chỉ quản lý lịch của mình | T003, T005, T010, T017, T018, T034 | T011, T012, T033 |
| DA-BR-02 | Bác sĩ không hủy lịch hẹn | T019 | T013 |
| DA-BR-03 | Khung sinh trừ kỳ nghỉ, không chồng lấn | T003, T024, T025 | T011, T022, T023 |
| DA-BR-04 | Kỳ nghỉ vướng lịch hẹn thì từ chối | T030, T032, T036 | T028 |
| DA-BR-05 | Khung trong kỳ nghỉ không đặt, không đề xuất | T009, T031, T032 | T028, T037, T038 |
| DA-BR-06 | Không có lịch hẹn trong kỳ nghỉ | T008, T032 | T038 |
| DA-BR-07 | Sinh khung không kích hoạt danh sách chờ | T025 | T022 |
| DA-BR-08 | Khung mở lại được đề xuất theo ưu tiên | T043 | T042 |
| DA-BR-09 | Thời lượng 10–120 phút, mặc định 30 | T003, T017 | T011, T012 |
| DA-BR-10 | Hai kỳ nghỉ không chồng lấn | T003, T030, T032 | T011, T028, T029 |
| DA-BR-11 | Không hiện số điện thoại | T030, T032, T036 | T028 |
| DA-BR-12 | Sửa, xóa ca thì gỡ khung trống không khớp | T015, T016, T017 | T013, T014 |
| DA-BR-13 | Bác sĩ chủ động sinh, tối đa 28 ngày | T025 | T022 |
| DA-BR-14 | Nhân viên không mở khung trong kỳ nghỉ | T040 | T037 |
| DA-BR-15 | Hủy lịch trên khung không khớp thì gỡ | T015, T019 | T013, T014 |
| DA-BR-16 | Khung nhân viên đổi giờ là khung tạo tay | T020 | T013 |
| DA-BR-17 | Lệnh chặn được giữ sau khi hủy kỳ nghỉ | T034, T040 | T033, T042 |
| DA-BR-18 | Lịch bác sĩ không hiện bệnh nhân | T044, T045, T046 | T042 |
| DA-BR-19 | Gỡ cả khung bị chặn không còn khớp | T016, T017 | T013 |
| DA-BR-20 | Khung đang đóng bị đổi giờ thì vẫn đóng | T040 | T037 |

## Truy vết AC → task test

| AC | Task test | Task code chính |
| --- | --- | --- |
| DA-AC-1.1…1.5, 1.12 | T012 | T015, T017, T018 |
| DA-AC-1.6, 1.10, 1.11 | T013 | T019 |
| DA-AC-1.7, 1.8, 1.14 | T013 | T016, T017 |
| DA-AC-1.9 | T014 | T017 |
| DA-AC-1.13 | T013 | T019, T020 |
| DA-AC-2.1…2.5, 2.7, 2.8, 2.9 | T022 | T024–T026 |
| DA-AC-2.6 | T023 | T024, T025 |
| DA-AC-3.1…3.6 | T028 | T030–T032, T035 |
| DA-AC-3.7 | T033 | T034, T035 |
| DA-AC-4.1, 4.3, 4.5 | T037 | T032 |
| DA-AC-4.7, 4.8, 4.9 | T037 | T040 |
| DA-AC-4.2, 4.4, 4.6 | T038 | T025, T032 |
| DA-AC-5.1 | T042 | T044, T045 |
| DA-AC-5.2, 5.3, 5.5 | T033 | T017, T034 |
| DA-AC-5.4, 5.6 | T042 | T043 |
| DA-AC-5.7 | T042 | T034, T040 |
