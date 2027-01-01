# Feature Specification: Quản lý lịch làm việc của bác sĩ (Doctor Availability Management)

**Feature Branch**: `002-doctor-availability`

**Created**: 2026-12-31

**Status**: Draft

**Input**: User description: "F04 - Doctor Availability Management: cho phép bác sĩ thiết lập lịch làm việc hằng tuần, thời gian nghỉ, ngày nghỉ và các khung giờ có thể đặt khám. Thêm vai trò bác sĩ; mỗi bác sĩ chỉ quản lý lịch của chính mình và không được hủy lịch hẹn của bệnh nhân. Khung giờ được sinh từ lịch làm việc, trừ thời gian nghỉ và ngày nghỉ, không chồng lấn khung giờ đã có; nhân viên vẫn tạo khung giờ thủ công được. Nếu thời gian nghỉ hoặc ngày nghỉ trùng lịch hẹn đang hoạt động thì chặn và liệt kê các lịch bị trùng. Khung giờ trống nằm trong thời gian nghỉ không đặt được và không được đề xuất cho danh sách chờ. Dữ liệu phải nhất quán khi bác sĩ báo nghỉ cùng lúc bệnh nhân đặt lịch."

## Bối cảnh và thuật ngữ

Hiện chỉ nhân viên thêm từng khung giờ bằng tay. Bác sĩ không có tài khoản, không tự khai báo được
giờ làm hay ngày nghỉ. Muốn báo bận, nhân viên phải chặn từng khung giờ.

| Thuật ngữ | Nghĩa trong đặc tả này |
| --- | --- |
| **Ca làm việc** | Một khoảng giờ trong một thứ của tuần, lặp lại hằng tuần. Một ngày có thể có nhiều ca; khoảng trống giữa hai ca (ví dụ nghỉ trưa) không sinh khung giờ. |
| **Lịch làm việc hằng tuần** | Toàn bộ các ca làm việc của một bác sĩ. |
| **Thời gian nghỉ** | Một khoảng giờ bác sĩ không khám trong **một ngày cụ thể**. |
| **Ngày nghỉ** | Một hoặc nhiều ngày liên tiếp bác sĩ không khám **cả ngày**. |
| **Kỳ nghỉ** | Gọi chung cho thời gian nghỉ và ngày nghỉ. |
| **Lịch hẹn đang hoạt động** | Lịch hẹn ở trạng thái đã đặt hoặc đã xác nhận (theo `HT-BR-07`). |
| **Chồng lấn** | Hai khoảng cùng ngày có phần giờ chung, kể cả một phần. Hai khoảng chỉ chạm nhau ở mốc đầu/cuối (09:00–09:30 và 09:30–10:00) **không** chồng lấn. |
| **Đóng** (khung giờ) | Khung đang trống bị ngừng nhận đặt do kỳ nghỉ; có thể mở lại khi kỳ nghỉ bị hủy. |
| **Chặn** (khung giờ) | Nhân viên chủ động ngừng nhận đặt một khung; chỉ nhân viên mở lại. |
| **Gỡ** (khung giờ) | Khung sinh từ ca không còn khớp lịch làm việc nên bị loại khỏi hệ thống; không mở lại được, lịch sử lịch hẹn vẫn còn. |

## Clarifications

### Session 2026-12-31

- Q: Khi bác sĩ sửa hoặc xóa ca làm việc, khung giờ còn trống đã sinh từ ca đó được xử lý thế nào? → A: Tự
  gỡ những khung còn trống không còn khớp lịch mới; lịch hẹn đang hoạt động luôn được giữ nguyên
  (DA-FR-007).
- Q: Khung giờ được sinh khi nào? → A: Bác sĩ chủ động chọn khoảng ngày, tối đa 4 tuần, rồi yêu cầu sinh; hệ
  thống không tự sinh theo chu kỳ (DA-FR-008).
- Q: Nhân viên thêm, đổi giờ hoặc mở lại khung giờ khiến nó chồng lấn kỳ nghỉ thì sao? → A: Từ chối và báo
  bác sĩ đang nghỉ trong khoảng đó. Đây là thay đổi có chủ đích với chức năng quản lý khung giờ hiện có
  (DA-FR-018).
- Q: Khi bác sĩ hủy một kỳ nghỉ và các khung giờ trống trở lại, hệ thống có tự gửi đề xuất cho danh sách chờ
  không? → A: Có, xét mọi khung giờ được mở lại theo thứ tự ưu tiên hiện có của danh sách chờ (DA-FR-017).
  Khung giờ mới sinh từ lịch làm việc thì không gửi (DA-BR-07).
- Q: Bác sĩ đã bỏ hoặc sửa ca nhưng còn lịch hẹn được giữ lại ngoài lịch mới; nếu lịch hẹn đó bị hủy, khung giờ
  có mở lại không? → A: Không; gỡ khung giờ đó và không gửi đề xuất cho danh sách chờ (DA-FR-007).
- Q: Bác sĩ tạo kỳ nghỉ chồng lên kỳ nghỉ đã có của chính mình thì sao? → A: Từ chối và cho biết kỳ nghỉ nào
  đang bị chồng lấn (DA-FR-015).
- Q: Bác sĩ được chọn thời lượng mỗi khung giờ trong giới hạn nào? → A: Số phút nguyên bất kỳ từ 10 đến 120,
  mặc định 30 (DA-FR-004, DA-FR-005).
- Q: Khi kỳ nghỉ bị từ chối vì vướng lịch hẹn, bác sĩ xem được thông tin nào của bệnh nhân? → A: Tên bệnh nhân,
  ngày, giờ và trạng thái lịch hẹn; không có số điện thoại (DA-FR-013).

### Session 2027-01-01

- Q: Nhân viên đổi giờ một khung sinh từ ca; sau đó bác sĩ sửa ca hoặc lịch hẹn trên khung bị hủy thì sao? → A:
  Từ lúc nhân viên đổi giờ, coi khung đó là khung tạo tay (DA-FR-007).
- Q: Nhân viên chặn một khung đang bị đóng do nghỉ; khi bác sĩ hủy kỳ nghỉ, khung có mở lại không? → A: Không,
  khung vẫn bị chặn cho đến khi nhân viên mở lại (DA-FR-016).
- Q: Khi bác sĩ xem lịch của mình, khung đã có người đặt hiện thông tin gì? → A: Chỉ hiện "đã đặt", không hiện
  thông tin bệnh nhân (DA-FR-002).
- Q: Bác sĩ sửa hoặc xóa ca mà trong đó có khung sinh từ ca đang bị nhân viên chặn thì sao? → A: Xóa ca thì gỡ
  luôn khung bị chặn; sửa ca thì gỡ khung bị chặn không còn khớp, khung còn khớp vẫn bị chặn (DA-FR-007).
- Q: Có ngăn nhân viên tạo hoặc đổi giờ thành khung chồng lên khung đã có không? → A: Không, giữ nguyên hành vi
  hiện có (`HT-GAP-05`, DA-FR-020).

### Session 2027-01-02

- Q: Bác sĩ có được xem khung giờ trống của bác sĩ khác không? → A: Có, qua chức năng tra cứu khung trống sẵn có cho mọi
  tài khoản. Giới hạn "của chính mình" áp dụng cho ca làm việc, kỳ nghỉ và lịch ở phần quản lý lịch của bác sĩ (DA-FR-002).
- Q: Nhân viên chỉ đổi giờ một khung đang đóng ra ngoài kỳ nghỉ thì khung có mở không? → A: Không; khung vẫn đóng cho đến
  khi nhân viên mở lại hoặc kỳ nghỉ đã đóng nó bị hủy (DA-FR-016).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Bác sĩ thiết lập lịch làm việc hằng tuần (Priority: P1)

Bác sĩ đăng nhập bằng tài khoản của mình, khai báo các ca làm việc trong tuần, xem lại và chỉnh sửa
khi cần, không phải nhờ nhân viên.

**Why this priority**: Đây là nền tảng của tính năng. Không có vai trò bác sĩ và lịch làm việc thì
không có căn cứ để sinh khung giờ.

**Independent Test**: Đăng nhập bằng tài khoản bác sĩ, thêm hai ca cho thứ Hai, tải lại và thấy đúng
hai ca; đăng nhập bác sĩ khác và không sửa được hai ca đó.

**Acceptance Scenarios**:

1. **DA-AC-1.1** — **Given** bác sĩ đã đăng nhập và chưa có ca nào vào thứ Hai, **When** bác sĩ thêm
   ca 08:00–11:30 và ca 13:30–17:00 cho thứ Hai với thời lượng khám hợp lệ, **Then** cả hai ca được
   lưu và hiện trong lịch làm việc của chính bác sĩ đó.
2. **DA-AC-1.2** — **Given** bác sĩ có ca thứ Hai 08:00–11:30, **When** bác sĩ thêm hoặc sửa một ca
   thành 11:00–12:00 thứ Hai, **Then** hệ thống từ chối, nêu ca bị chồng lấn và không đổi dữ liệu.
3. **DA-AC-1.3** — **Given** bác sĩ đang nhập ca, **When** giờ kết thúc không sau giờ bắt đầu, thứ hoặc
   giờ không hợp lệ, hoặc ca ngắn hơn thời lượng một khung giờ, **Then** hệ thống từ chối bằng thông
   báo tiếng Việt chỉ rõ chỗ sai.
4. **DA-AC-1.4** — **Given** ca làm việc thuộc bác sĩ A, **When** bác sĩ B sửa hoặc xóa ca đó, **Then**
   hệ thống từ chối vì không đủ quyền và ca không đổi.
5. **DA-AC-1.5** — **Given** người dùng là bệnh nhân hoặc nhân viên, **When** họ thử thiết lập lịch làm
   việc hoặc kỳ nghỉ của bác sĩ, **Then** hệ thống từ chối vì không đủ quyền.
6. **DA-AC-1.6** — **Given** một lịch hẹn đang hoạt động bất kỳ, kể cả với chính bác sĩ đang đăng nhập,
   **When** bác sĩ thử hủy lịch hẹn đó, **Then** hệ thống từ chối vì không đủ quyền; lịch hẹn và khung
   giờ không đổi.
7. **DA-AC-1.7** — **Given** bác sĩ có một ca và đã có khung giờ sinh từ ca đó, **When** bác sĩ sửa hoặc
   xóa ca, **Then** mọi lịch hẹn đang hoạt động cùng khung giờ của chúng được giữ nguyên; khung còn trống
   không còn khớp lịch mới bị gỡ và bệnh nhân không thấy, không đặt được nữa; khung còn khớp giữ nguyên.
8. **DA-AC-1.8** — **Given** một khung giờ do nhân viên tạo tay nằm trong giờ của ca, **When** bác sĩ sửa
   hoặc xóa ca đó, **Then** khung giờ tạo tay không bị ảnh hưởng.
9. **DA-AC-1.9** — **Given** một khung giờ trống sinh từ ca, **When** bác sĩ xóa ca và bệnh nhân đặt khung đó
   gần như đồng thời, **Then** hoặc lượt đặt thành công và khung được giữ, hoặc khung bị gỡ và lượt đặt bị
   từ chối; không có lịch hẹn nào mất khung giờ.
10. **DA-AC-1.10** — **Given** một lịch hẹn đang hoạt động trên khung sinh từ ca, và ca đã bị sửa hoặc xóa
    khiến khung không còn khớp, **When** bệnh nhân hoặc nhân viên hủy lịch hẹn, **Then** việc hủy thành công
    với kết quả trả về như hiện nay, khung giờ bị gỡ, không có đề xuất nào được gửi, và lịch hẹn đã hủy vẫn
    còn trong lịch sử.
11. **DA-AC-1.11** — **Given** lịch hẹn nằm trên khung tạo tay hoặc khung còn khớp lịch làm việc, **When** lịch
    hẹn bị hủy, **Then** khung giờ trống trở lại và danh sách chờ được xét giống hệt trước khi có tính năng
    này.
12. **DA-AC-1.12** — **Given** bác sĩ đang nhập một ca đủ dài, **When** thời lượng khung giờ là 10 hoặc 120
    phút, **Then** ca được lưu; **When** là 9, 121 hoặc không phải số nguyên, **Then** hệ thống từ chối;
    **When** bác sĩ không nhập thời lượng, **Then** ca được lưu với 30 phút.
13. **DA-AC-1.13** — **Given** nhân viên đã đổi giờ một khung sinh từ ca, **When** bác sĩ sửa hoặc xóa ca đó,
    **Then** khung không bị gỡ; **When** lịch hẹn trên khung đó bị hủy, **Then** khung trống trở lại và danh
    sách chờ được xét như hiện nay.
14. **DA-AC-1.14** — **Given** một khung từ hôm nay trở đi sinh từ ca, không có lịch hẹn đang hoạt động và đang bị
    nhân viên chặn, **When** bác sĩ xóa ca, hoặc sửa ca khiến khung không còn khớp, **Then** khung bị gỡ và
    nhân viên không thấy, không mở lại được nữa; **When** bác sĩ sửa ca mà khung còn khớp, **Then** khung vẫn bị
    chặn như cũ.

---

### User Story 2 - Sinh khung giờ có thể đặt khám từ lịch làm việc (Priority: P1)

Từ lịch làm việc, hệ thống tạo các khung giờ để bệnh nhân đặt, bỏ qua kỳ nghỉ và những giờ đã có
khung giờ khác.

**Why this priority**: Đây là lúc lịch làm việc trở thành thứ bệnh nhân dùng được, thay cho việc nhập
tay từng khung giờ.

**Independent Test**: Với một ca 08:00–10:00 và thời lượng 30 phút, sinh khung giờ cho một ngày tương
ứng; bệnh nhân thấy đúng 4 khung giờ trống và đặt được một khung.

**Acceptance Scenarios**:

1. **DA-AC-2.1** — **Given** bác sĩ có ca thứ Hai 08:00–10:00, thời lượng 30 phút, **When** khung giờ
   được sinh cho một ngày thứ Hai sắp tới, **Then** có đúng 4 khung giờ trống liên tiếp từ 08:00 đến
   10:00, và bệnh nhân thấy, đặt được theo cách hiện có.
2. **DA-AC-2.2** — **Given** ca 08:00–09:45, thời lượng 30 phút, **When** khung giờ được sinh, **Then**
   chỉ có 3 khung giờ trọn vẹn đến 09:30; phần dư 15 phút không thành khung giờ.
3. **DA-AC-2.3** — **Given** bác sĩ có thời gian nghỉ 09:00–09:45 trong ngày đó, **When** khung giờ được
   sinh cho ca 08:00–11:00, thời lượng 30 phút, **Then** các khung 09:00–09:30 và 09:30–10:00 không
   được sinh; các khung còn lại được sinh bình thường.
4. **DA-AC-2.4** — **Given** bác sĩ có ngày nghỉ trùng ngày làm việc, **When** khung giờ được sinh cho
   khoảng ngày chứa ngày đó, **Then** không có khung giờ nào được sinh trong ngày nghỉ.
5. **DA-AC-2.5** — **Given** bác sĩ đã có khung giờ 08:15–08:45 (do nhân viên tạo, còn trống, đã đặt
   hoặc đang bị chặn), **When** khung giờ được sinh cho ca 08:00–10:00, **Then** mọi khung chồng lấn với
   08:15–08:45 bị bỏ qua, khung có sẵn giữ nguyên, và kết quả cho biết số khung đã tạo và số đã bỏ qua.
6. **DA-AC-2.6** — **Given** khung giờ của một khoảng ngày đã được sinh, **When** việc sinh chạy lại, hoặc
   chạy hai lần gần như đồng thời, **Then** không xuất hiện khung giờ trùng hoặc chồng lấn.
7. **DA-AC-2.7** — **Given** có bệnh nhân phù hợp trong danh sách chờ, **When** khung giờ mới được sinh,
   **Then** không có đề xuất nào được gửi (giữ đúng FR-006 của đặc tả 001).
8. **DA-AC-2.8** — **Given** bác sĩ có lịch làm việc, **When** bác sĩ yêu cầu sinh cho khoảng dài hơn 28
   ngày, có ngày kết thúc trước ngày bắt đầu, hoặc bắt đầu ở quá khứ, **Then** hệ thống từ chối bằng thông
   báo tiếng Việt và không tạo khung nào.
9. **DA-AC-2.9** — **Given** bác sĩ đã xóa ca và các khung trống của ca đó đã bị gỡ, **When** bác sĩ tạo lại đúng ca
   đó và sinh khung cho cùng khoảng ngày, **Then** các khung được tạo lại; khung đã gỡ không bị coi là khung đã có.

---

### User Story 3 - Bác sĩ khai báo thời gian nghỉ và ngày nghỉ (Priority: P1)

Bác sĩ báo nghỉ một khoảng giờ hoặc một số ngày. Nếu đã có bệnh nhân đặt, hệ thống không cho báo nghỉ
và chỉ ra lịch hẹn nào bị vướng, để nhân viên giải quyết với bệnh nhân trước.

**Why this priority**: Thời gian nghỉ và ngày nghỉ là yêu cầu nêu đích danh trong đề, và là nơi dễ gây
hại nhất cho bệnh nhân nếu làm sai.

**Independent Test**: Tạo ngày nghỉ cho ngày không có lịch hẹn và thấy các khung giờ trống không còn
đặt được; tạo ngày nghỉ cho ngày có lịch hẹn và thấy bị từ chối kèm danh sách.

**Acceptance Scenarios**:

1. **DA-AC-3.1** — **Given** ngày mai bác sĩ có các khung giờ trống và không có lịch hẹn đang hoạt động
   trong khoảng 09:00–11:00, **When** bác sĩ tạo thời gian nghỉ 09:00–11:00, **Then** kỳ nghỉ được lưu và
   mọi khung giờ trống chồng lấn với khoảng đó không còn hiện cho bệnh nhân.
2. **DA-AC-3.2** — **Given** bác sĩ có hai lịch hẹn đang hoạt động trong một khoảng ngày, **When** bác sĩ
   tạo ngày nghỉ phủ khoảng đó, **Then** hệ thống từ chối, liệt kê đủ hai lịch hẹn (ngày, giờ, tên bệnh
   nhân, trạng thái; không có số điện thoại), không lưu kỳ nghỉ và không đổi khung giờ nào.
3. **DA-AC-3.3** — **Given** một lịch hẹn 09:00–09:30, **When** bác sĩ tạo thời gian nghỉ 09:15–10:00,
   **Then** hệ thống từ chối vì chồng lấn một phần; **When** thời gian nghỉ là 09:30–10:00, **Then** hệ
   thống chấp nhận.
4. **DA-AC-3.4** — **Given** khoảng dự định nghỉ chỉ có lịch hẹn đã hủy, hoặc khung giờ bị nhân viên chặn
   mà không có lịch hẹn, **When** bác sĩ tạo kỳ nghỉ, **Then** kỳ nghỉ được lưu.
5. **DA-AC-3.5** — **Given** bác sĩ đang nhập kỳ nghỉ, **When** ngày hoặc giờ kết thúc trước lúc bắt đầu,
   giá trị không hợp lệ, hoặc ngày thuộc quá khứ, **Then** hệ thống từ chối bằng thông báo tiếng Việt.
6. **DA-AC-3.6** — **Given** bác sĩ đã có một kỳ nghỉ, **When** bác sĩ tạo kỳ nghỉ khác chồng lấn, **Then**
   hệ thống từ chối và nêu kỳ nghỉ đã có.
7. **DA-AC-3.7** — **Given** kỳ nghỉ thuộc bác sĩ A, **When** bác sĩ B xóa kỳ nghỉ đó, **Then** hệ thống từ
   chối vì không đủ quyền.

---

### User Story 4 - Khung giờ trong kỳ nghỉ không bao giờ đến tay bệnh nhân (Priority: P1)

Dù bệnh nhân tự đặt hay được đề xuất từ danh sách chờ, và dù các thao tác diễn ra cùng lúc, hệ thống
không để một lịch hẹn đang hoạt động nằm trong kỳ nghỉ của bác sĩ.

**Why this priority**: Nếu thiếu bảo đảm này, bệnh nhân có thể đến khám khi bác sĩ vắng mặt.

**Independent Test**: Gửi đồng thời một yêu cầu báo nghỉ và một yêu cầu đặt đúng khung giờ đó, lặp lại
nhiều lần; mỗi lần chỉ một bên thành công.

**Acceptance Scenarios**:

1. **DA-AC-4.1** — **Given** một khung giờ trống đã bị đóng do kỳ nghỉ, **When** bệnh nhân vẫn gửi yêu cầu
   đặt (ví dụ màn hình chưa tải lại), **Then** hệ thống từ chối theo cách hiện có với khung giờ không
   còn trống và không tạo lịch hẹn.
2. **DA-AC-4.2** — **Given** một khung giờ trống, **When** bác sĩ báo nghỉ và bệnh nhân đặt khung giờ đó
   gần như đồng thời, **Then** đúng một trong hai thành công: hoặc có lịch hẹn và kỳ nghỉ bị từ chối, hoặc
   có kỳ nghỉ và lượt đặt bị từ chối.
3. **DA-AC-4.3** — **Given** một khung giờ trống đang có đề xuất chờ phản hồi, **When** bác sĩ tạo kỳ nghỉ
   phủ khung giờ đó, **Then** kỳ nghỉ được lưu, đề xuất chuyển sang "không còn hiệu lực", bệnh nhân vẫn
   giữ chỗ trong danh sách chờ, và đề xuất không được chuyển cho người kế tiếp.
4. **DA-AC-4.4** — **Given** một đề xuất chờ phản hồi, **When** bệnh nhân đồng ý và bác sĩ báo nghỉ gần
   như đồng thời, **Then** đúng một trong hai thành công, như DA-AC-4.2.
5. **DA-AC-4.5** — **Given** khung giờ nằm trong kỳ nghỉ, **When** hệ thống xét danh sách chờ vì bất kỳ
   lý do nào, **Then** không có đề xuất nào được tạo cho khung giờ đó.
6. **DA-AC-4.6** — **Given** bác sĩ đang tạo kỳ nghỉ, **When** việc sinh khung giờ cho cùng khoảng đó chạy
   gần như đồng thời, **Then** kết quả cuối cùng không có khung giờ nào đặt được trong kỳ nghỉ.
7. **DA-AC-4.7** — **Given** bác sĩ có kỳ nghỉ, **When** nhân viên thêm, đổi giờ hoặc mở lại một khung giờ
   khiến nó chồng lấn kỳ nghỉ, **Then** hệ thống từ chối, báo bác sĩ đang nghỉ trong khoảng đó, và không
   tạo hay đổi khung giờ nào.
8. **DA-AC-4.8** — **Given** bác sĩ không có kỳ nghỉ chồng lấn, **When** nhân viên thêm, đổi giờ, chặn hoặc
   mở lại khung giờ, **Then** kết quả và thông báo giống hệt trước khi có tính năng này.
9. **DA-AC-4.9** — **Given** một khung đang đóng do kỳ nghỉ, **When** nhân viên chỉ đổi giờ khung đó ra ngoài mọi kỳ nghỉ,
   **Then** giờ được đổi nhưng khung vẫn đóng và bệnh nhân không đặt được; **When** sau đó nhân viên mở lại khung hoặc
   bác sĩ hủy kỳ nghỉ đã đóng nó, **Then** khung trống trở lại.

---

### User Story 5 - Xem lịch và hủy kỳ nghỉ (Priority: P2)

Bác sĩ xem lịch sắp tới của mình và hủy một kỳ nghỉ khi thay đổi kế hoạch.

**Why this priority**: Cần cho sử dụng thực tế, nhưng ba luồng thiết lập ở trên vẫn có giá trị khi chưa
có phần này.

**Independent Test**: Tạo rồi hủy một kỳ nghỉ, kiểm tra các khung giờ do kỳ nghỉ đóng đặt lại được, còn
khung giờ do nhân viên chặn thì vẫn bị chặn.

**Acceptance Scenarios**:

1. **DA-AC-5.1** — **Given** bác sĩ có khung giờ trống, đã đặt, bị nhân viên chặn và bị đóng do nghỉ,
   **When** bác sĩ xem lịch theo khoảng ngày, **Then** bác sĩ chỉ thấy lịch của mình và phân biệt được
   bốn tình trạng đó; khung đã đặt không kèm thông tin bệnh nhân.
2. **DA-AC-5.2** — **Given** một kỳ nghỉ đã đóng một số khung giờ trống, **When** bác sĩ hủy kỳ nghỉ,
   **Then** những khung giờ từ hôm nay trở đi do chính kỳ nghỉ đó đóng sẽ trống trở lại.
3. **DA-AC-5.3** — **Given** một khung giờ đã bị nhân viên chặn trước khi có kỳ nghỉ, **When** bác sĩ tạo
   rồi hủy kỳ nghỉ phủ khung giờ đó, **Then** khung giờ vẫn bị chặn.
4. **DA-AC-5.4** — **Given** có bệnh nhân phù hợp trong danh sách chờ, **When** khung giờ trống trở lại do
   hủy kỳ nghỉ, **Then** hệ thống gửi đề xuất cho bệnh nhân đứng đầu theo thứ tự ưu tiên hiện có của danh
   sách chờ; nếu không có ai phù hợp, khung giờ trống bình thường.
5. **DA-AC-5.5** — **Given** kỳ nghỉ đã đóng một khung giờ sinh từ ca, và sau đó ca bị sửa khiến khung này
   không còn khớp, **When** bác sĩ hủy kỳ nghỉ, **Then** khung giờ đó không mở lại.
6. **DA-AC-5.6** — **Given** kỳ nghỉ đã đóng nhiều khung giờ và chỉ có một bệnh nhân phù hợp đang chờ,
   **When** bác sĩ hủy kỳ nghỉ, **Then** bệnh nhân nhận đúng một đề xuất, cho khung giờ sớm nhất đủ điều
   kiện; các khung còn lại trống bình thường.
7. **DA-AC-5.7** — **Given** một khung giờ đang bị đóng do kỳ nghỉ, **When** nhân viên gửi lệnh chặn khung đó rồi
   bác sĩ hủy kỳ nghỉ, **Then** khung giờ vẫn bị chặn và không có đề xuất nào được gửi.

### Edge Cases

| Trường hợp | Kết quả mong đợi | Truy vết |
| --- | --- | --- |
| Bác sĩ chưa có ca nào mà yêu cầu sinh khung giờ | Không tạo khung nào; báo rõ chưa có lịch làm việc | DA-FR-008 |
| Khoảng ngày cần sinh nằm hoàn toàn trong ngày nghỉ | Thành công với 0 khung được tạo, không phải lỗi | DA-AC-2.4 |
| Sinh khung giờ cho hôm nay khi một phần ca đã qua | Không tạo khung có giờ bắt đầu đã qua | DA-FR-009 |
| Nghỉ nhiều ngày, chỉ một ngày vướng lịch hẹn | Từ chối toàn bộ, không lưu một phần | DA-FR-013 |
| Bệnh nhân hủy lịch hẹn đang vướng, bác sĩ báo nghỉ lại | Kỳ nghỉ được lưu | DA-AC-3.4 |
| Hai yêu cầu báo nghỉ chồng lấn gửi đồng thời | Đúng một yêu cầu thành công | DA-FR-019 |
| Tài khoản bác sĩ không gắn với hồ sơ bác sĩ nào | Từ chối mọi thao tác lịch bằng thông báo rõ ràng | DA-FR-001 |
| Khung trống bị gỡ do sửa ca đang có đề xuất chờ phản hồi | Đề xuất chuyển sang "không còn hiệu lực", không chuyển người kế tiếp | DA-FR-017 |
| Lịch hẹn trên khung không còn khớp ca bị hủy sau khi ca đã sửa | Hủy thành công, khung giờ bị gỡ, không gửi đề xuất | DA-AC-1.10 |
| Khung giờ chồng lấn hai kỳ nghỉ liền nhau (09:15–09:45 với 09:00–09:30 và 09:30–10:00), bác sĩ hủy một kỳ nghỉ | Khung vẫn đóng, chỉ mở lại khi không còn kỳ nghỉ nào chồng lấn | DA-FR-016, DA-FR-019 |
| Khởi động lại ứng dụng | Ca làm việc và kỳ nghỉ còn nguyên; khung giờ trong kỳ nghỉ không đặt lại được | DA-FR-021 |

## Requirements *(mandatory)*

### Functional Requirements

**Vai trò và quyền**

- **DA-FR-001**: Hệ thống MUST có vai trò bác sĩ; mỗi tài khoản bác sĩ gắn với đúng một hồ sơ bác sĩ và
  mỗi hồ sơ có tối đa một tài khoản.
- **DA-FR-002**: Ở phần quản lý lịch, bác sĩ MUST chỉ xem và thay đổi được ca làm việc, kỳ nghỉ và khung giờ của chính
  mình. Việc tra cứu bác sĩ và khung giờ trống vốn mở cho mọi tài khoản MUST giữ nguyên, kể cả với tài khoản bác sĩ.
  Quyền được xác định từ tài khoản đang đăng nhập, không từ mã bác sĩ do người dùng gửi lên. Khi bác sĩ xem
  lịch, khung đã đặt MUST NOT kèm thông tin bệnh nhân.
- **DA-FR-003**: Bác sĩ MUST NOT hủy, xác nhận hay đặt lịch hẹn. Bệnh nhân và nhân viên MUST NOT thiết
  lập ca làm việc hay kỳ nghỉ.

**Lịch làm việc**

- **DA-FR-004**: Bác sĩ MUST thêm, xem, sửa và xóa được ca làm việc, gồm thứ trong tuần, giờ bắt đầu, giờ
  kết thúc và thời lượng mỗi khung giờ. Thời lượng mặc định là 30 phút.
- **DA-FR-005**: Hệ thống MUST từ chối ca không hợp lệ: giờ kết thúc không sau giờ bắt đầu, thời lượng
  không phải số phút nguyên từ 10 đến 120, hoặc ca ngắn hơn một khung giờ.
- **DA-FR-006**: Hệ thống MUST từ chối hai ca chồng lấn trong cùng một thứ của cùng bác sĩ.
- **DA-FR-007**: Khi ca bị sửa hoặc xóa, hệ thống MUST giữ nguyên mọi lịch hẹn đang hoạt động và khung giờ
  của chúng, và gỡ những khung từ hôm nay trở đi đã sinh từ ca đó mà còn trống, đang đóng do nghỉ
  hoặc đang bị nhân viên chặn, nếu không còn khớp lịch mới. "Khớp" nghĩa là ca sau khi sửa vẫn sinh ra khung có đúng thứ, giờ bắt đầu và
  giờ kết thúc đó. Khi xóa ca, mọi khung sinh từ ca đó đều không còn khớp. Khung bị chặn mà còn khớp
  MUST tiếp tục bị chặn. Khung tạo tay MUST giữ nguyên, dù có bị chặn hay không. Khung sinh từ ca mà
  nhân viên đã đổi giờ được coi là khung tạo tay kể từ lúc đó. Sửa ca không tự sinh khung mới;
  bác sĩ yêu cầu sinh lại theo DA-FR-008. Khi một lịch hẹn trên khung sinh từ ca bị hủy mà tại lúc đó khung
  không còn khớp lịch làm việc, hệ thống MUST gỡ khung thay vì mở lại, và MUST NOT gửi đề xuất. Đây cũng là
  ngoại lệ có chủ đích với nguyên tắc I, phải được giải trình trong kế hoạch kỹ thuật; kết quả trả về cho
  người hủy không đổi. Gỡ khung MUST NOT làm mất lịch sử lịch hẹn.

**Sinh khung giờ**

- **DA-FR-008**: Bác sĩ MUST chọn được một khoảng ngày bắt đầu từ hôm nay trở đi, dài tối đa 28 ngày (tính
  cả ngày đầu và ngày cuối), để hệ thống sinh khung giờ trống từ lịch làm việc. Kết quả MUST cho biết số
  khung đã tạo và số khung bỏ qua. "Bỏ qua" là khung trọn vẹn nhưng giờ bắt đầu đã qua, chồng lấn kỳ nghỉ hoặc chồng
  lấn khung đã có; phần dư cuối ca không được đếm. Hệ thống không tự sinh theo chu kỳ.
- **DA-FR-009**: Khung giờ được chia liên tiếp từ đầu ca theo thời lượng của ca. Hệ thống MUST bỏ phần dư
  không đủ một khung và không sinh khung có giờ bắt đầu đã qua.
- **DA-FR-010**: Hệ thống MUST NOT sinh khung chồng lấn kỳ nghỉ, hoặc chồng lấn bất kỳ khung giờ đã có nào
  của bác sĩ đó. Khung đã gỡ không tính là khung đã có. Sinh lại cùng khoảng ngày MUST NOT tạo khung trùng.
- **DA-FR-011**: Khung giờ được sinh MUST được tìm, xem, đặt và hủy như khung giờ do nhân viên tạo.

**Kỳ nghỉ**

- **DA-FR-012**: Bác sĩ MUST tạo, xem và hủy được thời gian nghỉ (một ngày, từ giờ đến giờ) và ngày nghỉ
  (một hoặc nhiều ngày liên tiếp), kèm lý do tùy chọn. Ngày bắt đầu không được ở quá khứ.
- **DA-FR-013**: Nếu khoảng nghỉ chồng lấn ít nhất một lịch hẹn đang hoạt động của bác sĩ, hệ thống MUST
  từ chối toàn bộ yêu cầu và liệt kê **mọi** lịch hẹn vướng: ngày, giờ, tên bệnh nhân, trạng thái.
  Danh sách này MUST NOT chứa số điện thoại. Hệ thống
  MUST NOT tự hủy hay dời lịch hẹn.
- **DA-FR-014**: Khi lưu kỳ nghỉ, hệ thống MUST đóng mọi khung giờ còn trống chồng lấn với kỳ nghỉ, để
  chúng không hiện cho bệnh nhân và không đặt được.
- **DA-FR-015**: Hệ thống MUST từ chối kỳ nghỉ chồng lấn một kỳ nghỉ đã có của cùng bác sĩ, và cho biết ngày,
  giờ của kỳ nghỉ đã có đó.
- **DA-FR-016**: Khi hủy kỳ nghỉ, hệ thống MUST mở lại đúng những khung giờ do kỳ nghỉ đó đóng và có ngày
  từ hôm nay trở đi; khung giờ do nhân viên chặn, dù chặn trước hay trong kỳ nghỉ, MUST giữ nguyên. Khung còn
  chồng lấn một kỳ nghỉ khác của bác sĩ MUST tiếp tục đóng và chỉ mở lại khi kỳ nghỉ đó cũng bị hủy.
  Khung đang đóng mà nhân viên chỉ đổi giờ ra ngoài kỳ nghỉ MUST vẫn đóng cho đến khi nhân viên mở lại hoặc kỳ nghỉ đã
  đóng nó bị hủy.

**Phối hợp với chức năng hiện có**

- **DA-FR-017**: Hệ thống MUST NOT tạo đề xuất danh sách chờ cho khung giờ trong kỳ nghỉ. Đề xuất đang chờ
  phản hồi của khung giờ bị đóng hoặc bị gỡ MUST chuyển sang "không còn hiệu lực"; lượt đăng ký chờ của bệnh nhân giữ
  nguyên. Sinh khung giờ mới MUST NOT kích hoạt đề xuất. Khi hủy kỳ nghỉ, hệ thống MUST xét danh sách chờ cho
  từng khung giờ được mở lại, theo ngày giờ tăng dần, dùng nguyên các quy tắc của đặc tả 001 (FR-007…FR-010,
  FR-015, FR-017). Lỗi khi gửi đề xuất MUST NOT làm hỏng việc hủy kỳ nghỉ.
- **DA-FR-018**: Nhân viên MUST vẫn thêm được khung giờ thủ công. Khi nhân viên thêm, đổi giờ hoặc mở lại
  khung giờ khiến nó chồng lấn kỳ nghỉ, hệ thống MUST từ chối, báo bác sĩ đang nghỉ trong khoảng đó, và
  không đổi dữ liệu. *Đây là ngoại lệ có chủ đích với nguyên tắc I của constitution*, chỉ áp dụng cho hai
  chức năng thêm và sửa khung giờ của nhân viên, khi có kỳ nghỉ chồng lấn. Lý do: nếu chấp nhận, nhân viên
  tưởng khung giờ đã mở trong khi bác sĩ vắng mặt. Kế hoạch kỹ thuật MUST ghi và giải trình ngoại lệ này.
- **DA-FR-019**: Khi báo nghỉ, sửa ca, đặt lịch, nhận đề xuất, sinh khung giờ hoặc nhân viên sửa khung giờ diễn ra
  đồng thời, hệ thống MUST bảo đảm không có lịch hẹn đang hoạt động hay khung giờ đặt được nào nằm trong
  kỳ nghỉ. Yêu cầu thua cuộc nhận thông báo nghiệp vụ, không phải lỗi hệ thống.
- **DA-FR-020**: Ngoài hai ngoại lệ ở DA-FR-007 và DA-FR-018, hệ thống MUST giữ nguyên kết quả và thông báo lỗi của mọi chức năng hiện
  có đối với bệnh nhân và nhân viên, kể cả danh sách 8 tài khoản demo đang công bố. Tài khoản bác sĩ được
  cung cấp mà không làm thay đổi danh sách này.
- **DA-FR-021**: Ca làm việc, kỳ nghỉ và tình trạng đóng của khung giờ MUST còn nguyên sau khi ứng dụng khởi
  động lại; việc nạp dữ liệu mẫu MUST NOT ghi đè dữ liệu bác sĩ đã nhập.

### Business Rules

Theo nguyên tắc VI của constitution, mỗi quy tắc có mã và nguồn quyết định.

| Mã | Quy tắc | Nguồn quyết định | Yêu cầu |
| --- | --- | --- | --- |
| **DA-BR-01** | Mỗi bác sĩ chỉ quản lý lịch của chính mình; khung trống công khai vẫn tra cứu được | Nhóm 10, mô tả F04, 31/12/2026; Clarifications 02/01/2027 | DA-FR-001, 002 |
| **DA-BR-02** | Bác sĩ không được hủy lịch hẹn | Nhóm 10, mô tả F04, 31/12/2026 | DA-FR-003 |
| **DA-BR-03** | Khung giờ sinh từ lịch làm việc, trừ kỳ nghỉ, không chồng lấn khung giờ đã có | Nhóm 10, mô tả F04, 31/12/2026 | DA-FR-008…010 |
| **DA-BR-04** | Kỳ nghỉ vướng lịch hẹn đang hoạt động thì từ chối và liệt kê | Nhóm 10, mô tả F04, 31/12/2026 | DA-FR-013 |
| **DA-BR-05** | Khung giờ trong kỳ nghỉ không đặt được, không được đề xuất | Nhóm 10, mô tả F04, 31/12/2026 | DA-FR-014, 017 |
| **DA-BR-06** | Không có lịch hẹn hoạt động trong kỳ nghỉ, kể cả khi thao tác đồng thời | Nhóm 10, mô tả F04, 31/12/2026 | DA-FR-019 |
| **DA-BR-07** | Sinh khung giờ mới không kích hoạt danh sách chờ | Đặc tả 001, FR-006 | DA-FR-017 |
| **DA-BR-12** | Sửa hoặc xóa ca thì gỡ khung trống không còn khớp, giữ mọi lịch hẹn | Nhóm 10, Clarifications 31/12/2026 | DA-FR-007 |
| **DA-BR-13** | Bác sĩ chủ động sinh khung giờ, mỗi lần tối đa 28 ngày | Nhóm 10, Clarifications 31/12/2026 | DA-FR-008 |
| **DA-BR-14** | Nhân viên không mở được khung giờ trong kỳ nghỉ | Nhóm 10, Clarifications 31/12/2026 | DA-FR-018 |
| **DA-BR-15** | Hủy lịch hẹn trên khung sinh từ ca không còn khớp thì gỡ khung, không gửi đề xuất | Nhóm 10, Clarifications 31/12/2026 | DA-FR-007 |
| **DA-BR-08** | Khung giờ mở lại do hủy kỳ nghỉ được đề xuất theo thứ tự ưu tiên của danh sách chờ | Nhóm 10, Clarifications 31/12/2026 | DA-FR-017 |
| **DA-BR-09** | Thời lượng khung giờ là số phút nguyên từ 10 đến 120, mặc định 30 | Nhóm 10, Clarifications 31/12/2026 | DA-FR-004, 005 |
| **DA-BR-10** | Hai kỳ nghỉ của cùng bác sĩ không được chồng lấn | Nhóm 10, Clarifications 31/12/2026 | DA-FR-015 |
| **DA-BR-11** | Bác sĩ thấy tên bệnh nhân trong danh sách vướng, không thấy số điện thoại | Nhóm 10, Clarifications 31/12/2026 | DA-FR-013 |
| **DA-BR-16** | Khung sinh từ ca mà nhân viên đã đổi giờ được coi là khung tạo tay | Nhóm 10, Clarifications 01/01/2027 | DA-FR-007 |
| **DA-BR-17** | Lệnh chặn của nhân viên được giữ sau khi hủy kỳ nghỉ, dù chặn trước hay trong kỳ nghỉ | Nhóm 10, Clarifications 01/01/2027 | DA-FR-016 |
| **DA-BR-18** | Lịch của bác sĩ không hiện thông tin bệnh nhân ở khung đã đặt | Nhóm 10, Clarifications 01/01/2027 | DA-FR-002 |
| **DA-BR-19** | Sửa hoặc xóa ca thì gỡ cả khung sinh từ ca đang bị nhân viên chặn nếu không còn khớp; còn khớp thì vẫn bị chặn | Nhóm 10, Clarifications 01/01/2027 | DA-FR-007 |
| **DA-BR-20** | Nhân viên chỉ đổi giờ khung đang đóng ra ngoài kỳ nghỉ thì khung vẫn đóng | Nhóm 10, Clarifications 02/01/2027 | DA-FR-016 |

### Key Entities

- **Tài khoản bác sĩ**: người dùng có vai trò bác sĩ, gắn với đúng một hồ sơ bác sĩ có sẵn.
- **Ca làm việc**: thuộc một bác sĩ; gồm thứ trong tuần, giờ bắt đầu, giờ kết thúc, thời lượng khung giờ.
- **Kỳ nghỉ**: thuộc một bác sĩ; gồm ngày bắt đầu, ngày kết thúc, khoảng giờ (chỉ với thời gian nghỉ), lý do
  tùy chọn. Biết được những khung giờ nào do nó đóng.
- **Khung giờ** *(đã có)*: bổ sung khả năng phân biệt khung sinh từ ca làm việc với khung tạo tay, và khung
  bị đóng do nghỉ với khung bị nhân viên chặn.
- **Lịch hẹn, Lượt đăng ký chờ, Đề xuất** *(đã có)*: chỉ tham chiếu, không định nghĩa lại.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **DA-SC-001**: Bác sĩ thiết lập xong lịch làm việc 5 ngày, mỗi ngày 2 ca, trong dưới 5 phút mà không cần
  nhân viên hỗ trợ.
- **DA-SC-002**: 100% khung giờ được sinh nằm trọn trong một ca làm việc, không chồng lấn kỳ nghỉ hay khung
  giờ khác của cùng bác sĩ.
- **DA-SC-003**: Trong ít nhất 20 lần thử báo nghỉ và đặt lịch đồng thời, không lần nào còn lịch hẹn đang
  hoạt động trong kỳ nghỉ và không lần nào gây lỗi hệ thống.
- **DA-SC-004**: 100% yêu cầu nghỉ bị từ chối vì vướng lịch hẹn hiển thị đủ mọi lịch hẹn vướng ngay trong lần thử đầu tiên.
- **DA-SC-005**: Không có đề xuất danh sách chờ nào được tạo hoặc nhận thành công cho khung giờ trong kỳ
  nghỉ.
- **DA-SC-006**: Toàn bộ bộ kiểm thử có trước tính năng này vẫn đạt mà không phải sửa ca nào.
- **DA-SC-007**: 100% tiêu chí chấp nhận `DA-AC-*` có ít nhất một ca kiểm thử trỏ tới.

## Assumptions

- Nghỉ trưa cố định được thể hiện bằng khoảng trống giữa hai ca; không có loại "giờ nghỉ lặp lại hằng tuần"
  riêng.
- Ca làm việc không qua nửa đêm. Lịch tuần áp dụng cho đến khi được sửa, không có ngày hiệu lực.
- "Hôm nay" và "đã qua" tính theo cùng mốc thời gian mà hệ thống đang dùng. Sai lệch múi giờ đã biết
  (`HT-GAP-23`) không được sửa trong phạm vi này.
- Tài khoản bác sĩ được cung cấp sẵn dưới dạng dữ liệu demo, dùng cách đăng nhập demo hiện có.
- Khi kỳ nghỉ bị từ chối, nhân viên liên hệ bệnh nhân và hủy lịch bằng chức năng hiện có, rồi bác sĩ báo nghỉ
  lại.
- Hệ thống hiện cho nhân viên tạo hai khung giờ chồng nhau (`HT-GAP-05`). Hành vi đó giữ nguyên; tính năng
  này chỉ bảo đảm khung giờ **được sinh** không chồng lấn.
- Lý do nghỉ dài tối đa 255 ký tự. Không giới hạn độ dài kỳ nghỉ hay khoảng ngày khi xem lịch.

### Ngoài phạm vi

- Quy trình duyệt đơn nghỉ; tự động dời hoặc hủy lịch hẹn khi bác sĩ nghỉ.
- Gửi thông báo qua email, SMS; đồng bộ với lịch bên ngoài; lịch nghỉ lễ chung của bệnh viện.
- Màn hình tạo và quản lý tài khoản bác sĩ.
- Phát hiện bệnh nhân đặt trùng giờ ở nhiều bác sĩ (thuộc F08).
