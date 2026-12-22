# Detail Spec: Product Management

**Feature Branch**: `002-product-management`

**Version**: `0.1.0`

**Owner**: `Dung-ba7`

**Status**: `DRAFT`

**Created**: `2026-12-23`

**Last Updated**: `2026-12-23`

**Input**: User description: "viết tiếp spec cho ProductManagement, dùng để quản lý sản phẩm của cửa hàng bán lẻ thịt nhé"

---

## 1. Context & Goal

### Problem

Cửa hàng thịt bán lẻ nhiều loại sản phẩm: các miếng thịt tươi bán theo cân, hàng
đóng gói và hàng chế biến sẵn bán theo đơn vị đếm. Khi thông tin sản phẩm nằm
trong đầu người bán hoặc rải rác ở nhiều nơi, cửa hàng không có một danh mục chung:
cùng một sản phẩm bị đặt nhiều tên, đơn vị ghi không nhất quán, giá bị sửa mà
không biết ai sửa và sửa từ bao nhiêu, và sản phẩm đã ngừng bán vẫn xuất hiện khi
bán hàng.

### Goal

Cung cấp một danh mục sản phẩm duy nhất cho cửa hàng, trong đó mỗi sản phẩm có
mã, tên, danh mục, đơn vị, giá bán và trạng thái rõ ràng; mọi thay đổi đều có lịch
sử truy được người thực hiện và giá trị trước, sau; và các nghiệp vụ khác (kho,
bán hàng) dùng chung một nguồn dữ liệu sản phẩm.

### User Intent

> Là `quản lý`, tôi muốn `tạo và cập nhật sản phẩm, đổi giá bán, ngừng bán sản
> phẩm và sắp xếp sản phẩm vào danh mục`, để `nhân viên và khách hàng luôn thấy
> đúng sản phẩm, đúng đơn vị và đúng giá`.
>
> Là `nhân viên cửa hàng`, tôi muốn `tra cứu nhanh thông tin và giá bán của sản
> phẩm`, để `tư vấn và bán hàng chính xác`.
>
> Là `nhân viên kho`, tôi muốn `tra cứu mã, tên và đơn vị của sản phẩm`, để `ghi
> phiếu nhập kho đúng sản phẩm và đúng đơn vị`.

### Context

Danh mục sản phẩm của cửa hàng thịt freshmeat. Sản phẩm là hàng bán lẻ mà cửa
hàng đưa ra bán, ví dụ "Thịt bò nạm", "Sườn heo", "Gà ta nguyên con", "Thịt bò ướp
sẵn 500g". Mỗi sản phẩm được bán theo đúng một đơn vị: theo cân (`kg`) hoặc theo
đơn vị đếm (`piece`).

Danh mục sản phẩm là nguồn dữ liệu chung của hệ thống. Nghiệp vụ kho tham chiếu
sản phẩm theo mã và ghi lô hàng theo đơn vị của sản phẩm. Nghiệp vụ bán hàng đọc
tên, đơn vị, giá bán và trạng thái sản phẩm để hiển thị và tính tiền.

Feature này gồm: xem và tìm kiếm sản phẩm, tạo sản phẩm, cập nhật thông tin sản
phẩm, đổi giá bán, ngừng bán và bán lại, xóa sản phẩm, quản lý danh mục, xem lịch
sử thay đổi.

### Existing System Context

* Related module/service: `001-warehouse-management v0.2.0 (tham chiếu sản phẩm
  theo mã sản phẩm; mọi lô chưa hủy của một sản phẩm dùng chung một đơn vị); Tài
  khoản và phân vai trò (cung cấp danh tính, vai trò người thao tác); nghiệp vụ
  bán hàng (đọc sản phẩm để hiển thị và tính tiền).`
* Existing functionality: `Không có. Trong repo mới có đặc tả
  001-warehouse-management; chưa có mã nguồn cho sản phẩm, bán hàng hay tài khoản.`
* Existing constraints: `Constitution v1.6.0 (.specify/memory/constitution.md):
  mỗi mặt hàng có đơn vị bán rõ ràng; sửa giá phải kiểm tra quyền ở máy chủ và có
  nhật ký đối chiếu; thay đổi danh mục không được làm thay đổi đơn hàng đã xác
  nhận.`
* Dependencies: `Tài khoản và phân vai trò chưa có trong repo và phải có trước
  hoặc cùng lúc khi triển khai feature này.`
* Assumptions (giả định mặc định, sẽ được xác nhận lại):
  * Số lượng sản phẩm dùng cho bán hàng của cửa hàng là cơ chế riêng của cửa hàng
    và không thuộc feature này.
    [NEEDS CLARIFICATION: Số lượng sản phẩm dùng cho bán hàng của cửa hàng có thuộc ProductManagement không, và nếu có thì số lượng thay đổi theo cách nào?]
  * Mỗi sản phẩm có đúng một đơn vị, dùng chung cho lưu trữ trong kho và bán hàng:
    `kg` (chính xác đến gam) hoặc `piece` (số nguyên). Không có quy đổi đơn vị.
  * Mỗi loại hàng bán là một sản phẩm riêng; sản phẩm không có biến thể (ví dụ
    "để nguyên" và "thái mỏng" là hai sản phẩm nếu bán theo hai kiểu).
  * Giá bán tính theo đơn vị của sản phẩm (đồng mỗi kg hoặc đồng mỗi đơn vị đếm)
    và là số nguyên dương.
  * Chỉ quản lý được tạo, sửa, xóa sản phẩm, đổi giá và quản lý danh mục; nhân
    viên cửa hàng và nhân viên kho chỉ xem.
  * Danh mục sản phẩm chỉ có một cấp, không có danh mục con.
  * Sản phẩm có tối đa một hình ảnh đại diện và không bắt buộc có hình.
  * Các thông số hiệu năng và quy mô ở mục 4 là mục tiêu đề xuất cho quy mô một
    cửa hàng.

---

## 2. Actors

### Actor: `Quản lý`

* Description: `Người duy nhất xử lý nghiệp vụ của cả kho lẫn việc buôn bán của
  cửa hàng; chịu trách nhiệm về danh mục sản phẩm và giá bán.`
* Allowed actions: `Xem, tìm kiếm sản phẩm và lịch sử thay đổi; tạo, cập nhật,
  xóa sản phẩm; đổi giá bán; ngừng bán và bán lại; quản lý danh mục.`

### Actor: `Nhân viên cửa hàng`

* Description: `Người phục vụ bán hàng của cửa hàng.`
* Allowed actions: `Xem và tìm kiếm sản phẩm, danh mục.`

### Actor: `Nhân viên kho`

* Description: `Người nhận hàng, xuất hàng và chăm sóc hàng trong kho; cần tra cứu
  sản phẩm khi ghi phiếu nhập kho.`
* Allowed actions: `Xem và tìm kiếm sản phẩm, danh mục.`

### Actor: `Khách hàng`

* Description: `Người mua hàng của cửa hàng; xem sản phẩm qua nghiệp vụ bán hàng,
  không truy cập trực tiếp feature này.`
* Allowed actions: `Không có thao tác nào trong feature này.`

### Authorization Rules

* `Quản lý` SHALL be allowed to `thực hiện mọi thao tác của feature này`.
* `Nhân viên cửa hàng` và `Nhân viên kho` SHALL be allowed to `xem danh sách, chi
  tiết sản phẩm và danh mục`.
* `Nhân viên cửa hàng` và `Nhân viên kho` SHALL NOT be allowed to `tạo, cập nhật,
  xóa sản phẩm, đổi giá, đổi trạng thái sản phẩm, quản lý danh mục, xem lịch sử
  thay đổi`.
* `Khách hàng và người chưa đăng nhập` SHALL NOT be allowed to `truy cập bất kỳ
  dữ liệu hoặc thao tác nào của feature này`.
* `Đã đăng nhập với vai trò phù hợp` SHALL be satisfied before `mọi thao tác của
  feature này`; quyền được kiểm tra ở phía máy chủ.

---

## 3. Functional Requirements (EARS)

### UC01 — Xem và tìm kiếm sản phẩm

- **UC01-01**: THE system SHALL hiển thị danh sách sản phẩm với: hình ảnh đại diện
  (nếu có), mã sản phẩm, tên, danh mục, đơn vị, giá bán và trạng thái ("đang
  bán", "ngừng bán").
- **UC01-02**: THE system SHALL sắp xếp mặc định theo tên tăng dần.
- **UC01-03**: WHEN người dùng lọc theo danh mục, trạng thái, đơn vị hoặc tìm
  theo tên hay mã sản phẩm, THE system SHALL chỉ trả về các sản phẩm thỏa mọi điều
  kiện đang chọn.
- **UC01-04**: THE system SHALL hiển thị mọi sản phẩm chưa xóa, kể cả sản phẩm
  ngừng bán.
- **UC01-05**: THE system SHALL hiển thị kết quả theo từng trang, mặc định 20 dòng
  mỗi trang.
- **UC01-06**: WHEN người dùng mở chi tiết một sản phẩm, THE system SHALL hiển thị
  đầy đủ mã, tên, danh mục, đơn vị, giá bán, mô tả, hình ảnh đại diện, trạng thái,
  người cập nhật gần nhất và thời điểm cập nhật.
- **UC01-07**: WHERE người dùng không có vai trò quản lý, nhân viên cửa hàng hoặc
  nhân viên kho, THE system SHALL từ chối với lỗi AUTHORIZATION_DENIED.

### UC02 — Tạo sản phẩm

- **UC02-01**: WHEN quản lý gửi thông tin sản phẩm hợp lệ gồm mã, tên, danh mục,
  đơn vị, giá bán và tùy chọn mô tả, hình ảnh, THE system SHALL tạo sản phẩm ở
  trạng thái "đang bán" với đúng thông tin đã gửi và hiển thị sản phẩm đã tạo.
- **UC02-02**: THE system SHALL ghi một bản ghi lịch sử loại "tạo" ghi rõ người
  thực hiện, thời điểm và giá trị ban đầu của các trường.
- **UC02-03**: WHERE mã sản phẩm hoặc tên sản phẩm trùng với sản phẩm chưa xóa,
  THE system SHALL từ chối với lỗi PRODUCT_CODE_EXISTS hoặc PRODUCT_NAME_EXISTS và
  không tạo sản phẩm.
- **UC02-04**: WHERE danh mục của sản phẩm không tồn tại hoặc đã ngừng dùng, THE
  system SHALL từ chối với lỗi CATEGORY_NOT_FOUND và không tạo sản phẩm.
- **UC02-05**: WHERE người dùng không có quyền tạo sản phẩm, THE system SHALL từ
  chối với lỗi AUTHORIZATION_DENIED.

### UC03 — Cập nhật thông tin sản phẩm

- **UC03-01**: WHEN quản lý cập nhật tên, danh mục, mô tả, hình ảnh hoặc đơn vị
  của một sản phẩm chưa xóa, THE system SHALL lưu thông tin mới và hiển thị thông
  tin đã cập nhật.
- **UC03-02**: THE system SHALL ghi một bản ghi lịch sử loại "cập nhật" ghi rõ
  người thực hiện, thời điểm và giá trị trước, sau của từng trường bị thay đổi.
- **UC03-03**: WHERE người dùng lưu lại mà không có trường nào thay đổi, THE
  system SHALL giữ nguyên thông tin và không ghi bản ghi lịch sử mới.
- **UC03-04**: THE system SHALL NOT cho phép đổi mã sản phẩm sau khi tạo và SHALL
  từ chối với lỗi INVALID_INPUT.
- **UC03-05**: WHERE đơn vị mới được đặt cho sản phẩm đã có lô trong kho (kể cả
  lô đã hủy), THE system SHALL từ chối với lỗi PRODUCT_IN_USE.
- **UC03-06**: WHERE tên mới trùng với sản phẩm chưa xóa khác, THE system SHALL từ
  chối với lỗi PRODUCT_NAME_EXISTS; WHERE danh mục mới không tồn tại hoặc đã
  ngừng dùng, THE system SHALL từ chối với lỗi CATEGORY_NOT_FOUND.
- **UC03-07**: WHERE người dùng không có quyền cập nhật sản phẩm, THE system SHALL
  từ chối với lỗi AUTHORIZATION_DENIED.

### UC04 — Đổi giá bán

- **UC04-01**: WHEN quản lý đổi giá bán của một sản phẩm chưa xóa sang giá mới hợp
  lệ, THE system SHALL lưu giá mới, dùng giá mới cho các lần bán từ thời điểm lưu
  và hiển thị giá mới.
  [NEEDS CLARIFICATION: Mỗi sản phẩm chỉ có một giá bán áp dụng ngay khi lưu, hay cần giá khuyến mãi có thời hạn hoặc đặt lịch áp dụng giá theo ngày?]
- **UC04-02**: THE system SHALL ghi một bản ghi lịch sử loại "đổi giá" ghi rõ
  người thực hiện, thời điểm, giá trước và giá sau.
- **UC04-03**: WHERE giá mới bằng giá hiện tại, THE system SHALL thông báo giá
  không thay đổi và không ghi bản ghi lịch sử mới.
- **UC04-04**: THE system SHALL NOT làm thay đổi giá đã ghi trong các đơn hàng
  xác nhận trước thời điểm đổi giá.
- **UC04-05**: WHERE người dùng không có quyền đổi giá, THE system SHALL từ chối
  với lỗi AUTHORIZATION_DENIED.

### UC05 — Ngừng bán và bán lại

- **UC05-01**: WHEN quản lý ngừng bán một sản phẩm đang bán kèm lý do, THE system
  SHALL chuyển sản phẩm sang "ngừng bán" và ghi một bản ghi lịch sử loại "đổi
  trạng thái" kèm lý do.
- **UC05-02**: WHEN quản lý bán lại một sản phẩm ngừng bán, THE system SHALL
  chuyển sản phẩm về "đang bán" và ghi một bản ghi lịch sử loại "đổi trạng thái".
- **UC05-03**: WHERE sản phẩm không tồn tại, đã xóa, hoặc không ở trạng thái phù
  hợp (ngừng bán sản phẩm đã ngừng bán, bán lại sản phẩm đang bán), THE system
  SHALL từ chối với lỗi PRODUCT_NOT_FOUND hoặc PRODUCT_NOT_AVAILABLE.
- **UC05-04**: THE system SHALL NOT thay đổi dữ liệu kho khi ngừng bán hoặc bán
  lại; các lô của sản phẩm vẫn do nghiệp vụ kho quản lý.
- **UC05-05**: WHERE người dùng không có quyền đổi trạng thái sản phẩm, THE system
  SHALL từ chối với lỗi AUTHORIZATION_DENIED.

### UC06 — Xóa sản phẩm

- **UC06-01**: WHEN quản lý xóa một sản phẩm chưa từng được tham chiếu (chưa có lô
  trong kho, kể cả lô đã hủy, và chưa nằm trong đơn hàng nào), THE system SHALL xóa
  vĩnh viễn sản phẩm khỏi danh mục và ghi một bản ghi lịch sử loại "xóa".
- **UC06-02**: WHERE sản phẩm đã được tham chiếu, THE system SHALL từ chối với lỗi
  PRODUCT_IN_USE và không xóa sản phẩm.
- **UC06-03**: THE system SHALL cho phép dùng lại mã và tên của sản phẩm đã xóa
  cho sản phẩm mới.
- **UC06-04**: WHERE người dùng không có quyền xóa sản phẩm, THE system SHALL từ
  chối với lỗi AUTHORIZATION_DENIED.

### UC07 — Quản lý danh mục

- **UC07-01**: WHEN quản lý tạo danh mục mới với tên hợp lệ, THE system SHALL tạo
  danh mục ở trạng thái "đang dùng".
- **UC07-02**: WHEN quản lý đổi tên một danh mục chưa xóa, THE system SHALL lưu
  tên mới và các sản phẩm thuộc danh mục vẫn thuộc danh mục đó với thông tin
  không đổi.
- **UC07-03**: WHEN quản lý ngừng dùng danh mục, THE system SHALL chuyển danh mục
  sang "ngừng dùng"; sản phẩm thuộc danh mục giữ nguyên thông tin và trạng thái,
  và không thêm được sản phẩm mới vào danh mục này.
- **UC07-04**: WHEN quản lý dùng lại một danh mục đã ngừng dùng, THE system SHALL
  chuyển danh mục về "đang dùng".
- **UC07-05**: WHERE quản lý xóa một danh mục không còn sản phẩm chưa xóa, THE
  system SHALL xóa vĩnh viễn danh mục; WHERE danh mục còn sản phẩm, THE system
  SHALL từ chối với lỗi CATEGORY_IN_USE.
- **UC07-06**: WHERE tên danh mục trùng với danh mục chưa xóa, THE system SHALL từ
  chối với lỗi CATEGORY_NAME_EXISTS.
- **UC07-07**: THE system SHALL hiển thị danh sách danh mục theo tên tăng dần kèm
  trạng thái ("đang dùng", "ngừng dùng").
- **UC07-08**: WHERE người dùng không có quyền quản lý danh mục, THE system SHALL
  từ chối với lỗi AUTHORIZATION_DENIED.

### UC08 — Xem lịch sử thay đổi

- **UC08-01**: WHEN quản lý mở lịch sử thay đổi, THE system SHALL hiển thị các
  bản ghi theo thời điểm giảm dần, gồm: thời điểm, mã và tên sản phẩm tại thời
  điểm thay đổi, loại thay đổi ("tạo", "cập nhật", "đổi giá", "đổi trạng thái",
  "xóa"), người thực hiện, trường bị thay đổi với giá trị trước và sau, và lý do
  nếu có.
- **UC08-02**: WHEN quản lý lọc theo sản phẩm, loại thay đổi hoặc khoảng thời
  gian, THE system SHALL chỉ trả về các bản ghi thỏa mọi điều kiện đang chọn.
- **UC08-03**: THE system SHALL hiển thị kết quả theo từng trang, mặc định 20 dòng
  mỗi trang.
- **UC08-04**: THE system SHALL giữ lịch sử của sản phẩm kể cả sau khi sản phẩm bị
  xóa.
- **UC08-05**: THE system SHALL NOT cho phép sửa hoặc xóa bản ghi lịch sử qua bất
  kỳ thao tác nào của feature này.
- **UC08-06**: WHERE người dùng không có vai trò quản lý, THE system SHALL từ chối
  với lỗi AUTHORIZATION_DENIED.

### Business Rules

* **BR-001 — Một đơn vị cho mỗi sản phẩm**: Đơn vị của sản phẩm là `kg` (chính xác
  đến gam) hoặc `piece` (số nguyên), dùng chung cho lưu trữ trong kho và bán hàng.
  Không có quy đổi đơn vị.
* **BR-002 — Mã sản phẩm**: Mã sản phẩm duy nhất trên các sản phẩm chưa xóa (không
  phân biệt hoa thường) và không đổi sau khi tạo.
* **BR-003 — Tên sản phẩm**: Tên sản phẩm duy nhất trên các sản phẩm chưa xóa
  (không phân biệt hoa thường, sau khi bỏ khoảng trắng thừa ở hai đầu).
* **BR-004 — Giá bán**: Giá bán là số nguyên dương tính theo đơn vị của sản phẩm.
  Tại mỗi thời điểm, sản phẩm có đúng một giá bán hiện hành; giá mới áp dụng từ
  thời điểm lưu.
* **BR-005 — Lịch sử thay đổi**: Mọi lần tạo, cập nhật, đổi giá, đổi trạng thái và
  xóa sản phẩm đều có bản ghi lịch sử; bản ghi lịch sử không sửa, không xóa.
* **BR-006 — Ngừng bán**: Sản phẩm ngừng bán vẫn giữ nguyên thông tin và vẫn hiện
  trong danh mục nội bộ; trạng thái "ngừng bán" là dữ liệu để nghiệp vụ bán hàng
  loại sản phẩm khỏi danh sách có thể đặt.
* **BR-007 — Đơn vị cố định khi đã phát sinh lô**: Không đổi đơn vị của sản phẩm đã
  có lô trong kho, kể cả lô đã hủy.
* **BR-008 — Xóa chỉ khi chưa được tham chiếu**: Sản phẩm đã có lô trong kho hoặc
  đã nằm trong đơn hàng không được xóa; muốn gỡ khỏi danh sách bán thì ngừng bán.
* **BR-009 — Danh mục một cấp**: Danh mục không có danh mục con; tên danh mục duy
  nhất trên các danh mục chưa xóa (không phân biệt hoa thường). Danh mục bị xóa
  khi không còn sản phẩm chưa xóa nào.
* **BR-010 — Không ảnh hưởng đơn đã xác nhận**: Đổi giá hoặc ngừng bán sản phẩm
  không làm thay đổi dữ liệu của đơn hàng đã xác nhận.

### Validation Rules

* **VR-001 — `Mã sản phẩm`**
  * Rule: `Bắt buộc, 3–50 ký tự; chỉ gồm chữ cái tiếng Anh, chữ số, gạch nối và
    gạch dưới; không phân biệt hoa thường khi so trùng; không cho phép sửa sau khi
    tạo.`
  * Expected result: `Từ chối với INVALID_INPUT hoặc PRODUCT_CODE_EXISTS.`
* **VR-002 — `Tên sản phẩm`**
  * Rule: `Bắt buộc, 1–200 ký tự sau khi bỏ khoảng trắng thừa ở hai đầu; không
    trùng tên sản phẩm chưa xóa, không phân biệt hoa thường.`
  * Expected result: `Từ chối với INVALID_INPUT hoặc PRODUCT_NAME_EXISTS.`
* **VR-003 — `Danh mục của sản phẩm`**
  * Rule: `Danh mục tồn tại và đang dùng.`
  * Expected result: `Từ chối với CATEGORY_NOT_FOUND.`
* **VR-004 — `Đơn vị`**
  * Rule: `Là kg hoặc piece; chỉ đổi được khi sản phẩm chưa có lô trong kho.`
  * Expected result: `Từ chối với INVALID_INPUT hoặc PRODUCT_IN_USE.`
* **VR-005 — `Giá bán`**
  * Rule: `Số nguyên lớn hơn 0 và không quá 9 chữ số.`
  * Expected result: `Từ chối với INVALID_PRICE.`
* **VR-006 — `Mô tả`**
  * Rule: `Không bắt buộc, tối đa 2.000 ký tự.`
  * Expected result: `Từ chối với INVALID_INPUT.`
* **VR-007 — `Hình ảnh đại diện`**
  * Rule: `Không bắt buộc; định dạng JPG, PNG hoặc WebP; tối đa 5 MB.`
  * Expected result: `Từ chối với INVALID_IMAGE.`
* **VR-008 — `Lý do ngừng bán`**
  * Rule: `Bắt buộc, 1–500 ký tự.`
  * Expected result: `Từ chối với INVALID_INPUT.`
* **VR-009 — `Tên danh mục`**
  * Rule: `Bắt buộc, 1–100 ký tự sau khi bỏ khoảng trắng thừa ở hai đầu; không
    trùng tên danh mục chưa xóa, không phân biệt hoa thường.`
  * Expected result: `Từ chối với INVALID_INPUT hoặc CATEGORY_NAME_EXISTS.`
* **VR-010 — `Danh mục bị xóa`**
  * Rule: `Không còn sản phẩm chưa xóa nào thuộc danh mục.`
  * Expected result: `Từ chối với CATEGORY_IN_USE.`
* **VR-011 — `Sản phẩm bị xóa`**
  * Rule: `Chưa có lô trong kho, kể cả lô đã hủy, và chưa nằm trong đơn hàng nào.`
  * Expected result: `Từ chối với PRODUCT_IN_USE.`

---

## 4. Non-functional Requirements

### Performance

* **NFR-001**: Danh sách sản phẩm (UC01) với tối đa 2.000 sản phẩm có thời gian
  phản hồi P95 không quá 1 giây.
* **NFR-002**: Tạo, cập nhật, xóa sản phẩm, đổi giá, đổi trạng thái và thao tác
  danh mục có thời gian phản hồi P95 không quá 2 giây.
* **NFR-003**: Lịch sử thay đổi (UC08) với tối đa 100.000 bản ghi có thời gian
  phản hồi P95 không quá 2 giây.

### Security

* **NFR-004**: Mọi thao tác và truy vấn của feature này được kiểm tra quyền ở phía
  máy chủ trước khi đọc hoặc thay đổi dữ liệu.
* **NFR-005**: Lịch sử thay đổi ghi danh tính người thực hiện; không ghi mật khẩu,
  token hay dữ liệu cá nhân của khách hàng.
* **NFR-006**: Dữ liệu đầu vào được kiểm tra và giới hạn độ dài trước khi xử lý;
  hình ảnh được kiểm tra định dạng và kích thước trước khi lưu.

### Reliability

* **NFR-007**: Mỗi thao tác ghi lưu sản phẩm và bản ghi lịch sử tương ứng như một
  thao tác duy nhất: hoặc cả hai được lưu, hoặc không có gì được lưu.
* **NFR-008**: Bản ghi lịch sử đã ghi không bị mất hoặc thay đổi bởi lỗi xảy ra
  sau đó.
* **NFR-009**: Thao tác ghi thất bại để lại thông tin sản phẩm như trước khi thao
  tác.

### Availability / Scalability

* **NFR-010**: Feature hỗ trợ tối đa 2.000 sản phẩm, 200 danh mục và 100.000 bản
  ghi lịch sử mà vẫn đạt NFR-001 đến NFR-003.
* **NFR-011**: N/A — tính sẵn sàng do hạ tầng chung của hệ thống quyết định;
  feature này không có yêu cầu riêng.

### Other Constraints

* **NFR-012**: Giá hiển thị bằng Việt Nam Đồng, không có số thập phân, có dấu
  phân cách hàng nghìn và kèm đơn vị của sản phẩm (ví dụ 350.000 đ/kg).
* **NFR-013**: Ngày và thời điểm hiển thị theo giờ địa phương tại Việt Nam
  (UTC+7).
* **NFR-014**: Thông báo lỗi hiển thị bằng tiếng Việt, nêu rõ thao tác hoặc trường
  bị từ chối; không hiển thị chi tiết kỹ thuật nội bộ.

---

## 5. Data Model

`product` (sản phẩm):
`id, code, name, category_id, unit (kg, piece), price (số nguyên dương),
description (tối đa 2.000 ký tự), image_url, status (đang bán, ngừng bán),
created_by, created_at, updated_by, updated_at`.
Persistent. Ràng buộc: `code` duy nhất trên các sản phẩm chưa xóa; `name` duy nhất
không phân biệt hoa thường trên các sản phẩm chưa xóa. Sản phẩm bị xóa khi thỏa
BR-008; lịch sử của sản phẩm vẫn được giữ.

`category` (danh mục sản phẩm):
`id, name, status (đang dùng, ngừng dùng), created_at`.
Persistent. Ràng buộc: `name` duy nhất không phân biệt hoa thường trên các danh
mục chưa xóa. Không có danh mục con.

`product_change_log` (bản ghi lịch sử thay đổi sản phẩm):
`id, product_id, product_code, product_name (giá trị tại thời điểm thay đổi),
change_type (tạo, cập nhật, đổi giá, đổi trạng thái, xóa), changes (danh sách
từng cặp trường, giá trị trước, giá trị sau), reason, actor_id, created_at`.
Persistent. Chỉ thêm, không sửa, không xóa; được giữ kể cả sau khi sản phẩm bị
xóa.

## 6. Error Handling

### ERR-001 — AUTHORIZATION_DENIED

* Condition: `Người dùng chưa đăng nhập hoặc không có vai trò phù hợp với thao tác.`
* System response: `Từ chối, không đọc hay thay đổi dữ liệu; trả mã lỗi
  AUTHORIZATION_DENIED kèm thông báo "Bạn không có quyền thực hiện thao tác này".`
* Retry / recovery: `Không tự thử lại; đăng nhập bằng tài khoản có quyền phù hợp.`

### ERR-002 — PRODUCT_CODE_EXISTS

* Condition: `Mã sản phẩm trùng với mã của sản phẩm chưa xóa, không phân biệt hoa
  thường.`
* System response: `Từ chối, không tạo sản phẩm; trả PRODUCT_CODE_EXISTS kèm mã bị
  trùng.`
* Retry / recovery: `Người dùng đổi mã sản phẩm rồi gửi lại.`

### ERR-003 — PRODUCT_NAME_EXISTS

* Condition: `Tên sản phẩm trùng với tên của sản phẩm chưa xóa khác, không phân
  biệt hoa thường.`
* System response: `Từ chối, không lưu; trả PRODUCT_NAME_EXISTS kèm tên bị trùng.`
* Retry / recovery: `Người dùng đổi tên sản phẩm rồi gửi lại.`

### ERR-004 — PRODUCT_NOT_FOUND

* Condition: `Mã sản phẩm không tồn tại hoặc sản phẩm đã bị xóa.`
* System response: `Từ chối; trả PRODUCT_NOT_FOUND.`
* Retry / recovery: `Người dùng chọn sản phẩm còn trong danh mục.`

### ERR-005 — CATEGORY_NOT_FOUND

* Condition: `Danh mục không tồn tại, đã bị xóa hoặc đã ngừng dùng.`
* System response: `Từ chối, không lưu; trả CATEGORY_NOT_FOUND kèm danh mục bị
  lỗi.`
* Retry / recovery: `Người dùng chọn danh mục đang dùng, hoặc dùng lại danh mục
  trước.`

### ERR-006 — CATEGORY_NAME_EXISTS

* Condition: `Tên danh mục trùng với tên của danh mục chưa xóa, không phân biệt hoa
  thường.`
* System response: `Từ chối, không lưu; trả CATEGORY_NAME_EXISTS kèm tên bị
  trùng.`
* Retry / recovery: `Người dùng đổi tên danh mục rồi gửi lại.`

### ERR-007 — CATEGORY_IN_USE

* Condition: `Danh mục bị xóa khi còn sản phẩm chưa xóa thuộc danh mục.`
* System response: `Từ chối; trả CATEGORY_IN_USE kèm số sản phẩm còn lại.`
* Retry / recovery: `Chuyển sản phẩm sang danh mục khác hoặc ngừng dùng danh
  mục.`

### ERR-008 — PRODUCT_IN_USE

* Condition: `Đổi đơn vị của sản phẩm đã có lô trong kho, hoặc xóa sản phẩm đã có
  lô trong kho hoặc đã nằm trong đơn hàng.`
* System response: `Từ chối, không thay đổi dữ liệu; trả PRODUCT_IN_USE kèm lý do
  sản phẩm đang được dùng.`
* Retry / recovery: `Giữ nguyên đơn vị; muốn gỡ khỏi danh sách bán thì ngừng
  bán.`

### ERR-009 — PRODUCT_NOT_AVAILABLE

* Condition: `Sản phẩm không ở trạng thái phù hợp với thao tác: ngừng bán sản phẩm
  đã ngừng bán, bán lại sản phẩm đang bán.`
* System response: `Từ chối; trả PRODUCT_NOT_AVAILABLE kèm trạng thái hiện tại
  của sản phẩm.`
* Retry / recovery: `Người dùng chọn thao tác phù hợp với trạng thái.`

### ERR-010 — INVALID_PRICE

* Condition: `Giá bán không phải số nguyên, nhỏ hơn hoặc bằng 0, hoặc quá 9 chữ
  số.`
* System response: `Từ chối toàn bộ thao tác; trả INVALID_PRICE kèm trường bị
  lỗi.`
* Retry / recovery: `Người dùng sửa giá rồi gửi lại.`

### ERR-011 — INVALID_IMAGE

* Condition: `Hình ảnh đại diện không đúng định dạng JPG, PNG, WebP hoặc lớn hơn 5
  MB.`
* System response: `Từ chối toàn bộ thao tác; trả INVALID_IMAGE kèm lý do.`
* Retry / recovery: `Người dùng chọn hình khác hoặc bỏ hình rồi gửi lại.`

### ERR-012 — INVALID_INPUT

* Condition: `Thiếu hoặc vượt độ dài các trường bắt buộc: mã, tên, mô tả sản phẩm,
  tên danh mục, lý do ngừng bán; sai định dạng mã sản phẩm; sửa mã sản phẩm; đơn
  vị không phải kg hoặc piece.`
* System response: `Từ chối toàn bộ thao tác; trả INVALID_INPUT kèm trường bị
  lỗi.`
* Retry / recovery: `Người dùng bổ sung hoặc sửa trường bị lỗi rồi gửi lại.`

### Error Requirements

* `WHERE xảy ra bất kỳ lỗi ERR-001 đến ERR-012, THE system SHALL không thay đổi dữ liệu sản phẩm, danh mục hay lịch sử thay đổi.`

* `WHERE một thao tác bị từ chối vì nhiều trường không hợp lệ, THE system SHALL báo tất cả các trường bị lỗi trong cùng một phản hồi.`

* `WHERE hệ thống gặp lỗi không dự kiến trong lúc xử lý thao tác ghi, THE system SHALL hủy bỏ toàn bộ thay đổi của thao tác đó và báo lỗi chung, không để lại dữ liệu một nửa.`

---

## 7. Acceptance Criteria

### AC-001 — Tạo sản phẩm

**Given** quản lý đã đăng nhập và danh mục "Thịt bò" đang dùng

**When** quản lý tạo sản phẩm với mã `BO-NAM`, tên "Thịt bò nạm", danh mục "Thịt
bò", đơn vị `kg`, giá 350000

**Then** sản phẩm ở trạng thái "đang bán" với đúng thông tin đã gửi; lịch sử thay
đổi có đúng một bản ghi loại "tạo" mang tên quản lý và thời điểm

### AC-002 — Trùng mã sản phẩm bị từ chối

**Given** đã có sản phẩm chưa xóa với mã `BO-NAM`

**When** quản lý tạo sản phẩm mới với mã `bo-nam`

**Then** nhận PRODUCT_CODE_EXISTS; số sản phẩm không đổi và không có bản ghi lịch
sử mới

### AC-003 — Trùng tên sản phẩm bị từ chối

**Given** đã có sản phẩm chưa xóa tên "Thịt bò nạm"

**When** quản lý tạo sản phẩm khác mã với tên "thịt bò nạm"

**Then** nhận PRODUCT_NAME_EXISTS; sản phẩm không được tạo

### AC-004 — Giá không hợp lệ bị từ chối

**When** quản lý tạo sản phẩm với giá 0, với giá âm, hoặc với giá có số thập phân

**Then** nhận INVALID_PRICE chỉ rõ trường giá; sản phẩm không được tạo

### AC-005 — Danh mục không dùng được không nhận sản phẩm

**Given** danh mục "Đồ ngọt" đã ngừng dùng

**When** quản lý tạo sản phẩm thuộc "Đồ ngọt", hoặc thuộc một mã danh mục không tồn
tại

**Then** nhận CATEGORY_NOT_FOUND; sản phẩm không được tạo

### AC-006 — Cập nhật thông tin có ghi lịch sử

**Given** sản phẩm P có tên "Thịt bò nạm" và mô tả "Thịt tươi"

**When** quản lý đổi mô tả của P thành "Thịt bò nạm tươi mỗi sáng", các trường khác
giữ nguyên

**Then** P có mô tả mới; lịch sử có đúng một bản ghi loại "cập nhật" ghi trường mô
tả với giá trị trước "Thịt tươi" và giá trị sau "Thịt bò nạm tươi mỗi sáng", kèm
người thực hiện và thời điểm

**And when** quản lý lưu lại P mà không đổi trường nào

**Then** thông tin P không đổi và lịch sử không có bản ghi mới

### AC-007 — Không đổi được mã sản phẩm

**Given** sản phẩm P có mã `BO-NAM`

**When** quản lý cập nhật P với mã `BO-NAM-2`

**Then** nhận INVALID_INPUT chỉ rõ mã sản phẩm; mã của P vẫn là `BO-NAM`

### AC-008 — Chỉ đổi được đơn vị khi sản phẩm chưa có lô

**Given** sản phẩm P dùng đơn vị `kg` và đã có một lô trong kho

**When** quản lý đổi đơn vị của P sang `piece`

**Then** nhận PRODUCT_IN_USE; đơn vị của P vẫn là `kg`

**And when** sản phẩm Q chưa có lô trong kho và quản lý đổi đơn vị của Q sang
`piece`

**Then** Q dùng đơn vị `piece`; lịch sử có một bản ghi loại "cập nhật" ghi trường
đơn vị với giá trị trước `kg` và giá trị sau `piece`

### AC-009 — Đổi giá áp dụng ngay và có lịch sử

**Given** sản phẩm P có giá 350000

**When** quản lý đổi giá của P thành 360000

**Then** P hiển thị giá 360000; lịch sử có đúng một bản ghi loại "đổi giá" ghi giá
trước 350000, giá sau 360000, người thực hiện và thời điểm

### AC-010 — Giá không đổi thì không ghi lịch sử

**Given** sản phẩm P có giá 350000

**When** quản lý đổi giá của P thành 350000

**Then** hệ thống thông báo giá không thay đổi; lịch sử không có bản ghi mới

### AC-011 — Ngừng bán

**Given** sản phẩm P đang bán

**When** quản lý ngừng bán P với lý do "Tạm dừng mùa cao điểm"

**Then** P ở trạng thái "ngừng bán" và vẫn xuất hiện trong danh sách sản phẩm; lịch
sử có một bản ghi loại "đổi trạng thái" kèm lý do

### AC-012 — Bán lại

**Given** sản phẩm P đang ngừng bán

**When** quản lý bán lại P

**Then** P ở trạng thái "đang bán"; lịch sử có thêm một bản ghi loại "đổi trạng
thái"

**And when** quản lý tiếp tục bán lại P

**Then** nhận PRODUCT_NOT_AVAILABLE; trạng thái P không đổi

### AC-013 — Không xóa được sản phẩm đã có lô

**Given** sản phẩm P đã có lô trong kho, kể cả lô đã hủy

**When** quản lý xóa P

**Then** nhận PRODUCT_IN_USE; P vẫn còn trong danh mục

### AC-014 — Xóa sản phẩm chưa từng được tham chiếu

**Given** sản phẩm P chưa có lô trong kho và chưa nằm trong đơn hàng nào

**When** quản lý xóa P

**Then** P không còn trong danh sách sản phẩm; lịch sử vẫn giữ các bản ghi trước
đó của P và có thêm một bản ghi loại "xóa"

### AC-015 — Nhân viên cửa hàng chỉ được xem

**Given** người dùng đăng nhập với vai trò nhân viên cửa hàng

**When** người dùng mở danh sách sản phẩm và chi tiết một sản phẩm

**Then** thấy đầy đủ danh sách và chi tiết sản phẩm

**And when** người dùng gửi tạo, cập nhật, xóa sản phẩm, đổi giá, ngừng bán hoặc mở
lịch sử thay đổi

**Then** nhận AUTHORIZATION_DENIED; dữ liệu sản phẩm và lịch sử không thay đổi

### AC-016 — Nhân viên kho tra cứu được nhưng không sửa được

**Given** người dùng đăng nhập với vai trò nhân viên kho

**When** người dùng tìm sản phẩm theo mã `BO-NAM`

**Then** thấy sản phẩm với tên "Thịt bò nạm" và đơn vị `kg`

**And when** người dùng đổi giá của sản phẩm đó

**Then** nhận AUTHORIZATION_DENIED; giá không thay đổi

### AC-017 — Khách hàng và người chưa đăng nhập không truy cập được

**Given** người dùng chưa đăng nhập hoặc đăng nhập với vai trò khách hàng

**When** người dùng truy vấn danh sách sản phẩm hoặc gửi tạo sản phẩm

**Then** nhận AUTHORIZATION_DENIED và không nhận được dữ liệu sản phẩm

### AC-018 — Tạo danh mục và trùng tên

**When** quản lý tạo danh mục "Thịt heo"

**Then** danh mục ở trạng thái "đang dùng"

**And when** quản lý tạo danh mục "thịt heo"

**Then** nhận CATEGORY_NAME_EXISTS; số danh mục không đổi

### AC-019 — Xóa danh mục

**Given** danh mục "Thịt dê" còn một sản phẩm chưa xóa và danh mục "Đồ ngọt" không
còn sản phẩm chưa xóa

**When** quản lý xóa "Thịt dê"

**Then** nhận CATEGORY_IN_USE kèm số sản phẩm là 1; "Thịt dê" vẫn còn

**And when** quản lý xóa "Đồ ngọt"

**Then** "Đồ ngọt" không còn trong danh sách danh mục

### AC-020 — Đổi tên danh mục không ảnh hưởng sản phẩm

**Given** sản phẩm P thuộc danh mục "Thịt bò" với giá 350000

**When** quản lý đổi tên danh mục thành "Thịt bò Việt Nam"

**Then** P thuộc danh mục "Thịt bò Việt Nam"; giá và các thông tin khác của P
không đổi

### AC-021 — Lọc và tìm kiếm sản phẩm

**Given** có ba sản phẩm chưa xóa: `BO-NAM` "Thịt bò nạm" (Thịt bò, đang bán),
`BO-BAP` "Bò bắp" (Thịt bò, ngừng bán), `HE-SUON` "Sườn heo" (Thịt heo, đang bán)

**When** nhân viên cửa hàng lọc theo danh mục "Thịt bò"

**Then** thấy `BO-BAP` ("Bò bắp") rồi đến `BO-NAM` ("Thịt bò nạm"), theo tên tăng
dần

**And when** nhân viên cửa hàng lọc thêm trạng thái "đang bán"

**Then** chỉ thấy `BO-NAM`

**And when** nhân viên cửa hàng tìm với từ khóa `he-`

**Then** chỉ thấy `HE-SUON`

### AC-022 — Lịch sử thay đổi và lọc

**Given** sản phẩm P đã trải qua: tạo, cập nhật mô tả, đổi giá, ngừng bán

**When** quản lý mở lịch sử thay đổi và lọc theo P với loại "đổi giá"

**Then** chỉ thấy bản ghi "đổi giá" với giá trước, giá sau, người thực hiện và thời
điểm

**And when** quản lý mở lịch sử thay đổi lọc theo P

**Then** thấy đúng bốn bản ghi theo thời điểm giảm dần

### AC-023 — Hình ảnh không hợp lệ bị từ chối

**When** quản lý tạo sản phẩm với hình ảnh đại diện định dạng GIF, hoặc định dạng
PNG cỡ 8 MB

**Then** nhận INVALID_IMAGE; sản phẩm không được tạo

---

## 8. Out of Scope

### Not Included (Liệt kê các tính năng không thuộc phạm vi)

* Số lượng sản phẩm dùng cho bán hàng của cửa hàng; feature này không đọc và không
  cập nhật số lượng đó.
* Bán hàng: đặt hàng, tính tiền, thanh toán và vòng đời trạng thái đơn hàng.
* Khuyến mãi, giá theo lịch, chương trình giảm giá.
* Biến thể sản phẩm và tùy chọn sơ chế khi đặt hàng.
* Quy đổi đơn vị (kg sang piece, hộp sang kg).
* Tồn kho theo lô, nhập kho, xuất kho (thuộc 001-warehouse-management).
* Hiển thị cửa hàng online cho khách hàng.
* Nhiều hình ảnh cho một sản phẩm, video.
* Nhập, xuất danh mục sản phẩm từ file.
* Đa ngôn ngữ, tối ưu tìm kiếm.
* Lịch sử thay đổi danh mục; sửa hoặc xóa lịch sử thay đổi sản phẩm.

### Explicit Boundaries (Chỉ thị bắt buộc cho AI dưới dạng SHALL NOT)

* The AI SHALL NOT `thêm trường số lượng, trừ số lượng khi bán hay liên kết với cơ
  chế quản lý số lượng sản phẩm của cửa hàng`.
* The AI SHALL NOT `thêm giá khuyến mãi, đặt lịch áp dụng giá hoặc cách tính giá
  khác với BR-004`.
* The AI SHALL NOT `sửa dữ liệu đơn hàng đã xác nhận khi đổi giá hoặc ngừng bán sản
  phẩm`.
* The AI SHALL NOT `cho phép đổi đơn vị của sản phẩm đã có lô trong kho, hoặc xóa
  sản phẩm đã được tham chiếu`.
* The AI SHALL NOT `thêm trường, bảng hay màn hình cho kho, bán hàng, nhà cung cấp
  hay tài khoản`.
* The AI SHALL NOT `bỏ qua kiểm tra quyền ở máy chủ cho bất kỳ thao tác nào của
  feature này`.
* The AI SHALL NOT `sửa hoặc xóa bản ghi lịch sử thay đổi`.

---
