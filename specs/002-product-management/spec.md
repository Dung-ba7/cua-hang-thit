# Detail Spec: Product Management

**Feature Branch**: `002-product-management`

**Version**: `0.3.0`

**Owner**: `Dung-ba7`

**Status**: `Approved`

**Created**: `2026-12-23`

**Last Updated**: `2026-12-25`

**Input**: User description: "viết tiếp spec cho ProductManagement, dùng để quản lý sản phẩm của cửa hàng bán lẻ thịt nhé"

---

## 1. Context & Goal

### Problem

Cửa hàng thịt bán lẻ kinh doanh đa dạng mặt hàng: sản phẩm thịt bán theo cân
(`kg`, hiển thị theo `g` khi dưới 1 kg và theo `kg` từ 1 kg trở lên), hàng sơ
chế sẵn và set/combo đóng theo `khay`. Khi thông tin sản phẩm ghi sổ tay thủ
công, cửa hàng có thể gặp nhiều rủi ro khi vận hành như: cùng một sản phẩm bị
đặt nhiều tên hoặc mã SKU trùng lặp, đơn vị và kiểu bảo quản (`mát`, `cấp
đông`, `tươi`) không nhất quán, giá bán bị sửa nhưng không truy được người sửa
và giá cũ.

Ngoài ra, nhân viên không có một màn hình tập trung để nắm đồng thời giá bán,
giá vốn và lượng tồn thực tế theo tình trạng lô (phân biệt hàng mới nhập với
hàng giá tốt sắp hết hạn), cũng như không tách bạch được sản phẩm "hết hàng" với
sản phẩm chủ động "tạm ngừng". Các thông tin minh bạch chất lượng như nguồn gốc,
hướng dẫn bảo quản, giấy tờ kiểm soát thú y và chứng nhận an toàn thực phẩm cũng
chưa được lưu gắn liền với từng sản phẩm để tra cứu và cung cấp cho nghiệp vụ
bán hàng.

### Goal

Cung cấp một danh mục sản phẩm duy nhất cho cửa hàng, trong đó mỗi sản phẩm
được chuẩn hóa đầy đủ từ mã SKU, tên, danh mục, loại sản phẩm, đơn vị gốc (`kg`
hoặc `khay`; hiển thị theo `g` khi dưới 1 kg và theo `kg` từ 1 kg trở lên, giá
bán của sản phẩm theo cân tính theo `100g`), kiểu bảo quản, giá bán, mô tả,
nguồn gốc, hướng dẫn bảo quản đến hình ảnh và bộ hồ sơ kiểm định (giấy kiểm
dịch thú y, giấy chứng nhận an toàn thực phẩm).

Người dùng theo phân quyền (trong đó chỉ quản lý được đặt giá và bật/tắt trạng
thái bán) có thể tìm kiếm, lọc đa tiêu chí, thêm mới, chỉnh sửa chi tiết nhanh
chóng; đồng thời theo dõi được giá vốn, tồn kho phân tách hàng giá tốt sắp hết
hạn với hàng mới nhập và trạng thái thực tế (`đang bán`, `hết hàng`, `tạm ngừng`). Mọi thay đổi thông tin, giá và trạng thái
đều được ghi lịch sử truy vết đầy đủ, và các nghiệp vụ kho, bán hàng dùng chung
một nguồn dữ liệu sản phẩm thống nhất.

### Overview — Luồng từ tạo danh mục đến nhận hàng

Sơ đồ mô tả luồng điển hình khi nhân viên thêm sản phẩm mới vào danh mục để
bán. Các bước nhập kho và xử lý đơn hàng được đưa vào để thấy điểm bàn giao,
không mở rộng phạm vi của `002-product-management`.

```mermaid
flowchart TD
    subgraph staff["Staff"]
        A["Tạo danh mục nếu chưa có"]
        B["Tạo hồ sơ sản phẩm với tên, mô tả và giấy tờ"]
        C["Ghi số lượng vào phiếu nhập theo lô · 001"]
        I["Chuẩn bị và bàn giao hàng · 004"]
    end
    subgraph manager["Quản lý"]
        D["Duyệt phiếu nhập · 001"]
        E["Đặt giá bán và mở bán · 002"]
    end
    subgraph customer["Khách hàng · 004"]
        F["Xem danh mục sản phẩm"]
        G["Chọn sản phẩm, số lượng và đặt mua"]
        H["Nhận hàng"]
    end

    A --> B --> C --> D --> E --> F --> G --> I --> H
```

* **Danh mục** (ví dụ: `Thịt bò`) khác với **hồ sơ sản phẩm** (ví dụ: `Thịt bò nạm`,
  có mã SKU riêng). `Staff` được tạo danh mục và tạo, cập nhật hồ sơ sản phẩm.
* Số lượng được nhập theo lô trong `001-warehouse-management`; màn hình sản
  phẩm chỉ đọc tồn khả dụng. Nếu áp dụng “Giá tốt” cho hàng cận hạn, quản lý
  thiết lập mức giá trong `004-order-management`; nhãn “Giá tốt” không phải
  trạng thái mở bán của sản phẩm.

### User Intent

> Là `quản lý`, tôi muốn `quản lý danh mục, khởi tạo và kiểm soát giá bán,
> bật/tắt mở bán hoặc tạm ngừng bán, xóa sản phẩm chưa phát sinh giao dịch và
> theo dõi lịch sử thay đổi`, để `danh mục sản phẩm luôn chính xác và truy vết
> được mọi thay đổi`.
>
> Là `Staff`, tôi muốn `tạo danh mục, thêm và cập nhật hồ sơ sản phẩm kèm giấy
> tờ kiểm định; tìm kiếm, lọc và tra cứu mã SKU, đơn vị, kiểu bảo quản, giá bán,
> giá vốn, tồn kho và trạng thái`, để `duy trì danh mục chính xác và dùng đúng
> thông tin sản phẩm khi nhập kho hoặc bán hàng`.

### Context

Danh mục sản phẩm của cửa hàng thịt freshmeat. Sản phẩm là hàng bán lẻ mà cửa
hàng đưa ra bán, thuộc một trong ba loại: **thịt cắt** (ví dụ "Thịt bò nạm",
"Ba chỉ heo"), **hàng sơ chế sẵn** (ví dụ "Thịt ba chỉ ướp sốt BBQ 500g") và
**set/combo** (ví dụ "Set lẩu bò"). Mỗi sản phẩm dùng đúng một đơn vị gốc:
theo cân (`kg`, hiển thị theo `g` khi dưới 1 kg và theo `kg` từ 1 kg trở lên)
hoặc theo đơn vị đếm (`khay`), và có một kiểu bảo quản (`mát`, `cấp đông` hoặc
`tươi`).

Danh mục sản phẩm là nguồn dữ liệu chung của hệ thống:

* Nghiệp vụ kho (`001-warehouse-management`) tham chiếu sản phẩm theo mã SKU và
  quản lý lô theo đúng đơn vị của sản phẩm; ngược lại, danh mục sản phẩm đọc tổng
  hợp từ kho để hiển thị **giá vốn** và **tồn kho** (phân tách hàng giá tốt sắp
  hết hạn và hàng mới nhập).
* Nghiệp vụ bán hàng (`004-order-management`) đọc tên, danh mục, loại sản phẩm,
  đơn vị, giá bán, mô tả, nguồn gốc, hướng dẫn bảo quản, hình ảnh, hồ sơ kiểm
  định và trạng thái sản phẩm để hiển thị và tính tiền.

Feature này gồm: xem, tìm kiếm và lọc đa tiêu chí danh sách sản phẩm; thêm sản
phẩm theo loại kèm ảnh và tệp kiểm định (nguồn gốc & kiểm soát thú y, an toàn thực
phẩm); xem và chỉnh sửa chi tiết sản phẩm; đổi giá bán; mở bán và tạm ngừng bán;
xóa sản phẩm; quản lý danh mục; xem lịch sử thay đổi.

### Existing System Context

* Related module/service: `001-warehouse-management v2.12.0 (tham chiếu sản phẩm
  theo mã SKU; quản lý lô theo đơn vị sản phẩm; cung cấp dữ liệu tổng hợp tồn
  kho phân tách hàng sắp hết hạn với hàng mới nhập và giá mua của lô nhập gần
  nhất đã duyệt); 003-authentication v1.1.0 (cung cấp danh tính và vai trò người
  thao tác); 004-order-management v0.4.0 (đọc thông tin sản phẩm, giá bán, hồ
  sơ kiểm định, tình trạng sắp hết hạn và trạng thái để hiển thị, gắn nhãn "Giá
  tốt" và tính tiền; quản lý giá tốt cho sản phẩm cận date HSD).`
* Existing functionality: `Không có. Trong repo mới có các bản đặc tả 001, 002,
  003 và 004; chưa có mã nguồn cho sản phẩm, kho, bán hàng hay tài khoản.`
* Existing constraints: `Constitution v1.7.1 (.specify/memory/constitution.md):
  mỗi mặt hàng có đơn vị bán rõ ràng; sửa giá phải kiểm tra quyền ở máy chủ và
  có nhật ký đối chiếu; thay đổi danh mục không được làm thay đổi đơn hàng đã
  xác nhận; xác thực phiên ở phía máy chủ.`
* Dependencies: `003-authentication (xác thực phiên và vai trò) và
  001-warehouse-management (cung cấp dữ liệu tồn kho theo lô và giá nhập) cần
  có trước hoặc cùng lúc khi triển khai các chỉ số tồn kho và giá vốn.`
* `003-authentication` cần đồng bộ để cấp một vai trò `Staff` từ phiên máy chủ.
  Sơ đồ tổng quan dùng cùng tên vai trò cho các điểm bàn giao với `001` và `004`;
  quyền trên phiếu nhập và đơn hàng vẫn do các feature tương ứng đặc tả.
* Assumptions (giả định mặc định, sẽ được xác nhận lại):
  * Feature này không lưu và không sửa tồn kho; chỉ đọc tổng hợp (read-only)
    từ 001-warehouse-management để hiển thị tồn khả dụng (tách nhóm hàng giá tốt
    sắp hết hạn trong 3 ngày tới kể cả hôm nay và hàng mới nhập) và suy ra trạng
    thái hiển thị "hết hàng". Nhãn "Giá tốt" và mức giá tốt hiển thị cho khách
    trên website dựa trên tình trạng hàng sắp hết hạn thuộc nghiệp vụ bán hàng
    (004-order-management); khi sản phẩm còn tồn kho và đang có giá tốt hiệu lực
    ở 004, không cho quản lý đổi giá bán thường xuống thấp hơn hoặc bằng giá tốt
    đó.
  * Giá vốn hiển thị trên danh sách sản phẩm đọc từ 001-warehouse-management theo
    giá mua của lô nhập kho đã duyệt gần nhất; quản lý và `Staff` đều xem được.
  * Mỗi sản phẩm có đúng một đơn vị gốc dùng chung cho kho và bán hàng: `kg`
    (chính xác đến gam) hoặc `khay` (số nguyên). Khi hiển thị khối lượng sản
    phẩm theo `kg`, phần dưới 1 kg được hiển thị theo `g` (ví dụ `100g`,
    `200g`) và từ 1 kg trở lên được hiển thị theo `kg` (ví dụ `1 kg`, `1,5
    kg`). Không có quy đổi đơn vị giữa `kg` và `khay`.
  * Mỗi sản phẩm thuộc đúng một loại (`thịt cắt`, `hàng sơ chế sẵn` hoặc
    `set/combo`); không quản lý biến thể con trong cùng một mã SKU. Mọi sản
    phẩm loại `hàng sơ chế sẵn` và `set/combo` đều được đóng gói sẵn theo đơn
    vị `khay`, có mã SKU và lô kho riêng trong `001-warehouse-management` (khối
    lượng quy cách của hàng sơ chế sẵn như `500g` thể hiện trong tên hoặc mô tả
    sản phẩm, giá bán tính theo `khay`).
  * Giá bán là số nguyên dương khi đã được thiết lập, tính theo mỗi `100g` đối
    với sản phẩm theo cân (`kg`) hoặc theo mỗi `khay` đối với sản phẩm đơn vị
    `khay` (tương ứng `1 kg = 10 × 100g` khi đối chiếu với tồn kho).
  * `Staff` được xem và tạo danh mục; xem danh sách (gồm giá vốn và tồn kho),
    lọc, tìm kiếm, tạo sản phẩm mới (ở trạng thái tạm ngừng, chưa có giá bán)
    và cập nhật thông tin chi tiết sản phẩm.
    Chỉ quản lý được khởi tạo/đổi giá bán, mở bán/tạm ngừng, xóa sản phẩm, đổi
    tên/ngừng dùng/dùng lại/xóa danh mục và xem lịch sử thay đổi.
  * Danh mục sản phẩm chỉ có một cấp, không có danh mục con; hệ thống khởi tạo
    sẵn 7 danh mục mặc định (Thịt heo, Thịt bò, Thịt gà, Nội tạng, Sơ chế sẵn,
    Set lẩu và combo, Sản phẩm khác).
  * Sản phẩm bắt buộc có một hình ảnh đại diện và đủ 2 tệp kiểm định (1 tệp
    giấy kiểm dịch thú y và 1 tệp giấy chứng nhận an toàn thực phẩm, định dạng
    `JPG`, `PNG` hoặc `PDF`, tối đa 10 MB/tệp).
  * Các thông số hiệu năng và quy mô ở mục 4 là mục tiêu đề xuất cho quy mô một
    cửa hàng.

---

## 2. Actors

### Actor: `Quản lý`

* Description: `Người chịu trách nhiệm về giá bán, trạng thái mở bán, danh mục sản phẩm, xóa sản phẩm chưa phát sinh giao dịch và theo dõi lịch sử thay đổi.`
* Allowed actions: `Thực hiện mọi thao tác của Staff trong feature này; khởi tạo và đổi giá bán sản phẩm; mở bán và tạm ngừng bán sản phẩm; xóa sản phẩm chưa được
  tham chiếu; quản lý danh mục; xem lịch sử thay đổi.`

### Actor: `Staff`

* Description: `Vai trò nhân viên dùng chung cho công việc tại kho và cửa hàng;
  không tách quyền theo nơi làm việc trong feature này.`
* Allowed actions: `Xem danh sách và chi tiết sản phẩm (gồm giá bán, giá vốn,
  tồn kho, kiểu bảo quản, hồ sơ kiểm định và trạng thái), xem và tạo danh mục; lọc và
  tìm kiếm sản phẩm; thêm sản phẩm mới (ở trạng thái tạm ngừng, chưa có giá bán
  để Quản lý đặt giá và mở bán); cập nhật thông tin chi tiết sản phẩm và tài
  liệu kiểm định.`


### Actor: `Khách hàng`

* Description: `Người mua hàng của cửa hàng; xem sản phẩm qua nghiệp vụ bán hàng
  (004-order-management), không truy cập trực tiếp feature này.`
* Allowed actions: `Không có thao tác nào trong feature này.`

### Authorization Rules

* `Quản lý` SHALL be allowed to `thực hiện mọi thao tác của feature này`.
* `Staff` SHALL be allowed to `xem danh sách (gồm giá bán, giá vốn,
  tồn kho, kiểu bảo quản và trạng thái), chi tiết sản phẩm (gồm hồ sơ kiểm
  định); lọc, tìm kiếm; xem và tạo danh mục; tạo sản phẩm mới (không gồm đặt
  giá bán, trạng thái mặc định tạm ngừng); cập nhật thông tin chi tiết sản phẩm
  (không gồm giá bán và trạng thái)`.
* `Staff` SHALL NOT be allowed to `khởi tạo hoặc
  đổi giá bán, mở bán hoặc tạm ngừng bán, xóa sản phẩm, đổi tên/ngừng dùng/dùng
  lại/xóa danh mục hay xem lịch sử thay đổi`.

* `Khách hàng và người chưa đăng nhập` SHALL NOT be allowed to `truy cập bất kỳ
  dữ liệu hoặc thao tác nào của feature này`.
* `Đã đăng nhập với vai trò phù hợp` SHALL be satisfied before `mọi thao tác của
  feature này`; quyền được kiểm tra ở phía máy chủ.

---

## 3. Functional Requirements (EARS)

### UC01 — Xem, tìm kiếm và lọc sản phẩm

* **UC01-01**: THE system SHALL hiển thị danh sách sản phẩm gồm: hình ảnh đại
  diện, mã SKU, tên sản phẩm, tên danh mục, loại sản phẩm ("thịt cắt", "hàng sơ
  chế sẵn", "set/combo"), đơn vị gốc ("kg" hoặc "khay"), giá bán (hiển thị theo
  đơn vị `đ/100g` với sản phẩm theo cân hoặc `đ/khay` với sản phẩm theo khay,
  hoặc "Chưa có giá" nếu sản phẩm mới tạo chưa được thiết lập giá), giá vốn (giá
  mua của lô nhập kho đã duyệt gần nhất từ kho quy đổi cùng đơn vị hiển thị,
  hoặc "Chưa có" nếu chưa từng nhập kho), tồn kho khả dụng (tách thành hai
  nhóm: hàng giá tốt sắp hết hạn có hạn sử dụng trong 3 ngày tới kể cả hôm nay
  và hàng mới nhập có hạn sử dụng trên 3 ngày; với sản phẩm theo cân hiển thị
  theo `g` nếu dưới 1 kg và theo `kg` nếu từ 1 kg trở lên), kiểu bảo quản
  ("mát", "cấp đông", "tươi") và trạng thái hiển thị ("đang bán", "hết hàng",
  "tạm ngừng").
* **UC01-02**: THE system SHALL sắp xếp mặc định danh sách sản phẩm bằng cách
  ưu tiên hiển thị các sản phẩm có nhãn giá tốt (tồn kho hàng giá tốt sắp hết
  hạn lớn hơn 0) lên đầu, rồi mới đến các sản phẩm còn lại; trong cùng nhóm thì
  sắp xếp theo tên sản phẩm tăng dần.
* **UC01-03**: WHEN người dùng lọc theo danh mục ("Tất cả" hoặc một danh mục
  cụ thể), trạng thái ("mọi trạng thái", "đang bán", "hết hàng", "tạm
  ngừng"), loại sản phẩm ("mọi sản phẩm", "thịt cắt", "hàng sơ chế
  sẵn", "set/combo"), kiểu bảo quản ("mọi kiểu bảo quản", "mát", "cấp đông",
  "tươi") hoặc tìm kiếm theo tên sản phẩm hay mã SKU (không phân biệt hoa
  thường), THE system SHALL chỉ trả về các sản phẩm thỏa đồng thời mọi điều
  kiện đang chọn.
* **UC01-04**: THE system SHALL hiển thị mọi sản phẩm đang tồn tại, kể cả sản phẩm
  "tạm ngừng" và "hết hàng".
* **UC01-05**: THE system SHALL xác định trạng thái hiển thị là "tạm ngừng" khi
  trạng thái kinh doanh là tạm ngừng; là "hết hàng" khi đang mở bán nhưng tổng
  tồn kho khả dụng nhỏ hơn mức mua tối thiểu (mức khối lượng gói nhỏ nhất đang
  cấu hình ở `004-order-management` — mặc định `< 100g` — với `kg`, `< 1` với
  `khay`, tức không còn đủ để bán); và là "đang bán" khi đang mở bán và tổng
  tồn kho khả dụng đạt từ mức mua tối thiểu trở lên (`≥` mức gói nhỏ nhất mặc
  định `100g` với `kg`, `≥ 1` với `khay`).
* **UC01-06**: THE system SHALL hiển thị kết quả theo từng trang, mặc định 20
  dòng mỗi trang.
* **UC01-07**: WHEN người dùng mở chi tiết một sản phẩm, THE system SHALL hiển
  thị đầy đủ mã SKU, tên sản phẩm, danh mục, loại sản phẩm, đơn vị, giá bán,
  giá vốn, tồn kho tách hai nhóm (hàng giá tốt sắp hết hạn và hàng mới nhập),
  kiểu bảo quản, mô tả, nguồn gốc, hướng dẫn bảo quản, hình ảnh đại diện, hai
  nhóm tệp kiểm định (giấy kiểm dịch thú y và giấy chứng nhận an toàn thực
  phẩm), trạng thái hiển thị, người cập nhật gần nhất và thời điểm cập nhật.
* **UC01-08**: WHERE người dùng không có vai trò quản lý hoặc `Staff`, THE
  system SHALL từ chối với lỗi AUTHORIZATION_DENIED.

### UC02 — Tạo sản phẩm

* **UC02-01**: WHEN quản lý hoặc `Staff` chọn loại sản phẩm ("thịt
  cắt", "hàng sơ chế sẵn", "set/combo") và điền đầy đủ thông tin bắt buộc gồm
  mã SKU, tên sản phẩm, danh mục, đơn vị ("kg" hoặc "khay"; riêng loại "hàng
  sơ chế sẵn" và "set/combo" luôn dùng đơn vị "khay"), kiểu bảo quản ("mát",
  "cấp đông", "tươi"), mô tả, nguồn gốc, hướng dẫn bảo quản, một hình ảnh đại
  diện, đúng một tệp giấy kiểm dịch thú y và đúng một tệp giấy chứng nhận an
  toàn thực phẩm, THE system SHALL tạo sản phẩm với đúng thông tin đã gửi và
  hiển thị sản phẩm đã tạo.
* **UC02-02**: WHEN người tạo chọn hủy trong quá trình thêm sản phẩm, THE system
  SHALL dừng thao tác tạo và không lưu dữ liệu sản phẩm hay bản ghi lịch sử.
* **UC02-03**: WHERE người tạo là `Staff`, THE system SHALL không cho
  phép khởi tạo giá bán và SHALL tạo sản phẩm ở trạng thái "tạm ngừng" (chưa có
  giá bán); WHERE `Staff` gửi kèm giá bán, THE system SHALL từ chối
  với lỗi AUTHORIZATION_DENIED.
* **UC02-04**: WHERE người tạo là quản lý và có gửi giá bán hợp lệ (tính theo
  `100g` với sản phẩm `kg` hoặc theo `khay` với sản phẩm `khay`), THE system
  SHALL tạo sản phẩm ở trạng thái "đang bán" (hoặc "tạm ngừng" nếu quản lý chọn
  tạm ngừng khi tạo); WHERE quản lý tạo sản phẩm chưa nhập giá bán, THE system
  SHALL tạo sản phẩm ở trạng thái "tạm ngừng".
* **UC02-05**: THE system SHALL ghi một bản ghi lịch sử loại "tạo" ghi rõ người
  thực hiện, thời điểm và giá trị ban đầu của các trường.
* **UC02-06**: WHERE mã SKU hoặc tên sản phẩm trùng với sản phẩm đang tồn tại, THE
  system SHALL từ chối với lỗi PRODUCT_CODE_EXISTS hoặc PRODUCT_NAME_EXISTS và
  không tạo sản phẩm.
* **UC02-07**: WHERE danh mục của sản phẩm không tồn tại hoặc đã ngừng dùng, THE
  system SHALL từ chối với lỗi CATEGORY_NOT_FOUND và không tạo sản phẩm.
* **UC02-08**: WHERE sản phẩm loại "hàng sơ chế sẵn" hoặc "set/combo" không dùng
  đơn vị "khay", THE system SHALL từ chối với lỗi INVALID_INPUT và không tạo
  sản phẩm.
* **UC02-09**: WHERE hình ảnh đại diện không đúng định dạng JPG, PNG, WebP hoặc
  lớn hơn 5 MB, THE system SHALL từ chối với lỗi INVALID_IMAGE; WHERE tệp kiểm
  định (giấy kiểm dịch thú y hoặc giấy chứng nhận an toàn thực phẩm) không đúng
  định dạng JPG, PNG, PDF, lớn hơn 10 MB hoặc gửi nhiều hơn 1 tệp cho cùng một
  nhóm, THE system SHALL từ chối với lỗi INVALID_DOCUMENT và không tạo sản
  phẩm.
* **UC02-10**: WHERE người dùng không có quyền tạo sản phẩm, THE system SHALL từ
  chối với lỗi AUTHORIZATION_DENIED.

### UC03 — Cập nhật thông tin sản phẩm

* **UC03-01**: WHEN quản lý hoặc `Staff` chỉnh sửa thông tin hợp
  lệ trên màn chi tiết của một sản phẩm đang tồn tại gồm tên sản phẩm, danh mục,
  loại sản phẩm ("thịt cắt", "hàng sơ chế sẵn", "set/combo"), đơn vị ("kg" hoặc
  "khay"), kiểu bảo quản ("mát", "cấp đông", "tươi"), mô tả, nguồn gốc, hướng
  gốc, hướng dẫn bảo quản, hoặc thay thế hình ảnh đại diện, tệp giấy kiểm dịch
  thú y, tệp giấy chứng nhận an toàn thực phẩm và chọn lưu thay đổi, THE system
  SHALL lưu thông tin mới và hiển thị thông tin đã cập nhật; các tệp ảnh hoặc
  kiểm định không được tải mới SHALL được giữ nguyên từ phiên bản hiện có.
* **UC03-02**: WHEN người dùng chọn hủy trong màn chỉnh sửa chi tiết sản phẩm,
  THE system SHALL bỏ qua mọi thay đổi chưa lưu, giữ nguyên dữ liệu hiện có và
  không ghi bản ghi lịch sử mới.
* **UC03-03**: THE system SHALL ghi một bản ghi lịch sử loại "cập nhật" ghi rõ
  người thực hiện, thời điểm và giá trị trước, sau của từng trường bị thay đổi
  (kể cả việc thay thế hình ảnh hoặc tệp kiểm định).
* **UC03-04**: WHERE người dùng lưu lại mà không có trường nào thay đổi, THE
  system SHALL giữ nguyên thông tin và không ghi bản ghi lịch sử mới.
* **UC03-05**: THE system SHALL NOT cho phép đổi mã SKU sau khi tạo và SHALL từ
  chối với lỗi INVALID_INPUT.
* **UC03-06**: WHERE loại sản phẩm mới hoặc đơn vị mới được đặt cho sản phẩm đã
  có lô trong kho (kể cả lô đã hủy) hoặc đã nằm trong đơn hàng, THE system SHALL
  từ chối với lỗi PRODUCT_IN_USE.
* **UC03-07**: WHERE tên mới trùng với sản phẩm đang tồn tại khác, THE system SHALL
  từ chối với lỗi PRODUCT_NAME_EXISTS; WHERE người dùng chuyển sang danh mục
  không tồn tại hoặc đã ngừng dùng, THE system SHALL từ chối với lỗi
  CATEGORY_NOT_FOUND. WHEN danh mục hiện tại không đổi, THE system SHALL cho
  phép cập nhật các trường hợp lệ khác dù danh mục hiện tại đã ngừng dùng.
* **UC03-08**: WHERE sản phẩm sau cập nhật thiếu bất kỳ trường bắt buộc nào, xóa
  trống hình ảnh đại diện hoặc tệp kiểm định, đặt đơn vị khác "khay" cho loại
  "hàng sơ chế sẵn" hoặc "set/combo", sai định dạng/dung lượng ảnh đại diện
  (tối đa 5 MB) hoặc sai định dạng/dung lượng tệp kiểm định (JPG, PNG, PDF, tối
  đa 10 MB, tối đa 1 tệp mỗi nhóm), THE system SHALL từ chối với lỗi tương ứng
  (INVALID_INPUT, INVALID_IMAGE hoặc INVALID_DOCUMENT).
* **UC03-09**: WHERE `Staff` gửi thay đổi giá bán hoặc trạng thái
  bán, hoặc người dùng không có quyền cập nhật sản phẩm, THE system SHALL từ
  chối với lỗi AUTHORIZATION_DENIED.

### UC04 — Khởi tạo và đổi giá bán

* **UC04-01**: WHEN quản lý thiết lập giá bán lần đầu (cho sản phẩm chưa có
  giá) hoặc đổi giá bán hiện hành duy nhất của một sản phẩm đang tồn tại sang giá
  mới hợp lệ (tính theo mỗi `100g` với sản phẩm `kg` hoặc theo mỗi `khay` với
  sản phẩm `khay`), THE system SHALL lưu giá mới áp dụng từ thời điểm lưu và
  hiển thị giá mới; nếu sản phẩm đang ở trạng thái "tạm ngừng", việc thiết lập
  giá lần đầu SHALL giữ nguyên trạng thái "tạm ngừng" cho đến khi quản lý chủ
  động mở bán theo UC05.
* **UC04-02**: THE system SHALL ghi một bản ghi lịch sử loại "đổi giá" ghi rõ
  người thực hiện, thời điểm, giá trước ("Chưa có" nếu là lần đầu thiết lập) và
  giá sau.
* **UC04-03**: WHERE giá mới bằng giá hiện tại, THE system SHALL thông báo giá
  không thay đổi và không ghi bản ghi lịch sử mới.
* **UC04-04**: THE system SHALL NOT làm thay đổi giá đã ghi trong các đơn hàng
  xác nhận trước thời điểm đổi giá.
* **UC04-05**: WHERE người dùng không có quyền khởi tạo hoặc đổi giá, THE
  system SHALL từ chối với lỗi AUTHORIZATION_DENIED.
* **UC04-06**: WHERE sản phẩm đang còn tồn kho có thể bán (đạt từ mức gói nhỏ
  nhất đang cấu hình ở `004` — mặc định `≥ 100g` — với `kg` hoặc `≥ 1` với
  `khay`) trong `001-warehouse-management` và đang có mức giá tốt
  (`special_offer`) còn hiệu lực bên `004-order-management`, nếu quản lý gửi giá
  bán thường mới nhỏ hơn hoặc bằng `offer_price` đang có, THE system SHALL từ
  chối với lỗi PRODUCT_IN_USE và giữ nguyên giá bán hiện hành; thao tác đổi giá
  này chỉ được phép khi sản phẩm không còn hàng có thể bán trong kho (`<` mức
  gói nhỏ nhất mặc định `100g` với `kg` hoặc bằng `0` với `khay`).

### UC05 — Mở bán và tạm ngừng bán

* **UC05-01**: WHEN quản lý chọn tạm ngừng bán một sản phẩm đang ở trạng thái
  kinh doanh "đang bán" (trên danh sách hoặc màn chi tiết) kèm tùy chọn lý do,
  THE system SHALL chuyển trạng thái kinh doanh của sản phẩm sang "tạm ngừng"
  và ghi một bản ghi lịch sử loại "đổi trạng thái" (kèm lý do nếu có).
* **UC05-02**: WHEN quản lý chọn mở bán một sản phẩm đang ở trạng thái kinh
  doanh "tạm ngừng" đã có giá bán hợp lệ, THE system SHALL chuyển trạng thái
  kinh doanh của sản phẩm sang "đang bán" và ghi một bản ghi lịch sử loại "đổi
  trạng thái".
* **UC05-03**: WHERE sản phẩm chưa được thiết lập giá bán mà quản lý yêu cầu mở
  bán, THE system SHALL từ chối với lỗi PRODUCT_NOT_AVAILABLE và giữ nguyên
  trạng thái "tạm ngừng".
* **UC05-04**: WHERE sản phẩm không tồn tại, đã xóa, hoặc đã ở đúng trạng thái
  yêu cầu (tạm ngừng sản phẩm đã tạm ngừng, mở bán sản phẩm đang mở bán), THE
  system SHALL từ chối với lỗi PRODUCT_NOT_FOUND hoặc PRODUCT_NOT_AVAILABLE.
* **UC05-05**: THE system SHALL NOT thay đổi dữ liệu kho khi mở bán hoặc tạm
  ngừng bán; trạng thái hiển thị "hết hàng" khi tồn kho khả dụng bằng 0 vẫn tự
  động suy ra từ dữ liệu kho.
* **UC05-06**: WHERE người dùng không có quyền đổi trạng thái bán sản phẩm, THE
  system SHALL từ chối với lỗi AUTHORIZATION_DENIED.

### UC06 — Xóa sản phẩm

* **UC06-01**: WHEN quản lý xóa một sản phẩm chưa từng được tham chiếu (chưa có
  lô trong kho, kể cả lô đã hủy, và chưa nằm trong đơn hàng nào), THE system
  SHALL xóa vĩnh viễn sản phẩm khỏi danh mục và ghi một bản ghi lịch sử loại
  "xóa".
* **UC06-02**: WHERE sản phẩm đã được tham chiếu, THE system SHALL từ chối với
  lỗi PRODUCT_IN_USE và không xóa sản phẩm.
* **UC06-03**: THE system SHALL cho phép dùng lại mã SKU và tên của sản phẩm
  đã xóa cho sản phẩm mới.
* **UC06-04**: WHERE người dùng không có quyền xóa sản phẩm, THE system SHALL từ
  chối với lỗi AUTHORIZATION_DENIED.

### UC07 — Quản lý danh mục

* **UC07-01**: WHEN quản lý hoặc `Staff` tạo danh mục
  mới với tên hợp lệ và không trùng, THE system SHALL tạo danh mục ở trạng thái
  "đang dùng" và hiển thị trong danh sách danh mục.
* **UC07-02**: WHEN quản lý đổi tên một danh mục đang tồn tại, THE system SHALL lưu
  tên mới và các sản phẩm thuộc danh mục vẫn thuộc danh mục đó với thông tin
  không đổi.
* **UC07-03**: WHEN quản lý ngừng dùng danh mục, THE system SHALL chuyển danh mục
  sang "ngừng dùng"; sản phẩm thuộc danh mục giữ nguyên thông tin và trạng thái,
  và không thêm được sản phẩm mới vào danh mục này.
* **UC07-04**: WHEN quản lý dùng lại một danh mục đã ngừng dùng, THE system SHALL
  chuyển danh mục về "đang dùng".
* **UC07-05**: WHERE quản lý xóa một danh mục không còn bất kỳ sản phẩm nào đang
  tồn tại (kể cả sản phẩm đang tạm ngừng hay hết hàng), THE system SHALL xóa
  vĩnh viễn danh mục; WHERE danh mục còn dù chỉ một sản phẩm đang tồn tại (kể
  cả sản phẩm đang tạm ngừng), THE system SHALL từ chối với lỗi
  CATEGORY_IN_USE (muốn xóa phải chuyển sản phẩm đó sang danh mục khác hoặc xóa
  sản phẩm đó trước khi chưa có lô/đơn hàng, hoặc dùng chức năng ngừng dùng danh
  mục theo UC07-03).
* **UC07-06**: WHERE tên danh mục trùng với danh mục đang tồn tại, THE system SHALL từ
  chối với lỗi CATEGORY_NAME_EXISTS.
* **UC07-07**: THE system SHALL hiển thị danh sách danh mục theo tên tăng dần kèm
  trạng thái ("đang dùng", "ngừng dùng").
* **UC07-08**: WHERE người dùng chưa đăng nhập hoặc không có vai trò quản lý
  hoặc `Staff` khi xem hoặc tạo danh mục, OR người dùng
  không có vai trò quản lý khi đổi tên, ngừng dùng, dùng lại hoặc xóa danh mục,
  THE system SHALL từ chối với lỗi AUTHORIZATION_DENIED.
* **UC07-09**: THE system SHALL khởi tạo sẵn bảy danh mục mặc định ở trạng thái
  "đang dùng": "Thịt heo", "Thịt bò", "Thịt gà", "Nội tạng", "Sơ chế sẵn",
  "Set lẩu và combo", "Sản phẩm khác"; quản lý được đổi tên, ngừng dùng hoặc
  xóa các danh mục này theo cùng quy tắc như mọi danh mục khác.

### UC08 — Xem lịch sử thay đổi

* **UC08-01**: WHEN quản lý mở lịch sử thay đổi, THE system SHALL hiển thị các
  bản ghi theo thời điểm giảm dần, gồm: thời điểm, mã SKU và tên sản phẩm tại
  thời điểm thay đổi, loại thay đổi ("tạo", "cập nhật", "đổi giá", "đổi trạng
  thái", "xóa"), người thực hiện (quản lý hoặc `Staff`), trường bị
  thay đổi với giá trị trước và sau (gồm cả kiểu bảo quản, nguồn gốc, hướng dẫn
  bảo quản, hình ảnh và tệp kiểm định), và lý do nếu có.
* **UC08-02**: WHEN quản lý lọc theo sản phẩm, loại thay đổi hoặc khoảng thời
  gian, THE system SHALL chỉ trả về các bản ghi thỏa mọi điều kiện đang chọn.
* **UC08-03**: THE system SHALL hiển thị kết quả theo từng trang, mặc định 20 dòng
  mỗi trang.
* **UC08-04**: THE system SHALL giữ lịch sử của sản phẩm kể cả sau khi sản phẩm bị
  xóa.
* **UC08-05**: THE system SHALL NOT cho phép sửa hoặc xóa bản ghi lịch sử qua bất
  kỳ thao tác nào của feature này.
* **UC08-06**: WHERE người dùng không có vai trò quản lý, THE system SHALL từ chối
  với lỗi AUTHORIZATION_DENIED.

### Business Rules

* **BR-001 — Một đơn vị gốc cho mỗi sản phẩm**: Đơn vị gốc của sản phẩm dùng
  chung cho kho và bán hàng là `kg` (chính xác đến gam) hoặc `khay` (số
  nguyên). Khi hiển thị khối lượng sản phẩm theo `kg`, phần dưới 1 kg hiển thị
  theo `g` (ví dụ `100g`, `200g`) và từ 1 kg trở lên hiển thị theo `kg`. Không có
  quy đổi đơn vị giữa `kg` và `khay`.
* **BR-002 — Mã SKU**: Mã SKU duy nhất trên các sản phẩm đang tồn tại (không
  phân biệt hoa thường) và không đổi sau khi tạo.
* **BR-003 — Tên sản phẩm**: Tên sản phẩm duy nhất trên các sản phẩm đang tồn
  tại (không phân biệt hoa thường, sau khi bỏ khoảng trắng thừa ở hai đầu).
* **BR-004 — Giá bán**: Giá bán là số nguyên dương tính theo mỗi `100g` (với sản
  phẩm `kg`) hoặc theo mỗi `khay` (với sản phẩm `khay`). Chỉ quản lý được khởi
  tạo và đổi giá bán; sản phẩm do `Staff` tạo chưa có giá phải giữ
  ở trạng thái "tạm ngừng". Tại mỗi thời điểm, sản phẩm có đúng một giá bán hiện
  hành áp dụng ngay khi lưu. Khi sản phẩm đang còn tồn kho có thể bán (đạt từ
  mức gói nhỏ nhất mặc định `100g` với `kg` hoặc `≥ 1` với `khay`) và có giá tốt
  hiệu lực ở `004-order-management`, không được giảm giá bán thường xuống nhỏ
  hơn hoặc bằng mức giá tốt đang áp dụng (chỉ được đổi khi không còn tồn kho có
  thể bán).
* **BR-005 — Lịch sử thay đổi**: Mọi lần tạo, cập nhật, khởi tạo/đổi giá, đổi
  trạng thái và xóa sản phẩm đều có bản ghi lịch sử (gồm cả thao tác của quản
  lý và `Staff`); bản ghi lịch sử không sửa, không xóa.
* **BR-006 — Trạng thái kinh doanh và trạng thái hiển thị**: Trạng thái kinh
  doanh lưu trữ gồm "đang bán" và "tạm ngừng" (chỉ quản lý được đổi; không cho
  mở bán khi chưa có giá bán). Trạng thái hiển thị là "tạm ngừng" nếu trạng
  thái kinh doanh là "tạm ngừng"; là "hết hàng" nếu đang mở bán nhưng tồn kho
  khả dụng nhỏ hơn mức mua tối thiểu (mức gói nhỏ nhất mặc định `< 100g` với
  `kg` hoặc `< 1` với `khay`); và là "đang bán" nếu đang mở bán và tồn kho khả
  dụng đạt từ mức mua tối thiểu trở lên.
* **BR-007 — Khóa bất biến khi đã phát sinh giao dịch**: Không đổi `đơn vị` hoặc
  `loại sản phẩm` của sản phẩm đã có lô trong kho (kể cả lô đã hủy) hoặc đã nằm
  trong đơn hàng.
* **BR-008 — Xóa chỉ khi chưa được tham chiếu**: Sản phẩm đã có lô trong kho
  hoặc đã nằm trong đơn hàng thì không được xóa; muốn gỡ khỏi danh sách bán thì
  tạm ngừng.
* **BR-009 — Danh mục một cấp**: Danh mục không có danh mục con (chỉ có một
  tầng danh mục như "Thịt heo", "Thịt bò", "Thịt gà", và các sản phẩm cụ thể
  như "Ba chỉ heo", "Nạc vai heo" thuộc trực tiếp danh mục tương ứng); tên danh
  mục duy nhất trên các danh mục đang tồn tại (không phân biệt hoa thường);
  khởi tạo sẵn bảy danh mục mặc định. Danh mục chỉ bị xóa khi không còn bất kỳ
  sản phẩm nào đang tồn tại (kể cả sản phẩm đang tạm ngừng hay hết hàng).
* **BR-010 — Không ảnh hưởng đơn đã xác nhận**: Đổi giá bán hoặc tạm ngừng bán
  sản phẩm không làm thay đổi dữ liệu của đơn hàng đã xác nhận.
* **BR-011 — Phân loại sản phẩm**: Mỗi sản phẩm thuộc một trong ba loại: "thịt
  cắt", "hàng sơ chế sẵn" hoặc "set/combo". Cả ba loại đều quản lý tồn kho theo
  lô riêng của chính mã SKU đó trong `001-warehouse-management`; riêng mọi sản
  phẩm loại "hàng sơ chế sẵn" (đóng khay kèm thông tin khối lượng quy cách
  trong tên hoặc mô tả, như "500g") và "set/combo" bắt buộc dùng đơn vị `khay`
  và tính giá bán theo `khay`.
* **BR-012 — Tồn kho và giá vốn đọc từ kho**: Tồn kho khả dụng đọc chỉ-xem từ
  `001-warehouse-management`, chỉ tính các lô đang lưu, chất lượng "đạt" và
  chưa hết hạn, tách thành hàng giá tốt sắp hết hạn (hạn sử dụng trong 3 ngày
  tới kể cả hôm nay) và hàng mới nhập (trên 3 ngày); mặc định ưu tiên hiển thị
  sản phẩm có hàng giá tốt sắp hết hạn lên đầu danh sách. Giá vốn lấy theo giá
  mua của lô nhập kho đã duyệt gần nhất; với sản phẩm `kg`, quy đổi từ `đ/kg`
  sang `đ/100g` (chia `10`) và làm tròn đến số đồng gần nhất (phần lẻ từ `0,5`
  đồng trở lên làm tròn lên).
* **BR-013 — Hồ sơ bảo quản và kiểm định**: Mỗi sản phẩm bắt buộc có kiểu bảo
  quản ("mát", "cấp đông", "tươi"), mô tả, nguồn gốc, hướng dẫn bảo quản, 1 hình
  ảnh đại diện, 1 tệp giấy kiểm dịch thú y và 1 tệp giấy chứng nhận an toàn thực
  phẩm (`JPG`, `PNG`, `PDF`).

### Validation Rules

* **VR-001 — `Mã SKU`**
  * Rule: `Bắt buộc, 3–50 ký tự; chỉ gồm chữ cái tiếng Anh, chữ số, gạch nối và
    gạch dưới; không phân biệt hoa thường khi so trùng; không cho phép sửa sau
    khi tạo.`
  * Expected result: `Từ chối với INVALID_INPUT hoặc PRODUCT_CODE_EXISTS.`
* **VR-002 — `Tên sản phẩm`**
  * Rule: `Bắt buộc, 1–200 ký tự sau khi bỏ khoảng trắng thừa ở hai đầu; không
    trùng tên sản phẩm đang tồn tại, không phân biệt hoa thường.`
  * Expected result: `Từ chối với INVALID_INPUT hoặc PRODUCT_NAME_EXISTS.`
* **VR-003 — `Danh mục của sản phẩm`**
  * Rule: `Bắt buộc tham chiếu một danh mục tồn tại. Khi tạo sản phẩm hoặc
    đổi danh mục, danh mục đích phải đang dùng. Nếu giữ nguyên danh mục, trạng
    thái ngừng dùng không chặn việc cập nhật các trường khác.`
  * Expected result: `Từ chối với CATEGORY_NOT_FOUND.`
* **VR-004 — `Loại sản phẩm`**
  * Rule: `Bắt buộc, thuộc "thịt cắt", "hàng sơ chế sẵn" hoặc "set/combo". Mọi
    sản phẩm loại "hàng sơ chế sẵn" và "set/combo" bắt buộc dùng đơn vị khay.
    Không đổi loại sản phẩm khi đã có lô kho hoặc đã nằm trong đơn hàng.`
  * Expected result: `Từ chối với INVALID_INPUT hoặc PRODUCT_IN_USE.`
* **VR-005 — `Đơn vị`**
  * Rule: `Bắt buộc, là kg hoặc khay; chỉ đổi được khi sản phẩm chưa có lô trong
    kho và chưa nằm trong đơn hàng.`
  * Expected result: `Từ chối với INVALID_INPUT hoặc PRODUCT_IN_USE.`
* **VR-006 — `Kiểu bảo quản`**
  * Rule: `Bắt buộc, thuộc "mát", "cấp đông" hoặc "tươi".`
  * Expected result: `Từ chối với INVALID_INPUT.`
* **VR-007 — `Giá bán`**
  * Rule: `Bắt buộc khi quản lý khởi tạo/đổi giá hoặc mở bán; số nguyên lớn
    hơn 0 và không quá 9 chữ số (tính theo 100g với kg hoặc theo khay với khay);
    `Staff` không được gửi trường này; nếu sản phẩm còn tồn kho có thể
    bán (đạt từ mức gói nhỏ nhất mặc định `100g` với `kg`, `≥ 1` với `khay`) và
    đang có giá tốt hiệu lực ở 004-order-management thì giá mới phải lớn hơn
    offer_price đang có.`
  * Expected result: `Từ chối với INVALID_PRICE, AUTHORIZATION_DENIED hoặc
    PRODUCT_IN_USE.`
* **VR-008 — `Mô tả`**
  * Rule: `Bắt buộc, 1–2.000 ký tự sau khi bỏ khoảng trắng thừa ở hai đầu.`
  * Expected result: `Từ chối với INVALID_INPUT.`
* **VR-009 — `Nguồn gốc`**
  * Rule: `Bắt buộc, 1–500 ký tự sau khi bỏ khoảng trắng thừa ở hai đầu.`
  * Expected result: `Từ chối với INVALID_INPUT.`
* **VR-010 — `Hướng dẫn bảo quản`**
  * Rule: `Bắt buộc, 1–1.000 ký tự sau khi bỏ khoảng trắng thừa ở hai đầu.`
  * Expected result: `Từ chối với INVALID_INPUT.`
* **VR-011 — `Hình ảnh đại diện`**
  * Rule: `Bắt buộc có 1 hình ảnh khi tạo; khi cập nhật được giữ nguyên hoặc
    thay thế bằng 1 hình ảnh hợp lệ mới nhưng không được xóa trống; định dạng
    JPG, PNG hoặc WebP; tối đa 5 MB.`
  * Expected result: `Từ chối với INVALID_INPUT hoặc INVALID_IMAGE.`
* **VR-012 — `Tài liệu kiểm định (Giấy kiểm dịch thú y & Giấy chứng nhận ATTP)`**
  * Rule: `Bắt buộc có đủ 1 tệp giấy kiểm dịch thú y và 1 tệp giấy chứng nhận
    an toàn thực phẩm khi tạo; khi cập nhật từng tệp được giữ nguyên hoặc thay
    thế riêng lẻ bằng 1 tệp hợp lệ mới nhưng không được xóa trống; mỗi nhóm tối
    đa 1 tệp; định dạng JPG, PNG hoặc PDF; tối đa 10 MB/tệp.`
  * Expected result: `Từ chối với INVALID_INPUT hoặc INVALID_DOCUMENT.`
* **VR-013 — `Lý do tạm ngừng bán`**
  * Rule: `Không bắt buộc; nếu có nhập thì tối đa 500 ký tự.`
  * Expected result: `Từ chối với INVALID_INPUT.`
* **VR-014 — `Tên danh mục`**
  * Rule: `Bắt buộc, 1–100 ký tự sau khi bỏ khoảng trắng thừa ở hai đầu; không
    trùng tên danh mục đang tồn tại, không phân biệt hoa thường.`
  * Expected result: `Từ chối với INVALID_INPUT hoặc CATEGORY_NAME_EXISTS.`
* **VR-015 — `Danh mục bị xóa`**
  * Rule: `Không còn bất kỳ sản phẩm nào đang tồn tại thuộc danh mục (kể cả sản
    phẩm đang tạm ngừng hay hết hàng).`
  * Expected result: `Từ chối với CATEGORY_IN_USE.`
* **VR-016 — `Sản phẩm bị xóa`**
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
  hình ảnh đại diện và tài liệu kiểm định (giấy kiểm dịch thú y, giấy chứng
  nhận an toàn thực phẩm) được kiểm tra định dạng thực tế và kích thước ở phía
  máy chủ trước khi lưu.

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
  phân cách hàng nghìn và kèm đơn vị tính giá (`35.000 đ/100g` với sản phẩm
  theo cân `kg`, hoặc `210.000 đ/khay` với sản phẩm theo `khay`; hiển thị
  "Chưa có giá" hoặc "Chưa có" khi chưa có dữ liệu). Khối lượng tồn kho của
  sản phẩm theo `kg` hiển thị theo `g` nếu dưới 1 kg (ví dụ `200g`) và theo
  `kg` nếu từ 1 kg trở lên (ví dụ `1 kg`, `1,5 kg`); sản phẩm theo `khay` hiển
  thị số nguyên kèm `khay`.
* **NFR-013**: Ngày và thời điểm hiển thị theo giờ địa phương tại Việt Nam
  (UTC+7).
* **NFR-014**: Thông báo lỗi hiển thị bằng tiếng Việt, nêu rõ thao tác hoặc trường
  bị từ chối; không hiển thị chi tiết kỹ thuật nội bộ.

---

## 5. Data Model

`product` (sản phẩm):
`id, code (mã SKU 3–50 ký tự A-Z, 0-9, -, _; duy nhất không phân biệt hoa thường; bất
biến sau khi tạo), name (1–200 ký tự; duy nhất không phân biệt hoa thường),
category_id (danh mục tồn tại; khi tạo hoặc đổi danh mục, danh mục đích đang dùng),
product_type (thịt cắt, hàng sơ chế sẵn,
set/combo; không đổi khi đã có lô kho hoặc đơn hàng), unit (kg, khay; hàng sơ chế sẵn
và set/combo bắt buộc dùng khay; không đổi khi đã có lô kho hoặc đơn hàng),
storage_type (mát, cấp đông, tươi), price (số nguyên > 0 tối đa 9 chữ số tính theo
100g với kg hoặc khay với khay, hoặc null khi Staff vừa tạo; chỉ quản lý
khởi tạo/đổi), description (1–2.000 ký tự), origin (1–500 ký tự),
storage_instructions (1–1.000 ký tự), image_url (JPG, PNG, WebP tối đa 5 MB; không
được xóa trống), status (đang bán, tạm ngừng; chỉ chuyển đang bán khi price khác null;
chỉ quản lý đổi), created_by, created_at, updated_by, updated_at`.
Persistent. Sản phẩm chỉ bị xóa vĩnh viễn khi thỏa `BR-008` (chưa có lô kho, chưa nằm
trong đơn hàng); lịch sử của sản phẩm vẫn được giữ.

Chỉ số đọc chỉ-xem từ `001-warehouse-management` (không lưu cứng trong `product`):

* `cost_price`: giá mua của lô nhập kho đã duyệt gần nhất (quy đổi từ `đ/kg` sang
  `đ/100g` bằng cách chia `10`, làm tròn đến số đồng gần nhất với phần lẻ từ `0,5` trở
  lên; giữ nguyên `đ/khay` với sản phẩm `khay`).
* `expiring_stock_quantity`: tổng tồn khả dụng từ các lô `đang lưu`, chất lượng `đạt`,
  còn hạn trong 3 ngày tới kể cả hôm nay (hiển thị theo `g` nếu `< 1 kg`, theo `kg`
  nếu `≥ 1 kg`).
* `fresh_stock_quantity`: tổng tồn khả dụng từ các lô `đang lưu`, chất lượng `đạt`,
  hạn sử dụng trên 3 ngày.
* `display_status`: `tạm ngừng` (nếu `status = tạm ngừng`), `hết hàng` (nếu đang mở bán
  nhưng tổng tồn khả dụng nhỏ hơn mức gói nhỏ nhất đang cấu hình ở `004` — mặc định
  `< 100g` — với `kg` hoặc `< 1` với `khay`), `đang bán` (nếu đang mở bán và tổng tồn
  khả dụng đạt từ mức gói nhỏ nhất đó trở lên với `kg` hoặc `≥ 1` với `khay`).

`product_document` (tài liệu kiểm định sản phẩm):
`id, product_id, document_type (kiểm dịch thú y, an toàn thực phẩm), file_name,
file_url, mime_type (JPG, PNG, PDF), file_size_bytes (số nguyên > 0, tối đa 10 MB),
uploaded_by, uploaded_at`.
Persistent. Ràng buộc: duy nhất theo cặp (`product_id`, `document_type`); mỗi sản phẩm
đang tồn tại bắt buộc có đủ 2 loại (mỗi loại 1 tệp); không được xóa trống khi cập nhật.

`category` (danh mục sản phẩm):
`id, name (1–100 ký tự; duy nhất không phân biệt hoa thường trên danh mục đang tồn
tại), status (đang dùng, ngừng dùng), created_at`.
Persistent. Một cấp, không có danh mục con; khởi tạo sẵn 7 danh mục mặc định. Chỉ xóa
khi không còn bất kỳ sản phẩm nào đang tồn tại (kể cả tạm ngừng, hết hàng).

`product_change_log` (lịch sử thay đổi sản phẩm):
`id, product_id, product_code, product_name, change_type (tạo, cập nhật, đổi giá, đổi
trạng thái, xóa), changes (danh sách cặp {trường, trước, sau}, gồm cả thay đổi tài liệu
kiểm định), reason (tối đa 500 ký tự, không bắt buộc), actor_id, created_at`.
Persistent. Chỉ thêm, không sửa, không xóa; giữ nguyên bản ghi kể cả sau khi sản phẩm
bị xóa.

## 6. Error Handling

### ERR-001 — AUTHORIZATION_DENIED

* Condition: `Người dùng chưa đăng nhập hoặc không có vai trò phù hợp với thao tác.`
* System response: `Từ chối, không đọc hay thay đổi dữ liệu; trả mã lỗi
  AUTHORIZATION_DENIED kèm thông báo "Bạn không có quyền thực hiện thao tác này".`
* Retry / recovery: `Không tự thử lại; đăng nhập bằng tài khoản có quyền phù hợp.`

### ERR-002 — PRODUCT_CODE_EXISTS

* Condition: `Mã SKU trùng với mã SKU của sản phẩm đang tồn tại, không phân
  biệt hoa thường.`
* System response: `Từ chối, không tạo sản phẩm; trả PRODUCT_CODE_EXISTS kèm mã
  SKU bị trùng.`
* Retry / recovery: `Người dùng đổi mã SKU rồi gửi lại.`

### ERR-003 — PRODUCT_NAME_EXISTS

* Condition: `Tên sản phẩm trùng với tên của sản phẩm đang tồn tại khác, không
  phân biệt hoa thường.`
* System response: `Từ chối, không lưu; trả PRODUCT_NAME_EXISTS kèm tên bị trùng.`
* Retry / recovery: `Người dùng đổi tên sản phẩm rồi gửi lại.`

### ERR-004 — PRODUCT_NOT_FOUND

* Condition: `Mã sản phẩm không tồn tại hoặc sản phẩm đã bị xóa.`
* System response: `Từ chối; trả PRODUCT_NOT_FOUND.`
* Retry / recovery: `Người dùng chọn sản phẩm đang tồn tại trong danh mục.`

### ERR-005 — CATEGORY_NOT_FOUND

* Condition: `Danh mục không tồn tại, đã bị xóa hoặc đã ngừng dùng.`
* System response: `Từ chối, không lưu; trả CATEGORY_NOT_FOUND kèm danh mục bị
  lỗi.`
* Retry / recovery: `Người dùng chọn danh mục đang dùng, hoặc dùng lại danh mục
  trước.`

### ERR-006 — CATEGORY_NAME_EXISTS

* Condition: `Tên danh mục trùng với tên của danh mục đang tồn tại, không phân
  biệt hoa thường.`
* System response: `Từ chối, không lưu; trả CATEGORY_NAME_EXISTS kèm tên bị
  trùng.`
* Retry / recovery: `Người dùng đổi tên danh mục rồi gửi lại.`

### ERR-007 — CATEGORY_IN_USE

* Condition: `Danh mục bị xóa khi còn bất kỳ sản phẩm nào đang tồn tại thuộc
  danh mục (kể cả sản phẩm đang tạm ngừng hay hết hàng).`
* System response: `Từ chối; trả CATEGORY_IN_USE kèm số sản phẩm còn lại.`
* Retry / recovery: `Chuyển sản phẩm sang danh mục khác, xóa sản phẩm chưa
  tham chiếu hoặc dùng chức năng ngừng dùng danh mục.`

### ERR-008 — PRODUCT_IN_USE

* Condition: `Đổi đơn vị hoặc loại sản phẩm của sản phẩm đã có lô trong kho
  hoặc đã nằm trong đơn hàng; xóa sản phẩm đã có lô trong kho hoặc đã nằm trong
  đơn hàng; hoặc giảm giá bán thường xuống nhỏ hơn hoặc bằng giá tốt đang hiệu
  lực ở 004-order-management khi sản phẩm vẫn còn tồn kho có thể bán (đạt từ mức
  gói nhỏ nhất mặc định `100g` với `kg` hoặc `≥ 1` với `khay`).`
* System response: `Từ chối, không thay đổi dữ liệu; trả PRODUCT_IN_USE kèm lý do
  sản phẩm đang được dùng.`
* Retry / recovery: `Giữ nguyên đơn vị và loại sản phẩm; muốn gỡ khỏi danh sách
  bán thì tạm ngừng.`

### ERR-009 — PRODUCT_NOT_AVAILABLE

* Condition: `Sản phẩm không ở trạng thái phù hợp với thao tác: tạm ngừng sản
  phẩm đã tạm ngừng, mở bán sản phẩm đang mở bán, hoặc mở bán sản phẩm chưa có
  giá bán.`
* System response: `Từ chối; trả PRODUCT_NOT_AVAILABLE kèm trạng thái hiện tại
  (hoặc thông báo cần thiết lập giá bán trước khi mở bán).`
* Retry / recovery: `Người dùng chọn thao tác phù hợp hoặc nhờ quản lý thiết
  lập giá bán trước khi mở bán.`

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
* Retry / recovery: `Người dùng chọn hình khác đúng định dạng JPG, PNG, WebP
  (≤ 5 MB) rồi gửi lại.`

### ERR-012 — INVALID_DOCUMENT

* Condition: `Tệp kiểm định (giấy kiểm dịch thú y hoặc giấy chứng nhận an toàn
  thực phẩm) không đúng định dạng JPG, PNG, PDF, lớn hơn 10 MB hoặc gửi nhiều
  hơn 1 tệp cho cùng một nhóm.`
* System response: `Từ chối toàn bộ thao tác; trả INVALID_DOCUMENT kèm nhóm tài
  liệu và lý do.`
* Retry / recovery: `Người dùng chọn đúng 1 tệp JPG, PNG hoặc PDF (≤ 10 MB)
  cho mỗi nhóm rồi gửi lại.`

### ERR-013 — INVALID_INPUT

* Condition: `Thiếu hoặc vượt độ dài các trường bắt buộc (mã SKU, tên, danh
  mục, loại sản phẩm, đơn vị, kiểu bảo quản, mô tả, nguồn gốc, hướng dẫn bảo
  quản, hình ảnh đại diện, tệp kiểm dịch thú y, giấy chứng nhận ATTP, tên danh
  mục); vượt độ dài lý do tạm ngừng; xóa trống ảnh hoặc tệp kiểm định khi cập
  nhật; sai định dạng mã SKU hoặc sửa mã SKU; đơn vị không phải kg hoặc khay
  (hoặc sản phẩm hàng sơ chế sẵn / set/combo không dùng khay).`
* System response: `Từ chối toàn bộ thao tác; trả INVALID_INPUT kèm các trường bị
  lỗi.`
* Retry / recovery: `Người dùng bổ sung hoặc sửa các trường bị lỗi rồi gửi lại.`

### Error Requirements

* `WHERE xảy ra bất kỳ lỗi ERR-001 đến ERR-013, THE system SHALL không thay đổi dữ liệu sản phẩm, tài liệu kiểm định, danh mục hay lịch sử thay đổi.`

* `WHERE một thao tác bị từ chối vì nhiều trường không hợp lệ, THE system SHALL báo tất cả các trường bị lỗi trong cùng một phản hồi.`

* `WHERE hệ thống gặp lỗi không dự kiến trong lúc xử lý thao tác ghi, THE system SHALL hủy bỏ toàn bộ thay đổi của thao tác đó và báo lỗi chung, không để lại dữ liệu một nửa.`

---

## 7. Acceptance Criteria

### AC-001 — Tạo sản phẩm bởi quản lý

**Given** quản lý đã đăng nhập và danh mục "Thịt bò" đang dùng

**When** quản lý tạo sản phẩm loại "thịt cắt" với mã SKU `BO-NAM`, tên "Thịt bò
nạm", danh mục "Thịt bò", đơn vị `kg`, kiểu bảo quản "mát", mô tả, nguồn
gốc, hướng dẫn bảo quản hợp lệ, một hình ảnh đại diện, một tệp giấy kiểm dịch
thú y PDF, một tệp giấy chứng nhận ATTP PNG, cùng một mức giá bán hợp lệ do quản
lý nhập (tính theo `100g`)

**Then** sản phẩm ở trạng thái "đang bán" với đúng thông tin và mức giá đã
nhập; lịch sử thay đổi có đúng một bản ghi loại "tạo" mang tên quản lý và thời
điểm

### AC-002 — Trùng mã SKU bị từ chối

**Given** đã có sản phẩm đang tồn tại với mã SKU `BO-NAM`

**When** quản lý hoặc `Staff` tạo sản phẩm mới với mã SKU `bo-nam`

**Then** nhận PRODUCT_CODE_EXISTS; số sản phẩm không đổi và không có bản ghi lịch
sử mới

### AC-003 — Trùng tên sản phẩm bị từ chối

**Given** đã có sản phẩm đang tồn tại tên "Thịt bò nạm"

**When** quản lý hoặc `Staff` tạo sản phẩm khác mã SKU với tên "thịt
bò nạm"

**Then** nhận PRODUCT_NAME_EXISTS; sản phẩm không được tạo

### AC-004 — Giá không hợp lệ bị từ chối

**When** quản lý tạo sản phẩm hoặc đổi giá với giá 0, giá âm, giá có số thập
phân hoặc giá quá 9 chữ số

**Then** nhận INVALID_PRICE chỉ rõ trường giá; sản phẩm không được tạo hoặc giá
không đổi

### AC-005 — Danh mục không dùng được không nhận sản phẩm

**Given** danh mục "Đồ ngọt" đã ngừng dùng

**When** người dùng tạo sản phẩm thuộc "Đồ ngọt", hoặc thuộc một mã danh mục
không tồn tại

**Then** nhận CATEGORY_NOT_FOUND; sản phẩm không được tạo

### AC-006 — Cập nhật thông tin và thay thế tệp kiểm định có ghi lịch sử

**Given** sản phẩm P có tên "Thịt bò nạm", mô tả "Thịt tươi", ảnh đại diện A,
tệp thú y F1 và tệp ATTP F2

**When** `Staff` hoặc quản lý đổi mô tả của P thành "Thịt bò nạm
tươi mỗi sáng" và tải tệp thú y mới hợp lệ F1_new (không tải lại ảnh A và tệp
F2) rồi lưu thay đổi

**Then** P có mô tả mới và tệp thú y mới F1_new, vẫn giữ nguyên ảnh A và tệp F2;
lịch sử có đúng một bản ghi loại "cập nhật" ghi rõ các trường thay đổi (mô tả và
tệp thú y) với giá trị trước/sau, kèm người thực hiện và thời điểm

**And when** người dùng bấm lưu thay đổi mà không đổi trường hay tệp nào

**Then** thông tin P không đổi và lịch sử không có bản ghi mới

**And when** quản lý ngừng dùng danh mục hiện tại của P và `Staff` sửa mô tả,
ảnh hoặc tệp kiểm định hợp lệ mà không đổi danh mục

**Then** các trường mới được lưu, liên kết danh mục không đổi và thao tác cập
nhật được ghi lịch sử

**And when** `Staff` chuyển P sang danh mục khác đang ngừng dùng

**Then** nhận CATEGORY_NOT_FOUND; thông tin và lịch sử của P không đổi

### AC-007 — Không đổi được mã SKU

**Given** sản phẩm P có mã SKU `BO-NAM`

**When** người dùng cập nhật P với mã SKU `BO-NAM-2`

**Then** nhận INVALID_INPUT chỉ rõ mã SKU; mã SKU của P vẫn là `BO-NAM`

### AC-008 — Khóa bất biến đơn vị và loại sản phẩm khi đã có lô hoặc đơn hàng

**Given** sản phẩm P loại "thịt cắt", đơn vị `kg`, đã có một lô trong kho (kể
cả lô đã hủy) hoặc đã nằm trong đơn hàng

**When** người dùng đổi đơn vị của P sang `khay`, hoặc đổi loại sản phẩm của P
sang "hàng sơ chế sẵn" hoặc "set/combo"

**Then** nhận PRODUCT_IN_USE; đơn vị và loại sản phẩm của P giữ nguyên

**And when** sản phẩm Q chưa có lô trong kho và chưa nằm trong đơn hàng, người
dùng đổi đơn vị của Q từ `kg` sang `khay`

**Then** Q dùng đơn vị `khay`; lịch sử có một bản ghi loại "cập nhật" ghi
trường đơn vị với giá trị trước `kg` và giá trị sau `khay`

### AC-009 — Đổi giá áp dụng ngay và có lịch sử

**Given** sản phẩm P đang có giá hiện hành `G1`

**When** quản lý đổi giá của P sang một giá bán hợp lệ mới `G2` (`G2 ≠ G1`)

**Then** P hiển thị giá `G2`; các đơn hàng đã xác nhận trước đó không đổi giá;
lịch sử có đúng một bản ghi loại "đổi giá" ghi giá trước `G1`, giá sau `G2`,
người thực hiện và thời điểm

### AC-010 — Giá không đổi thì không ghi lịch sử

**Given** sản phẩm P đang có giá hiện hành `G1`

**When** quản lý gửi đổi giá của P thành đúng `G1`

**Then** hệ thống thông báo giá không thay đổi; lịch sử không có bản ghi mới

### AC-011 — Tạm ngừng bán (lý do tùy chọn)

**Given** sản phẩm P đang ở trạng thái kinh doanh "đang bán"

**When** quản lý chuyển P sang "tạm ngừng" không kèm lý do (1 click trên danh
sách), hoặc kèm lý do hợp lệ

**Then** P ở trạng thái "tạm ngừng" và vẫn xuất hiện trong danh sách nội bộ;
lịch sử có một bản ghi loại "đổi trạng thái" (kèm lý do nếu có)

### AC-012 — Mở bán và chặn mở bán khi chưa có giá

**Given** sản phẩm P đang "tạm ngừng" và đã có giá bán hợp lệ

**When** quản lý mở bán P

**Then** P chuyển sang trạng thái kinh doanh "đang bán"; lịch sử có thêm một
bản ghi loại "đổi trạng thái"

**And when** quản lý tiếp tục mở bán P đang ở trạng thái "đang bán", hoặc mở bán
sản phẩm R đang "tạm ngừng" nhưng chưa có giá bán

**Then** nhận PRODUCT_NOT_AVAILABLE; trạng thái P và R không đổi

### AC-013 — Không xóa được sản phẩm đã có lô

**Given** sản phẩm P đã có lô trong kho, kể cả lô đã hủy

**When** quản lý xóa P

**Then** nhận PRODUCT_IN_USE; P vẫn còn trong danh mục

### AC-014 — Xóa sản phẩm chưa từng được tham chiếu

**Given** sản phẩm P chưa có lô trong kho và chưa nằm trong đơn hàng nào

**When** quản lý xóa P

**Then** P không còn trong danh sách sản phẩm; lịch sử vẫn giữ các bản ghi
trước đó của P và có thêm một bản ghi loại "xóa"

### AC-015 — Phân quyền của Staff

**Given** người dùng đăng nhập với vai trò `Staff`

**When** người dùng mở danh sách (gồm giá vốn và tồn kho), chi tiết sản phẩm và
danh mục; hoặc cập nhật thông tin chi tiết của sản phẩm P (không gửi giá bán
và trạng thái)

**Then** thấy đầy đủ thông tin và lưu cập nhật thông tin chi tiết thành công

**And when** người dùng gửi khởi tạo/đổi giá bán, bật/tắt mở bán hoặc tạm
ngừng, xóa sản phẩm, đổi tên/ngừng dùng/dùng lại/xóa danh mục hoặc mở lịch sử
thay đổi

**Then** nhận AUTHORIZATION_DENIED; giá, trạng thái, danh mục và lịch sử không
thay đổi

### AC-016 — Staff tra cứu thông tin sản phẩm phục vụ nhập kho

**Given** người dùng đăng nhập với vai trò `Staff`

**When** người dùng tìm sản phẩm theo mã SKU `BO-NAM`

**Then** thấy sản phẩm với tên "Thịt bò nạm", đơn vị `kg`, kiểu bảo quản và giá
vốn

### AC-017 — Khách hàng và người chưa đăng nhập không truy cập được

**Given** người dùng chưa đăng nhập hoặc đăng nhập với vai trò khách hàng

**When** người dùng truy vấn danh sách sản phẩm, gửi tạo sản phẩm hoặc gửi tạo
một danh mục mới với tên hợp lệ

**Then** nhận AUTHORIZATION_DENIED; không nhận được dữ liệu sản phẩm và không
có sản phẩm hoặc danh mục nào được tạo

### AC-018 — Tạo danh mục và trùng tên

**Given** bảy danh mục mặc định (gồm "Thịt heo") đã được khởi tạo ở trạng thái
"đang dùng"

**When** kiểm thử riêng với vai trò quản lý và `Staff`, mỗi vai trò tạo một danh
mục mới với tên hợp lệ chưa tồn tại (ví dụ: "Thịt đặc sản")

**Then** danh mục mới xuất hiện trong danh sách ở trạng thái "đang dùng"

**And when** cùng vai trò đó gửi lại tên vừa tạo với cách viết hoa/thường khác
hoặc gửi tên đã có sẵn "thịt heo"

**Then** nhận CATEGORY_NAME_EXISTS; số danh mục không đổi

### AC-019 — Xóa danh mục

**Given** danh mục "Thịt dê" còn một sản phẩm đang "tạm ngừng" và danh mục "Đồ
ngọt" không còn bất kỳ sản phẩm nào đang tồn tại

**When** quản lý xóa "Thịt dê"

**Then** nhận CATEGORY_IN_USE kèm số sản phẩm là 1; "Thịt dê" vẫn còn

**And when** quản lý xóa "Đồ ngọt"

**Then** "Đồ ngọt" không còn trong danh sách danh mục

### AC-020 — Đổi tên danh mục không ảnh hưởng sản phẩm

**Given** sản phẩm P thuộc danh mục "Thịt bò" với giá bán hiện hành `G1`

**When** quản lý đổi tên danh mục thành "Thịt bò Việt Nam"

**Then** P thuộc danh mục "Thịt bò Việt Nam"; giá `G1` và các thông tin khác
của P không đổi

### AC-021 — Lọc đa tiêu chí, tìm kiếm và sắp xếp mặc định

**Given** có các sản phẩm đang tồn tại: `BO-NAM` "Thịt bò nạm" (Thịt bò, thịt
cắt, mát, đang bán, có tồn sắp hết hạn > 0), `BO-BAP` "Bò bắp" (Thịt bò,
thịt cắt, cấp đông, tạm ngừng), `HE-SUON` "Sườn heo" (Thịt heo, thịt cắt, mát,
đang bán, không có hàng sắp hết hạn và còn hàng mới nhập)

**When** `Staff` mở danh sách sản phẩm mặc định

**Then** `BO-NAM` (có hàng giá tốt sắp hết hạn) đứng đầu danh sách trước các sản
phẩm còn lại

**And when** `Staff` lọc đồng thời theo danh mục "Thịt bò", trạng
thái "đang bán", loại "thịt cắt", kiểu bảo quản "mát"

**Then** chỉ thấy `BO-NAM`

**And when** `Staff` bỏ lọc và tìm với từ khóa `he-` hoặc `sườn`

**Then** chỉ thấy `HE-SUON`

### AC-022 — Lịch sử thay đổi và lọc

**Given** sản phẩm P đã trải qua: tạo, cập nhật mô tả, đổi giá, tạm ngừng bán

**When** quản lý mở lịch sử thay đổi và lọc theo P với loại "đổi giá"

**Then** chỉ thấy bản ghi "đổi giá" với giá trước, giá sau, người thực hiện và
thời điểm

**And when** quản lý mở lịch sử thay đổi lọc theo P

**Then** thấy đúng bốn bản ghi theo thời điểm giảm dần

### AC-023 — Hình ảnh không hợp lệ bị từ chối

**When** người dùng tạo hoặc cập nhật sản phẩm với hình ảnh đại diện định dạng
GIF, hoặc định dạng PNG cỡ 8 MB

**Then** nhận INVALID_IMAGE; sản phẩm không được tạo hoặc không thay đổi

### AC-024 — Staff tạo sản phẩm chờ quản lý đặt giá và mở bán

**Given** người dùng đã đăng nhập với vai trò `Staff`

**When** `Staff` tạo sản phẩm mới S với đầy đủ trường bắt buộc
(không gửi giá bán)

**Then** S được tạo ở trạng thái "tạm ngừng" và hiển thị "Chưa có giá"

**And when** `Staff` cố gửi kèm giá bán khi tạo S

**Then** nhận AUTHORIZATION_DENIED; sản phẩm không được tạo

**And when** quản lý đặt giá bán hợp lệ cho S

**Then** S có giá mới và vẫn giữ trạng thái "tạm ngừng" cho tới khi quản lý chủ
động mở bán

### AC-025 — Kiểm định tệp tài liệu (JPG, PNG, PDF) và không cho xóa trống

**When** người dùng tạo sản phẩm thiếu tệp kiểm dịch thú y, gửi tệp `.docx`, gửi
tệp PDF 12 MB hoặc gửi 2 tệp cho cùng nhóm ATTP

**Then** nhận INVALID_INPUT hoặc INVALID_DOCUMENT; sản phẩm không được tạo

**And when** người dùng cập nhật sản phẩm P và xóa trống ảnh đại diện hoặc xóa
trống tệp ATTP

**Then** nhận INVALID_INPUT; ảnh và tệp hiện có của P giữ nguyên

### AC-026 — Sản phẩm loại "hàng sơ chế sẵn" và "set/combo" bắt buộc dùng đơn vị `khay`

**Given** người dùng đã đăng nhập với vai trò quản lý hoặc `Staff`

**When** người dùng tạo sản phẩm loại "hàng sơ chế sẵn" hoặc "set/combo" với đơn
vị `kg`

**Then** nhận INVALID_INPUT; sản phẩm không được tạo

**And when** người dùng tạo sản phẩm "Thịt ba chỉ ướp sốt BBQ 500g" (loại
"hàng sơ chế sẵn") và "Set lẩu bò" (loại "set/combo") dùng đơn vị `khay` với
đầy đủ thông tin và tệp kiểm định hợp lệ

**Then** cả hai sản phẩm đều được tạo với đơn vị `khay`, tính giá bán theo
`khay` và quản lý tồn kho, giá vốn theo lô nhập riêng của từng mã SKU trong
`001`

### AC-027 — Tồn kho 2 nhóm, quy đổi hiển thị g/kg và tự suy ra "hết hàng"

**Given** mức khối lượng gói nhỏ nhất mặc định là `100g`; sản phẩm P đơn vị `kg`
đang ở trạng thái kinh doanh "đang bán", có lô `100g` đủ điều kiện bán còn hạn 2
ngày và lô `1,5 kg` đủ điều kiện bán còn hạn 7 ngày trong `001`

**When** người dùng xem danh sách sản phẩm

**Then** P hiển thị tồn sắp hết hạn là `100g`, tồn mới nhập là `1,5 kg` và trạng
thái hiển thị là "đang bán"

**And when** tổng tồn khả dụng của P trong kho giảm còn `50g` (dưới `100g`) hoặc về
0 trong khi P vẫn đang mở bán

**Then** trạng thái hiển thị của P tự động chuyển thành "hết hàng"

### AC-028 — Chọn Hủy khi tạo hoặc chỉnh sửa sản phẩm

**When** người dùng nhập hoặc sửa thông tin sản phẩm rồi chọn hủy

**Then** dữ liệu sản phẩm giữ nguyên như trước thao tác và không có bản ghi lịch
sử mới

### AC-029 — Chặn giảm giá bán thường thấp hơn hoặc bằng giá tốt khi còn tồn kho

**Given** sản phẩm P đang có giá thường 35000 đ/100g, đang có giá tốt hiệu lực
`offer_price = 29000 đ/100g` ở `004-order-management`, và vẫn còn tồn kho trong
`001-warehouse-management`

**When** quản lý gửi đổi giá bán thường của P xuống `29000` hoặc `28000` đ/100g

**Then** nhận PRODUCT_IN_USE; giá bán của P giữ nguyên 35000 đ/100g

**And when** tồn kho của P trong `001` bằng 0 (không còn hàng trong kho) và quản
lý gửi đổi giá bán thường của P xuống `28000` đ/100g

**Then** P cập nhật giá bán mới là `28000` đ/100g và ghi bản ghi lịch sử loại
"đổi giá"

---

## 8. Out of Scope

### Not Included (Liệt kê các tính năng không thuộc phạm vi)

* Nhập kho, xuất kho và điều chỉnh tồn kho theo lô (thuộc
  `001-warehouse-management`; feature này chỉ đọc tổng hợp tồn và giá vốn).
* Bán hàng, đặt hàng, thanh toán và giao diện website cho khách hàng (thuộc
  `004-order-management`).
* Khuyến mãi, tạo/sửa mức giá tốt, gắn nhãn "Giá tốt" cho khách hàng và đặt lịch
  đổi giá.
* Biến thể sản phẩm con trong cùng mã SKU và quy đổi đơn vị giữa `kg` với
  `khay`.
* Nhiều hình ảnh đại diện cho một sản phẩm, video, hoặc tải nhiều hơn 1 tệp
  cho mỗi nhóm kiểm định.
* Nhập/xuất dữ liệu từ file, đa ngôn ngữ và lịch sử thay đổi danh mục.

### Explicit Boundaries (Chỉ thị bắt buộc cho AI dưới dạng SHALL NOT)

* The AI SHALL NOT `thêm trường nhập tay tồn kho hoặc giá vốn, trừ tồn khi bán
  hay sửa dữ liệu lô của 001-warehouse-management; chỉ đọc tổng hợp chỉ-xem từ
  001`.
* The AI SHALL NOT `thêm giá khuyến mãi, đặt lịch áp dụng giá hoặc cách tính
  giá khác với BR-004`.
* The AI SHALL NOT `sửa dữ liệu đơn hàng đã xác nhận khi đổi giá hoặc tạm ngừng
  bán sản phẩm`.
* The AI SHALL NOT `cho phép đổi đơn vị hoặc loại sản phẩm khi đã có lô kho hoặc
  đơn hàng; hoặc xóa sản phẩm đã được tham chiếu`.
* The AI SHALL NOT `cho phép Staff khởi tạo hay
  đổi giá bán, mở bán hoặc tạm ngừng bán, xóa sản phẩm, đổi tên/ngừng dùng/dùng
  lại/xóa danh mục hay xem lịch sử thay đổi`.

* The AI SHALL NOT `thêm trường, bảng hay màn hình cho kho, bán hàng, nhà cung
  cấp hay tài khoản`.
* The AI SHALL NOT `bỏ qua kiểm tra quyền ở máy chủ cho bất kỳ thao tác nào của
  feature này`.
* The AI SHALL NOT `sửa hoặc xóa bản ghi lịch sử thay đổi`.

---
