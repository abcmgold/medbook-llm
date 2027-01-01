# Implementation Plan: Quản lý lịch làm việc của bác sĩ (F04)

**Branch**: `002-doctor-availability` | **Date**: 2027-01-01 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/002-doctor-availability/spec.md`

## Summary

Thêm vai trò bác sĩ, lịch làm việc hằng tuần, kỳ nghỉ và việc sinh khung giờ. Giải pháp gồm hai bảng mới, bốn cột mới trên `slots`, hai service mới và 9 endpoint
mới. Ba quyết định chính:

1. **Khóa**: thao tác ghi lịch khóa dòng bác sĩ trước, rồi khóa dòng khung giờ ([research §1](./research.md)).
2. **Đóng khung**: giữ `status='booked'` và thêm cột ghi kỳ nghỉ nào đã đóng. Code đặt lịch và nhận đề xuất không phải sửa ([research §2](./research.md)).
3. **Gỡ khung**: gỡ mềm để giữ lịch sử ([research §4](./research.md)).

## Technical Context

**Language/Version**: JavaScript, Node.js 20, CommonJS; frontend ES module thuần

**Primary Dependencies**: `express` ^4.19.2, `pg` ^8.12.0. Không thêm dependency

**Storage**: PostgreSQL 16, SQL thuần tham số hóa. Không thêm extension

**Testing**: `node:test`, Playwright (đều có sẵn)

**Target Platform**: Container `node:20-alpine`, `docker compose up`

**Project Type**: Ứng dụng web Express nguyên khối, frontend tĩnh

**Performance Goals**: Đặc tả không có chỉ tiêu. Giới hạn 28 ngày mỗi lần sinh chặn kích thước thao tác lớn nhất

**Constraints**: Giữ 16 endpoint cũ trừ hai ngoại lệ đã duyệt; không sửa test cũ; dùng đồng hồ CSDL (HT-GAP-23)

**Scale/Scope**: 6 bác sĩ demo; 2 bảng, 9 endpoint, 1 màn hình mới; 46 tiêu chí chấp nhận

## Constitution Check

### Trước Phase 0

| Nguyên tắc | Kết quả | Căn cứ |
| --- | --- | --- |
| I. Không phá hợp đồng | **Ngoại lệ có giải trình** | Hai ngoại lệ DA-FR-007 và DA-FR-018, xem Complexity Tracking |
| II. Không thêm dependency | PASS | Chỉ `express`, `pg` |
| III. Phân lớp | PASS | Service không gọi service; `services/doctorAccess.js` là hàm dùng chung của tầng service, không phải service (research §11); route nối hủy kỳ nghỉ với `offerService` |
| IV. SQL tham số hóa | PASS | Mọi giá trị qua `$n` |
| V. Đồng thời | **Ngoại lệ có giải trình** | Giao dịch và khóa dòng: đạt. Lớp cuối ở CSDL có hai điểm lệch: (a) chống chồng lấn dùng `EXCLUDE`, không phải unique index; (b) không có ràng buộc CSDL nào bảo đảm khung giờ nằm trong kỳ nghỉ đã được đóng (DA-BR-06), phần này chỉ dựa vào khóa và test. Xem Complexity Tracking |
| VI. Quy tắc có mã | PASS | DA-BR-01…20, đều có nguồn; không còn `[CẦN XÁC NHẬN]` |
| VII. Tài liệu trước | PASS | 7 câu hỏi phát sinh sau Clarify đã vào spec trước khi viết code: 5 câu ngày 01/01/2027 (khi lập và duyệt kế hoạch), 2 câu ngày 02/01/2027 (sau `/speckit-analyze`) |
| VIII. Test từ AC | Chuyển sang tasks | Mỗi DA-AC ít nhất một test; có test đồng thời |
| Ràng buộc bổ sung | PASS | Quyền sở hữu ở service; lỗi tiếng Việt; seed không ghi đè dữ liệu bác sĩ |

### Sau Phase 1

Không phát sinh vi phạm mới ngoài các ngoại lệ đã ghi: hai của nguyên tắc I, một của nguyên tắc V gồm hai điểm (a) và (b). Mỗi quy tắc có một nơi chịu trách nhiệm (data-model §6). Thiết kế chạm vào `seed.js`, chỉ thêm điều kiện bỏ qua (research §8); khi chưa có dữ liệu F04 thì kết quả như cũ.

| Mục kiểm | Cách đáp ứng |
| --- | --- |
| G1 | Tên test chứa `DA-AC-x.y`; thêm script kiểm đủ 46 AC |
| G2 | Bảng quy tắc trong spec và data-model §6 |
| G3 | Kiểm quyền ở tầng service (`services/doctorAccess.js`). Test 403 riêng cho ca làm việc (sửa, xóa: T012) và kỳ nghỉ (hủy: T033) |
| G5 | Test so sánh response của ba endpoint bị chạm ([existing-endpoints](./contracts/existing-endpoints.md)) |
| G8 | Chạy `/speckit-analyze` trước và sau implement |

## Project Structure

### Documentation (this feature)

```text
specs/002-doctor-availability/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── doctor-api.md
│   └── existing-endpoints.md
├── checklists/requirements.md
└── tasks.md                     # do /speckit-tasks tạo
```

### Source Code (repository root)

```text
server.js                              # SỬA: gắn router mới; error handler trả thêm details nếu lỗi có
src/
├── errors.js                          # SỬA: httpError nhận thêm details tùy chọn
├── db/
│   ├── migrate.js                     # SỬA: bảng, cột, ràng buộc mới
│   └── seed.js                        # SỬA: 6 tài khoản bác sĩ; điều kiện bỏ qua
├── utils/validate.js                  # SỬA: thêm hàm kiểm ngày, giờ
├── repositories/
│   ├── shiftRepository.js             # MỚI: ca làm việc, khớp ca, sinh khung
│   ├── leaveRepository.js             # MỚI: kỳ nghỉ, chồng lấn, lịch hẹn vướng
│   ├── doctorRepository.js            # SỬA: khóa dòng bác sĩ
│   ├── slotRepository.js              # SỬA: đóng, mở, gỡ khung; lọc khung đã gỡ
│   ├── appointmentRepository.js       # SỬA: tra bác sĩ của lịch hẹn
│   ├── offerRepository.js             # SỬA: chuyển đề xuất sang superseded theo khung
│   └── userRepository.js              # SỬA: lọc danh sách demo; tra hồ sơ bác sĩ
├── services/
│   ├── doctorAccess.js                # MỚI: hàm dùng chung, không phải service; kiểm quyền sở hữu (DA-BR-01)
│   ├── scheduleService.js             # MỚI: ca, sinh khung, xem lịch
│   ├── leaveService.js                # MỚI: tạo, xem, hủy kỳ nghỉ
│   ├── slotService.js                 # SỬA: giao dịch, kiểm kỳ nghỉ (ngoại lệ 2)
│   ├── appointmentService.js          # SỬA: chỉ cancelAppointment (ngoại lệ 1, chặn bác sĩ)
│   └── offerService.js                # không đổi
└── routes/
    ├── doctor.routes.js               # MỚI: 9 endpoint
    └── (các route khác không đổi)
public/
├── index.html, styles.css             # SỬA: màn hình bác sĩ, ghi chú đăng nhập
└── js/
    ├── api.js                         # SỬA: giữ details trong lỗi
    ├── state.js, main.js              # SỬA: nhãn, điều hướng, nhánh vai trò bác sĩ
    └── views/doctor.js                # MỚI
scripts/check-da-traceability.js       # MỚI: kiểm DA-AC ↔ test
.github/workflows/ci.yml               # SỬA: chạy check-da-traceability.js trong job static
../.github/workflows/medbook-ci.yml    # SỬA: như trên (file GitHub thực sự chạy)
../README.md                           # SỬA: giới thiệu F04, tài khoản bác sĩ, cách chạy và test
doc/data-model.md, doc/backend-flows.md # SỬA: bảng, cột, thứ tự khóa
tests/
├── doctor-availability.test.js        # MỚI: theo từng DA-AC
├── doctor-concurrency.test.js         # MỚI: đồng thời
└── e2e/doctor.spec.js                 # MỚI
```

**Structure Decision**: Giữ cấu trúc phân lớp hiện có. Ca làm việc và kỳ nghỉ tách hai service vì luật và khóa khác nhau; SQL dùng chung nằm ở repository, kiểm quyền dùng chung nằm ở `services/doctorAccess.js`.

## Thứ tự triển khai đề xuất

1. Migrate, seed và vai trò bác sĩ, rồi chạy toàn bộ test cũ.
2. Ca làm việc (US1), sinh khung (US2).
3. Kỳ nghỉ (US3), đồng thời và hai ngoại lệ (US4).
4. Xem lịch, hủy kỳ nghỉ (US5).
5. E2E, tài liệu, CI.

Giao diện làm trong từng story, để mỗi story chạy thử được ngay.

## Rủi ro

| Rủi ro | Cách giảm |
| --- | --- |
| Khóa chéo giữa báo nghỉ và nhận đề xuất | Thứ tự khóa ở research §1; test lặp ít nhất 20 lần |
| Ràng buộc mới chưa chạy trên PostgreSQL 16 | Kiểm ngay ở bước 1; CI dùng PostgreSQL 16 |
| `updateSlot` và `cancelAppointment` lệch hành vi cũ | Test hồi quy sẵn có và test so sánh response |
| Test ngày giờ đổi kết quả theo giờ chạy | Dùng ngày tương lai tính từ CSDL; chỉ test "đã qua" mới dùng hôm nay |

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
| --- | --- | --- |
| Nguyên tắc I: hủy lịch hẹn có thể gỡ khung thay vì mở lại (DA-FR-007) | Khung không còn thuộc lịch làm việc; mở lại thì bệnh nhân đặt được giờ bác sĩ đã bỏ. Response không đổi. Nhóm chốt 31/12/2026 | Giữ code hủy cũ rồi dọn sau: có khoảng thời gian khung đặt được. Chi tiết: research §5.1 |
| Nguyên tắc I: thêm lỗi 409 khi nhân viên thêm, đổi giờ hoặc mở khung trong kỳ nghỉ (DA-FR-018) | Nếu nhận, lịch hẹn có thể rơi vào kỳ nghỉ (DA-BR-06). Chỉ xảy ra khi có kỳ nghỉ. Nhóm chốt 31/12/2026 | Nhận rồi tự đóng khung: báo thành công nhưng giờ không mở. Chi tiết: research §5.2 |
| Nguyên tắc V (a): chống chồng lấn bằng `EXCLUDE` thay cho unique index. **CSDL chặn được**: hai ca chồng lấn, hai kỳ nghỉ chồng lấn, hai khung **sinh từ ca** chồng lấn, kể cả khi code sai | Unique index chỉ so bằng nhau, không so được hai khoảng giờ. `EXCLUDE` cũng là ràng buộc dựa trên index và chặn ở cùng lớp | Unique index trên (bác sĩ, thứ, giờ bắt đầu): đơn giản và đúng câu chữ, nhưng vẫn nhận 08:00–10:00 cùng 09:00–11:00. Chi tiết: research §3 |
| Nguyên tắc V (b): khung giờ trong kỳ nghỉ (DA-BR-06) không có ràng buộc CSDL làm lớp cuối. **Chỉ dựa vào khóa và test**: nếu code quên đóng một khung trống trong kỳ nghỉ, CSDL không phát hiện và bệnh nhân đặt được | Quy tắc so hai bảng `slots` và `doctor_leaves`; unique index, `EXCLUDE` và CHECK đều không so được hai bảng. Phần bù: mọi thao tác ghi lịch khóa bác sĩ trước, rồi khóa khung (research §1); T037, T038, T039 kiểm kết quả, riêng T038 lặp ít nhất 20 lần mỗi cặp. CSDL chỉ giúp một phần: khung **đã đánh dấu** đóng không thể trống lại (`closed_slot_not_available`) | Chỉ kiểm tra lúc đọc rồi ghi, không khóa bác sĩ: ít code hơn, nhưng khung được thêm vào đúng lúc báo nghỉ sẽ lọt. Trigger so hai bảng cũng bị loại dù chặn được ở CSDL: giấu luật nghiệp vụ trong CSDL và vẫn phải tự khóa mới đúng khi đồng thời. Chi tiết: research §3 |
