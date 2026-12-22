# Detail Spec: Warehouse Management

**Feature Branch**: `001-warehouse-management`

**Version**: `1.0.0`

**Owner**: `Dung-ba7`

**Status**: `DRAFT`

**Created**: `2026-12-23`

**Last Updated**: `2026-12-23`

**Input**: User description: "Tôi cần làm spec cho feature warehouse management"

---

## 1. Context & Goal

### Problem

Cửa hàng thịt nhập hàng theo lô và mỗi lô có hạn sử dụng ngắn. Khi hàng nhập về,
hàng xuất đi và hàng hư hỏng chỉ được ghi trên giấy hoặc nhớ trong đầu, cửa hàng
không trả lời được ba câu hỏi: lô nào đang lưu trong kho và còn bao nhiêu, lô nào
sắp hết hoặc đã hết hạn, và tồn kho đã thay đổi vì lý do gì và do ai. Hệ quả là
hàng hết hạn hoặc đang bị giữ vẫn bị xuất ra ngoài, xuất vượt số hàng có thật,
hoặc chênh lệch tồn kho không truy được nguyên nhân.

### Goal

Cung cấp một nơi ghi nhận duy nhất cho hàng lưu trong kho theo lô, để số liệu kho
luôn khớp với các biến động đã ghi nhận, lô hết hạn hoặc bị khóa không bao giờ bị
xuất ra ngoài, và mọi thay đổi tồn đều truy được người thực hiện, thời điểm và
lý do.

### User Intent

> Là `quản lý`, tôi muốn `xem tồn kho theo lô kèm hạn sử dụng và lịch sử biến
> động tồn`, để `biết chính xác hàng còn trong kho, hàng sắp hết hạn và vì sao
> tồn kho thay đổi`.
>
> Là `nhân viên kho`, tôi muốn `ghi phiếu nhập kho và phiếu xuất kho theo lô`,
> để `biết chính xác lô nào đang lưu trong kho, còn bao nhiêu và hết hạn khi
> nào`.

### Context

Quản lý kho của một cửa hàng thịt. Hàng trong kho được theo dõi ở cấp **lô
hàng**: một lượng sản phẩm nhập về cùng lúc, cùng hạn sử dụng và được nhận diện
bằng mã lô. Thịt là hàng dễ hỏng, nên hạn sử dụng quyết định lô nào phải xuất
trước và lô nào không được xuất ra ngoài nữa.

Nghiệp vụ kho và nghiệp vụ bán hàng là hai nghiệp vụ tách biệt. Kho chỉ quản lý
việc lưu trữ: hàng nhập vào kho, hàng xuất khỏi kho và hàng còn lại trong kho.
Cửa hàng có cơ chế quản lý số lượng sản phẩm riêng phục vụ bán hàng và không thuộc
feature này.

Feature này gồm: xem tồn kho theo lô, nhập kho, hủy phiếu nhập kho, điều chỉnh tồn
kho, khóa và mở khóa lô, xuất kho, xem sổ kho.

### Existing System Context

* Related module/service: `Danh mục sản phẩm (cung cấp mã sản phẩm); Tài khoản và
  phân vai trò (cung cấp danh tính, vai trò người thao tác).`
* Existing functionality: `Không có. Dự án được xây mới; trong repo chưa có mã
  nguồn cho kho, sản phẩm, bán hàng hay tài khoản.`
* Existing constraints: `Constitution v1.6.0 (.specify/memory/constitution.md):
  tồn kho theo lô; không phân bổ lô hết hạn hoặc bị khóa; không âm tồn; mọi thay
  đổi tồn có lịch sử đối chiếu; kiểm tra quyền ở máy chủ.`
* Dependencies: `Danh mục sản phẩm, tài khoản và phân vai trò chưa có trong repo
  và phải có trước hoặc cùng lúc khi triển khai feature này.`
* Assumptions (giả định mặc định, sẽ được xác nhận lại):
  * Hệ thống quản lý **một kho duy nhất** của cửa hàng và không có chuyển kho nội
    bộ. (Đã chốt với người sở hữu spec.)
  * Mỗi dòng nhập tạo một lô mới; không gộp số lượng vào lô đã có. Ngày nhập do
    hệ thống ghi tại thời điểm tạo phiếu.
  * Mỗi lô được theo dõi bằng một đơn vị duy nhất: `kg` (chính xác đến gam) hoặc
    `piece` (số nguyên). Mọi lô của cùng một sản phẩm dùng chung một đơn vị.
    Feature này không quy đổi đơn vị.
  * Lô còn dùng đến hết ngày hạn sử dụng; từ ngày hôm sau lô bị coi là hết hạn.
    "Sắp hết hạn" nghĩa là hạn sử dụng vào hôm nay hoặc ngày mai.
  * Mã lô do nhân viên nhập theo nhãn của nhà cung cấp và duy nhất trong phạm vi
    mỗi sản phẩm. Nhà cung cấp được ghi bằng tên trên phiếu nhập.
  * Xuất kho do nhân viên kho hoặc quản lý thực hiện bằng phiếu xuất kho chỉ định
    rõ lô và số lượng. Feature này không trừ tồn theo đơn hàng và không cập nhật
    số lượng sản phẩm dùng cho bán hàng của cửa hàng.
  * Điều chỉnh tồn, hủy phiếu nhập và khóa/mở lô do quản lý thực hiện trực tiếp,
    không có bước phê duyệt.
  * Các thông số hiệu năng và quy mô ở mục 4 là mục tiêu đề xuất cho quy mô một
    cửa hàng.

---

## 2. Actors

### Actor: `Quản lý`

* Description: `Người duy nhất xử lý nghiệp vụ của cả kho lẫn việc buôn bán của
  cửa hàng; có toàn quyền trên dữ liệu kho và là người xử lý các trường hợp bất
  thường.`
* Allowed actions: `Xem tồn kho và sổ kho; nhập kho; hủy phiếu nhập kho; điều
  chỉnh tồn kho; khóa và mở khóa lô; xuất kho.`

### Actor: `Nhân viên kho`

* Description: `Người nhận hàng, xuất hàng và chăm sóc hàng trong kho hằng ngày.`
* Allowed actions: `Xem tồn kho và sổ kho; nhập kho; xuất kho.`

### Actor: `Nhân viên cửa hàng`

* Description: `Người phục vụ bán hàng của cửa hàng; làm việc với cơ chế quản lý
  số lượng sản phẩm phía bán hàng.`
* Allowed actions: `Không có thao tác nào trong feature này.`

### Actor: `Khách hàng`

* Description: `Người mua hàng của cửa hàng; không có quyền truy cập dữ liệu kho.`
* Allowed actions: `Không có thao tác nào trong feature này.`

### Authorization Rules

* `Quản lý` SHALL be allowed to `thực hiện mọi thao tác của feature này`.
* `Nhân viên kho` SHALL be allowed to `xem tồn kho, xem sổ kho, nhập kho và xuất
  kho`.
* `Nhân viên kho` SHALL NOT be allowed to `điều chỉnh tồn kho, hủy phiếu nhập
  kho, khóa hoặc mở khóa lô`.
* `Nhân viên cửa hàng` SHALL NOT be allowed to `truy cập bất kỳ dữ liệu hoặc thao
  tác nào của feature này`.
* `Khách hàng và người chưa đăng nhập` SHALL NOT be allowed to `truy cập bất kỳ
  dữ liệu hoặc thao tác nào của feature này`.
* `Đã đăng nhập với vai trò phù hợp` SHALL be satisfied before `mọi thao tác của
  feature này`; quyền được kiểm tra ở phía máy chủ.

---

## 3. Functional Requirements (EARS)

### UC01 — Xem tồn kho theo lô

- **UC01-01**: THE system SHALL hiển thị danh sách lô với: tên sản phẩm, mã lô,
  ngày nhập, hạn sử dụng, đơn vị, tồn hiện có, tồn có thể xuất, trạng thái ("bình
  thường", "bị khóa", "đã hủy") và trạng thái hạn dùng ("còn hạn", "sắp hết hạn",
  "hết hạn").
- **UC01-02**: THE system SHALL sắp xếp danh sách theo hạn sử dụng tăng dần, rồi
  đến ngày nhập tăng dần, để lô cần xuất trước hiển thị trước.
- **UC01-03**: WHEN người dùng lọc theo sản phẩm, trạng thái hạn dùng, trạng
  thái, còn hàng hoặc tìm theo mã lô, THE system SHALL chỉ trả về các lô thỏa mọi
  điều kiện đang chọn.
- **UC01-04**: THE system SHALL hiển thị mọi lô chưa hủy, kể cả lô đã hết hàng và
  lô đã hết hạn; lô đã hủy chỉ hiển thị khi người dùng lọc trạng thái "đã hủy".
- **UC01-05**: WHEN người dùng lọc theo đúng một sản phẩm, THE system SHALL hiển
  thị tổng tồn hiện có và tổng tồn có thể xuất của sản phẩm đó; tổng tồn có thể
  xuất không tính lô bị khóa và lô hết hạn.
- **UC01-06**: THE system SHALL xác định trạng thái hạn dùng và tồn có thể xuất
  theo ngày hiện tại tại cửa hàng vào thời điểm xem.
- **UC01-07**: THE system SHALL hiển thị kết quả theo từng trang, mặc định 20
  dòng mỗi trang.
- **UC01-08**: WHERE người dùng không có vai trò quản lý hoặc nhân viên kho, THE
  system SHALL từ chối với lỗi AUTHORIZATION_DENIED và không trả về dữ liệu tồn
  kho.

### UC02 — Nhập kho (tạo lô hàng)

- **UC02-01**: WHEN người dùng có quyền gửi phiếu nhập kho hợp lệ gồm tên nhà
  cung cấp và ít nhất một dòng (sản phẩm, mã lô, đơn vị, số lượng, hạn sử dụng),
  THE system SHALL tạo phiếu nhập ở trạng thái "hoàn tất", ghi ngày nhập là thời
  điểm tạo, và tạo đúng một lô cho mỗi dòng với tồn hiện có bằng số lượng nhập.
- **UC02-02**: THE system SHALL đặt mỗi lô mới ở trạng thái "bình thường"; tồn có
  thể xuất của lô bằng tồn hiện có nếu lô chưa hết hạn.
- **UC02-03**: THE system SHALL ghi một dòng sổ kho loại "nhập" cho mỗi lô được
  tạo, gồm lượng tăng, tồn sau giao dịch, người thực hiện và mã phiếu nhập.
- **UC02-04**: THE system SHALL ghi nhận phiếu nhập, các lô và các dòng sổ kho
  tương ứng như một thao tác duy nhất: hoặc tất cả được lưu, hoặc không có gì
  được lưu.
- **UC02-05**: WHERE có bất kỳ dòng nào không hợp lệ, THE system SHALL từ chối
  toàn bộ phiếu, không tạo lô hay dòng sổ kho nào, và báo tất cả các dòng bị lỗi
  trong cùng một phản hồi.
- **UC02-06**: THE system SHALL NOT cho phép sửa hoặc xóa phiếu nhập sau khi tạo,
  và SHALL NOT cho phép sửa mã lô, đơn vị hay hạn sử dụng của lô; sai sót được xử
  lý bằng điều chỉnh tồn kho (UC04) hoặc hủy phiếu nhập (UC03).
- **UC02-07**: WHERE người dùng không có quyền nhập kho, THE system SHALL từ chối
  với lỗi AUTHORIZATION_DENIED.

### UC03 — Hủy phiếu nhập kho

- **UC03-01**: WHEN quản lý yêu cầu hủy một phiếu nhập "hoàn tất" kèm lý do, và
  mọi lô của phiếu còn "bình thường" với tồn hiện có bằng số lượng nhập và sổ kho
  chỉ có dòng loại "nhập", THE system SHALL đánh dấu phiếu là "đã hủy", chuyển các
  lô sang "đã hủy" với tồn hiện có bằng 0, và ghi một dòng sổ kho loại "hủy phiếu
  nhập" cho mỗi lô.
- **UC03-02**: WHERE ít nhất một lô của phiếu không còn thỏa điều kiện ở UC03-01,
  hoặc phiếu đã bị hủy, THE system SHALL từ chối với lỗi RECEIPT_NOT_VOIDABLE và
  không thay đổi dữ liệu.
- **UC03-03**: THE system SHALL lưu lý do hủy cùng người thực hiện và thời điểm
  hủy vào phiếu.
- **UC03-04**: THE system SHALL NOT cho phép khôi phục phiếu đã hủy; muốn nhập
  lại thì tạo phiếu nhập mới.
- **UC03-05**: WHERE người dùng không có quyền hủy phiếu nhập, THE system SHALL
  từ chối với lỗi AUTHORIZATION_DENIED.

### UC04 — Điều chỉnh tồn kho

- **UC04-01**: WHEN quản lý tạo điều chỉnh cho một lô gồm lượng thay đổi khác 0,
  lý do và ghi chú, THE system SHALL cộng lượng thay đổi vào tồn hiện có của lô
  và hiển thị tồn mới.
- **UC04-02**: THE system SHALL ghi một dòng sổ kho loại "điều chỉnh tăng" hoặc
  "điều chỉnh giảm" kèm lượng thay đổi, tồn sau điều chỉnh, người thực hiện và mã
  điều chỉnh.
- **UC04-03**: WHERE điều chỉnh làm tồn hiện có của lô nhỏ hơn 0, THE system SHALL
  từ chối với lỗi NEGATIVE_STOCK_NOT_ALLOWED và không thay đổi dữ liệu.
- **UC04-04**: THE system SHALL cho phép điều chỉnh lô bình thường, lô bị khóa và
  lô hết hạn, kể cả lô đã hết hàng, và SHALL NOT cho phép điều chỉnh lô đã hủy.
- **UC04-05**: THE system SHALL NOT thay đổi hạn sử dụng, trạng thái hay trạng
  thái hạn dùng của lô khi điều chỉnh tồn.
- **UC04-06**: THE system SHALL lưu điều chỉnh cùng người thực hiện, thời điểm,
  lý do và ghi chú; điều chỉnh không sửa, không xóa.
- **UC04-07**: WHEN hai điều chỉnh, hoặc một điều chỉnh và một phiếu xuất kho,
  cùng tác động đến một lô, THE system SHALL xử lý theo BR-009.
- **UC04-08**: WHERE người dùng không có quyền điều chỉnh tồn kho, THE system SHALL
  từ chối với lỗi AUTHORIZATION_DENIED.

### UC05 — Khóa và mở khóa lô

- **UC05-01**: WHEN quản lý khóa một lô "bình thường" kèm lý do, THE system SHALL
  chuyển lô sang "bị khóa", tính tồn có thể xuất của lô bằng 0 và ghi một dòng sổ
  kho loại "khóa".
- **UC05-02**: WHEN quản lý mở khóa một lô "bị khóa" kèm lý do, THE system SHALL
  chuyển lô về "bình thường" và ghi một dòng sổ kho loại "mở khóa".
- **UC05-03**: WHILE lô đang bị khóa, THE system SHALL NOT cho phép xuất kho lô
  đó.
- **UC05-04**: WHERE lô được mở khóa khi đã quá hạn sử dụng, THE system SHALL giữ
  tồn có thể xuất của lô bằng 0 và hiển thị lô ở trạng thái hạn dùng "hết hạn".
- **UC05-05**: THE system SHALL NOT thay đổi tồn hiện có của lô khi khóa hoặc mở
  khóa.
- **UC05-06**: WHERE lô không ở trạng thái phù hợp (khóa lô đã bị khóa hoặc đã
  hủy, mở khóa lô không bị khóa), THE system SHALL từ chối với lỗi
  LOT_NOT_AVAILABLE.
- **UC05-07**: WHERE người dùng không có quyền khóa hoặc mở khóa lô, THE system
  SHALL từ chối với lỗi AUTHORIZATION_DENIED.

### UC06 — Xuất kho

- **UC06-01**: WHEN người dùng có quyền xuất kho gửi phiếu xuất kho hợp lệ gồm lý
  do và ít nhất một dòng (lô, số lượng), THE system SHALL tạo phiếu xuất ở trạng
  thái "hoàn tất", ghi ngày xuất là thời điểm tạo, và giảm tồn hiện có của từng
  lô đúng số lượng xuất.
- **UC06-02**: WHERE một dòng của phiếu trỏ đến lô không tồn tại hoặc không thỏa
  BR-007, THE system SHALL từ chối toàn bộ phiếu với lỗi LOT_NOT_AVAILABLE.
- **UC06-03**: WHERE tổng số lượng xuất của một lô trong phiếu lớn hơn tồn hiện có
  của lô, THE system SHALL từ chối toàn bộ phiếu với lỗi INSUFFICIENT_STOCK và
  không thay đổi tồn.
- **UC06-04**: THE system SHALL ghi một dòng sổ kho loại "xuất kho" cho mỗi lô bị
  trừ, kèm lượng giảm, tồn sau giao dịch, người thực hiện và mã phiếu xuất.
- **UC06-05**: THE system SHALL ghi nhận phiếu xuất, các thay đổi tồn và các dòng
  sổ kho tương ứng như một thao tác duy nhất: hoặc tất cả được lưu, hoặc không có
  gì được lưu.
- **UC06-06**: WHEN hai phiếu xuất cùng tác động đến một lô ở cùng thời điểm, THE
  system SHALL xử lý theo BR-009: cả hai thành công nếu đủ hàng, nếu không đủ thì
  phiếu sau nhận lỗi INSUFFICIENT_STOCK.
- **UC06-07**: WHEN người dùng chọn lô cho phiếu xuất của một sản phẩm, THE system
  SHALL chỉ hiển thị các lô thỏa BR-007 của sản phẩm đó, sắp xếp theo hạn sử dụng
  tăng dần rồi ngày nhập tăng dần, để lô hết hạn sớm được xuất trước.
- **UC06-08**: THE system SHALL NOT cho phép sửa hoặc xóa phiếu xuất sau khi tạo;
  sai sót được xử lý bằng điều chỉnh tồn kho (UC04).
- **UC06-09**: THE system SHALL NOT thay đổi số lượng sản phẩm dùng cho bán hàng
  của cửa hàng khi xuất kho; nghiệp vụ đó thuộc cơ chế riêng của cửa hàng.
- **UC06-10**: WHERE người dùng không có quyền xuất kho, THE system SHALL từ chối
  với lỗi AUTHORIZATION_DENIED.

### UC07 — Xem sổ kho

- **UC07-01**: WHEN người dùng có quyền mở sổ kho, THE system SHALL hiển thị các
  dòng sổ kho theo thời điểm giảm dần, gồm: thời điểm, sản phẩm, mã lô, loại biến
  động, lượng thay đổi, tồn sau biến động, người thực hiện và mã tham chiếu (phiếu
  nhập, phiếu xuất, điều chỉnh).
- **UC07-02**: WHEN người dùng lọc theo lô, sản phẩm, loại biến động hoặc khoảng
  thời gian, THE system SHALL chỉ trả về các dòng thỏa mọi điều kiện đang chọn.
- **UC07-03**: THE system SHALL giữ đầy đủ lịch sử sổ kho của lô kể cả khi lô đã
  hết hàng hoặc đã hủy.
- **UC07-04**: THE system SHALL NOT cho phép sửa hoặc xóa dòng sổ kho qua bất kỳ
  thao tác nào của feature này.
- **UC07-05**: WHERE người dùng không có vai trò quản lý hoặc nhân viên kho, THE
  system SHALL từ chối với lỗi AUTHORIZATION_DENIED.

### Business Rules

* **BR-001 — Tồn có thể xuất**: Bằng tồn hiện có khi lô ở trạng thái "bình
  thường" và chưa hết hạn; bằng 0 khi lô bị khóa, đã hủy hoặc đã hết hạn.
* **BR-002 — Hết hạn**: Lô còn dùng đến hết ngày hạn sử dụng (theo ngày tại cửa
  hàng). Từ đầu ngày liền sau ngày hạn sử dụng, lô ở trạng thái "hết hạn".
* **BR-003 — Sắp hết hạn**: Lô còn hàng có hạn sử dụng vào hôm nay hoặc ngày mai
  ở trạng thái "sắp hết hạn".
* **BR-004 — Hết hàng**: Lô có tồn hiện có bằng 0 ở trạng thái "hết hàng"; lô vẫn
  được giữ lại để truy xuất, vẫn nhận điều chỉnh tăng và vẫn có thể bị khóa.
* **BR-005 — Đơn vị theo lô**: Mỗi lô dùng đúng một đơn vị từ lúc nhập: `kg` chính
  xác đến gam, hoặc `piece` là số nguyên. Mọi biến động của lô dùng đúng đơn vị
  đó. Không quy đổi đơn vị trong feature này.
* **BR-006 — Mã lô**: Mã lô duy nhất trong phạm vi một sản phẩm trên các lô chưa
  hủy; hai sản phẩm khác nhau được dùng chung mã lô.
* **BR-007 — Điều kiện lô được xuất**: Chỉ lô ở trạng thái "bình thường", chưa hết
  hạn, chưa hủy và còn hàng được xuất kho. Số lượng xuất của một lô trong một phiếu
  không vượt quá tồn hiện có của lô.
* **BR-008 — Không âm tồn**: Không thao tác nào được làm tồn hiện có của lô nhỏ
  hơn 0.
* **BR-009 — Xử lý tuần tự**: Khi nhiều yêu cầu cùng tác động đến một lô, hệ
  thống xử lý lần lượt trên giá trị tồn mới nhất; kết quả cuối cùng giống như khi
  các yêu cầu được thực hiện lần lượt.
* **BR-010 — Sổ kho là nguồn sự thật**: Mọi thay đổi tồn hiện có tương ứng đúng
  một dòng sổ kho. Tồn hiện có của lô luôn bằng tổng lượng thay đổi của các dòng
  sổ kho của lô đó.
* **BR-011 — Phiếu xuất tất cả hoặc không**: Một phiếu xuất kho nhiều dòng hoặc
  được ghi nhận trọn vẹn, hoặc không thay đổi gì.
* **BR-012 — Tách biệt nghiệp vụ kho và bán hàng**: Feature này chỉ ghi nhận hàng
  vào, hàng ra và hàng còn lại trong kho. Số lượng sản phẩm dùng cho bán hàng của
  cửa hàng do nghiệp vụ bán hàng quản lý và không bị feature này thay đổi.

### Validation Rules

* **VR-001 — `Số lượng dòng phiếu nhập`**
  * Rule: `Lớn hơn 0; với kg tối đa ba chữ số thập phân; với piece là số nguyên.`
  * Expected result: `Từ chối với INVALID_QUANTITY.`
* **VR-002 — `Hạn sử dụng`**
  * Rule: `Là ngày hợp lệ và không trước ngày tạo phiếu.`
  * Expected result: `Từ chối với INVALID_EXPIRY_DATE.`
* **VR-003 — `Mã lô`**
  * Rule: `Bắt buộc, 1–50 ký tự sau khi bỏ khoảng trắng thừa ở hai đầu; không trùng
    mã lô của lô chưa hủy cùng sản phẩm; trong cùng phiếu không có hai dòng trùng
    cả sản phẩm và mã lô.`
  * Expected result: `Bỏ trống: từ chối với INVALID_INPUT. Trùng: từ chối với
    DUPLICATE_LOT_CODE.`
* **VR-004 — `Đơn vị`**
  * Rule: `Là kg hoặc piece và trùng đơn vị của các lô chưa hủy đã có của sản phẩm.`
  * Expected result: `Từ chối với UNIT_MISMATCH.`
* **VR-005 — `Sản phẩm`**
  * Rule: `Mã sản phẩm tồn tại trong danh mục sản phẩm.`
  * Expected result: `Từ chối với PRODUCT_NOT_FOUND.`
* **VR-006 — `Tên nhà cung cấp`**
  * Rule: `Bắt buộc, 1–100 ký tự sau khi bỏ khoảng trắng thừa ở hai đầu.`
  * Expected result: `Từ chối với INVALID_INPUT.`
* **VR-007 — `Số dòng của phiếu nhập`**
  * Rule: `Có ít nhất một dòng.`
  * Expected result: `Từ chối với INVALID_INPUT.`
* **VR-008 — `Lượng thay đổi khi điều chỉnh`**
  * Rule: `Khác 0, đúng đơn vị và độ chính xác của lô; tồn sau điều chỉnh không
    nhỏ hơn 0.`
  * Expected result: `Từ chối với INVALID_QUANTITY hoặc NEGATIVE_STOCK_NOT_ALLOWED.`
* **VR-009 — `Lý do và ghi chú khi điều chỉnh`**
  * Rule: `Lý do thuộc danh sách kiểm kê, hư hỏng, hao hụt, hủy hàng hết hạn,
    khác; ghi chú bắt buộc 1–500 ký tự.`
  * Expected result: `Từ chối với INVALID_INPUT.`
* **VR-010 — `Lý do khi khóa, mở khóa hoặc hủy phiếu nhập`**
  * Rule: `Bắt buộc, 1–500 ký tự.`
  * Expected result: `Từ chối với INVALID_INPUT.`
* **VR-011 — `Dòng phiếu xuất`**
  * Rule: `Lô tồn tại; số lượng lớn hơn 0, đúng đơn vị và độ chính xác của lô;
    trong cùng phiếu không có hai dòng cùng lô.`
  * Expected result: `Từ chối với LOT_NOT_AVAILABLE, INVALID_QUANTITY hoặc
    INVALID_INPUT.`
* **VR-012 — `Lý do và ghi chú phiếu xuất`**
  * Rule: `Lý do thuộc danh sách chuyển cho cửa hàng, trả nhà cung cấp, khác; ghi
    chú không bắt buộc và tối đa 500 ký tự.`
  * Expected result: `Từ chối với INVALID_INPUT.`
* **VR-013 — `Số dòng của phiếu xuất`**
  * Rule: `Có ít nhất một dòng.`
  * Expected result: `Từ chối với INVALID_INPUT.`

---

## 4. Non-functional Requirements

### Performance

* **NFR-001**: Danh sách tồn kho (UC01) với tối đa 2.000 lô có thời gian phản hồi
  P95 không quá 1 giây.
* **NFR-002**: Nhập kho, xuất kho, điều chỉnh và khóa/mở lô có thời gian phản hồi
  P95 không quá 2 giây.
* **NFR-003**: Sổ kho (UC07) với tối đa 200.000 dòng có thời gian phản hồi P95
  không quá 2 giây.

### Security

* **NFR-004**: Mọi thao tác và truy vấn của feature này được kiểm tra quyền ở phía
  máy chủ trước khi đọc hoặc thay đổi dữ liệu kho.
* **NFR-005**: Sổ kho ghi danh tính người thực hiện; không ghi mật khẩu, token hay
  dữ liệu cá nhân của khách hàng.
* **NFR-006**: Dữ liệu đầu vào được kiểm tra và giới hạn độ dài trước khi xử lý.

### Reliability

* **NFR-007**: Thao tác ghi (nhập kho, xuất kho, điều chỉnh, khóa/mở lô) hoặc
  hoàn tất trọn vẹn hoặc không để lại thay đổi nào.
* **NFR-008**: Tồn hiện có không bao giờ âm, kể cả khi nhiều yêu cầu cùng tác động
  đến một lô.
* **NFR-009**: Dòng sổ kho đã ghi không bị mất hoặc thay đổi bởi lỗi xảy ra sau
  đó.

### Availability / Scalability

* **NFR-010**: Feature hỗ trợ tối đa 2.000 lô chưa hủy và 200.000 dòng sổ kho mà
  vẫn đạt NFR-001 đến NFR-003.
* **NFR-011**: N/A — tính sẵn sàng do hạ tầng chung của hệ thống quyết định;
  feature này không có yêu cầu riêng.

### Other Constraints

* **NFR-012**: Ngày và hạn sử dụng được tính theo ngày địa phương tại Việt Nam
  (UTC+7).
* **NFR-013**: Thông báo lỗi hiển thị bằng tiếng Việt, nêu rõ thao tác hoặc trường
  bị từ chối; không hiển thị chi tiết kỹ thuật nội bộ.
* **NFR-014**: Số tồn hiển thị kèm đơn vị của lô; `kg` hiển thị ba chữ số thập
  phân.

---

## 5. Data Model

`stock_receipt` (phiếu nhập kho):
`id, receipt_time, supplier_name, status (hoàn tất, đã hủy), void_reason,
created_by, created_at`.
Persistent. Không sửa, không xóa.

`lot` (lô hàng):
`id, product_id, lot_code, unit (kg, piece), expiry_date, on_hand_quantity (lớn
hơn hoặc bằng 0), status (bình thường, bị khóa, đã hủy), receipt_id, created_by,
created_at`.
Persistent. Trạng thái hạn dùng và "hết hàng" được suy ra từ `expiry_date`,
`on_hand_quantity` và ngày hiện tại, không lưu riêng. Ràng buộc: (`product_id`,
`lot_code`) duy nhất trên các lô chưa hủy; mọi lô cùng `product_id` có cùng `unit`.

`stock_issue` (phiếu xuất kho):
`id, issue_time, reason (chuyển cho cửa hàng, trả nhà cung cấp, khác), note (tối đa
500 ký tự), lines (lot_id, quantity), created_by, created_at`.
Persistent. Không sửa, không xóa.

`stock_adjustment` (điều chỉnh tồn kho):
`id, lot_id, quantity_delta (khác 0), reason (kiểm kê, hư hỏng, hao hụt, hủy hàng
hết hạn, khác), note (1–500 ký tự), on_hand_after, created_by, created_at`.
Persistent. Không sửa, không xóa.

`stock_ledger_entry` (dòng sổ kho):
`id, lot_id, entry_type (nhập, xuất kho, điều chỉnh tăng, điều chỉnh giảm, khóa, mở
khóa, hủy phiếu nhập), quantity_change (có dấu, bằng 0 với khóa và mở khóa),
on_hand_after, reference_type (phiếu nhập, phiếu xuất, điều chỉnh), reference_id,
actor_id, created_at`.
Persistent. Chỉ thêm, không sửa, không xóa.

## 6. Error Handling

### ERR-001 — AUTHORIZATION_DENIED

* Condition: `Người dùng chưa đăng nhập hoặc không có vai trò phù hợp với thao tác.`
* System response: `Từ chối, không đọc hay thay đổi dữ liệu; trả mã lỗi
  AUTHORIZATION_DENIED kèm thông báo "Bạn không có quyền thực hiện thao tác này".`
* Retry / recovery: `Không tự thử lại; đăng nhập bằng tài khoản có quyền phù hợp.`

### ERR-002 — INVALID_QUANTITY

* Condition: `Số lượng nhỏ hơn hoặc bằng 0, sai độ chính xác (kg quá ba chữ số
  thập phân, piece không phải số nguyên), hoặc lượng điều chỉnh bằng 0.`
* System response: `Từ chối toàn bộ thao tác; trả INVALID_QUANTITY kèm dòng và
  trường bị lỗi.`
* Retry / recovery: `Người dùng sửa số lượng rồi gửi lại.`

### ERR-003 — INVALID_EXPIRY_DATE

* Condition: `Hạn sử dụng không phải ngày hợp lệ hoặc trước ngày tạo phiếu.`
* System response: `Từ chối toàn bộ phiếu nhập; trả INVALID_EXPIRY_DATE kèm dòng
  bị lỗi.`
* Retry / recovery: `Người dùng sửa hạn sử dụng rồi gửi lại.`

### ERR-004 — DUPLICATE_LOT_CODE

* Condition: `Mã lô trùng với lô chưa hủy của cùng sản phẩm, hoặc hai dòng trong
  cùng phiếu trùng cả sản phẩm và mã lô.`
* System response: `Từ chối toàn bộ phiếu nhập; trả DUPLICATE_LOT_CODE kèm dòng
  bị lỗi.`
* Retry / recovery: `Người dùng đổi mã lô rồi gửi lại.`

### ERR-005 — UNIT_MISMATCH

* Condition: `Đơn vị của dòng nhập khác đơn vị của các lô chưa hủy đã có của sản
  phẩm.`
* System response: `Từ chối toàn bộ phiếu nhập; trả UNIT_MISMATCH kèm đơn vị đang
  dùng của sản phẩm.`
* Retry / recovery: `Người dùng đổi đơn vị của dòng rồi gửi lại.`

### ERR-006 — PRODUCT_NOT_FOUND

* Condition: `Mã sản phẩm không tồn tại trong danh mục sản phẩm.`
* System response: `Từ chối toàn bộ thao tác; trả PRODUCT_NOT_FOUND kèm dòng bị
  lỗi.`
* Retry / recovery: `Người dùng chọn sản phẩm hợp lệ rồi gửi lại.`

### ERR-007 — INSUFFICIENT_STOCK

* Condition: `Tổng số lượng xuất của một lô trong phiếu lớn hơn tồn hiện có của
  lô.`
* System response: `Từ chối toàn bộ phiếu, không thay đổi tồn; trả
  INSUFFICIENT_STOCK kèm lô bị thiếu và tồn hiện có của lô.`
* Retry / recovery: `Người dùng sửa số lượng hoặc chọn lô khác rồi gửi lại.`

### ERR-008 — NEGATIVE_STOCK_NOT_ALLOWED

* Condition: `Điều chỉnh làm tồn hiện có của lô nhỏ hơn 0.`
* System response: `Từ chối; trả NEGATIVE_STOCK_NOT_ALLOWED kèm tồn hiện có của
  lô.`
* Retry / recovery: `Người dùng sửa lượng điều chỉnh rồi gửi lại.`

### ERR-009 — RECEIPT_NOT_VOIDABLE

* Condition: `Phiếu nhập có lô không còn thỏa điều kiện UC03-01, hoặc phiếu đã bị
  hủy.`
* System response: `Từ chối; trả RECEIPT_NOT_VOIDABLE kèm lý do không hủy được.`
* Retry / recovery: `Xử lý chênh lệch bằng điều chỉnh tồn kho (UC04).`

### ERR-010 — LOT_NOT_AVAILABLE

* Condition: `Lô không tồn tại, hoặc không ở trạng thái phù hợp với thao tác: xuất
  lô bị khóa, đã hủy hoặc đã hết hạn; điều chỉnh lô đã hủy; khóa lô đã bị khóa hoặc
  đã hủy; mở khóa lô không bị khóa.`
* System response: `Từ chối; trả LOT_NOT_AVAILABLE kèm trạng thái hiện tại của
  lô.`
* Retry / recovery: `Người dùng chọn lô hoặc thao tác phù hợp.`

### ERR-011 — INVALID_INPUT

* Condition: `Thiếu hoặc vượt độ dài các trường bắt buộc: lý do, ghi chú, tên nhà
  cung cấp, mã lô; phiếu nhập hoặc phiếu xuất không có dòng nào; phiếu xuất có hai
  dòng cùng lô.`
* System response: `Từ chối toàn bộ thao tác; trả INVALID_INPUT kèm trường bị
  lỗi.`
* Retry / recovery: `Người dùng bổ sung hoặc sửa trường bị lỗi rồi gửi lại.`

### Error Requirements

* `WHERE xảy ra bất kỳ lỗi ERR-001 đến ERR-011, THE system SHALL không thay đổi tồn hiện có, trạng thái lô, trạng thái phiếu hay sổ kho.`

* `WHERE một thao tác nhiều dòng bị từ chối vì lỗi dữ liệu, THE system SHALL báo tất cả các dòng và trường bị lỗi trong cùng một phản hồi.`

* `WHERE hệ thống gặp lỗi không dự kiến trong lúc xử lý thao tác ghi, THE system SHALL hủy bỏ toàn bộ thay đổi của thao tác đó và báo lỗi chung, không để lại dữ liệu một nửa.`

---

## 7. Acceptance Criteria

### AC-001 — Nhập kho tạo lô

**Given** nhân viên kho đã đăng nhập và sản phẩm "Thịt bò nạm" chưa có lô nào

**When** nhân viên tạo phiếu nhập với nhà cung cấp "Thịt sạch Anpha" gồm 2 dòng: mã
lô `BN-2312-01` 10,5 kg hạn sử dụng 2026-12-25, và mã lô `BN-2312-02` 8 kg hạn sử
dụng 2026-12-26

**Then** phiếu ở trạng thái "hoàn tất"; hệ thống có 2 lô của "Thịt bò nạm" với tồn
hiện có 10,5 kg và 8 kg, trạng thái "bình thường"; mỗi lô có đúng 1 dòng sổ kho
loại "nhập" mang tên nhân viên và mã phiếu

### AC-002 — Phiếu nhập có dòng lỗi bị từ chối toàn bộ

**Given** sản phẩm "Sườn heo" đã có lô `SH-2312-01` đang lưu

**When** quản lý tạo phiếu 2 dòng, trong đó dòng 2 dùng lại mã lô `SH-2312-01` cho
"Sườn heo"

**Then** nhận lỗi DUPLICATE_LOT_CODE chỉ rõ dòng 2; không có phiếu mới, không có lô
mới và không có dòng sổ kho mới cho cả dòng 1

### AC-003 — Hạn sử dụng trước ngày nhập bị từ chối

**Given** hôm nay là 2026-12-23

**When** nhân viên kho tạo phiếu có dòng với hạn sử dụng 2026-12-22

**Then** nhận INVALID_EXPIRY_DATE chỉ rõ dòng bị lỗi; không có lô nào được tạo

### AC-004 — Đơn vị khác đơn vị sẵn có của sản phẩm bị từ chối

**Given** các lô chưa hủy của "Chân gà" đều dùng đơn vị `piece`

**When** nhân viên kho nhập thêm "Chân gà" với đơn vị `kg`

**Then** nhận UNIT_MISMATCH kèm đơn vị `piece` của sản phẩm; không có lô mới

### AC-005 — Hủy phiếu nhập chưa phát sinh biến động

**Given** phiếu nhập P đã tạo lô L với 5 kg và sổ kho của L chỉ có dòng "nhập"

**When** quản lý hủy P với lý do "Nhập nhầm số lượng"

**Then** P ở trạng thái "đã hủy" kèm lý do; L ở trạng thái "đã hủy" với tồn hiện có
0 và tồn có thể xuất 0; sổ kho của L có thêm đúng một dòng "hủy phiếu nhập" lượng
thay đổi −5 kg

### AC-006 — Không hủy được phiếu đã phát sinh biến động

**Given** lô L của phiếu nhập P đã bị xuất 1 kg bởi một phiếu xuất kho

**When** quản lý hủy P

**Then** nhận RECEIPT_NOT_VOIDABLE; trạng thái P, L và sổ kho không thay đổi

### AC-007 — Điều chỉnh giảm thành công

**Given** lô L ở trạng thái "bình thường" với tồn hiện có 10 kg

**When** quản lý điều chỉnh −2,5 kg với lý do "hao hụt" và ghi chú "Sơ chế mất
nước"

**Then** tồn hiện có của L là 7,5 kg; sổ kho có thêm một dòng "điều chỉnh giảm"
lượng thay đổi −2,5 kg, tồn sau 7,5 kg; hạn sử dụng và trạng thái của L không đổi

### AC-008 — Điều chỉnh làm âm tồn bị từ chối

**Given** lô L có tồn hiện có 1 kg

**When** quản lý điều chỉnh −1,5 kg

**Then** nhận NEGATIVE_STOCK_NOT_ALLOWED; tồn hiện có của L vẫn là 1 kg; sổ kho
không có dòng mới

### AC-009 — Xuất kho theo lô

**Given** hôm nay là 2026-12-23 và sản phẩm S có lô L1 còn 10 kg và lô L2 còn 4
kg; cả hai lô ở trạng thái "bình thường" và còn hạn

**When** nhân viên kho tạo phiếu xuất với lý do "chuyển cho cửa hàng" gồm 2 dòng:
L1 2,5 kg và L2 4 kg

**Then** phiếu xuất ở trạng thái "hoàn tất"; L1 còn 7,5 kg, L2 còn 0 kg ở trạng
thái "hết hàng"; sổ kho có đúng hai dòng "xuất kho" cùng mã phiếu và mang tên nhân
viên kho

### AC-010 — Lô bị khóa hoặc hết hạn không được xuất

**Given** sản phẩm S có ba lô còn hàng: L1 bình thường còn hạn 2 kg, L2 hết hạn 3
kg, L3 bình thường nhưng bị khóa 4 kg

**When** nhân viên kho tạo phiếu xuất gồm một dòng L2 1 kg, rồi một phiếu khác gồm
một dòng L3 1 kg

**Then** cả hai phiếu nhận LOT_NOT_AVAILABLE; tồn của cả ba lô không đổi

**And when** nhân viên kho tạo phiếu xuất gồm một dòng L1 1,5 kg

**Then** L1 còn 0,5 kg; L2 và L3 không đổi; sổ kho có đúng một dòng "xuất kho" của
L1

### AC-011 — Xuất vượt tồn bị từ chối toàn phiếu

**Given** lô L1 có tồn hiện có 5 kg và lô L2 có tồn hiện có 1 kg

**When** nhân viên kho tạo phiếu xuất gồm 2 dòng: L1 1 kg và L2 3 kg

**Then** nhận INSUFFICIENT_STOCK chỉ rõ L2; L1 vẫn còn 5 kg; sổ kho không có dòng
mới

### AC-012 — Hai phiếu xuất tranh cùng một lô không xuất vượt

**Given** lô L có tồn hiện có 1 kg

**When** hai phiếu xuất, mỗi phiếu 1 kg của L, được gửi gần như cùng lúc

**Then** đúng một phiếu thành công; phiếu còn lại nhận INSUFFICIENT_STOCK; tồn hiện
có của L bằng 0; sổ kho có đúng một dòng "xuất kho"

### AC-013 — Lỗi giữa chừng không để lại dữ liệu một nửa

**Given** một phiếu xuất hai dòng cần giảm tồn lần lượt của hai lô

**When** lỗi không dự kiến xảy ra sau khi lô thứ nhất đã bị trừ và trước khi lô thứ
hai được trừ

**Then** phiếu xuất thất bại; cả hai lô giữ nguyên tồn như trước; sổ kho không có
dòng "xuất kho" nào của phiếu này

### AC-014 — Nhân viên kho không được điều chỉnh, khóa lô hay hủy phiếu

**Given** người dùng đăng nhập với vai trò nhân viên kho

**When** người dùng gửi điều chỉnh tồn, khóa lô hoặc hủy phiếu nhập

**Then** nhận AUTHORIZATION_DENIED; tồn kho, trạng thái lô, trạng thái phiếu và sổ
kho không thay đổi

### AC-015 — Nhân viên cửa hàng, khách hàng và người chưa đăng nhập không truy cập được

**Given** người dùng đăng nhập với vai trò nhân viên cửa hàng hoặc khách hàng, hoặc
chưa đăng nhập

**When** người dùng truy vấn danh sách tồn kho hoặc sổ kho, hoặc gửi phiếu xuất kho

**Then** nhận AUTHORIZATION_DENIED và không nhận được dữ liệu tồn kho

### AC-016 — Khóa và mở khóa lô

**Given** lô L ở trạng thái "bình thường", còn hạn, tồn hiện có 3 kg

**When** quản lý khóa L với lý do "Chờ kiểm tra chất lượng"

**Then** L ở trạng thái "bị khóa", tồn hiện có 3 kg, tồn có thể xuất 0; sổ kho có
thêm một dòng "khóa"

**And when** quản lý mở khóa L với lý do "Đã kiểm tra đạt"

**Then** L ở trạng thái "bình thường" với tồn có thể xuất 3 kg; sổ kho có thêm một
dòng "mở khóa"

### AC-017 — Trạng thái hạn dùng và thứ tự hiển thị

**Given** hôm nay là 2026-12-23 và sản phẩm S có bốn lô bình thường còn hàng: L1
hạn 2026-12-23, L2 hạn 2026-12-24, L3 hạn 2026-12-26, L4 hạn 2026-12-22

**When** nhân viên kho mở danh sách tồn kho lọc theo S

**Then** L1 và L2 ở trạng thái "sắp hết hạn", L3 ở trạng thái "còn hạn", L4 ở trạng
thái "hết hạn"; thứ tự hiển thị là L4, L1, L2, L3; tổng tồn có thể xuất của S không
tính L4

### AC-018 — Lọc tồn kho

**Given** sản phẩm S có ba lô chưa hủy: hai lô còn hàng và một lô đã hết hàng

**When** nhân viên kho lọc theo sản phẩm S và chọn "còn hàng"

**Then** danh sách chỉ có hai lô còn hàng của S; tổng tồn hiện có và tổng tồn có thể
xuất hiển thị theo hai lô đó

### AC-019 — Sổ kho của một lô

**Given** lô L đã trải qua: nhập 10 kg, xuất kho 2 kg, điều chỉnh giảm 1 kg

**When** quản lý mở sổ kho và lọc theo L

**Then** thấy đúng ba dòng theo thời điểm giảm dần: "nhập" +10 kg tồn sau 10 kg,
"xuất kho" −2 kg tồn sau 8 kg, "điều chỉnh giảm" −1 kg tồn sau 7 kg; mỗi dòng có
người thực hiện và mã tham chiếu; tồn hiện có của L là 7 kg

### AC-020 — Lô chọn khi xuất sắp xếp hết hạn trước

**Given** hôm nay là 2026-12-23 và sản phẩm S có ba lô thỏa BR-007 (L1 hạn
2026-12-24, L2 hạn 2026-12-25, L3 hạn 2026-12-24 và nhập trước L1), một lô bị khóa
và một lô hết hạn

**When** nhân viên kho chọn lô cho phiếu xuất của S

**Then** danh sách chỉ gồm L1, L2, L3 theo thứ tự L3, L1, L2; lô bị khóa và lô hết
hạn không xuất hiện

---

## 8. Out of Scope

### Not Included (Liệt kê các tính năng không thuộc phạm vi)

* Bán hàng: đặt hàng, tính giá, thanh toán và vòng đời trạng thái đơn hàng.
* Cơ chế quản lý số lượng sản phẩm dùng cho bán hàng của cửa hàng; feature này
  không đọc và không cập nhật số lượng đó.
* Trừ tồn tự động theo đơn hàng, đặt giữ hàng (reservation), hoàn tồn khi hủy đơn.
* Hủy hoặc hoàn tác phiếu xuất kho; nhận lại hàng khách trả vào kho.
* Danh mục sản phẩm, danh mục nhà cung cấp, tài khoản và phân vai trò.
* Đơn đặt hàng nhà cung cấp, công nợ nhà cung cấp, giá vốn, báo cáo lợi nhuận.
* Chuyển kho nội bộ và tồn kho theo nhiều kho hoặc nhiều chi nhánh.
* Quy đổi đơn vị (kg sang piece, hộp sang kg).
* Thông báo qua email, SMS hoặc ứng dụng nhắn tin; trạng thái "sắp hết hạn" chỉ
  hiển thị trong màn hình tồn kho.
* Hiển thị dữ liệu kho cho khách hàng hoặc nhân viên cửa hàng.
* Sửa hạn sử dụng, mã lô của lô sau khi tạo; sửa hoặc xóa lịch sử sổ kho.
* In nhãn hoặc tem mã vạch cho lô.

### Explicit Boundaries (Chỉ thị bắt buộc cho AI dưới dạng SHALL NOT)

* The AI SHALL NOT `tự thêm trừ tồn theo đơn hàng, đặt giữ hàng (reservation) hay
  liên kết với cơ chế quản lý số lượng sản phẩm của cửa hàng`.
* The AI SHALL NOT `cho phép xuất lô bị khóa, đã hủy hoặc đã hết hạn`.
* The AI SHALL NOT `sửa hoặc xóa trực tiếp tồn hiện có, trạng thái lô hay dòng sổ
  kho ngoài các luồng UC01 đến UC07`.
* The AI SHALL NOT `thêm bảng, cột hay màn hình quản lý cho sản phẩm, nhà cung cấp
  hay tài khoản`.
* The AI SHALL NOT `thêm thông báo email, SMS hoặc thư viện phục vụ thông báo`.
* The AI SHALL NOT `bỏ qua kiểm tra quyền ở máy chủ cho bất kỳ thao tác nào của
  feature này`.
* The AI SHALL NOT `tự định nghĩa thêm quy tắc về hạn dùng, làm tròn số lượng hay
  điều kiện xuất lô khi spec chưa nêu`.

---
