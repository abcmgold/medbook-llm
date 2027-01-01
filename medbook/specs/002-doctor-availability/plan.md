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

**Scale/Scope**: 6 bác sĩ demo; 2 bảng, 9 endpoint, 1 màn hình mới; 44 tiêu chí chấp nhận

## Constitution Check

### Trước Phase 0

| Nguyên tắc | Kết quả | Căn cứ |
| --- | --- | --- |
| I. Không phá hợp đồng | **Ngoại lệ có giải trình** | Hai ngoại lệ DA-FR-007 và DA-FR-018, xem Complexity Tracking |
| II. Không thêm dependency | PASS | Chỉ `express`, `pg` |
| III. Phân lớp | PASS | Service không gọi service; route nối hủy kỳ nghỉ với `offerService` |
| IV. SQL tham số hóa | PASS | Mọi giá trị qua `$n` |
| V. Đồng thời | PASS | Giao dịch và khóa dòng; ràng buộc ở CSDL. Dùng `EXCLUDE` ở chỗ unique index không so được chồng lấn (research §3) |
| VI. Quy tắc có mã | PASS | DA-BR-01…19, đều có nguồn; không còn `[CẦN XÁC NHẬN]` |
| VII. Tài liệu trước | PASS | Ba câu hỏi phát sinh khi lập kế hoạch đã vào spec trước |
| VIII. Test từ AC | Chuyển sang tasks | Mỗi DA-AC ít nhất một test; có test đồng thời |
| Ràng buộc bổ sung | PASS | Quyền sở hữu ở service; lỗi tiếng Việt; seed không ghi đè dữ liệu bác sĩ |

### Sau Phase 1

Không phát sinh vi phạm mới. Thiết kế chạm vào `seed.js`, chỉ thêm điều kiện bỏ qua (research §8); khi chưa có dữ liệu F04 thì kết quả như cũ.

| Mục kiểm | Cách đáp ứng |
| --- | --- |
| G1 | Tên test chứa `DA-AC-x.y`; thêm script kiểm đủ 44 AC |
| G2 | Bảng quy tắc trong spec và data-model §6 |
| G3 | Test 403 khi bác sĩ B sửa ca, xóa ca hoặc xóa kỳ nghỉ của bác sĩ A |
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
│   ├── offerRepository.js             # SỬA: chuyển đề xuất sang superseded theo khung
│   └── userRepository.js              # SỬA: lọc danh sách demo; tra hồ sơ bác sĩ
├── services/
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

**Structure Decision**: Giữ cấu trúc phân lớp hiện có. Ca làm việc và kỳ nghỉ tách hai service vì luật và khóa khác nhau; phần dùng chung nằm ở repository.

## Thứ tự triển khai đề xuất

1. Migrate, seed và vai trò bác sĩ, rồi chạy toàn bộ test cũ.
2. Ca làm việc (US1), sinh khung (US2).
3. Kỳ nghỉ (US3), đồng thời và hai ngoại lệ (US4).
4. Xem lịch, hủy kỳ nghỉ (US5).
5. Giao diện và E2E.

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
