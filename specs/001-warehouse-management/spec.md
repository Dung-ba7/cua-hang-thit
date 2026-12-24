# Detail Spec: Warehouse Management

**Feature Branch**: `001-warehouse-management`

**Version**: `2.0.0`

**Owner**: `Nhatanh`

**Status**: `DRAFT`

**Created**: `2026-12-23`

**Last Updated**: `2026-12-24`

**Input**: User description: "Danh sách 9 nhóm user story cho warehouse management: Warehouse Configuration; Inbound Request Management; Goods Receipt Management; Stock & Batch Management; Outbound Management; Goods Return Management; Inventory Count Management; Expiry & Disposal Management; Warehouse Reporting"

---

## 1. Context & Goal

### Problem

Kho của freshmeat nhận hàng từ nhà cung cấp, lưu trữ theo lô trong các khu vực có
nhiệt độ khác nhau và xuất hàng cho đơn hàng của khách. Hiện các nghiệp vụ này chưa
có hệ thống: yêu cầu nhập hàng không được duyệt trước, hàng nhận vào không ghi lô
và kết quả kiểm tra, không biết lô nào đã được giữ cho đơn nào, và hàng trả lại,
kiểm kê, tiêu hủy không có chứng từ. Hệ quả là xuất nhầm lô hết hạn, bán vượt số
hàng có thật, và không truy được trách nhiệm khi hàng hư hỏng hoặc thất thoát.

### Goal

Cung cấp một hệ thống quản lý kho duy nhất cho freshmeat: kiểm soát hàng vào qua
yêu cầu nhập kho và phiếu nhập kho có duyệt; theo dõi từng lô theo số lượng, hạn
sử dụng, khu vực lưu trữ và trạng thái chất lượng; giữ và xuất đúng lô cho đơn
hàng đã xác nhận; xử lý hàng trả lại, kiểm kê và tiêu hủy có duyệt; và cung cấp báo
cáo tồn kho, nhập, xuất và tổn thất.

### User Intent

> Là `quản lý`, tôi muốn `duyệt hoặc từ chối yêu cầu nhập kho, phiếu nhập kho, yêu
> cầu xuất kho, phiếu kiểm kê và yêu cầu tiêu hủy`, để `hàng vào ra kho luôn được
> kiểm soát và truy được trách nhiệm`.
>
> Là `nhân viên kho`, tôi muốn `tạo yêu cầu nhập kho, ghi phiếu nhập theo lô, phân
> bổ và xuất hàng cho đơn hàng`, để `hàng trong kho luôn khớp thực tế và xuất đúng
> lô, đủ số lượng`.
>
> Là `quản lý`, tôi muốn `xem bảng điều khiển và các báo cáo nhập, xuất, tổn thất`,
> để `biết tồn kho, hàng sắp hết hạn và các yêu cầu đang chờ để ra quyết định`.
>
> Là `nghiệp vụ bán hàng`, tôi muốn `kho xuất hàng theo đơn hàng đã xác nhận và trả
> về số lượng thực xuất`, để `đơn hàng được giao đúng số hàng thực tế`.

### Context

Kho của cửa hàng thịt freshmeat. Hàng nhập từ nhà cung cấp theo yêu cầu nhập kho,
được kiểm tra khi nhận và lưu theo **lô hàng**: một lượng sản phẩm nhận cùng lúc,
cùng mã lô, cùng hạn sử dụng và nằm trong một khu vực lưu trữ. Kho có các khu vực
lưu trữ cho thịt tươi, thịt mát và thịt cấp đông, mỗi khu vực có dải nhiệt độ và sức
chứa riêng. Thịt là hàng dễ hỏng nên hạn sử dụng quyết định lô nào phải xuất trước
và lô nào không được dùng.

Mỗi sản phẩm được theo dõi theo đơn vị do danh mục sản phẩm quy định: kilôgam (kg)
hoặc đơn vị đếm. Mọi số lượng của một sản phẩm trong kho đều dùng đúng đơn vị đó.

Nghiệp vụ kho và nghiệp vụ bán hàng tách biệt: nghiệp vụ bán hàng tạo và xác nhận
đơn hàng; kho đọc đơn hàng đã xác nhận để tạo yêu cầu xuất kho và trả về số lượng
thực xuất. Feature này không sửa dữ liệu đơn hàng hay số lượng sản phẩm dùng cho
bán hàng.

Chín nhóm user story được bố trí thành chín use case:

* Warehouse Configuration: UC01.
* Inbound Request Management: UC02.
* Goods Receipt Management: UC03.
* Stock & Batch Management: UC04.
* Outbound Management: UC05.
* Goods Return Management: UC06.
* Inventory Count Management: UC07.
* Expiry & Disposal Management: UC08.
* Warehouse Reporting: UC09.

### Existing System Context

* Related module/service: `Danh mục sản phẩm (002-product-management: cung cấp mã
  sản phẩm, tên, đơn vị, danh mục); Xác thực (003-authentication: cung cấp danh
  tính, vai trò); Danh mục nhà cung cấp (chưa có đặc tả); Nghiệp vụ bán hàng (chưa
  có đặc tả: cung cấp đơn hàng đã xác nhận, thông tin giao hàng, shipper).`
* Existing functionality: `Chưa có mã nguồn. Đặc tả 001 bản 1.0.0 chỉ gồm nhập kho,
  xuất kho thủ công và điều chỉnh tồn; bản này thay thế toàn bộ phạm vi đó theo
  danh sách user story mới.`
* Existing constraints: `Constitution v1.7.1 (.specify/memory/constitution.md):
  tồn kho theo lô; không phân bổ lô hết hạn hoặc bị khóa; không âm tồn; mọi thay
  đổi tồn có lịch sử đối chiếu; kiểm tra quyền ở máy chủ; dữ liệu khách hàng chỉ
  hiển thị cho bên có quyền và trong phạm vi cần thiết.`
* Dependencies: `Danh mục sản phẩm, xác thực, danh mục nhà cung cấp và nghiệp vụ
  bán hàng chưa có trong repo và phải có trước hoặc cùng lúc khi triển khai feature
  này.`
* Assumptions (giả định mặc định, sẽ được xác nhận lại):
  * Mỗi sản phẩm được theo dõi theo đơn vị do danh mục sản phẩm quy định: kg
    (chính xác đến gam) hoặc đơn vị đếm (số nguyên). Mỗi lô dùng đúng đơn vị của
    sản phẩm. Feature này không quy đổi đơn vị. (Đã chốt với người sở hữu spec.)
  * "Staff member" trong user story là nhân viên kho; "manager" là quản lý, vai
    trò duy nhất điều hành cả kho lẫn cửa hàng. Nhân viên cửa hàng không truy cập
    feature này.
  * Danh mục nhà cung cấp do feature khác quản lý; feature này chỉ tham chiếu nhà
    cung cấp theo mã.
  * Mỗi lô nằm trong một khu vực lưu trữ từ lúc nhập đến khi hết hàng; chuyển lô
    giữa các khu vực không thuộc feature này.
  * Hệ thống tự phân bổ lô theo hạn sử dụng khi nhân viên kho yêu cầu phân bổ;
    nhân viên kho không tự chọn lô.
  * Khi không đủ hàng cho cả đơn hàng, kho không xuất một phần: yêu cầu chờ đủ hàng
    hoặc bị từ chối. (Đã chốt với người sở hữu spec.)
  * Hàng trả lại được ghi thành lô riêng kèm tham chiếu lô gốc.
  * Trạng thái vận hành của kho chỉ để hiển thị, không chặn thao tác.
  * Lô sắp hết hạn là lô còn hàng có hạn sử dụng trong 3 ngày tới kể cả hôm nay.
  * Dung sai số lượng thực đóng áp dụng cho cả kho, do quản lý cấu hình; khi chưa
    được cấu hình thì dung sai là 5%. Dung sai chỉ áp dụng cho sản phẩm theo kg.
    (Đã chốt với người sở hữu spec về việc quản lý cấu hình.)
  * Chênh lệch giữa số lượng đặt và số lượng thực xuất được ghi lại cho nghiệp vụ
    bán hàng; feature này không tính lại tiền đơn hàng.
  * Sức chứa của khu vực lưu trữ tính bằng kg và chỉ tính các lô của sản phẩm theo
    kg.
  * Các thông số hiệu năng và quy mô ở mục 4 là mục tiêu đề xuất cho quy mô một
    cửa hàng.

---

## 2. Actors

### Actor: `Quản lý`

* Description: `Người duy nhất xử lý nghiệp vụ của cả kho lẫn việc buôn bán của
  cửa hàng; là người duyệt hoặc từ chối mọi chứng từ cần duyệt trong kho.`
* Allowed actions: `Xem mọi dữ liệu kho; cấu hình kho, khu vực lưu trữ, mức tồn tối
  thiểu và dung sai số lượng thực đóng; duyệt hoặc từ chối yêu cầu nhập kho, phiếu
  nhập kho, yêu cầu xuất kho, phiếu kiểm kê, yêu cầu tiêu hủy; quyết định xử lý hàng
  trả lại; kiểm tra và cho bán lại lô đã cách ly sau xử lý; xem lịch sử biến động và
  báo cáo.`

### Actor: `Nhân viên kho`

* Description: `Người nhận hàng, lưu trữ, lấy hàng và xuất hàng trong kho hằng
  ngày.`
* Allowed actions: `Xem tồn kho, lô hàng và cấu hình kho; tạo, cập nhật, gửi duyệt,
  ghi phản hồi nhà cung cấp và hủy yêu cầu nhập kho; tạo và gửi duyệt phiếu nhập
  kho; tạo yêu cầu xuất kho, phân bổ lô, lấy hàng, lập phiếu xuất kho và xác nhận
  xuất; nhận và kiểm tra hàng trả lại; cách ly lô đang lưu khi phát hiện hư hỏng;
  lập phiếu kiểm kê; tạo yêu cầu tiêu hủy.`

### Actor: `Nghiệp vụ bán hàng`

* Description: `Bên trong hệ thống, không phải người dùng; cung cấp đơn hàng đã
  xác nhận, thông tin giao hàng và shipper được phân công, và đọc số lượng thực
  xuất.`
* Allowed actions: `Cung cấp dữ liệu đơn hàng đã xác nhận; nhận số lượng thực xuất
  của từng dòng đơn.`

### Actor: `Nhân viên cửa hàng`

* Description: `Người phục vụ bán hàng của cửa hàng; làm việc với nghiệp vụ bán
  hàng, không thao tác trên dữ liệu kho.`
* Allowed actions: `Không có thao tác nào trong feature này.`

### Authorization Rules

* `Quản lý` SHALL be allowed to `thực hiện mọi thao tác của feature này`.
* `Nhân viên kho` SHALL be allowed to `xem tồn kho, lô hàng, cấu hình kho và thực
  hiện các thao tác thường ngày của kho theo mô tả ở mục 3`.
* `Nhân viên kho` SHALL NOT be allowed to `cấu hình kho, khu vực lưu trữ, mức tồn
  tối thiểu và dung sai; duyệt hoặc từ chối chứng từ; quyết định xử lý hàng trả lại;
  xem lịch sử biến động và báo cáo`.
* `Chứng từ do chính người dùng tạo` SHALL NOT được `duyệt bởi chính người dùng
  đó`; người duyệt phải là quản lý.
* `Thông tin giao hàng của khách` SHALL be displayed only to `quản lý và nhân viên
  kho, trong phạm vi yêu cầu xuất kho tương ứng`.
* `Nhân viên cửa hàng, khách hàng và người chưa đăng nhập` SHALL NOT be allowed to
  `truy cập bất kỳ dữ liệu hoặc thao tác nào của feature này`.
* `Đã đăng nhập với vai trò phù hợp` SHALL be satisfied before `mọi thao tác của
  feature này`; quyền được kiểm tra ở phía máy chủ.

---

## 3. Functional Requirements (EARS)

### UC01 — Cấu hình kho và khu vực lưu trữ

- **UC01-01**: THE system SHALL hiển thị thông tin kho gồm tên, địa chỉ, điện thoại
  liên hệ, trạng thái vận hành ("đang hoạt động", "tạm dừng") và dung sai số lượng
  thực đóng; trạng thái vận hành chỉ dùng để hiển thị.
- **UC01-02**: WHEN quản lý cập nhật thông tin kho, THE system SHALL lưu và hiển
  thị thông tin mới.
- **UC01-03**: THE system SHALL hiển thị danh sách khu vực lưu trữ gồm tên, loại
  ("tươi", "mát", "cấp đông"), dải nhiệt độ (°C), sức chứa (kg), khối lượng đang
  lưu (kg) và trạng thái ("đang dùng", "ngừng dùng"); khối lượng đang lưu chỉ tính
  các lô của sản phẩm theo kg.
- **UC01-04**: WHEN quản lý thêm khu vực lưu trữ với tên, loại, dải nhiệt độ và sức
  chứa hợp lệ, THE system SHALL tạo khu vực ở trạng thái "đang dùng".
- **UC01-05**: WHEN quản lý cập nhật tên, loại, dải nhiệt độ hoặc sức chứa của một
  khu vực, THE system SHALL lưu thay đổi; các lô đang lưu trong khu vực giữ nguyên.
- **UC01-06**: WHEN quản lý ngừng dùng một khu vực, THE system SHALL chuyển khu vực
  sang "ngừng dùng"; khu vực này không nhận lô mới và các lô đang lưu vẫn được quản
  lý.
- **UC01-07**: WHERE khu vực còn lô đang lưu, THE system SHALL NOT cho phép xóa
  khu vực và SHALL từ chối với lỗi INVALID_STATE; WHERE khu vực không còn lô nào,
  THE system SHALL xóa vĩnh viễn khu vực khi quản lý yêu cầu.
- **UC01-08**: WHEN quản lý đặt mức tồn tối thiểu cho một sản phẩm, THE system SHALL
  lưu mức đó theo đơn vị của sản phẩm và dùng để đánh dấu tồn thấp ở UC04.
- **UC01-09**: WHEN quản lý đặt dung sai số lượng thực đóng của kho (phần trăm),
  THE system SHALL lưu và dùng giá trị này ở UC05; WHERE dung sai chưa được đặt,
  THE system SHALL dùng 5%.
- **UC01-10**: WHERE khối lượng đang lưu của khu vực vượt sức chứa, THE system SHALL
  hiển thị cảnh báo vượt sức chứa và SHALL NOT chặn thao tác.
- **UC01-11**: WHERE người dùng không có quyền cấu hình, THE system SHALL từ chối
  với lỗi AUTHORIZATION_DENIED.

### UC02 — Yêu cầu nhập kho

- **UC02-01**: WHEN nhân viên kho tạo yêu cầu nhập kho gồm nhà cung cấp, ngày giao
  dự kiến và ít nhất một dòng (sản phẩm, số lượng dự kiến theo đơn vị của sản phẩm,
  giá mua mỗi đơn vị), THE system SHALL tạo yêu cầu ở trạng thái "nháp" với phản
  hồi nhà cung cấp là "chưa phản hồi".
- **UC02-02**: WHILE yêu cầu ở trạng thái "nháp", nhân viên kho SHALL được cập nhật
  nhà cung cấp, ngày giao dự kiến và các dòng; THE system SHALL NOT cho phép sửa
  yêu cầu ở trạng thái khác.
- **UC02-03**: WHEN nhân viên kho gửi yêu cầu "nháp" đi duyệt, THE system SHALL
  chuyển yêu cầu sang "chờ duyệt".
- **UC02-04**: WHEN quản lý duyệt yêu cầu "chờ duyệt", THE system SHALL chuyển yêu
  cầu sang "đã duyệt" và ghi người duyệt, thời điểm duyệt.
- **UC02-05**: WHERE quản lý từ chối yêu cầu "chờ duyệt" kèm lý do, THE system SHALL
  chuyển yêu cầu sang "bị từ chối", ghi lý do và người từ chối; yêu cầu đã từ chối
  không sửa và không gửi lại được.
- **UC02-06**: WHEN nhân viên kho ghi phản hồi của nhà cung cấp trên yêu cầu "đã
  duyệt" (đã nhận kèm ngày giao xác nhận, hoặc từ chối), THE system SHALL lưu phản
  hồi và ngày giao xác nhận.
- **UC02-07**: WHEN nhân viên kho hủy yêu cầu ở trạng thái "nháp", "chờ duyệt" hoặc
  "đã duyệt" mà chưa có phiếu nhập kho, kèm lý do, THE system SHALL chuyển yêu cầu
  sang "đã hủy" và ghi lý do, người hủy, thời điểm hủy; WHERE yêu cầu đã được duyệt,
  THE system SHALL giữ nguyên nội dung, người duyệt và thời điểm duyệt, không xóa
  yêu cầu.
- **UC02-08**: WHERE yêu cầu đã có phiếu nhập kho, đã hoàn tất, bị từ chối hoặc đã
  hủy, THE system SHALL từ chối việc hủy với lỗi INVALID_STATE.
- **UC02-09**: THE system SHALL hiển thị danh sách yêu cầu nhập kho và cho phép lọc
  theo nhà cung cấp, ngày tạo hoặc ngày giao dự kiến, và trạng thái.
- **UC02-10**: THE system SHALL hiển thị chi tiết yêu cầu gồm nhà cung cấp, từng
  dòng (sản phẩm, số lượng dự kiến, giá mua, thành tiền dự kiến), ngày giao dự
  kiến, ngày giao xác nhận, phản hồi của nhà cung cấp, trạng thái, người tạo, người
  duyệt hoặc từ chối, thời điểm quyết định, người hủy, thời điểm hủy, lý do từ chối
  hoặc hủy.
- **UC02-11**: WHERE người dùng không có quyền thực hiện thao tác, THE system SHALL
  từ chối với lỗi AUTHORIZATION_DENIED.

### UC03 — Phiếu nhập kho

- **UC03-01**: WHEN nhân viên kho tạo phiếu nhập kho từ một yêu cầu nhập kho "đã
  duyệt" chưa có phiếu nhập nào đang xử lý, THE system SHALL tạo phiếu ở trạng thái
  "nháp" với nhà cung cấp và các dòng lấy từ yêu cầu (sản phẩm, số lượng dự kiến,
  giá mua).
- **UC03-02**: WHILE phiếu ở trạng thái "nháp", nhân viên kho SHALL được ghi cho
  từng dòng: số lượng thực nhận, mã lô, ngày sản xuất hoặc đóng gói, hạn sử dụng,
  khu vực lưu trữ, kết quả kiểm tra (chất lượng, tình trạng bao bì, nhiệt độ đo) và
  số lượng hư hỏng, số lượng từ chối.
- **UC03-03**: THE system SHALL tính cho từng dòng số lượng thiếu bằng số lượng dự
  kiến trừ số lượng thực nhận, và số lượng được nhận bằng số lượng thực nhận trừ số
  lượng hư hỏng và số lượng từ chối.
- **UC03-04**: THE system SHALL tạo một lô ở trạng thái "chờ duyệt" cho số lượng
  được nhận của mỗi dòng với mã lô, ngày sản xuất hoặc đóng gói, hạn sử dụng, nhà
  cung cấp và khu vực lưu trữ đã ghi. Số lượng được nhận nằm ở dòng phiếu nhập;
  tồn hiện có và số lượng đã giữ của lô chờ duyệt SHALL bằng 0, chưa có dòng sổ kho
  và lô SHALL NOT được tính vào ba chỉ số tồn kho.
- **UC03-05**: WHERE một dòng có số lượng được nhận lớn hơn 0 và hạn sử dụng trước
  ngày nhận, THE system SHALL từ chối với lỗi INVALID_EXPIRY_DATE.
- **UC03-06**: WHERE một dòng có số lượng được nhận lớn hơn 0 và nhiệt độ đo nằm
  ngoài dải nhiệt độ của khu vực lưu trữ đã chọn, THE system SHALL từ chối với lỗi
  TEMPERATURE_OUT_OF_RANGE; số hàng không đạt điều kiện nhiệt độ phải được ghi vào
  số lượng từ chối.
- **UC03-07**: WHERE số lượng thực nhận lớn hơn số lượng dự kiến, hoặc số lượng hư
  hỏng cộng số lượng từ chối lớn hơn số lượng thực nhận, THE system SHALL từ chối
  với lỗi INVALID_INPUT.
- **UC03-08**: WHEN nhân viên kho gửi phiếu "nháp" đi duyệt, THE system SHALL
  chuyển phiếu sang "chờ duyệt"; sau đó phiếu không sửa được.
- **UC03-09**: WHEN quản lý duyệt phiếu "chờ duyệt", THE system SHALL chuyển phiếu
  sang "đã duyệt", chuyển các lô của phiếu sang "đang lưu" với chất lượng "đạt",
  tăng tồn hiện có của mỗi lô từ 0 bằng số lượng được nhận trên dòng phiếu tương
  ứng, ghi một dòng sổ kho loại "nhập kho" cho mỗi lô và chuyển yêu cầu nhập kho
  liên kết sang "đã hoàn tất".
- **UC03-10**: WHERE quản lý từ chối phiếu "chờ duyệt" kèm lý do, THE system SHALL
  chuyển phiếu sang "bị từ chối", chuyển các lô của phiếu sang "đã hủy" và không
  thay đổi tồn kho hay sổ kho; tồn hiện có của các lô đó vẫn bằng 0. Nhân viên kho
  có thể tạo phiếu nhập mới từ cùng yêu cầu.
- **UC03-11**: THE system SHALL hiển thị danh sách phiếu nhập kho và cho phép lọc
  theo nhà cung cấp, ngày nhận và trạng thái.
- **UC03-12**: THE system SHALL hiển thị chi tiết phiếu gồm yêu cầu liên kết, từng
  dòng với số lượng dự kiến, thực nhận, thiếu, hư hỏng, từ chối, được nhận, thông
  tin lô và kết quả kiểm tra, trạng thái, người tạo, người duyệt hoặc từ chối và lý
  do.
- **UC03-13**: WHERE người dùng không có quyền thực hiện thao tác, THE system SHALL
  từ chối với lỗi AUTHORIZATION_DENIED.

### UC04 — Tồn kho và lô hàng

- **UC04-01**: THE system SHALL hiển thị tồn kho theo sản phẩm gồm tồn hiện có, tồn
  chưa giữ và tồn có thể xuất, theo đơn vị của sản phẩm.
- **UC04-02**: THE system SHALL hiển thị chi tiết từng lô gồm sản phẩm, mã lô, nhà
  cung cấp, số lượng hiện có, số lượng đã giữ, hạn sử dụng, ngày sản xuất hoặc đóng
  gói, khu vực lưu trữ, trạng thái chất lượng và phiếu nhập liên kết.
- **UC04-03**: WHEN người dùng lọc theo loại sản phẩm (danh mục sản phẩm), mã lô,
  khoảng hạn sử dụng hoặc khu vực lưu trữ, THE system SHALL chỉ trả về các lô thỏa
  mọi điều kiện đang chọn.
- **UC04-04**: THE system SHALL sắp xếp danh sách lô theo hạn sử dụng tăng dần, rồi
  đến ngày nhập tăng dần.
- **UC04-05**: THE system SHALL đánh dấu "tồn thấp" sản phẩm có tồn có thể xuất
  nhỏ hơn mức tồn tối thiểu đã đặt.
- **UC04-06**: WHEN quản lý mở lịch sử biến động của một sản phẩm hoặc lô, THE
  system SHALL hiển thị các dòng sổ kho theo thời điểm giảm dần gồm nhập kho, xuất
  kho, nhập trả lại, điều chỉnh và tiêu hủy, kèm số lượng thay đổi, tồn sau và người
  thực hiện.
- **UC04-07**: WHERE người dùng không có vai trò quản lý hoặc nhân viên kho, hoặc
  nhân viên kho mở lịch sử biến động, THE system SHALL từ chối với lỗi
  AUTHORIZATION_DENIED.
- **UC04-08**: WHEN nhân viên kho phát hiện lô đang lưu, chất lượng "đạt" có phần
  hàng hư hỏng và ghi lý do, bằng chứng, THE system SHALL chuyển ngay chất lượng
  của cả lô sang "cách ly" và ghi người thực hiện, thời điểm; tồn hiện có SHALL
  không đổi, tồn có thể xuất của lô SHALL bằng 0. Với mọi yêu cầu xuất kho đang
  giữ lô đó, THE system
  SHALL xử lý ngay theo UC05-14 trong cùng thao tác cách ly; SHALL NOT cho phép
  bàn giao theo phiếu xuất cũ.
- **UC04-09**: WHEN quản lý kiểm tra lại lô đã cách ly theo UC04-08 sau khi yêu cầu
  tiêu hủy phần hỏng của lần cách ly đó được duyệt theo UC08-05, THE system SHALL
  cho phép ghi kết quả kiểm tra phần còn lại (chất lượng, tình trạng bao bì, nhiệt
  độ đo tại khu vực lưu trữ, người kiểm tra, thời điểm và ghi chú). WHERE phần còn
  lại đạt chất lượng, bao bì đạt, chưa hết hạn, khu vực đang dùng và nhiệt độ đo
  nằm trong dải của khu vực, THE system SHALL chuyển chất lượng lô về "đạt" và ghi
  lịch sử trên giá trị mới nhất trong cùng thao tác; SHALL không đổi tồn hiện có
  hoặc ghi dòng sổ kho. WHERE không đáp ứng một trong các điều kiện đó, THE system
  SHALL giữ lô ở trạng thái "cách ly" và từ
  chối cho bán lại với lỗi INVALID_STATE.
- **UC04-10**: WHERE lô chưa được cách ly theo UC04-08, chưa có yêu cầu tiêu hủy
  phần hỏng được duyệt cho lần cách ly hiện tại, hoặc còn yêu cầu tiêu hủy phần
  hỏng của lần đó đang "chờ duyệt", THE system SHALL NOT cho chuyển chất lượng lô
  về "đạt" và SHALL trả INVALID_STATE. Quy trình cho bán lại theo UC04-09 không
  áp dụng cho lô tạo từ hàng trả ở trạng thái "cách ly" theo UC06-06.

### UC05 — Yêu cầu xuất kho

- **UC05-01**: WHEN nhân viên kho tạo yêu cầu xuất kho từ một đơn hàng khách đã xác
  nhận chưa có yêu cầu xuất kho đang xử lý, THE system SHALL tạo yêu cầu ở trạng
  thái "chờ duyệt" với các dòng lấy từ đơn hàng (sản phẩm, số lượng đặt) và thông
  tin giao hàng của đơn.
- **UC05-02**: WHERE đơn hàng không tồn tại hoặc chưa được xác nhận, THE system SHALL
  từ chối với lỗi ORDER_NOT_CONFIRMED.
- **UC05-03**: WHEN quản lý duyệt yêu cầu "chờ duyệt", THE system SHALL chuyển yêu
  cầu sang "đã duyệt" và ghi người duyệt, thời điểm duyệt; WHERE quản lý từ chối
  kèm lý do, THE system SHALL chuyển yêu cầu sang "bị từ chối" và ghi lý do.
- **UC05-04**: WHEN nhân viên kho yêu cầu phân bổ lô cho một yêu cầu "đã duyệt" có
  đủ tồn có thể xuất cho mọi dòng, THE system SHALL tự phân bổ các lô đủ điều kiện
  theo BR-005, tăng số lượng đã giữ của các lô được chọn bằng số lượng phân bổ và
  chuyển yêu cầu sang "đã phân bổ".
- **UC05-05**: WHERE tồn có thể xuất không đủ cho bất kỳ dòng nào, THE system SHALL
  không phân bổ và không giữ lô nào; WHEN nhân viên kho ghi báo cáo thiếu hàng (sản
  phẩm, số lượng cần, số lượng có thể xuất), THE system SHALL chuyển yêu cầu sang
  "thiếu hàng".
- **UC05-06**: WHILE yêu cầu ở trạng thái "thiếu hàng", quản lý SHALL được từ chối
  yêu cầu kèm lý do; WHEN nhân viên kho phân bổ lại và đủ hàng, THE system SHALL
  chuyển yêu cầu sang "đã phân bổ".
- **UC05-07**: WHEN nhân viên kho lấy hàng và ghi số lượng thực đóng cho từng lô đã
  phân bổ, THE system SHALL yêu cầu số lượng thực đóng lớn hơn 0. WHERE số lượng
  thực đóng vượt số lượng đã phân bổ của lô, THE system SHALL chỉ chấp nhận sau khi
  kiểm tra lô vẫn đủ điều kiện phân bổ theo BR-003, tồn chưa giữ của chính lô đủ
  cho phần vượt, và phân bổ, giữ bổ sung phần vượt cho yêu cầu xuất kho. Việc kiểm
  tra và giữ bổ sung SHALL dùng giá trị tồn mới nhất trong cùng một thao tác; WHERE
  không đáp ứng các điều kiện này, THE system SHALL từ chối với lỗi
  QUANTITY_LIMIT_EXCEEDED mà không thay đổi số lượng đã phân bổ hoặc đã giữ.
- **UC05-08**: WHEN nhân viên kho hoàn tất đóng hàng để lập phiếu xuất kho, THE
  system SHALL tính tổng số lượng thực đóng của từng sản phẩm từ tất cả các lô của
  sản phẩm đó. WHERE tổng của sản phẩm theo kg nằm ngoài khoảng dung sai đã cấu
  hình so với số lượng đặt, hoặc tổng của sản phẩm theo đơn vị đếm khác số lượng
  đặt (BR-019), THE system SHALL từ chối với lỗi QUANTITY_LIMIT_EXCEEDED.
- **UC05-09**: WHEN nhân viên kho lập phiếu xuất kho cho một yêu cầu "đã phân bổ" đã
  ghi đủ số lượng thực đóng, THE system SHALL tạo phiếu gồm mã đơn hàng và từng dòng
  (sản phẩm, mã lô, số lượng thực xuất bằng số lượng thực đóng), và chuyển yêu cầu
  sang "chờ xuất"; mỗi yêu cầu chỉ có một phiếu xuất "chờ xuất" tại một thời điểm.
- **UC05-10**: WHEN nhân viên kho chuẩn bị bàn giao theo một yêu cầu và phiếu xuất
  đều ở trạng thái "chờ xuất", THE system SHALL kiểm tra lại mọi lô đã phân bổ còn
  ở trạng thái "đang lưu", chất lượng "đạt" và chưa hết hạn; lô đã giữ hết tồn chưa
  giữ vẫn hợp lệ cho yêu cầu này.
  WHERE có lô không còn đủ điều kiện, THE system SHALL xử lý theo UC05-14 và SHALL
  NOT cho phép xác nhận bàn giao theo phiếu xuất hiện tại. WHEN mọi lô vẫn
  đủ điều kiện và nhân viên kho xác nhận đã bàn giao hàng cho shipper, kèm tên
  shipper và thời điểm bàn giao, THE system SHALL chuyển yêu cầu và phiếu xuất sang
  "đã xuất kho", giảm tồn hiện có của từng lô bằng số lượng thực xuất, giảm số
  lượng đã giữ bằng số lượng đã phân bổ và ghi dòng sổ kho loại "xuất kho".
- **UC05-11**: THE system SHALL ghi nhận chênh lệch giữa số lượng đặt và số lượng
  thực xuất của từng sản phẩm để nghiệp vụ bán hàng đọc, và SHALL NOT sửa dữ liệu đơn
  hàng.
- **UC05-12**: THE system SHALL hiển thị danh sách yêu cầu xuất kho với lọc theo mã
  đơn hàng, ngày tạo và trạng thái; chi tiết gồm sản phẩm, số lượng đặt, đã phân
  bổ, thực đóng, thực xuất, thông tin giao hàng và trạng thái.
- **UC05-13**: WHERE người dùng không có quyền thực hiện thao tác, THE system SHALL
  từ chối với lỗi AUTHORIZATION_DENIED.
- **UC05-14**: WHERE kiểm tra trước bàn giao phát hiện lô đã phân bổ hết hạn, không
  còn "đạt" hoặc không còn ở trạng thái "đang lưu", hoặc nhân viên kho cách ly lô
  đang được giữ theo UC04-08, THE system SHALL xử lý mọi yêu cầu bị ảnh hưởng đang
  "đã phân bổ" hoặc "chờ xuất". Với yêu cầu "chờ xuất", THE system SHALL đánh dấu
  phiếu xuất hiện tại là "không còn hiệu lực" kèm lý do và thời điểm. THE system
  SHALL hủy phân bổ và giải phóng số lượng đã giữ của lô không hợp lệ, rồi tự phân
  bổ lại đúng số lượng đó từ các lô đủ điều kiện theo BR-003 và BR-005 trên giá trị
  tồn mới nhất. WHERE đủ hàng thay thế cho mọi dòng, THE system SHALL giữ hoặc
  chuyển yêu cầu về "đã phân bổ" và xóa số lượng thực đóng của lô không hợp lệ;
  nhân viên kho SHALL lấy, đóng phần thay thế và lập phiếu xuất mới nếu phiếu cũ
  không còn hiệu lực. WHERE không đủ hàng thay thế cho bất kỳ dòng nào, THE system
  SHALL giải phóng toàn bộ số lượng đã giữ của yêu cầu, xóa số lượng thực đóng,
  ghi báo cáo thiếu hàng và chuyển yêu cầu sang "thiếu hàng". Các yêu cầu bị ảnh
  hưởng SHALL được xử lý theo thời điểm tạo tăng dần, rồi mã yêu cầu tăng dần.
  Toàn bộ việc đổi trạng thái và thay đổi phân bổ SHALL được lưu cùng thao tác
  phát hiện hoặc cách ly; việc xử lý SHALL không thay đổi tồn hiện có hoặc ghi dòng
  sổ kho.

### UC06 — Nhận hàng trả lại

- **UC06-01**: WHEN nhân viên kho nhận hàng trả lại, THE system SHALL cho phép lập
  phiếu nhận hàng trả gồm mã đơn hàng gốc (nếu có), thời điểm nhận và từng dòng
  (sản phẩm, lô gốc nếu xác định được, số lượng thực nhận lại, hạn sử dụng, khu vực
  lưu trữ, kết quả kiểm tra chất lượng "đạt" hoặc "không đạt", tình trạng bao bì,
  nhiệt độ đo, ghi chú kiểm tra); kết quả chất lượng phải xét cả tình trạng bao bì.
  Phiếu ở trạng thái "chờ xử lý".
- **UC06-02**: WHILE phiếu ở trạng thái "chờ xử lý", hàng trả lại SHALL NOT được
  tính vào tồn hiện có, tồn chưa giữ hoặc tồn có thể xuất.
- **UC06-03**: WHEN quản lý quyết định xử lý cho từng dòng ("nhập lại kho", "cách
  ly", "tiêu hủy"), THE system SHALL ghi quyết định, người quyết định và thời điểm;
  WHEN mọi dòng đã có quyết định, THE system SHALL chuyển phiếu sang "đã xử lý".
- **UC06-04**: WHERE quản lý quyết định "nhập lại kho" cho dòng hàng trả đủ điều
  kiện theo UC06-05, THE system SHALL tự cấp mã lô duy nhất theo sản phẩm và tạo
  một lô mới với số lượng hiện có bằng số lượng thực nhận lại, số lượng đã giữ bằng
  0, trạng thái "đang lưu", chất lượng "đạt", hạn sử dụng và khu vực lưu trữ của
  dòng, và ghi dòng sổ kho loại "nhập trả lại" bằng số lượng thực nhận lại.
- **UC06-05**: WHERE hàng trả có kết quả kiểm tra chất lượng "không đạt", đã hết hạn
  tại thời điểm quyết định, nhiệt độ đo nằm ngoài dải nhiệt độ của khu vực lưu trữ
  đã chọn, khu vực đó không còn "đang dùng", hoặc lô gốc (nếu xác định được) đã hết
  hạn hay đang cách ly, THE system SHALL NOT cho phép quyết định "nhập lại kho" và
  SHALL từ chối với lỗi INVALID_STATE; quản lý SHALL chọn "cách ly" hoặc "tiêu hủy".
- **UC06-06**: WHERE quyết định là "cách ly", THE system SHALL tạo lô mới từ dòng
  hàng trả với mã lô duy nhất do hệ thống cấp, số lượng hiện có bằng số lượng thực
  nhận lại, số lượng đã giữ bằng 0, trạng thái "đang lưu", chất lượng "cách ly",
  hạn sử dụng và khu vực lưu trữ của dòng, và ghi dòng sổ kho loại "nhập trả lại"
  bằng số lượng thực nhận lại; lô cách ly SHALL NOT được phân bổ hay xuất kho.
- **UC06-07**: WHERE quyết định là "tiêu hủy", THE system SHALL ghi dòng hàng trả là
  đã tiêu hủy, SHALL NOT tạo lô hay dòng sổ kho và SHALL NOT thay đổi tồn kho.
- **UC06-08**: THE system SHALL hiển thị danh sách phiếu nhận hàng trả với lọc theo
  mã đơn hàng, ngày nhận và trạng thái.
- **UC06-09**: WHERE người dùng không có quyền thực hiện thao tác, THE system SHALL
  từ chối với lỗi AUTHORIZATION_DENIED.

### UC07 — Kiểm kê

- **UC07-01**: WHEN nhân viên kho lập phiếu kiểm kê và chọn các lô đang lưu chưa
  thuộc phiếu kiểm kê nào ở trạng thái "nháp" hoặc "chờ duyệt", THE system SHALL
  tạo phiếu ở trạng thái "nháp" và ghi số lượng theo sổ của từng lô tại thời điểm
  lập. WHERE bất kỳ lô nào đã thuộc phiếu kiểm kê "nháp" hoặc "chờ duyệt", THE
  system SHALL từ chối với lỗi INVALID_STATE và không tạo phiếu mới.
- **UC07-02**: WHILE phiếu ở trạng thái "nháp", nhân viên kho SHALL được ghi số
  lượng thực tế của từng lô; THE system SHALL tính chênh lệch bằng số lượng thực tế
  trừ số lượng theo sổ.
- **UC07-03**: WHERE một dòng có chênh lệch khác 0, THE system SHALL yêu cầu chọn lý
  do ("hao hụt", "hư hỏng", "sai số cân", "khác") trước khi gửi duyệt và từ chối với
  lỗi INVALID_INPUT nếu thiếu lý do.
- **UC07-04**: WHEN nhân viên kho gửi phiếu đi duyệt, THE system SHALL chuyển phiếu
  sang "chờ duyệt"; sau đó phiếu không sửa được.
- **UC07-05**: WHEN quản lý duyệt phiếu "chờ duyệt", THE system SHALL cộng chênh lệch
  của từng lô vào tồn hiện có hiện tại của lô, ghi dòng sổ kho loại "điều chỉnh tăng"
  hoặc "điều chỉnh giảm" và chuyển phiếu sang "đã duyệt".
- **UC07-06**: WHERE việc duyệt làm tồn hiện có của một lô nhỏ hơn 0 hoặc nhỏ hơn số
  lượng đã giữ của lô, THE system SHALL từ chối với lỗi NEGATIVE_STOCK_NOT_ALLOWED và
  không thay đổi dữ liệu.
- **UC07-07**: WHERE quản lý từ chối phiếu "chờ duyệt" kèm lý do, THE system SHALL
  chuyển phiếu sang "bị từ chối" và không thay đổi tồn kho.
- **UC07-08**: THE system SHALL hiển thị danh sách phiếu kiểm kê với lọc theo ngày
  kiểm kê và trạng thái.
- **UC07-09**: WHERE người dùng không có quyền thực hiện thao tác, THE system SHALL
  từ chối với lỗi AUTHORIZATION_DENIED.

### UC08 — Hết hạn và tiêu hủy

- **UC08-01**: THE system SHALL hiển thị danh sách lô sắp hết hạn gồm các lô đang
  lưu còn hàng có hạn sử dụng trong 3 ngày tới tính cả hôm nay.
- **UC08-02**: THE system SHALL đánh dấu lô có hạn sử dụng trước hôm nay là "hết
  hạn"; lô hết hạn SHALL NOT được phân bổ hay xuất kho.
- **UC08-03**: WHEN nhân viên kho tạo yêu cầu tiêu hủy gồm ít nhất một dòng (lô, số
  lượng, lý do: "hết hạn", "hư hỏng", "hỏng bao bì") và mô tả bằng chứng, THE system
  SHALL tạo yêu cầu ở trạng thái "chờ duyệt". WHERE yêu cầu xử lý phần hỏng của lô
  đã cách ly theo UC04-08, dòng tiêu hủy SHALL tham chiếu lần cách ly đang còn hiệu
  lực tương ứng; WHERE lần cách ly đã được cho bán lại, THE system SHALL từ chối
  tham chiếu đó với lỗi INVALID_STATE.
- **UC08-04**: WHERE số lượng tiêu hủy của một lô lớn hơn tồn hiện có trừ số lượng
  đã giữ của lô, THE system SHALL từ chối với lỗi INSUFFICIENT_STOCK.
- **UC08-05**: WHEN quản lý duyệt yêu cầu "chờ duyệt", THE system SHALL giảm tồn
  hiện có của từng lô theo số lượng tiêu hủy, ghi dòng sổ kho loại "tiêu hủy" kèm lý
  do và chuyển yêu cầu sang "đã duyệt". WHERE dòng tiêu hủy gắn với lần cách ly
  theo UC04-08, phần tồn còn lại của lô SHALL tiếp tục ở trạng thái chất lượng
  "cách ly" cho đến khi quản lý kiểm tra và cho bán lại theo UC04-09.
- **UC08-06**: WHERE quản lý từ chối yêu cầu "chờ duyệt" kèm lý do, THE system SHALL
  chuyển yêu cầu sang "bị từ chối" và không thay đổi tồn kho.
- **UC08-07**: THE system SHALL hiển thị danh sách yêu cầu tiêu hủy với lọc theo lý
  do, ngày tạo và trạng thái.
- **UC08-08**: WHERE người dùng không có quyền thực hiện thao tác, THE system SHALL
  từ chối với lỗi AUTHORIZATION_DENIED.

### UC09 — Báo cáo kho

- **UC09-01**: THE system SHALL hiển thị bảng điều khiển gồm: tồn hiện có, tồn chưa
  giữ và tồn có thể xuất theo sản phẩm; danh sách sản phẩm tồn thấp; danh sách lô
  sắp hết hạn và lô đã hết hạn; số yêu cầu nhập kho chờ duyệt, phiếu nhập kho chờ duyệt,
  yêu cầu xuất kho chờ duyệt, phiếu kiểm kê chờ duyệt, yêu cầu tiêu hủy chờ duyệt
  và phiếu nhận hàng trả chờ xử lý.
- **UC09-02**: WHEN quản lý xem báo cáo nhập kho với lọc theo sản phẩm, nhà cung cấp
  và khoảng ngày nhận, THE system SHALL hiển thị theo từng sản phẩm số lượng được
  nhận và tổng giá mua, chỉ tính các phiếu nhập kho đã duyệt; tổng giá mua bằng tổng
  số lượng được nhận nhân giá mua mỗi đơn vị.
- **UC09-03**: WHEN quản lý xem báo cáo xuất kho với lọc theo sản phẩm, khoảng ngày
  xuất và mã đơn hàng, THE system SHALL hiển thị theo từng sản phẩm số lượng thực
  xuất, chỉ tính các yêu cầu xuất kho đã xuất kho.
- **UC09-04**: WHEN quản lý xem báo cáo tổn thất với lọc theo khoảng ngày, THE
  system SHALL hiển thị số lượng tổn thất theo từng sản phẩm và nguyên nhân: hư hỏng
  (tiêu hủy lý do hư hỏng), hết hạn (tiêu hủy lý do hết hạn), hỏng bao bì (tiêu hủy
  lý do hỏng bao bì) và chênh lệch kiểm kê âm; tổng cộng chỉ tính trên các sản phẩm
  cùng đơn vị.
- **UC09-05**: WHERE khoảng ngày của báo cáo không hợp lệ (ngày bắt đầu sau ngày kết
  thúc), THE system SHALL từ chối với lỗi INVALID_INPUT.
- **UC09-06**: WHERE người dùng không có vai trò quản lý, THE system SHALL từ chối với
  lỗi AUTHORIZATION_DENIED.

### Business Rules

* **BR-001 — Theo dõi theo đơn vị sản phẩm**: Mọi số lượng trong kho dùng đơn vị của
  sản phẩm do danh mục sản phẩm quy định: kg (chính xác đến gam) hoặc đơn vị đếm
  (số nguyên). Mỗi lô dùng đúng đơn vị của sản phẩm; không quy đổi đơn vị.
* **BR-002 — Ba loại tồn**: Tồn hiện có của sản phẩm là tổng số lượng hiện có của
  các lô đã được ghi nhận vào kho, kể cả lô cách ly hoặc hết hạn; lô chờ duyệt không
  được tính. Số lượng đã giữ của lô là số lượng đã phân bổ cho yêu cầu xuất kho chưa
  xuất. Tồn chưa giữ của mỗi lô bằng số lượng hiện có trừ số lượng đã giữ của lô và
  không nhỏ hơn 0; tồn chưa giữ của sản phẩm là tổng của các lô. Tồn có thể xuất
  của sản phẩm bằng tổng tồn chưa giữ của các lô đủ điều kiện phân bổ theo BR-003;
  lô không đủ điều kiện đóng góp 0.
* **BR-003 — Lô đủ điều kiện để phân bổ**: Lô đang lưu, chất lượng "đạt", chưa hết
  hạn và có tồn chưa giữ lớn hơn 0.
* **BR-004 — Hết hạn và sắp hết hạn**: Lô còn dùng đến hết ngày hạn sử dụng. Lô hết
  hạn từ ngày liền sau ngày hạn sử dụng. Lô sắp hết hạn là lô còn hàng có hạn sử dụng
  trong 3 ngày tới tính cả hôm nay.
* **BR-005 — Thứ tự phân bổ**: Trừ lô có hạn sử dụng sớm nhất trước; cùng hạn sử
  dụng thì ngày nhập sớm nhất trước; cùng ngày nhập thì mã lô xếp trước theo thứ tự
  chữ cái trước. Mỗi lô chỉ lấy trong phạm vi tồn chưa giữ của lô đó.
* **BR-006 — Trạng thái yêu cầu nhập kho**: "nháp" → "chờ duyệt" → "đã duyệt" hoặc
  "bị từ chối"; "đã duyệt" → "đã hoàn tất" khi phiếu nhập kho liên kết được duyệt;
  "nháp" hoặc "chờ duyệt" → "đã hủy"; "đã duyệt" → "đã hủy" chỉ khi chưa có phiếu
  nhập kho theo UC02-07.
* **BR-007 — Trạng thái phiếu nhập kho**: "nháp" → "chờ duyệt" → "đã duyệt" hoặc "bị
  từ chối". Một yêu cầu nhập kho đã duyệt chỉ có một phiếu nhập kho đang xử lý tại
  một thời điểm.
* **BR-008 — Trạng thái yêu cầu xuất kho**: "chờ duyệt" → "đã duyệt" hoặc "bị từ
  chối"; "đã duyệt" → "đã phân bổ" hoặc "thiếu hàng"; "thiếu hàng" → "đã phân bổ"
  hoặc "bị từ chối"; "đã phân bổ" → "chờ xuất"; "chờ xuất" → "đã xuất kho",
  "đã phân bổ" hoặc "thiếu hàng"; "đã phân bổ" → "thiếu hàng" khi lô đang giữ bị
  cách ly và không đủ hàng thay thế. Các bước quay lại hoặc chuyển sang "thiếu
  hàng" do lô không hợp lệ thực hiện theo UC05-14.
* **BR-009 — Sổ kho là nguồn sự thật**: Mọi thay đổi tồn hiện có tương ứng đúng một
  dòng sổ kho; tồn hiện có của lô luôn bằng tổng số lượng thay đổi của các dòng sổ
  kho của lô đó.
* **BR-010 — Không âm tồn và xử lý tuần tự**: Không thao tác nào được làm tồn hiện có
  nhỏ hơn 0 hoặc nhỏ hơn số lượng đã giữ. Khi nhiều yêu cầu cùng tác động đến một lô,
  hệ thống xử lý lần lượt trên giá trị mới nhất; không phân bổ vượt tồn có thể xuất.
* **BR-011 — Chênh lệch nhập kho**: Số lượng thiếu bằng số lượng dự kiến trừ số
  lượng thực nhận; số lượng được nhận bằng số lượng thực nhận trừ số lượng hư hỏng
  và số lượng từ chối.
* **BR-012 — Điều kiện nhận hàng vào kho**: Hạn sử dụng không trước ngày nhận; nhiệt
  độ đo nằm trong dải nhiệt độ của khu vực lưu trữ đã chọn.
* **BR-013 — Sức chứa khu vực**: Sức chứa và khối lượng đang lưu của khu vực tính bằng
  kg, chỉ tính các lô của sản phẩm theo kg; vượt sức chứa chỉ tạo cảnh báo, không chặn
  thao tác.
* **BR-014 — Hàng trả lại**: Mỗi dòng hàng trả được quyết định "nhập lại kho" hoặc
  "cách ly" tạo một lô riêng với mã duy nhất do hệ thống cấp, kèm tham chiếu lô gốc
  nếu xác định được. Dòng được quyết định "tiêu hủy" không tạo lô hay dòng sổ kho
  và không thay đổi tồn kho; hàng chờ quyết định không tính vào tồn kho.
* **BR-015 — Điều chỉnh kiểm kê**: Điều chỉnh bằng chênh lệch tại thời điểm đếm và
  được cộng vào tồn hiện có tại thời điểm duyệt. Mỗi lô chỉ được thuộc một phiếu
  kiểm kê ở trạng thái "nháp" hoặc "chờ duyệt" tại một thời điểm; khi nhiều người
  cùng lập phiếu cho một lô, chỉ một phiếu được tạo. Sau khi phiếu được duyệt hoặc
  từ chối, lô mới được chọn vào phiếu kiểm kê khác.
* **BR-016 — Giới hạn tiêu hủy**: Chỉ tiêu hủy trong phạm vi tồn hiện có trừ số
  lượng đã giữ. Lô hết hạn hoặc được cách ly khi đang giữ cho đơn hàng chỉ được
  tiêu hủy phần đã giữ sau khi số lượng đó được giải phóng theo UC05-14. Với lô
  cách ly do phát hiện phần hỏng trong kho, phần còn lại chỉ được cho bán lại sau
  khi phần hỏng đã được tiêu hủy qua yêu cầu được duyệt và được quản lý kiểm tra
  đạt theo UC04-09.
* **BR-017 — Duyệt không đảo ngược**: Chứng từ đã duyệt không được sửa nội dung hoặc
  xóa; quyết định duyệt và lịch sử được giữ lại. Riêng yêu cầu nhập kho đã duyệt
  nhưng chưa có phiếu nhập kho được chuyển sang "đã hủy" kèm lý do theo UC02-07 mà
  không sửa nội dung hoặc xóa quyết định duyệt. Sai sót về tồn kho được xử lý bằng
  chứng từ mới (phiếu kiểm kê, yêu cầu tiêu hủy).
* **BR-018 — Tách kho và bán hàng**: Feature này chỉ đọc đơn hàng đã xác nhận và ghi
  số lượng thực xuất; không sửa dữ liệu đơn hàng hay số lượng sản phẩm dùng cho bán
  hàng.
* **BR-019 — Dung sai số lượng thực đóng**: Dung sai là phần trăm do quản lý cấu hình
  ở UC01, áp dụng cho cả kho. Với sản phẩm theo kg, tổng số lượng thực đóng phải nằm
  trong khoảng từ 100% trừ dung sai đến 100% cộng dung sai so với số lượng đặt. Với
  sản phẩm theo đơn vị đếm, số lượng thực đóng phải bằng số lượng đặt.
* **BR-020 — Một đơn hàng một yêu cầu xuất kho**: Mỗi đơn hàng chỉ có một yêu cầu
  xuất kho đang xử lý tại một thời điểm.
* **BR-021 — Cách ly và cho bán lại lô đang lưu**: Nhân viên kho được cách ly ngay
  cả lô đang lưu khi phát hiện hư hỏng, không cần duyệt trước. Cách ly hoặc cho bán
  lại chỉ đổi trạng thái chất lượng, không đổi tồn hiện có và không ghi dòng sổ kho;
  mọi lần đổi trạng thái phải có lịch sử người thực hiện, thời điểm và lý do hoặc
  kết quả kiểm tra. Chỉ quản lý được cho bán lại phần còn đạt sau khi phần hỏng của
  lần cách ly đã được tiêu hủy qua yêu cầu được duyệt; lô hết hạn hoặc không đạt
  điều kiện bảo quản tiếp tục bị cách ly. Lô tạo từ hàng trả ở trạng thái "cách ly"
  theo UC06-06 không thuộc luồng cho bán lại này.

### Validation Rules

* **VR-001 — `Thông tin kho`**
  * Rule: `Tên bắt buộc, 1–200 ký tự; địa chỉ tối đa 500 ký tự; điện thoại tối đa 20
    ký tự.`
  * Expected result: `Từ chối với INVALID_INPUT.`
* **VR-002 — `Khu vực lưu trữ`**
  * Rule: `Tên bắt buộc, 1–100 ký tự và không trùng khu vực chưa xóa; loại thuộc tươi,
    mát, cấp đông; nhiệt độ tối thiểu nhỏ hơn nhiệt độ tối đa; sức chứa lớn hơn 0.`
  * Expected result: `Từ chối với INVALID_INPUT.`
* **VR-003 — `Mức tồn tối thiểu`**
  * Rule: `Số không âm theo đơn vị của sản phẩm; sản phẩm tồn tại.`
  * Expected result: `Từ chối với INVALID_INPUT hoặc PRODUCT_NOT_FOUND.`
* **VR-004 — `Yêu cầu nhập kho`**
  * Rule: `Nhà cung cấp tồn tại; ngày giao dự kiến không trước ngày tạo; có ít nhất một
    dòng; không có hai dòng cùng sản phẩm.`
  * Expected result: `Từ chối với SUPPLIER_NOT_FOUND hoặc INVALID_INPUT.`
* **VR-005 — `Dòng yêu cầu nhập kho`**
  * Rule: `Sản phẩm tồn tại; số lượng dự kiến lớn hơn 0, với sản phẩm theo kg tối đa
    ba chữ số thập phân và với sản phẩm theo đơn vị đếm là số nguyên; giá mua là số
    nguyên không âm.`
  * Expected result: `Từ chối với PRODUCT_NOT_FOUND hoặc INVALID_INPUT.`
* **VR-006 — `Lý do từ chối hoặc hủy`**
  * Rule: `Bắt buộc, 1–500 ký tự.`
  * Expected result: `Từ chối với INVALID_INPUT.`
* **VR-007 — `Dòng phiếu nhập kho`**
  * Rule: `Mã lô bắt buộc, 1–50 ký tự và không trùng mã lô của lô chưa hủy cùng sản
    phẩm; ngày sản xuất hoặc đóng gói không sau ngày nhận; hạn sử dụng không trước
    ngày nhận; khu vực lưu trữ đang dùng.`
  * Expected result: `Từ chối với INVALID_INPUT, DUPLICATE_BATCH_CODE,
    INVALID_EXPIRY_DATE hoặc STORAGE_AREA_NOT_AVAILABLE.`
* **VR-008 — `Số lượng phiếu nhập kho`**
  * Rule: `Thực nhận, hư hỏng, từ chối không âm và đúng độ chính xác của đơn vị sản
    phẩm; thực nhận không vượt số lượng dự kiến; hư hỏng cộng từ chối không vượt thực
    nhận.`
  * Expected result: `Từ chối với INVALID_INPUT.`
* **VR-009 — `Yêu cầu xuất kho`**
  * Rule: `Đơn hàng tồn tại và đã xác nhận; đơn hàng chưa có yêu cầu xuất kho đang xử
    lý; mỗi dòng có số lượng đặt lớn hơn 0 theo đơn vị của sản phẩm.`
  * Expected result: `Từ chối với ORDER_NOT_CONFIRMED, INVALID_STATE hoặc
    INVALID_INPUT.`
* **VR-010 — `Số lượng thực đóng`**
  * Rule: `Lớn hơn 0 và đúng độ chính xác của đơn vị sản phẩm; nếu vượt số lượng đã
    phân bổ hiện tại của lô thì phải phân bổ, giữ bổ sung thành công theo UC05-07
    trước khi lưu. Số lượng thực đóng không vượt số lượng đã phân bổ sau bổ sung.`
  * Expected result: `Từ chối với INVALID_INPUT hoặc QUANTITY_LIMIT_EXCEEDED.`
* **VR-011 — `Dòng phiếu nhận hàng trả`**
  * Rule: `Số lượng thực nhận lại lớn hơn 0; kết quả kiểm tra chất lượng thuộc "đạt"
    hoặc "không đạt"; tình trạng bao bì và nhiệt độ đo bắt buộc; hạn sử dụng và khu
    vực lưu trữ bắt buộc khi không có lô gốc.`
  * Expected result: `Từ chối với INVALID_INPUT.`
* **VR-012 — `Phiếu kiểm kê`**
  * Rule: `Có ít nhất một lô đang lưu; số lượng thực tế không âm; dòng có chênh lệch
    khác 0 phải có lý do; không chọn trùng lô trong cùng phiếu hoặc chọn lô đã thuộc
    phiếu kiểm kê "nháp" hay "chờ duyệt" khác.`
  * Expected result: `Từ chối với INVALID_INPUT nếu dữ liệu dòng không hợp lệ;
    INVALID_STATE nếu lô đã thuộc phiếu kiểm kê đang xử lý.`
* **VR-013 — `Yêu cầu tiêu hủy`**
  * Rule: `Có ít nhất một dòng; lô tồn tại; số lượng lớn hơn 0 và không vượt tồn hiện
    có trừ đã giữ; lý do thuộc hết hạn, hư hỏng, hỏng bao bì; mô tả bằng chứng bắt
    buộc, tối đa 1.000 ký tự.`
  * Expected result: `Từ chối với INVALID_INPUT, DOCUMENT_NOT_FOUND hoặc
    INSUFFICIENT_STOCK.`
* **VR-014 — `Dung sai số lượng thực đóng`**
  * Rule: `Số nguyên từ 0 đến 100, đơn vị phần trăm.`
  * Expected result: `Từ chối với INVALID_INPUT.`
* **VR-015 — `Cách ly và kiểm tra cho bán lại`**
  * Rule: `Khi cách ly theo UC04-08, lô phải đang lưu, chất lượng đạt và có tồn hiện
    có lớn hơn 0; lý do và bằng chứng cách ly bắt buộc. Cho bán lại cần có dòng
    tiêu hủy đã duyệt gắn với lần cách ly hiện tại, không còn dòng tiêu hủy chờ
    duyệt gắn với lần đó,
    phần còn lại được kiểm tra đạt chất lượng và bao bì, chưa hết hạn, khu vực đang
    dùng và nhiệt độ đo nằm trong dải của khu vực.`
  * Expected result: `Từ chối với INVALID_INPUT nếu thiếu lý do, bằng chứng hoặc
    dữ liệu kiểm tra; INVALID_STATE nếu lô hay điều kiện cho bán lại không hợp lệ.`

---

## 4. Non-functional Requirements

### Performance

* **NFR-001**: Danh sách tồn kho (UC04) với tối đa 5.000 lô có thời gian phản hồi P95
  không quá 1 giây.
* **NFR-002**: Các thao tác tạo, gửi duyệt và duyệt chứng từ có thời gian phản hồi
  P95 không quá 2 giây.
* **NFR-003**: Báo cáo (UC09) với tối đa 200.000 dòng sổ kho có thời gian phản hồi
  P95 không quá 3 giây.

### Security

* **NFR-004**: Mọi thao tác và truy vấn của feature này được kiểm tra quyền ở phía
  máy chủ trước khi đọc hoặc thay đổi dữ liệu.
* **NFR-005**: Mỗi quyết định duyệt, từ chối, hủy và quyết định xử lý hàng trả lại
  ghi rõ người thực hiện và thời điểm.
* **NFR-006**: Thông tin giao hàng của khách chỉ hiển thị cho quản lý và nhân viên
  kho trong chi tiết yêu cầu xuất kho; không ghi thông tin này vào nhật ký hệ thống.
* **NFR-007**: Dữ liệu đầu vào được kiểm tra và giới hạn độ dài trước khi xử lý.

### Reliability

* **NFR-008**: Mỗi thao tác duyệt lưu toàn bộ thay đổi (trạng thái chứng từ, tồn
  kho, sổ kho) như một thao tác duy nhất: hoặc tất cả được lưu, hoặc không có gì được
  lưu.
* **NFR-009**: Tồn hiện có không bao giờ âm và không nhỏ hơn số lượng đã giữ, kể cả
  khi nhiều yêu cầu phân bổ cùng tác động đến một lô.
* **NFR-010**: Dòng sổ kho đã ghi không bị mất hoặc thay đổi bởi lỗi xảy ra sau đó.

### Availability / Scalability

* **NFR-011**: Feature hỗ trợ tối đa 5.000 lô, 50 khu vực lưu trữ và 200.000 dòng sổ
  kho mà vẫn đạt NFR-001 đến NFR-003.
* **NFR-012**: N/A — tính sẵn sàng do hạ tầng chung của hệ thống quyết định; feature
  này không có yêu cầu riêng.

### Other Constraints

* **NFR-013**: Số lượng hiển thị kèm đơn vị của sản phẩm: kg với ba chữ số thập phân,
  đơn vị đếm là số nguyên; nhiệt độ hiển thị với một chữ số thập phân kèm đơn vị °C;
  tiền hiển thị bằng Việt Nam Đồng không có số thập phân.
* **NFR-014**: Ngày và thời điểm hiển thị theo giờ địa phương tại Việt Nam (UTC+7);
  thông báo lỗi hiển thị bằng tiếng Việt, không hiển thị chi tiết kỹ thuật nội bộ.

---

## 5. Data Model

`warehouse` (thông tin kho):
`name, address, phone, operating_status (đang hoạt động, tạm dừng),
packed_quantity_tolerance_percent`.
Persistent. Một bản ghi duy nhất cho kho của freshmeat.

`storage_area` (khu vực lưu trữ):
`id, name, type (tươi, mát, cấp đông), min_temperature_c, max_temperature_c,
capacity_kg, status (đang dùng, ngừng dùng)`.
Persistent. Khối lượng đang lưu được suy ra từ các lô theo kg, không lưu riêng.

`product_stock_setting` (mức tồn tối thiểu theo sản phẩm):
`product_id, min_stock_quantity`.
Persistent. Một bản ghi cho mỗi sản phẩm có đặt mức.

`inbound_request` (yêu cầu nhập kho):
`id, supplier_id, expected_delivery_date, supplier_response (chưa phản hồi, đã nhận,
từ chối), confirmed_delivery_date, status (nháp, chờ duyệt, đã duyệt, bị từ chối,
đã hoàn tất, đã hủy), reject_reason, cancel_reason, lines (product_id,
expected_quantity, purchase_price_per_unit), created_by, created_at, submitted_at,
decided_by, decided_at, cancelled_by, cancelled_at`.
Persistent. Sau khi gửi duyệt, không sửa nhà cung cấp, ngày giao dự kiến hoặc các
dòng hàng; phản hồi nhà cung cấp, ngày giao xác nhận, trạng thái, lý do hủy và thông
tin quyết định được cập nhật theo UC02. Không xóa yêu cầu hoặc thông tin duyệt.

`goods_receipt` (phiếu nhập kho):
`id, inbound_request_id, received_date, status (nháp, chờ duyệt, đã duyệt, bị từ
chối), reject_reason, lines (product_id, expected_quantity, purchase_price_per_unit,
actual_quantity, missing_quantity, damaged_quantity, rejected_quantity,
accepted_quantity, batch_id, quality_result, packaging_condition, temperature_c,
note), created_by, created_at, decided_by, decided_at`.
Persistent. Nội dung phiếu không sửa sau khi gửi duyệt; trạng thái, lý do từ chối
và thông tin quyết định được cập nhật theo UC03. `accepted_quantity` ở dòng phiếu
không làm tăng tồn kho trước khi duyệt. Phiếu đã duyệt không bị xóa.

`batch` (lô hàng):
`id, product_id, batch_code, production_date, expiry_date, supplier_id,
storage_area_id, on_hand_quantity, reserved_quantity, storage_status (chờ duyệt,
đang lưu, đã hủy), quality_status (đạt, cách ly), origin_batch_id (với lô từ hàng trả
lại), created_at`.
Persistent. Ràng buộc: (`product_id`, `batch_code`) duy nhất trên các lô chưa hủy;
`on_hand_quantity` không nhỏ hơn 0 và không nhỏ hơn `reserved_quantity`. Trạng thái
"hết hạn" và "hết hàng" được suy ra từ `expiry_date`, `on_hand_quantity` và ngày hiện
tại, không lưu riêng. Lô nhập kho ở trạng thái "chờ duyệt" có `on_hand_quantity = 0`
và `reserved_quantity = 0`; khi phiếu nhập được duyệt, tồn hiện có tăng bằng
`accepted_quantity` trên dòng phiếu và được ghi vào sổ kho. Lô từ hàng trả được hệ
thống cấp `batch_code` duy nhất theo sản phẩm, có `on_hand_quantity` bằng số lượng
thực nhận lại và `reserved_quantity = 0` khi quản lý quyết định nhập lại hoặc cách
ly; lô cách ly không góp vào tồn có thể xuất.

`batch_quality_event` (lịch sử chất lượng lô):
`id, batch_id, event_type (cách ly, cho bán lại), quarantine_event_id (với sự kiện
cho bán lại), reason, evidence_note, quality_result, packaging_condition,
temperature_c, inspection_note, actor_id, created_at`.
Persistent. Chỉ thêm, không sửa, không xóa. Sự kiện cách ly theo UC04-08 đánh dấu
lần cách ly hiện tại; dòng tiêu hủy phần hỏng tham chiếu sự kiện này. Sự kiện cho
bán lại ghi kết quả kiểm tra phần tồn sau tiêu hủy và tham chiếu đúng lần cách ly.
Đổi trạng thái chất lượng không tạo dòng sổ kho.

`stock_ledger_entry` (dòng sổ kho):
`id, batch_id, entry_type (nhập kho, xuất kho, nhập trả lại, điều chỉnh tăng, điều
chỉnh giảm, tiêu hủy), quantity_change (có dấu), on_hand_after_quantity, reason,
reference_type (phiếu nhập kho, phiếu xuất kho, phiếu nhận hàng trả, phiếu kiểm kê,
yêu cầu tiêu hủy), reference_id, actor_id, created_at`.
Persistent. Chỉ thêm, không sửa, không xóa.

`outbound_request` (yêu cầu xuất kho):
`id, order_reference, delivery_info (tên người nhận, điện thoại, địa chỉ), status
(chờ duyệt, đã duyệt, bị từ chối, thiếu hàng, đã phân bổ, chờ xuất, đã xuất kho),
reject_reason, shortage_note, lines (product_id, ordered_quantity, allocations
(batch_id, allocated_quantity, packed_quantity)), created_by, created_at,
decided_by, decided_at`.
Persistent. Không sửa thông tin lấy từ đơn hàng sau khi tạo; trạng thái, báo cáo thiếu
hàng, phân bổ và số lượng thực đóng được cập nhật theo UC05.

`goods_issue_note` (phiếu xuất kho):
`id, outbound_request_id, order_reference, status (chờ xuất, không còn hiệu lực, đã
xuất kho), lines (product_id, batch_id, dispatched_quantity), shipper_name,
handed_over_at, confirmed_by, invalidated_reason, invalidated_at`.
Persistent. Nội dung dòng không sửa và phiếu không bị xóa; trạng thái cùng thông
tin bàn giao hoặc vô hiệu hóa được cập nhật theo UC05.

`goods_return` (phiếu nhận hàng trả):
`id, order_reference, received_at, status (chờ xử lý, đã xử lý), lines (product_id,
origin_batch_id, actual_quantity, expiry_date, storage_area_id, quality_result (đạt,
không đạt), packaging_condition, temperature_c, inspection_note, decision (nhập lại
kho, cách ly, tiêu hủy), created_batch_id, decided_by, decided_at), created_by`.
Persistent.

`inventory_count` (phiếu kiểm kê):
`id, counted_at, status (nháp, chờ duyệt, đã duyệt, bị từ chối), reject_reason,
lines (batch_id, system_quantity, actual_quantity, difference_quantity, reason (hao
hụt, hư hỏng, sai số cân, khác)), created_by, created_at, decided_by, decided_at`.
Persistent. Nội dung phiếu không sửa sau khi gửi duyệt; trạng thái, lý do từ chối
và thông tin quyết định được cập nhật theo UC07. Phiếu đã duyệt không bị xóa. Một
lô chỉ xuất hiện trong tối đa một phiếu "nháp" hoặc "chờ duyệt" tại một thời điểm.

`disposal_request` (yêu cầu tiêu hủy):
`id, status (chờ duyệt, đã duyệt, bị từ chối), reject_reason, lines (batch_id,
quantity, reason (hết hạn, hư hỏng, hỏng bao bì), evidence_note,
quarantine_event_id (khi xử lý phần hỏng của lô cách ly theo UC04-08)), created_by,
created_at, decided_by, decided_at`.
Persistent. Nội dung yêu cầu không sửa sau khi tạo; trạng thái, lý do từ chối và
thông tin quyết định được cập nhật theo UC08. Yêu cầu đã duyệt không bị xóa.

## 6. Error Handling

### ERR-001 — AUTHORIZATION_DENIED

* Condition: `Người dùng chưa đăng nhập hoặc không có vai trò phù hợp với thao tác.`
* System response: `Từ chối, không đọc hay thay đổi dữ liệu; trả mã lỗi
  AUTHORIZATION_DENIED kèm thông báo "Bạn không có quyền thực hiện thao tác này".`
* Retry / recovery: `Không tự thử lại; đăng nhập bằng tài khoản có quyền phù hợp.`

### ERR-002 — INVALID_INPUT

* Condition: `Thiếu hoặc vượt độ dài các trường bắt buộc; số lượng, nhiệt độ, sức
  chứa, dung sai không hợp lệ; phiếu không có dòng nào; thiếu lý do khi bắt buộc.`
* System response: `Từ chối toàn bộ thao tác; trả INVALID_INPUT kèm trường bị lỗi.`
* Retry / recovery: `Người dùng sửa trường bị lỗi rồi gửi lại.`

### ERR-003 — INVALID_STATE

* Condition: `Thao tác không phù hợp với trạng thái hiện tại: sửa hay hủy yêu cầu
  nhập kho không còn ở trạng thái cho phép, tạo phiếu nhập khi yêu cầu đã có phiếu
  đang xử lý, tạo yêu cầu xuất khi đơn hàng đã có yêu cầu đang xử lý, nhập lại kho
  hàng trả không đủ điều kiện theo UC06-05, lập phiếu kiểm kê cho lô đã thuộc phiếu
  "nháp" hoặc "chờ duyệt", cho bán lại lô chưa xử lý xong phần hỏng hoặc không đạt
  kiểm tra lại, xóa khu vực còn lô đang lưu, xác
  nhận xuất bằng phiếu xuất không còn hiệu lực.`
* System response: `Từ chối, không thay đổi dữ liệu; trả INVALID_STATE kèm trạng
  thái hiện tại.`
* Retry / recovery: `Người dùng chọn thao tác phù hợp với trạng thái hiện tại.`

### ERR-004 — DOCUMENT_NOT_FOUND

* Condition: `Yêu cầu, phiếu hoặc lô được tham chiếu không tồn tại.`
* System response: `Từ chối; trả DOCUMENT_NOT_FOUND kèm mã tham chiếu bị lỗi.`
* Retry / recovery: `Người dùng chọn lại đối tượng còn tồn tại.`

### ERR-005 — PRODUCT_NOT_FOUND

* Condition: `Mã sản phẩm không tồn tại trong danh mục sản phẩm.`
* System response: `Từ chối; trả PRODUCT_NOT_FOUND kèm dòng bị lỗi.`
* Retry / recovery: `Người dùng chọn sản phẩm hợp lệ rồi gửi lại.`

### ERR-006 — SUPPLIER_NOT_FOUND

* Condition: `Mã nhà cung cấp không tồn tại trong danh mục nhà cung cấp.`
* System response: `Từ chối; trả SUPPLIER_NOT_FOUND.`
* Retry / recovery: `Người dùng chọn nhà cung cấp hợp lệ rồi gửi lại.`

### ERR-007 — STORAGE_AREA_NOT_AVAILABLE

* Condition: `Khu vực lưu trữ không tồn tại hoặc đã ngừng dùng.`
* System response: `Từ chối; trả STORAGE_AREA_NOT_AVAILABLE kèm dòng bị lỗi.`
* Retry / recovery: `Người dùng chọn khu vực đang dùng rồi gửi lại.`

### ERR-008 — DUPLICATE_BATCH_CODE

* Condition: `Mã lô trùng với mã lô của lô chưa hủy cùng sản phẩm.`
* System response: `Từ chối toàn bộ thao tác; trả DUPLICATE_BATCH_CODE kèm dòng bị
  lỗi.`
* Retry / recovery: `Người dùng đổi mã lô rồi gửi lại.`

### ERR-009 — INVALID_EXPIRY_DATE

* Condition: `Hạn sử dụng của dòng nhập trước ngày nhận.`
* System response: `Từ chối; trả INVALID_EXPIRY_DATE kèm dòng bị lỗi.`
* Retry / recovery: `Người dùng sửa hạn sử dụng hoặc ghi số hàng vào số lượng từ
  chối.`

### ERR-010 — TEMPERATURE_OUT_OF_RANGE

* Condition: `Nhiệt độ đo nằm ngoài dải nhiệt độ của khu vực lưu trữ đã chọn trong
  khi dòng vẫn có số lượng được nhận.`
* System response: `Từ chối; trả TEMPERATURE_OUT_OF_RANGE kèm dải nhiệt độ của khu
  vực.`
* Retry / recovery: `Người dùng ghi số hàng không đạt vào số lượng từ chối hoặc đổi
  khu vực lưu trữ phù hợp.`

### ERR-011 — ORDER_NOT_CONFIRMED

* Condition: `Đơn hàng không tồn tại hoặc chưa được xác nhận.`
* System response: `Từ chối, không tạo yêu cầu xuất kho; trả ORDER_NOT_CONFIRMED.`
* Retry / recovery: `Chờ nghiệp vụ bán hàng xác nhận đơn rồi tạo lại.`

### ERR-012 — QUANTITY_LIMIT_EXCEEDED

* Condition: `Số lượng thực đóng vượt số lượng đã phân bổ của lô và không thể phân
  bổ bổ sung theo UC05-07; khi hoàn tất đóng hàng, tổng số lượng thực đóng của sản
  phẩm theo kg nằm ngoài dung sai đã cấu hình hoặc tổng của sản phẩm theo đơn vị đếm
  khác số lượng đặt.`
* System response: `Từ chối; trả QUANTITY_LIMIT_EXCEEDED kèm lô hoặc sản phẩm bị lỗi
  và giới hạn tương ứng.`
* Retry / recovery: `Người dùng xác nhận lại hoặc sửa số lượng thực đóng rồi gửi
  lại.`

### ERR-013 — INSUFFICIENT_STOCK

* Condition: `Số lượng tiêu hủy lớn hơn tồn hiện có trừ số lượng đã giữ của lô.`
* System response: `Từ chối toàn bộ thao tác; trả INSUFFICIENT_STOCK kèm lô và số
  lượng có thể tiêu hủy.`
* Retry / recovery: `Người dùng sửa số lượng tiêu hủy rồi gửi lại.`

### ERR-014 — NEGATIVE_STOCK_NOT_ALLOWED

* Condition: `Việc duyệt phiếu kiểm kê làm tồn hiện có của lô nhỏ hơn 0 hoặc nhỏ hơn
  số lượng đã giữ của lô.`
* System response: `Từ chối toàn bộ thao tác duyệt; trả NEGATIVE_STOCK_NOT_ALLOWED
  kèm lô bị lỗi.`
* Retry / recovery: `Lập phiếu kiểm kê mới với số liệu cập nhật.`

### Error Requirements

* `WHERE xảy ra bất kỳ lỗi ERR-001 đến ERR-014, THE system SHALL không thay đổi tồn kho, trạng thái chứng từ hay sổ kho.`

* `WHERE một thao tác bị từ chối vì nhiều trường không hợp lệ, THE system SHALL báo tất cả các trường bị lỗi trong cùng một phản hồi.`

* `WHERE hệ thống gặp lỗi không dự kiến trong lúc xử lý thao tác ghi, THE system SHALL hủy bỏ toàn bộ thay đổi của thao tác đó và báo lỗi chung, không để lại dữ liệu một nửa.`

---

## 7. Acceptance Criteria

### AC-001 — Cập nhật thông tin kho

**Given** kho có tên "Kho freshmeat", địa chỉ "01 Lê Lợi" và trạng thái vận hành
"đang hoạt động"

**When** quản lý đổi địa chỉ và điện thoại của kho

**Then** phần cấu hình kho hiển thị địa chỉ và điện thoại mới; trạng thái vận hành
không đổi

**And when** nhân viên kho gửi cập nhật thông tin kho

**Then** nhận AUTHORIZATION_DENIED; thông tin kho không thay đổi

### AC-002 — Quản lý khu vực lưu trữ

**Given** khu vực "Cấp đông 1" (cấp đông, từ −22 đến −18 °C, sức chứa 500 kg) đang
lưu 120 kg

**When** quản lý thêm khu vực "Mát 2" loại mát, từ 0 đến 4 °C, sức chứa 200 kg

**Then** "Mát 2" ở trạng thái "đang dùng" và hiện trong danh sách khu vực

**And when** quản lý xóa "Cấp đông 1"

**Then** nhận INVALID_STATE; "Cấp đông 1" vẫn còn

**And when** quản lý ngừng dùng "Mát 2" và nhân viên kho ghi "Mát 2" cho một dòng
phiếu nhập kho

**Then** nhận STORAGE_AREA_NOT_AVAILABLE

### AC-003 — Đánh dấu tồn thấp

**Given** sản phẩm "Thịt bò nạm" có mức tồn tối thiểu 20 kg và tồn có thể xuất
12 kg; sản phẩm "Sườn heo" có mức 15 kg và tồn có thể xuất 15 kg

**When** nhân viên kho mở danh sách tồn kho

**Then** "Thịt bò nạm" được đánh dấu "tồn thấp"; "Sườn heo" không được đánh dấu

### AC-004 — Tạo và gửi duyệt yêu cầu nhập kho

**Given** nhân viên kho đã đăng nhập

**When** nhân viên kho tạo yêu cầu nhập kho với nhà cung cấp "Thịt sạch Anpha",
ngày giao dự kiến 2026-12-25 và một dòng "Thịt bò nạm" 100 kg giá 250000 mỗi kg

**Then** yêu cầu ở trạng thái "nháp", phản hồi nhà cung cấp "chưa phản hồi", thành
tiền dự kiến 25.000.000

**And when** nhân viên kho gửi yêu cầu đi duyệt rồi sửa số lượng dự kiến

**Then** yêu cầu ở trạng thái "chờ duyệt"; lần sửa nhận INVALID_STATE và số lượng dự
kiến không đổi

### AC-005 — Duyệt và từ chối yêu cầu nhập kho

**Given** hai yêu cầu R1 và R2 đều ở trạng thái "chờ duyệt"

**When** quản lý duyệt R1 và từ chối R2 với lý do "Giá mua cao hơn thị trường"

**Then** R1 ở trạng thái "đã duyệt" kèm người duyệt và thời điểm; R2 ở trạng thái "bị
từ chối" kèm lý do

**And when** nhân viên kho tạo phiếu nhập kho từ R2

**Then** nhận INVALID_STATE

**And when** nhân viên kho gửi thao tác duyệt R1

**Then** nhận AUTHORIZATION_DENIED

### AC-006 — Hủy yêu cầu nhập kho

**Given** R1 ở trạng thái "đã duyệt", có một dòng 20 kg giá 200000 mỗi kg, đã ghi
người duyệt và thời điểm duyệt, chưa có phiếu nhập kho; R2 ở trạng thái "đã duyệt"
và đã có phiếu nhập kho "chờ duyệt"

**When** nhân viên kho hủy R1 với lý do "Nhà cung cấp không giao được"

**Then** R1 ở trạng thái "đã hủy" kèm lý do, người hủy và thời điểm hủy; dòng 20 kg
giá 200000 mỗi kg, người duyệt và thời điểm duyệt được giữ nguyên; R1 vẫn xem được
trong lịch sử

**And when** nhân viên kho hủy R2

**Then** nhận INVALID_STATE; R2 vẫn ở trạng thái "đã duyệt"

### AC-007 — Lọc yêu cầu nhập kho

**Given** ba yêu cầu: A (Anpha, chờ duyệt), B (Anpha, đã duyệt), C (Benfood, đã
duyệt)

**When** nhân viên kho lọc theo nhà cung cấp Anpha

**Then** danh sách chỉ có A và B

**And when** nhân viên kho lọc thêm trạng thái "đã duyệt"

**Then** danh sách chỉ có B

### AC-008 — Tạo phiếu nhập kho từ yêu cầu đã duyệt

**Given** R1 ở trạng thái "đã duyệt" với một dòng "Thịt bò nạm" 100 kg giá 250000

**When** nhân viên kho tạo phiếu nhập kho từ R1

**Then** phiếu ở trạng thái "nháp" với nhà cung cấp của R1 và một dòng mang số lượng
dự kiến 100 kg, giá 250000; chưa có lô nào được tạo

**And when** nhân viên kho tạo phiếu nhập thứ hai từ R1 trong khi phiếu thứ nhất còn
"nháp"

**Then** nhận INVALID_STATE

### AC-009 — Ghi nhận số lượng thực nhận và chênh lệch

**Given** phiếu nhập kho "nháp" có một dòng dự kiến 100 kg; khu vực "Mát 1" (mát, từ
0 đến 4 °C) đang dùng

**When** nhân viên kho ghi cho dòng đó: thực nhận 90 kg, hư hỏng 2 kg, từ chối 3 kg,
mã lô `BN-2401`, ngày đóng gói 2026-12-23, hạn sử dụng 2026-12-27, khu vực "Mát 1",
chất lượng "đạt", bao bì "nguyên vẹn", nhiệt độ 3 °C

**Then** hệ thống tính số lượng thiếu 10 kg và số lượng được nhận 85 kg; một lô
`BN-2401` ở trạng thái "chờ duyệt" được tạo, với `on_hand_quantity = 0` và
`reserved_quantity = 0`; 85 kg chỉ nằm ở `accepted_quantity` của dòng phiếu, chưa
có dòng sổ kho và tồn hiện có của "Thịt bò nạm" chưa tăng

### AC-010 — Điều kiện nhận hàng không đạt

**Given** dòng phiếu nhập kho có khu vực lưu trữ "Mát 1" (từ 0 đến 4 °C), ngày nhận
2026-12-23

**When** nhân viên kho ghi nhiệt độ đo 8 °C với số lượng được nhận lớn hơn 0

**Then** nhận TEMPERATURE_OUT_OF_RANGE

**And when** nhân viên kho ghi hạn sử dụng 2026-12-22 với số lượng được nhận lớn hơn 0

**Then** nhận INVALID_EXPIRY_DATE

**And when** nhân viên kho ghi số lượng thực nhận 110 kg với số lượng dự kiến 100 kg

**Then** nhận INVALID_INPUT

### AC-011 — Duyệt phiếu nhập kho

**Given** phiếu nhập kho "chờ duyệt" của R1 có dòng `accepted_quantity = 85 kg`
liên kết lô `BN-2401` đang "chờ duyệt" với tồn hiện có 0 kg; chưa có dòng sổ kho
của lô

**When** quản lý duyệt phiếu

**Then** phiếu ở trạng thái "đã duyệt"; lô `BN-2401` ở trạng thái "đang lưu", chất
lượng "đạt", tồn hiện có, tồn chưa giữ và tồn có thể xuất đều là 85 kg; sổ kho có
đúng một dòng "nhập kho" +85 kg, không cộng hai lần; R1 ở trạng thái "đã hoàn tất"

### AC-012 — Từ chối phiếu nhập kho

**Given** phiếu nhập kho "chờ duyệt" của R1 có một lô "chờ duyệt" với tồn hiện có 0

**When** quản lý từ chối phiếu với lý do "Nhập sai số lượng"

**Then** phiếu ở trạng thái "bị từ chối" kèm lý do; lô của phiếu ở trạng thái "đã
hủy" với tồn hiện có 0; tồn kho và sổ kho không thay đổi

**And when** nhân viên kho tạo phiếu nhập kho mới từ R1

**Then** phiếu mới được tạo ở trạng thái "nháp"

### AC-013 — Trùng mã lô

**Given** đã có lô chưa hủy `BN-2401` của "Thịt bò nạm"

**When** nhân viên kho ghi một dòng mới của "Thịt bò nạm" với mã lô `BN-2401`

**Then** nhận DUPLICATE_BATCH_CODE

### AC-014 — Xem tồn kho theo sản phẩm

**Given** sản phẩm S có lô L1 (hiện có 30 kg, đã giữ 10 kg), lô L2 (hiện có 5 kg, đã
giữ 0 kg), lô L3 (đang lưu, hiện có 6 kg, đã giữ 0 kg, chất lượng "cách ly") và một
lô "chờ duyệt" 85 kg; L1 và L2 đang lưu, chất lượng "đạt", chưa hết hạn

**When** nhân viên kho mở tồn kho của S

**Then** tồn hiện có 41 kg, tồn chưa giữ 31 kg và tồn có thể xuất 25 kg; lô cách
ly không góp vào tồn có thể xuất, lô chờ duyệt không được tính vào ba chỉ số

### AC-015 — Lọc tồn kho

**Given** có các lô đang lưu ở khu vực "Mát 1" và "Cấp đông 1" với hạn sử dụng khác
nhau

**When** nhân viên kho lọc theo khu vực lưu trữ "Mát 1"

**Then** danh sách chỉ có các lô ở "Mát 1", sắp xếp theo hạn sử dụng tăng dần

### AC-016 — Lịch sử biến động

**Given** lô L đã trải qua: nhập kho +85 kg, xuất kho −20 kg, điều chỉnh giảm −1 kg,
tiêu hủy −2 kg

**When** quản lý mở lịch sử biến động của L

**Then** thấy đúng bốn dòng theo thời điểm giảm dần với số lượng thay đổi +85, −20,
−1, −2 và tồn sau 85, 65, 64, 62 kg

**And when** nhân viên kho mở lịch sử biến động của L

**Then** nhận AUTHORIZATION_DENIED

### AC-017 — Tạo yêu cầu xuất kho từ đơn hàng đã xác nhận

**Given** đơn hàng `DH-100` đã xác nhận gồm "Thịt bò nạm" 10 kg; đơn hàng `DH-101`
chưa xác nhận

**When** nhân viên kho tạo yêu cầu xuất kho từ `DH-100`

**Then** yêu cầu ở trạng thái "chờ duyệt" với một dòng "Thịt bò nạm" 10 kg và thông
tin giao hàng của `DH-100`

**And when** nhân viên kho tạo yêu cầu xuất kho từ `DH-101`

**Then** nhận ORDER_NOT_CONFIRMED

**And when** nhân viên kho tạo yêu cầu thứ hai từ `DH-100` trong khi yêu cầu đầu đang
xử lý

**Then** nhận INVALID_STATE

### AC-018 — Duyệt và từ chối yêu cầu xuất kho

**Given** hai yêu cầu xuất kho X1, X2 đều ở trạng thái "chờ duyệt"

**When** quản lý duyệt X1 và từ chối X2 với lý do "Đơn hàng bị khách hủy"

**Then** X1 ở trạng thái "đã duyệt" kèm người duyệt và thời điểm; X2 ở trạng thái "bị
từ chối" kèm lý do

**And when** nhân viên kho phân bổ lô cho X2

**Then** nhận INVALID_STATE

### AC-019 — Phân bổ theo hạn sử dụng

**Given** hôm nay là 2026-12-23; "Thịt bò nạm" có các lô đang lưu: L1 (hạn 2026-12-25,
nhập 2026-12-20, có thể xuất 4 kg), L2 (hạn 2026-12-24, nhập 2026-12-21, 5 kg),
L3 (hạn 2026-12-24, nhập 2026-12-19, 2 kg), L4 (hết hạn, 50 kg), L5 (cách ly, 30
kg); yêu cầu X1 "đã duyệt" cần 10 kg

**When** nhân viên kho yêu cầu phân bổ lô cho X1

**Then** L3 được giữ 2 kg, L2 được giữ 5 kg, L1 được giữ 3 kg; L4 và L5 không bị
giữ; X1 ở trạng thái "đã phân bổ"; tồn có thể xuất còn lại của L1 là 1 kg

### AC-020 — Không đủ tồn

**Given** yêu cầu X3 "đã duyệt" cần 10 kg trong khi tổng tồn có thể xuất của sản
phẩm chỉ có 6 kg

**When** nhân viên kho yêu cầu phân bổ lô cho X3

**Then** không lô nào bị giữ; X3 vẫn ở trạng thái "đã duyệt"

**And when** nhân viên kho ghi báo cáo thiếu hàng (cần 10 kg, có 6 kg)

**Then** X3 ở trạng thái "thiếu hàng" kèm báo cáo

**And when** quản lý từ chối X3 với lý do "Chờ hàng mới"

**Then** X3 ở trạng thái "bị từ chối"

### AC-021 — Lấy hàng

**Given** X1 "đã phân bổ" với L3 2 kg, L2 5 kg, L1 3 kg cho số lượng đặt 10 kg; dung
sai của kho là 5%; L1 còn tồn chưa giữ 1 kg và vẫn đủ điều kiện phân bổ

**When** nhân viên kho ghi số lượng thực đóng L3 2 kg, L2 5 kg, L1 3,1 kg

**Then** L1 được phân bổ và giữ bổ sung 0,1 kg, nâng số đã phân bổ của L1 lên 3,1 kg;
tổng thực đóng 10,1 kg được lưu và X1 vẫn ở trạng thái "đã phân bổ"

**And given** yêu cầu X2 khác đã phân bổ 10 kg từ lô L6 cho số lượng đặt 10 kg,
dung sai 5%; L6 không còn tồn chưa giữ

**When** nhân viên kho ghi số lượng thực đóng L6 10,1 kg

**Then** nhận QUANTITY_LIMIT_EXCEEDED chỉ rõ L6; số lượng đã phân bổ và đã giữ của
L6 vẫn là 10 kg

### AC-022 — Lập phiếu xuất kho và xác nhận xuất kho

**Given** X1 "đã phân bổ" với số lượng thực đóng L3 2 kg, L2 4,8 kg, L1 3 kg

**When** nhân viên kho lập phiếu xuất kho

**Then** phiếu gồm ba dòng (sản phẩm, mã lô, số lượng thực xuất 2, 4,8, 3 kg) và mã
đơn hàng `DH-100`; phiếu ở trạng thái "chờ xuất"; X1 ở trạng thái "chờ xuất"

**And when** nhân viên kho kiểm tra các lô trước khi bàn giao và cả ba lô đều đang
lưu, chất lượng "đạt", chưa hết hạn

**Then** phiếu vẫn ở trạng thái "chờ xuất" và được phép bàn giao

**And when** nhân viên kho xác nhận xuất kho với shipper "Nguyễn Văn A" lúc 10:30

**Then** X1 và phiếu ở trạng thái "đã xuất kho"; tồn hiện có của L3, L2, L1 giảm 2,
4,8, 3 kg; số lượng đã giữ của ba lô về 0; sổ kho có đúng ba dòng "xuất kho"; chênh
lệch 0,2 kg giữa số lượng đặt và số lượng thực xuất được ghi nhận

### AC-023 — Nhân viên kho không được duyệt

**Given** người dùng đăng nhập với vai trò nhân viên kho

**When** người dùng gửi thao tác duyệt hoặc từ chối yêu cầu nhập kho, phiếu nhập kho,
yêu cầu xuất kho, phiếu kiểm kê hoặc yêu cầu tiêu hủy

**Then** nhận AUTHORIZATION_DENIED; trạng thái chứng từ và tồn kho không thay đổi

### AC-024 — Nhận hàng trả lại và quyết định xử lý

**Given** hôm nay là 2026-12-25; lô gốc `BN-2401` đang lưu, hạn 2026-12-30,
chất lượng "đạt" tại khu "Mát 1" đang dùng với dải nhiệt độ 0–5 °C

**When** nhân viên kho lập phiếu nhận hàng trả từ `DH-102` gồm một dòng: "Thịt bò
nạm", lô gốc `BN-2401`, thực nhận lại 1,5 kg, chất lượng "đạt", bao bì "nguyên vẹn",
nhiệt độ 3 °C

**Then** phiếu ở trạng thái "chờ xử lý"; tồn kho không thay đổi

**And when** quản lý quyết định "nhập lại kho" cho dòng đó

**Then** một lô mới 1,5 kg ở trạng thái "đang lưu", chất lượng "đạt", cùng hạn sử dụng
và khu vực lưu trữ với lô gốc được tạo, có mã lô duy nhất do hệ thống cấp và số lượng
đã giữ 0 kg; sổ kho có một dòng "nhập trả lại" +1,5 kg; phiếu ở trạng thái "đã xử lý"

**And given** lô gốc đã hết hạn

**When** quản lý quyết định "nhập lại kho"

**Then** nhận INVALID_STATE

**And given** một phiếu nhận hàng trả khác ở trạng thái "chờ xử lý" có một dòng
thực nhận lại 1 kg chưa tính vào tồn kho

**When** quản lý quyết định "tiêu hủy" cho dòng đó

**Then** dòng hàng trả được ghi là đã tiêu hủy, phiếu ở trạng thái "đã xử lý"; không
tạo lô hay dòng sổ kho và không thay đổi tồn hiện có, tồn chưa giữ, tồn có thể xuất

### AC-025 — Kiểm kê

**Given** L1 có tồn hiện có 64 kg, đã giữ 0 kg; L2 có tồn hiện có 30 kg, đã giữ 0 kg

**When** nhân viên kho lập phiếu kiểm kê gồm L1, L2 và ghi số lượng thực tế L1 63 kg
(lý do "hao hụt"), L2 30 kg

**Then** chênh lệch L1 là −1 kg, L2 là 0 kg; tồn kho chưa thay đổi

**And when** nhân viên kho khác lập phiếu kiểm kê mới có L1 trong khi phiếu đầu
đang "nháp"

**Then** nhận INVALID_STATE; không tạo phiếu mới

**And when** nhân viên kho gửi phiếu đầu đi duyệt rồi nhân viên khác lại lập phiếu
kiểm kê mới có L1

**Then** nhận INVALID_STATE vì phiếu đầu đang "chờ duyệt"

**And when** quản lý duyệt phiếu đầu

**Then** phiếu ở trạng thái "đã duyệt"; L1 còn 63 kg; sổ kho có đúng một dòng "điều
chỉnh giảm" −1 kg của L1

**And when** nhân viên kho lập phiếu kiểm kê mới có L1

**Then** phiếu mới được tạo ở trạng thái "nháp" với số lượng theo sổ của L1 là 63 kg

**And given** một phiếu kiểm kê khác có L3 đã bị quản lý từ chối

**When** nhân viên kho lập phiếu kiểm kê mới có L3

**Then** phiếu mới được tạo ở trạng thái "nháp"; tồn của L3 không thay đổi do phiếu
đã bị từ chối

### AC-026 — Sắp hết hạn và hết hạn

**Given** hôm nay là 2026-12-23; các lô đang lưu còn hàng L1 (hạn 2026-12-23), L2
(hạn 2026-12-25), L3 (hạn 2026-12-26), L4 (hạn 2026-12-22)

**When** nhân viên kho mở danh sách lô sắp hết hạn

**Then** danh sách có L1 và L2

**And** L4 được đánh dấu "hết hạn" và không nằm trong các lô được phân bổ ở UC05

### AC-027 — Yêu cầu tiêu hủy

**Given** L4 hết hạn còn 50 kg, đã giữ 0 kg; L5 còn 30 kg trong đó 10 kg đã giữ

**When** nhân viên kho tạo yêu cầu tiêu hủy gồm L4 50 kg (lý do "hết hạn") và L5 25
kg (lý do "hư hỏng") kèm mô tả bằng chứng

**Then** nhận INSUFFICIENT_STOCK chỉ rõ L5

**And when** nhân viên kho sửa số lượng của L5 còn 20 kg

**Then** yêu cầu ở trạng thái "chờ duyệt"

**And when** quản lý duyệt yêu cầu

**Then** L4 còn 0 kg, L5 còn 10 kg; sổ kho có đúng hai dòng "tiêu hủy"; yêu cầu ở
trạng thái "đã duyệt"

### AC-028 — Bảng điều khiển

**Given** hệ thống có 2 yêu cầu nhập kho chờ duyệt, 1 phiếu nhập kho chờ duyệt, 3
yêu cầu xuất kho chờ duyệt, 1 phiếu kiểm kê chờ duyệt, 2 yêu cầu tiêu hủy chờ duyệt,
1 phiếu nhận hàng trả chờ xử lý; sản phẩm S có lô L1 (đang lưu, hiện có 4 kg, đã
giữ 1 kg, chất lượng "đạt", chưa hết hạn), lô L2 (đang lưu, hiện có 6 kg, đã giữ 0
kg, chất lượng "cách ly") và mức tồn tối thiểu 5 kg nên là sản phẩm tồn thấp; 2 lô
của sản phẩm khác sắp hết hạn và 1 lô của sản phẩm khác đã hết hạn

**When** quản lý mở bảng điều khiển

**Then** bảng điều khiển hiển thị đúng các số lượng trên, danh sách sản phẩm tồn thấp
và danh sách lô sắp hết hạn, lô đã hết hạn; với S, tồn hiện có là 10 kg, tồn chưa
giữ là 9 kg và tồn có thể xuất là 3 kg

### AC-029 — Báo cáo nhập kho

**Given** phiếu P1 (đã duyệt, nhận 2026-12-23, Anpha): "Thịt bò nạm" được nhận 85 kg
giá 250000 mỗi kg; phiếu P2 (đã duyệt, nhận 2026-12-24, Anpha): "Sườn heo" được nhận
40 kg giá 180000 mỗi kg; phiếu P3 (bị từ chối): 100 kg

**When** quản lý xem báo cáo nhập kho từ 2026-12-23 đến 2026-12-23, lọc nhà cung cấp
Anpha

**Then** báo cáo chỉ có "Thịt bò nạm" 85 kg với tổng giá mua 21.250.000

**And when** quản lý xem báo cáo từ 2026-12-23 đến 2026-12-24

**Then** báo cáo thêm "Sườn heo" 40 kg với tổng giá mua 7.200.000; P3 không được tính

### AC-030 — Báo cáo xuất kho và tổn thất

**Given** yêu cầu xuất kho X1 (đã xuất kho 2026-12-24, `DH-100`): "Thịt bò nạm" 9,8
kg; X5 (đã xuất kho 2026-12-25, `DH-103`): "Thịt bò nạm" 5 kg; tiêu hủy L4 50 kg vì
hết hạn ngày 2026-12-25; điều chỉnh giảm 1 kg ngày 2026-12-24

**When** quản lý xem báo cáo xuất kho từ 2026-12-24 đến 2026-12-25, lọc sản phẩm "Thịt
bò nạm"

**Then** báo cáo hiển thị 14,8 kg

**And when** quản lý lọc thêm mã đơn hàng `DH-100`

**Then** báo cáo hiển thị 9,8 kg

**And when** quản lý xem báo cáo tổn thất từ 2026-12-24 đến 2026-12-25

**Then** báo cáo hiển thị hết hạn 50 kg, chênh lệch kiểm kê 1 kg, hư hỏng 0 kg, hỏng
bao bì 0 kg

### AC-031 — Hai lần phân bổ tranh cùng một lô

**Given** lô L có tồn có thể xuất 10 kg; hai yêu cầu "đã duyệt" X6, X7 mỗi yêu
cầu cần 8 kg của sản phẩm của L

**When** hai nhân viên kho yêu cầu phân bổ cho X6 và X7 gần như cùng lúc

**Then** đúng một yêu cầu chuyển sang "đã phân bổ"; yêu cầu kia không giữ lô nào; số
lượng đã giữ của L là 8 kg và tồn có thể xuất của L là 2 kg

### AC-032 — Lỗi giữa chừng khi duyệt phiếu nhập kho

**Given** phiếu nhập kho "chờ duyệt" có hai lô "chờ duyệt", mỗi lô có tồn hiện có 0

**When** lỗi không dự kiến xảy ra sau khi lô thứ nhất đã được cộng tồn và trước khi ghi
sổ kho

**Then** thao tác duyệt thất bại; phiếu vẫn ở trạng thái "chờ duyệt"; cả hai lô giữ
nguyên tồn hiện có 0; sổ kho không có dòng mới

### AC-033 — Cấu hình dung sai số lượng thực đóng

**Given** quản lý chưa đặt dung sai nên kho đang dùng dung sai 5%

**When** quản lý đặt dung sai 2%

**Then** dung sai 2% được lưu và hiển thị ở cấu hình kho

**And given** yêu cầu xuất kho "đã duyệt" của "Thịt bò nạm" 10 kg đã được phân bổ đủ
10 kg

**When** nhân viên kho ghi tổng số lượng thực đóng 9,7 kg

**Then** nhận QUANTITY_LIMIT_EXCEEDED vì nằm ngoài khoảng từ 9,8 đến 10,2 kg

**And when** quản lý đặt dung sai 150

**Then** nhận INVALID_INPUT; dung sai vẫn là 2%

### AC-034 — Sản phẩm theo đơn vị đếm

**Given** sản phẩm "Thịt bò ướp sẵn 500g" có đơn vị đếm trong danh mục sản phẩm; yêu
cầu R4 "đã duyệt" với một dòng 20 đơn vị giá 60000

**When** nhân viên kho tạo phiếu nhập kho từ R4 và ghi cho dòng đó: thực nhận 18, hư
hỏng 1, từ chối 0, mã lô `UOP-2401`, hạn sử dụng 2026-12-30, khu vực "Mát 1", các
kết quả kiểm tra đạt

**Then** hệ thống tính số lượng thiếu 2 và số lượng được nhận 17 đơn vị trên dòng
phiếu; lô `UOP-2401` được tạo ở trạng thái "chờ duyệt" với tồn hiện có 0 đơn vị

**And when** nhân viên kho ghi số lượng thực nhận của dòng đó là 18,5

**Then** nhận INVALID_INPUT

### AC-035 — Lô đã giữ hết hạn trước bàn giao, có hàng thay thế

**Given** hôm nay là 2026-12-24; yêu cầu X8 "chờ xuất" cần 5 kg, đã giữ và đóng
5 kg từ lô L1 (hạn 2026-12-23, tồn hiện có 5 kg, đã giữ 5 kg); phiếu xuất N8 đang
"chờ xuất"; lô L2 đang lưu, chất lượng "đạt", còn hạn, tồn chưa giữ 6 kg

**When** nhân viên kho kiểm tra trước khi bàn giao cho shipper

**Then** không được bàn giao theo N8; N8 chuyển sang "không còn hiệu lực" kèm lý do
và thời điểm; L1 được giải phóng 5 kg đã giữ, L2 được phân bổ và giữ 5 kg; X8 quay
về "đã phân bổ", số thực đóng từ L1 bị xóa để nhân viên lấy và đóng lại từ L2; tồn
hiện có của L1 và L2 không đổi và không có dòng sổ kho mới

**And when** nhân viên kho tạo yêu cầu tiêu hủy 5 kg của L1 với lý do "hết hạn" và
mô tả bằng chứng

**Then** yêu cầu tiêu hủy được tạo ở trạng thái "chờ duyệt" vì L1 không còn hàng đã
giữ; tồn hiện có của L1 chưa thay đổi

### AC-036 — Lô đã giữ hết hạn trước bàn giao, không đủ hàng thay thế

**Given** hôm nay là 2026-12-24; yêu cầu X9 "chờ xuất" cần 5 kg, đã giữ 5 kg từ lô
L3 (hạn 2026-12-23, tồn hiện có 5 kg); phiếu xuất N9 đang "chờ xuất"; không có lô
đủ điều kiện khác của sản phẩm

**When** nhân viên kho kiểm tra trước khi bàn giao cho shipper

**Then** không được bàn giao theo N9; N9 chuyển sang "không còn hiệu lực" kèm lý do
và thời điểm; toàn bộ số lượng đã giữ của X9 được giải phóng, số thực đóng bị xóa,
báo cáo thiếu hàng ghi cần 5 kg và có thể xuất 0 kg, X9 chuyển sang "thiếu hàng";
tồn hiện có của L3 vẫn là 5 kg và không có dòng sổ kho mới

**And when** nhân viên kho thử xác nhận xuất kho bằng N9

**Then** nhận INVALID_STATE và tồn kho không thay đổi

### AC-037 — Hàng trả không đủ điều kiện nhập lại kho

**Given** hôm nay là 2026-12-25; khu "Mát 1" đang dùng với dải nhiệt độ 0–5 °C;
một dòng hàng trả từ lô gốc còn hạn có chất lượng "không đạt" dù nhiệt độ đo là 3 °C

**When** quản lý quyết định "nhập lại kho" cho dòng đó

**Then** nhận INVALID_STATE; không tạo lô hay dòng sổ kho và không thay đổi tồn kho;
quản lý có thể chọn "cách ly" hoặc "tiêu hủy"

**And given** một dòng hàng trả khác không xác định được lô gốc, hạn sử dụng
2026-12-24, chất lượng "đạt", nhiệt độ đo 3 °C, chọn khu "Mát 1"

**When** quản lý quyết định "nhập lại kho" cho dòng đó

**Then** nhận INVALID_STATE vì hàng trả đã hết hạn; tồn kho không thay đổi

**And given** một dòng hàng trả khác còn hạn, chất lượng "đạt", nhiệt độ đo 8 °C,
chọn khu "Mát 1"

**When** quản lý quyết định "nhập lại kho" cho dòng đó

**Then** nhận INVALID_STATE vì nhiệt độ nằm ngoài dải của khu vực; tồn kho không
thay đổi

**And given** một dòng hàng trả khác còn hạn, chất lượng "đạt", nhiệt độ 3 °C,
chọn khu "Mát 2" đã ngừng dùng

**When** quản lý quyết định "nhập lại kho" cho dòng đó

**Then** nhận INVALID_STATE vì khu vực không còn đang dùng; tồn kho không thay đổi

### AC-038 — Tạo lô cách ly từ hàng trả

**Given** phiếu nhận hàng trả "chờ xử lý" có một dòng thực nhận lại 2 kg, chất
lượng "không đạt" do bao bì hỏng, hạn sử dụng còn hiệu lực, khu vực "Mát 1" đang
dùng và nhiệt độ đo trong dải của khu vực

**When** quản lý quyết định "cách ly" cho dòng đó

**Then** hệ thống cấp mã lô duy nhất và tạo lô "đang lưu", chất lượng "cách ly",
tồn hiện có 2 kg, đã giữ 0 kg; sổ kho có một dòng "nhập trả lại" +2 kg; tồn hiện có
và tồn chưa giữ của sản phẩm tăng 2 kg, tồn có thể xuất không tăng; lô không được
phân bổ hoặc xuất kho

### AC-039 — Cách ly lô hỏng và cho bán lại phần còn đạt

**Given** hôm nay là 2026-12-24; lô L1 đang lưu, chất lượng "đạt", còn hạn, có 10
kg hiện có, đã giữ 3 kg cho yêu cầu X1 "chờ xuất"; phiếu xuất P1 của X1 đang
"chờ xuất"; lô L2 cùng sản phẩm đủ điều kiện và còn 4 kg chưa giữ

**When** nhân viên kho phát hiện một phần L1 bị hỏng, ghi lý do và bằng chứng rồi
cách ly L1

**Then** cả L1 có chất lượng "cách ly", hiện có vẫn 10 kg, đã giữ 0 kg và tồn có
thể xuất 0 kg; P1 "không còn hiệu lực"; 3 kg được giữ từ L2 cho X1, X1 trở về
"đã phân bổ"; không có dòng sổ kho mới; lịch sử ghi người và thời điểm cách ly

**And when** quản lý thử cho bán lại L1 trước khi xử lý phần hỏng

**Then** nhận INVALID_STATE; L1 tiếp tục cách ly

**And when** nhân viên kho tạo yêu cầu tiêu hủy 2 kg hỏng của L1, lý do "hư hỏng",
kèm bằng chứng và tham chiếu lần cách ly; quản lý duyệt yêu cầu

**Then** L1 còn 8 kg, vẫn "cách ly", đã giữ 0 kg, tồn có thể xuất 0 kg; sổ kho có
đúng một dòng "tiêu hủy" −2 kg; yêu cầu ở trạng thái "đã duyệt"

**And when** quản lý kiểm tra 8 kg còn lại, xác nhận chất lượng và bao bì đạt,
nhiệt độ 3 °C thuộc dải của khu "Mát 1" đang dùng, và cho bán lại

**Then** L1 chuyển chất lượng về "đạt", hiện có vẫn 8 kg, tồn có thể xuất 8 kg;
lịch sử ghi người, thời điểm và kết quả kiểm tra; không có thêm dòng sổ kho

### AC-040 — Cách ly lô đang giữ khi thiếu hàng thay thế

**Given** lô L1 đang lưu, chất lượng "đạt", có 5 kg hiện có, đã giữ 5 kg cho yêu
cầu X1 "đã phân bổ"; không có lô đủ điều kiện khác cùng sản phẩm

**When** nhân viên kho phát hiện L1 hỏng một phần, ghi lý do và bằng chứng rồi
cách ly L1

**Then** L1 vẫn hiện có 5 kg, chất lượng "cách ly", đã giữ 0 kg, tồn có thể xuất
0 kg; X1 chuyển sang "thiếu hàng" với báo cáo thiếu hàng; không có dòng sổ kho;
chỉ phần hỏng được lập yêu cầu tiêu hủy theo UC08

---

## 8. Out of Scope

### Not Included (Liệt kê các tính năng không thuộc phạm vi)

* Tạo, sửa, vô hiệu hóa nhà cung cấp (thuộc feature quản lý nhà cung cấp).
* Tạo, sửa, xác nhận đơn hàng; tính tiền, thanh toán; tính lại tiền khi số lượng thực
  xuất khác số lượng đặt (thuộc nghiệp vụ bán hàng).
* Số lượng sản phẩm dùng cho bán hàng của cửa hàng.
* Chuyển lô giữa các khu vực lưu trữ; nhiều kho hoặc nhiều chi nhánh.
* Quy đổi đơn vị giữa kg và đơn vị đếm.
* Xuất kho không theo đơn hàng (xuất nội bộ, trả hàng cho nhà cung cấp).
* Xuất một phần đơn hàng.
* Nhiều phiếu nhập kho đang xử lý cho cùng một yêu cầu nhập kho.
* Sửa nội dung hoặc xóa chứng từ đã duyệt; hủy chứng từ đã duyệt ngoài ngoại lệ
  yêu cầu nhập kho chưa có phiếu nhập theo UC02-07; sửa hoặc xóa lịch sử sổ kho.
* Quản lý và phân công shipper.
* Thông báo qua email, SMS hoặc ứng dụng nhắn tin; xuất báo cáo ra file.
* Lịch sử biến động và báo cáo dành cho nhân viên kho.

### Explicit Boundaries (Chỉ thị bắt buộc cho AI dưới dạng SHALL NOT)

* The AI SHALL NOT `tự thêm luồng xuất kho ngoài đơn hàng đã xác nhận, luồng duyệt
  nào khác với các use case ở mục 3, hay thay đổi thứ tự phân bổ ở BR-005`.
* The AI SHALL NOT `sửa dữ liệu đơn hàng hay số lượng sản phẩm dùng cho bán hàng`.
* The AI SHALL NOT `cho phép người tạo chứng từ tự duyệt chứng từ đó, hoặc cho nhân
  viên kho duyệt chứng từ`.
* The AI SHALL NOT `phân bổ hoặc xuất lô hết hạn, lô cách ly, lô chờ duyệt`.
* The AI SHALL NOT `sửa hoặc xóa trực tiếp tồn hiện có, số lượng đã giữ, trạng thái
  chứng từ hay dòng sổ kho ngoài các luồng UC01 đến UC09`.
* The AI SHALL NOT `hiển thị thông tin giao hàng của khách ngoài chi tiết yêu cầu
  xuất kho hoặc ghi thông tin đó vào nhật ký hệ thống`.
* The AI SHALL NOT `thêm trường, bảng hay màn hình cho nhà cung cấp, đơn hàng, shipper
  hay tài khoản`.
* The AI SHALL NOT `tự định nghĩa thêm quy tắc về hạn dùng, nhiệt độ, dung sai hay
  điều kiện nhận hàng khi spec chưa nêu`.

---
