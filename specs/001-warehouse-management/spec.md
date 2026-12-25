# Detail Spec: Warehouse Management

**Feature Branch**: `001-warehouse-management`

**Version**: `2.12.0`

**Owner**: `Nhatanh`

**Status**: `DRAFT`

**Created**: `2026-12-23`

**Last Updated**: `2026-12-25`

**Input**: User description: "Danh sách 9 nhóm user story cho warehouse management: Warehouse Configuration; Inbound Request Management; Goods Receipt Management; Stock & Batch Management; Outbound Management; Goods Return Management; Inventory Count Management; Expiry & Disposal Management; Warehouse Reporting"

**Revision 2.1.0**: Làm rõ phân loại hàng bị từ chối khi nhập, xác minh nguồn và
giới hạn số lượng hàng trả, và thời điểm chốt số theo sổ khi kiểm kê. Các quyết
định này được người sở hữu yêu cầu chốt ngày 2026-12-24; đặc tả tổng thể vẫn ở
trạng thái DRAFT.

**Revision 2.2.0**: Đồng bộ điều kiện bàn giao và xuất kho với hai hình thức nhận
hàng cùng trạng thái đơn theo quyết định đã chốt ngày 2026-12-24.

**Revision 2.3.0**: Phân biệt dữ liệu lô, lượng dự kiến xuất với dữ liệu thực xuất
cuối cùng; xác định phiếu "đã xuất kho" là nguồn xác nhận của kho. Việc lập hóa
đơn thuộc 004-order-management và chưa được đồng bộ liên module.

**Revision 2.4.0**: Tách quyền lập chứng từ của nhân viên kho khỏi quyền duyệt,
từ chối và quyết định xử lý của quản lý theo phương án đã chốt ngày 2026-12-24.

**Revision 2.4.1**: Ghi nhận bốn vấn đề logic còn mở sau vòng rà soát; chưa thay
đổi quy tắc nghiệp vụ hoặc tiêu chí nghiệm thu để chờ quyết định từng vấn đề.

**Revision 2.5.0**: Chốt vòng đời lô của phiếu nhập: nháp chỉ lưu thông tin trên
dòng; gửi duyệt mới tạo lô "chờ duyệt" sau khi kiểm tra toàn bộ phiếu. Còn ba
vấn đề logic nội bộ chờ quyết định.

**Revision 2.6.0**: Kiểm tra lại lượng chưa giữ trên dữ liệu mới nhất khi duyệt
tiêu hủy; nếu thiếu, không duyệt một phần và giữ nguyên yêu cầu "chờ duyệt".

**Revision 2.7.0**: Khi kho xác định lô đang giữ đã hết hạn, xử lý ngay mọi yêu
cầu bị ảnh hưởng theo UC05-14, không chờ bàn giao; việc xử lý này không giảm
tồn hiện có, còn tiêu hủy phải qua yêu cầu được duyệt.

**Revision 2.8.0**: Ghi lượng hỏng tại lần cách ly và các lần phát hiện bổ sung
có lịch sử; đối chiếu lượng tiêu hủy đã duyệt với tổng lượng hỏng trước khi
quản lý cho bán lại phần còn đạt.

**Revision 2.8.1**: Đánh dấu ba điểm chưa nhất quán trong đặc tả nội bộ để xử lý
lần lượt trước khi thiết kế database/API; chưa đổi quy tắc nghiệp vụ hoặc AC.

**Revision 2.9.0**: Đồng bộ dữ liệu lô trên dòng phiếu nhập nháp với vòng đời lô
đã chốt: lưu, mở lại và sửa dữ liệu dòng khi còn nháp; gửi duyệt hợp lệ mới tạo
lô "chờ duyệt" từ dữ liệu đó.

**Revision 2.10.0**: Chốt hạn sử dụng của lô hàng trả theo lô gốc: khi xác định
được lô gốc trên dòng hàng trả, hạn sử dụng luôn lấy từ lô gốc và không được
ghi khác đi; khi không xác định được lô gốc mới bắt buộc nhập hạn sử dụng và
khu vực lưu trữ trên dòng. Khi quyết định nhập lại kho hoặc cách ly, lô mới giữ
hạn sử dụng này và kiểm tra lại hạn dùng cùng khu vực lưu trữ trước khi nhập lại.

**Revision 2.11.0**: Chốt Điểm 3 của bản 2.8.1 theo Phương án A: khi duyệt phiếu
nhập "chờ duyệt" tại UC03-09, hệ thống kiểm tra lại theo dữ liệu mới nhất rằng
khu vực lưu trữ trên mọi dòng có số lượng được nhận lớn hơn 0 vẫn đang ở trạng
thái "đang dùng"; nếu có khu vực đã chuyển sang "ngừng dùng", hệ thống từ chối
duyệt với lỗi `STORAGE_AREA_NOT_AVAILABLE`, giữ nguyên phiếu và các lô liên kết
ở trạng thái "chờ duyệt" (tồn hiện có bằng 0). Quản lý từ chối phiếu đó qua
UC03-10 để nhân viên kho lập phiếu mới chọn khu vực đang dùng. Bổ sung AC-057.

**Revision 2.12.0**: Đồng bộ hợp đồng liên module với `002-product-management v0.3.0`,
`003-authentication v1.1.0` và `004-order-management v0.4.0`: làm rõ đơn đã hủy hoặc
đơn chuyển khoản chưa xác nhận đã thanh toán chưa được coi là đơn đã xác nhận tại
UC05-02; bổ sung UC05-19 và AC-058 để hủy yêu cầu xuất kho chưa bàn giao xuất kho,
đánh dấu phiếu "chờ xuất" (nếu có) là "không còn hiệu lực" và giải phóng toàn bộ số
lượng đã giữ trên các lô trong cùng thao tác khi đơn bán hàng bị hủy trước lúc xuất
kho; ghi nhận `004-order-management v0.4.0` đã đồng bộ thời điểm chuyển đơn sang
"đang giao" khi bàn giao (UC05-17) và thời điểm phát hành hóa đơn sau khi kho chốt
"đã xuất kho" (UC05-11).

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

* Related module/service: `Danh mục sản phẩm (002-product-management v0.3.0: cung cấp
  mã SKU, tên, đơn vị, danh mục); Xác thực (003-authentication v1.1.0: cung cấp danh
  tính, vai trò); Danh mục nhà cung cấp (chưa có đặc tả); Nghiệp vụ bán hàng
  (004-order-management v0.4.0: cung cấp đơn hàng đã xác nhận, hình thức nhận hàng,
  thông tin giao hàng, shipper được phân công, và yêu cầu hủy đồng bộ khi đơn bị hủy
  trước lúc xuất kho).`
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
  * Hàng trả lại được ghi thành lô riêng; lô nhập lại để bán phải xác minh được đơn
    hàng và lô gốc đã thực xuất. Hàng không xác minh được nguồn chỉ cách ly hoặc
    tiêu hủy; lô cách ly giữ tham chiếu lô gốc nếu xác định được.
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
* Điều kiện vận hành của luồng chứng từ có duyệt: cửa hàng phải có ít nhất một
  nhân viên kho lập chứng từ và một quản lý duyệt là hai người dùng khác nhau.
  Nếu thiếu một trong hai vai trò, các luồng này không thể hoàn tất theo đặc tả.
* Hợp đồng liên module đã đồng bộ với `004-order-management v0.4.0`:
  * Đơn giao tận nhà bên `004` giữ trạng thái "sẵn sàng" khi quản lý gán hoặc đổi
    shipper, và chỉ chuyển sang "đang giao" trong cùng thao tác khi nhân viên kho
    xác nhận bàn giao hàng cho đúng shipper theo UC05-17.
  * `004` chỉ cho phép xác nhận phát hành hóa đơn ("Issued") sau khi phiếu xuất kho
    của đơn đã ở trạng thái "đã xuất kho" theo UC05-11 để hóa đơn luôn dùng đúng lô
    và số lượng thực xuất cuối cùng; tiền đơn hàng giữ nguyên theo số lượng đặt khi
    thực xuất nằm trong dung sai.
  * Khi đơn hàng bên `004` bị hủy hợp lệ trước lúc xuất kho, yêu cầu xuất kho chưa
    bàn giao (nếu có) được hủy đồng bộ và giải phóng giữ lô theo UC05-19.
* Ba điểm logic nội bộ của bản 2.8.1 cùng hợp đồng liên module với `002`, `003`,
  `004` đã được chốt đến bản 2.12.0 (chỉ còn các giả định mở cần chủ sở hữu xác
  nhận trước khi APPROVE).
---

## 2. Actors

### Actor: `Quản lý`

* Description: `Người phụ trách cấu hình, phê duyệt chứng từ và quyết định xử lý
  hàng trả trong kho; không lập chứng từ cần chính mình phê duyệt hoặc quyết định.`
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
  xác nhận, thông tin giao hàng và shipper được phân công, yêu cầu hủy đồng bộ
  khi đơn bị hủy trước lúc xuất kho, và đọc số lượng thực xuất.`
* Allowed actions: `Cung cấp dữ liệu đơn hàng đã xác nhận; yêu cầu hủy đồng bộ yêu
  cầu xuất kho chưa xuất khi đơn hàng bị hủy theo UC05-19; nhận số lượng thực xuất
  của từng dòng đơn.`

### Actor: `Nhân viên cửa hàng`

* Description: `Người phục vụ bán hàng của cửa hàng; làm việc với nghiệp vụ bán
  hàng, không thao tác trên dữ liệu kho.`
* Allowed actions: `Không có thao tác nào trong feature này.`

### Authorization Rules

* `Quản lý` SHALL be allowed to `xem dữ liệu kho; cấu hình theo UC01; duyệt hoặc
  từ chối năm loại chứng từ cần duyệt; quyết định xử lý hàng trả; kiểm tra và cho
  bán lại lô theo UC04-09; xem lịch sử biến động và báo cáo`.
* `Quản lý` SHALL NOT be allowed to `tạo, sửa nội dung hoặc gửi duyệt yêu cầu
  nhập kho, phiếu nhập kho, yêu cầu xuất kho, phiếu kiểm kê, yêu cầu tiêu hủy;
  tạo hoặc sửa nội dung phiếu nhận hàng trả`.
* `Nhân viên kho` SHALL be allowed to `xem tồn kho, lô hàng, cấu hình kho và thực
  hiện các thao tác thường ngày của kho theo mô tả ở mục 3`.
* `Nhân viên kho` SHALL NOT be allowed to `cấu hình kho, khu vực lưu trữ, mức tồn
  tối thiểu và dung sai; duyệt hoặc từ chối chứng từ; quyết định xử lý hàng trả lại;
  xem lịch sử biến động và báo cáo`.
* Với `yêu cầu nhập kho, phiếu nhập kho, yêu cầu xuất kho, phiếu kiểm kê và yêu
  cầu tiêu hủy`, THE system SHALL chỉ cho nhân viên kho lập và gửi duyệt nếu có
  bước gửi; chỉ cho quản lý khác người tạo duyệt hoặc từ chối.
* Với `phiếu nhận hàng trả`, THE system SHALL chỉ cho nhân viên kho lập và chỉ
  cho quản lý khác người tạo quyết định xử lý. Các kiểm tra người tạo này cũng
  áp dụng cho chứng từ đã tồn tại với người tạo không đúng vai trò.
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
  số lượng hư hỏng, số lượng từ chối. Khi số lượng được nhận lớn hơn 0, kết quả
  kiểm tra mô tả phần được nhận; khi số lượng được nhận bằng 0 và số lượng thực
  nhận lớn hơn 0, kết quả mô tả toàn bộ hàng thực nhận. Dòng không có hàng thực
  nhận không có kết quả kiểm tra hàng.
- **UC03-03**: THE system SHALL tính cho từng dòng số lượng thiếu bằng số lượng dự
  kiến trừ số lượng thực nhận, và số lượng được nhận bằng số lượng thực nhận trừ số
  lượng hư hỏng và số lượng từ chối. Số lượng từ chối là phần thực nhận không đủ
  điều kiện nhập kho vì bất kỳ lý do nào nhưng chưa ghi vào số lượng hư hỏng, gồm
  chất lượng, bao bì, nhiệt độ, hạn sử dụng hoặc lý do khác được ghi rõ;
  số lượng hư hỏng và số lượng từ chối không được tính trùng.
- **UC03-04**: WHILE phiếu nhập kho ở trạng thái "nháp", THE system SHALL chỉ
  lưu mã lô, ngày sản xuất hoặc đóng gói, hạn sử dụng và khu vực lưu trữ trên
  dòng phiếu và hiển thị lại đúng dữ liệu đó khi mở phiếu; nhà cung cấp lấy từ yêu
  cầu nhập kho liên kết khi tạo lô. THE system SHALL NOT tạo lô hoặc ghi dòng sổ
  kho ở trạng thái "nháp". Việc sửa dòng, kể cả đổi mã lô hoặc số lượng được nhận
  về 0, SHALL NOT để lại lô từ dữ liệu nháp trước đó.
- **UC03-05**: WHERE một dòng có số lượng được nhận lớn hơn 0 và hạn sử dụng trước
  ngày nhận, THE system SHALL từ chối với lỗi INVALID_EXPIRY_DATE.
- **UC03-06**: WHERE một dòng có số lượng được nhận lớn hơn 0 và nhiệt độ đo nằm
  ngoài dải nhiệt độ của khu vực lưu trữ đã chọn, THE system SHALL từ chối với lỗi
  TEMPERATURE_OUT_OF_RANGE; số hàng không đạt điều kiện nhiệt độ phải được ghi vào
  số lượng từ chối.
- **UC03-07**: WHERE số lượng thực nhận lớn hơn số lượng dự kiến, hoặc số lượng hư
  hỏng cộng số lượng từ chối lớn hơn số lượng thực nhận, hoặc số lượng được nhận
  lớn hơn 0 nhưng kết quả kiểm tra chất lượng hay bao bì của phần được nhận không
  đạt, THE system SHALL từ chối với lỗi INVALID_INPUT. Phần hàng không đạt phải
  được ghi vào số lượng hư hỏng hoặc số lượng từ chối, không được tính vào số
  lượng được nhận.
- **UC03-08**: WHEN nhân viên kho gửi phiếu "nháp" đi duyệt, THE system SHALL
  kiểm tra toàn bộ dòng theo UC03-05 đến UC03-07, VR-007 và VR-008 trên dữ liệu
  mới nhất, gồm tính duy nhất của mã lô so với các lô chưa hủy. WHERE mọi dòng
  hợp lệ, THE system SHALL tạo đúng một lô "chờ duyệt" cho mỗi dòng có số lượng
  được nhận lớn hơn 0 từ thông tin lô đang lưu trên dòng phiếu, liên kết lô với
  dòng, rồi chuyển phiếu sang "chờ duyệt";
  nội dung phiếu không sửa được sau đó. Lô mới có tồn hiện có và số lượng đã giữ
  bằng 0, chưa có dòng sổ kho và không tính vào ba chỉ số tồn kho. Dòng có số
  lượng được nhận bằng 0 SHALL NOT tạo lô. Việc kiểm tra, tạo đủ lô và chuyển
  trạng thái phiếu SHALL cùng thành công hoặc cùng được hoàn tác; WHERE có dòng
  không hợp lệ, phiếu SHALL giữ trạng thái "nháp" và không tạo lô nào.
- **UC03-09**: WHEN quản lý duyệt phiếu "chờ duyệt", THE system SHALL kiểm tra lại
  theo dữ liệu mới nhất toàn bộ điều kiện của mọi dòng theo UC03-05 đến UC03-07
  và kiểm tra rằng khu vực lưu trữ trên mọi dòng có số lượng được nhận lớn hơn 0
  vẫn ở trạng thái "đang dùng"; IF mọi điều kiện đạt, THEN THE system SHALL chuyển
  phiếu sang "đã duyệt", chuyển các lô "chờ duyệt" liên kết với phiếu sang "đang lưu"
  với chất lượng "đạt", tăng tồn hiện có của mỗi lô từ 0 bằng số lượng được nhận
  trên dòng phiếu tương ứng, ghi một dòng sổ kho loại "nhập kho" cho mỗi lô và
  chuyển yêu cầu nhập kho liên kết sang "đã hoàn tất". WHERE khu vực lưu trữ trên
  bất kỳ dòng nào có số lượng được nhận lớn hơn 0 không còn ở trạng thái "đang dùng",
  THE system SHALL từ chối duyệt với lỗi `STORAGE_AREA_NOT_AVAILABLE`, giữ nguyên
  phiếu và các lô liên kết ở trạng thái "chờ duyệt" (tồn hiện có bằng 0), không ghi
  sổ kho và giữ nguyên trạng thái yêu cầu nhập kho.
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
  hàng hư hỏng và ghi lượng hỏng, lý do, bằng chứng, THE system SHALL chuyển ngay
  chất lượng của cả lô sang "cách ly", ghi lượng hỏng cùng người thực hiện và thời
  điểm cho lần cách ly; lượng hỏng SHALL lớn hơn 0 và không vượt tồn hiện có của
  lô. Tồn hiện có SHALL không đổi, tồn có thể xuất của lô SHALL bằng 0. Với mọi
  yêu cầu xuất kho đang giữ lô đó, THE system SHALL xử lý ngay theo UC05-14 trong
  cùng thao tác cách ly; SHALL NOT cho phép bàn giao theo phiếu xuất cũ.
- **UC04-09**: WHEN quản lý kiểm tra lại lô đã cách ly theo UC04-08 sau khi yêu cầu
  tiêu hủy phần hỏng của lần cách ly đó được duyệt theo UC08-05, THE system SHALL
  cho phép ghi kết quả kiểm tra phần còn lại (chất lượng, tình trạng bao bì, nhiệt
  độ đo tại khu vực lưu trữ, người kiểm tra, thời điểm và ghi chú). THE system
  SHALL đối chiếu trên dữ liệu mới nhất: tổng lượng tiêu hủy đã duyệt gắn với lần
  cách ly SHALL bằng tổng lượng hỏng đã ghi tại UC04-08 và các lần bổ sung theo
  UC04-11; không còn yêu cầu tiêu hủy phần hỏng của lần đó "chờ duyệt". WHERE lô
  còn tồn hiện có lớn hơn 0, phần còn lại đạt chất lượng, bao bì đạt, chưa hết hạn,
  khu vực đang dùng và nhiệt độ đo nằm trong dải của khu vực, THE system SHALL
  chuyển chất lượng lô về "đạt" và ghi lịch sử trên giá trị mới nhất trong cùng
  thao tác; SHALL không đổi tồn hiện có hoặc ghi dòng sổ kho. WHERE không đáp ứng
  bất kỳ điều kiện nào, THE system SHALL giữ lô "cách ly" và từ chối cho bán lại
  với lỗi INVALID_STATE.
- **UC04-10**: WHERE lô chưa được cách ly theo UC04-08, chưa có yêu cầu tiêu hủy
  phần hỏng được duyệt đủ tổng lượng hỏng đã ghi cho lần cách ly hiện tại, hoặc
  còn yêu cầu tiêu hủy phần hỏng của lần đó đang "chờ duyệt", THE system SHALL
  NOT cho chuyển chất lượng lô về "đạt" và SHALL trả INVALID_STATE. Quy trình
  cho bán lại theo UC04-09 không áp dụng cho lô tạo từ hàng trả ở trạng thái
  "cách ly" theo UC06-08.
- **UC04-11**: WHEN nhân viên kho phát hiện thêm hàng hỏng trong lô vẫn "cách ly"
  theo UC04-08, THE system SHALL cho ghi lượng hỏng bổ sung lớn hơn 0, lý do,
  bằng chứng, người ghi và thời điểm, tham chiếu lần cách ly hiện tại; SHALL NOT
  sửa hoặc xóa lượng hỏng đã ghi trước đó. THE system SHALL kiểm tra tổng lượng
  hỏng đã ghi sau bổ sung không vượt tổng lượng tiêu hủy đã duyệt gắn với lần
  cách ly cộng tồn hiện có mới nhất của lô; WHERE vượt, THE system SHALL từ chối
  với INVALID_INPUT. Việc ghi bổ sung SHALL không đổi tồn hiện có hoặc sổ kho.

### UC05 — Yêu cầu xuất kho

- **UC05-01**: WHEN nhân viên kho tạo yêu cầu xuất kho từ một đơn hàng khách đã xác
  nhận chưa có yêu cầu xuất kho đang xử lý, THE system SHALL tạo yêu cầu ở trạng
  thái "chờ duyệt" với các dòng lấy từ đơn hàng (sản phẩm, số lượng đặt) và thông
  tin hình thức nhận hàng, người nhận và địa chỉ giao hàng của đơn nếu có. Việc
  tạo, duyệt và phân bổ yêu cầu không làm đơn chuyển sang "đang giao" hoặc giảm
  tồn hiện có.
- **UC05-02**: WHERE đơn hàng không tồn tại, đã bị hủy hoặc chưa được xác nhận (bao
  gồm đơn thanh toán chuyển khoản chưa được xác nhận đã thanh toán), THE system SHALL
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
  (sản phẩm, mã lô, số lượng dự kiến xuất bằng số lượng thực đóng), và chuyển yêu
  cầu sang "chờ xuất"; mỗi yêu cầu chỉ có một phiếu xuất "chờ xuất" tại một thời
  điểm. Lô và số lượng trên phiếu này chưa phải dữ liệu thực xuất cuối cùng.
- **UC05-10**: WHEN nhân viên kho chuẩn bị bàn giao theo một yêu cầu và phiếu xuất
  đều ở trạng thái "chờ xuất", THE system SHALL kiểm tra lại mọi lô đã phân bổ còn
  ở trạng thái "đang lưu", chất lượng "đạt" và chưa hết hạn; lô đã giữ hết tồn chưa
  giữ vẫn hợp lệ cho yêu cầu này.
  WHERE có lô không còn đủ điều kiện, THE system SHALL xử lý theo UC05-14 và SHALL
  NOT cho phép xác nhận bàn giao theo phiếu xuất hiện tại. WHERE mọi lô còn đủ
  điều kiện, THE system SHALL chỉ cho phép xác nhận xuất theo UC05-15 đến UC05-18.
- **UC05-11**: WHILE phiếu xuất kho còn "chờ xuất" hoặc đã "không còn hiệu lực",
  THE system SHALL NOT trình bày lô và số lượng trên phiếu là dữ liệu thực xuất
  cuối cùng. WHEN phiếu và yêu cầu liên kết cùng ở trạng thái "đã xuất kho" sau
  khi bàn giao, THE system SHALL cung cấp cho nghiệp vụ bán hàng mã đơn, từng sản
  phẩm, lô thực xuất (mã lô, ngày nhập, hạn sử dụng), số lượng thực xuất theo lô
  và chênh lệch tổng số lượng thực xuất so với số lượng đặt. Dữ liệu thực xuất
  cuối cùng SHALL phản ánh đúng phiếu đã xuất và SHALL NOT gồm lô của phiếu
  "không còn hiệu lực". Kho SHALL NOT sửa dữ liệu đơn hàng hoặc tính lại tiền.
- **UC05-12**: THE system SHALL hiển thị danh sách yêu cầu xuất kho với lọc theo mã
  đơn hàng, ngày tạo và trạng thái; chi tiết gồm sản phẩm, số lượng đặt, đã phân
  bổ, thực đóng, số lượng dự kiến xuất khi phiếu còn "chờ xuất", số lượng thực
  xuất khi phiếu "đã xuất kho", hình thức nhận hàng, người nhận bàn giao nếu đã
  xuất, thông tin giao hàng và trạng thái.
- **UC05-13**: WHERE người dùng không có quyền thực hiện thao tác, THE system SHALL
  từ chối với lỗi AUTHORIZATION_DENIED.
- **UC05-14**: WHERE kho xác định lô đang được giữ đã hết hạn theo UC08-02,
  kiểm tra trước bàn giao phát hiện lô đã phân bổ không còn đủ điều kiện, hoặc
  nhân viên kho cách ly lô đang được giữ theo UC04-08, THE system SHALL xử lý
  ngay mọi yêu cầu bị ảnh hưởng đang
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
- **UC05-15**: WHERE đơn hàng liên kết không còn ở trạng thái "sẵn sàng" tại thời
  điểm xác nhận bàn giao, THE system SHALL từ chối với INVALID_STATE, không giảm
  tồn hoặc chuyển phiếu xuất sang "đã xuất kho". Đơn mới, đang chuẩn bị, đang giao
  hoặc hoàn tất SHALL NOT được bàn giao thêm bằng phiếu này.
- **UC05-16**: WHEN đơn "sẵn sàng" có hình thức "nhận tại cửa hàng" và nhân viên
  kho xác nhận đã bàn giao hàng cho một nhân viên cửa hàng được xác định danh tính,
  THE system SHALL ghi người nhận và thời điểm bàn giao, chuyển yêu cầu và phiếu
  xuất sang "đã xuất kho", giảm tồn hiện có của từng lô bằng số lượng thực xuất,
  giảm số lượng đã giữ bằng số lượng đã phân bổ và ghi dòng sổ kho "xuất kho".
  THE system SHALL giữ đơn hàng ở trạng thái "sẵn sàng" cho đến khi nhân viên
  cửa hàng hoặc quản lý xác nhận khách đã nhận
  hàng theo UC16 của 004-order-management; nhân viên cửa hàng nhận hàng chịu trách
  nhiệm giữ hàng trong thời gian đó.
- **UC05-17**: WHEN đơn "sẵn sàng" có hình thức "giao tận nhà" và nhân viên kho
  xác nhận đã bàn giao hàng cho đúng shipper đang được gán trên đơn, THE system
  SHALL ghi shipper và thời điểm bàn giao, chuyển yêu cầu và phiếu xuất sang "đã
  xuất kho", giảm tồn hiện có của từng lô bằng số lượng thực xuất, giảm số lượng
  đã giữ bằng số lượng đã phân bổ, ghi dòng sổ kho "xuất kho" và yêu cầu nghiệp
  vụ bán hàng chuyển đơn sang "đang giao". Việc xuất kho và chuyển trạng thái
  đơn SHALL cùng thành công hoặc cùng
  được hoàn tác; nghiệp vụ bán hàng sở hữu việc đổi trạng thái đơn.
- **UC05-18**: WHERE đơn giao tận nhà chưa được gán shipper, hoặc người nhận bàn
  giao không khớp shipper đang gán trên đơn, THE system SHALL từ chối xác nhận
  xuất với INVALID_STATE và SHALL NOT thay đổi tồn, phiếu xuất hay trạng thái đơn.
- **UC05-19**: WHEN nghiệp vụ bán hàng hủy một đơn hàng trước khi xuất kho và đơn
  đó có yêu cầu xuất kho chưa ở trạng thái "đã xuất kho", "bị từ chối" hoặc "đã
  hủy", THE system SHALL chuyển yêu cầu xuất kho sang "đã hủy" kèm lý do hủy và
  thời điểm, đánh dấu phiếu xuất "chờ xuất" hiện tại (nếu có) là "không còn hiệu
  lực" kèm lý do và thời điểm, và giải phóng toàn bộ số lượng đã giữ trên các lô
  của yêu cầu mà không thay đổi tồn hiện có hay ghi dòng sổ kho. Việc hủy đơn bên
  bán hàng và hủy yêu cầu xuất kho cùng giải phóng giữ lô SHALL cùng thành công
  hoặc cùng được hoàn tác; WHERE yêu cầu xuất kho đã ở trạng thái "đã xuất kho",
  THE system SHALL từ chối hủy với INVALID_STATE.

### UC06 — Nhận hàng trả lại

- **UC06-01**: WHEN nhân viên kho nhận hàng trả lại, THE system SHALL cho phép lập
  phiếu nhận hàng trả gồm mã đơn hàng gốc (nếu có), thời điểm nhận và từng dòng
  (sản phẩm, lô gốc nếu xác định được, số lượng thực nhận lại, hạn sử dụng, khu vực
  lưu trữ, kết quả kiểm tra chất lượng "đạt" hoặc "không đạt", tình trạng bao bì,
  nhiệt độ đo, ghi chú kiểm tra); kết quả chất lượng phải xét cả tình trạng bao bì.
  WHERE dòng xác định được lô gốc hợp lệ cùng sản phẩm, THE system SHALL lấy hạn
  sử dụng của dòng từ lô gốc, SHALL NOT cho phép ghi hạn sử dụng khác lô gốc, và
  nếu không chọn khu vực lưu trữ riêng thì mặc định theo khu vực của lô gốc;
  WHERE không xác định được lô gốc, hạn sử dụng và khu vực lưu trữ trên dòng
  SHALL bắt buộc. Phiếu ở trạng thái "chờ xử lý".
- **UC06-02**: WHEN lập từng dòng hàng trả có mã đơn hàng và lô gốc, THE system
  SHALL đánh dấu nguồn "đã xác minh" nếu đơn hàng, sản phẩm và lô gốc khớp với
  phiếu xuất kho "đã xuất kho", và tổng số lượng của dòng này cùng mọi dòng đã
  xác minh cho cùng bộ ba, kể cả các dòng khác trong phiếu đang lập, phiếu "chờ
  xử lý" và phiếu "đã xử lý", không vượt số lượng thực xuất. THE system SHALL
  kiểm tra và ghi nhận phần số lượng được xác minh trên dữ liệu mới nhất trong
  cùng một thao tác để hai phiếu lập đồng thời không cùng dùng một phần số lượng.
- **UC06-03**: WHERE dòng hàng trả thiếu bằng chứng xuất kho hoặc vượt số lượng
  thực xuất theo UC06-02, THE system SHALL vẫn ghi nhận hàng thực nhận nhưng đánh
  dấu nguồn "chưa xác minh" và SHALL NOT tính dòng đó vào phần số lượng đã xác minh.
- **UC06-04**: WHILE phiếu ở trạng thái "chờ xử lý", hàng trả lại SHALL NOT được
  tính vào tồn hiện có, tồn chưa giữ hoặc tồn có thể xuất.
- **UC06-05**: WHEN quản lý khác người tạo phiếu quyết định xử lý cho từng dòng
  ("nhập lại kho", "cách ly", "tiêu hủy") theo BR-022, THE system SHALL ghi
  quyết định, người quyết định và thời điểm;
  WHEN mọi dòng đã có quyết định, THE system SHALL chuyển phiếu sang "đã xử lý".
- **UC06-06**: WHERE quản lý quyết định "nhập lại kho" cho dòng hàng trả đủ điều
  kiện theo UC06-07 và có nguồn "đã xác minh", THE system SHALL kiểm tra lại giới
  hạn số lượng trả theo UC06-02, hạn sử dụng của lô gốc và điều kiện khu vực lưu
  trữ trên dữ liệu mới nhất trong cùng thao tác, tự cấp mã lô duy nhất theo sản
  phẩm và tạo một lô mới với số lượng hiện có bằng số lượng thực nhận lại, số
  lượng đã giữ bằng 0, trạng thái "đang lưu", chất lượng "đạt", tham chiếu lô gốc,
  hạn sử dụng lấy từ lô gốc, khu vực lưu trữ đã chọn trên dòng (hoặc của lô gốc
  nếu dòng dùng khu vực mặc định), và ghi dòng sổ kho loại "nhập trả lại" bằng số
  lượng thực nhận lại.
- **UC06-07**: WHERE dòng hàng trả có nguồn "chưa xác minh", kết quả kiểm tra chất
  lượng "không đạt", đã hết hạn tại thời điểm quyết định theo hạn sử dụng trên
  dòng hoặc của lô gốc (nếu xác định được), nhiệt độ đo nằm ngoài dải nhiệt độ
  của khu vực lưu trữ áp dụng, khu vực đó không còn "đang dùng", hoặc lô gốc (nếu
  xác định được) đang cách ly, THE system SHALL NOT cho phép quyết định "nhập lại
  kho" và SHALL từ chối với lỗi INVALID_STATE; quản lý SHALL chọn "cách ly" hoặc
  "tiêu hủy".
- **UC06-08**: WHERE quyết định là "cách ly", THE system SHALL tạo lô mới từ dòng
  hàng trả với mã lô duy nhất do hệ thống cấp, số lượng hiện có bằng số lượng thực
  nhận lại, số lượng đã giữ bằng 0, trạng thái "đang lưu", chất lượng "cách ly",
  tham chiếu lô gốc (nếu xác định được), hạn sử dụng lấy từ lô gốc nếu xác định
  được hoặc từ dòng nếu không có lô gốc, khu vực lưu trữ đã chọn trên dòng (hoặc
  của lô gốc nếu dòng dùng khu vực mặc định), và ghi dòng sổ kho loại "nhập trả
  lại" bằng số lượng thực nhận lại; lô cách ly SHALL NOT được phân bổ hay xuất
  kho.
- **UC06-09**: WHERE quyết định là "tiêu hủy", THE system SHALL ghi dòng hàng trả là
  đã tiêu hủy, SHALL NOT tạo lô hay dòng sổ kho và SHALL NOT thay đổi tồn kho.
- **UC06-10**: THE system SHALL hiển thị danh sách phiếu nhận hàng trả với lọc theo
  mã đơn hàng, ngày nhận và trạng thái.
- **UC06-11**: WHERE người dùng không có quyền thực hiện thao tác, THE system SHALL
  từ chối với lỗi AUTHORIZATION_DENIED.

### UC07 — Kiểm kê

- **UC07-01**: WHEN nhân viên kho lập phiếu kiểm kê và chọn các lô đang lưu chưa
  thuộc phiếu kiểm kê nào ở trạng thái "nháp" hoặc "chờ duyệt", THE system SHALL
  tạo phiếu ở trạng thái "nháp" nhưng chưa chốt số lượng theo sổ.
- **UC07-02**: WHERE bất kỳ lô nào đã thuộc phiếu kiểm kê "nháp" hoặc "chờ
  duyệt", THE system SHALL từ chối tạo phiếu mới với INVALID_STATE.
- **UC07-03**: WHEN nhân viên kho bắt đầu hoặc bắt đầu lại việc đếm một lô trên
  phiếu "nháp", THE system SHALL ghi số lượng theo sổ và thời điểm bắt đầu đếm
  của lô tại thời điểm đó.
- **UC07-04**: WHEN nhân viên kho ghi xong số lượng thực tế của lô mà tồn hiện có
  không biến động từ lúc bắt đầu đếm, THE system SHALL ghi thời điểm hoàn tất đếm
  và chốt chênh lệch bằng số lượng thực tế trừ số lượng theo sổ khi bắt đầu đếm.
  Kiểm tra biến động và chốt kết quả SHALL diễn ra trong cùng một thao tác.
- **UC07-05**: WHERE tồn hiện có của lô từng biến động từ lúc bắt đầu đếm đến lúc
  ghi xong kết quả, kể cả khi các biến động triệt tiêu nhau, THE system SHALL từ
  chối kết quả với INVALID_STATE, không chốt chênh lệch và yêu cầu đếm lại trên
  số theo sổ mới. Muốn sửa kết quả đã chốt khi phiếu còn "nháp", nhân viên kho
  SHALL bắt đầu đếm lại lô.
- **UC07-06**: WHERE một dòng có chênh lệch khác 0, THE system SHALL yêu cầu chọn lý
  do ("hao hụt", "hư hỏng", "sai số cân", "khác") trước khi gửi duyệt và từ chối với
  lỗi INVALID_INPUT nếu thiếu lý do.
- **UC07-07**: WHEN nhân viên kho gửi phiếu có mọi lô đã hoàn tất đếm hợp lệ đi
  duyệt, THE system SHALL chuyển phiếu sang "chờ duyệt"; sau đó phiếu không sửa
  được.
- **UC07-08**: WHERE phiếu còn lô chưa hoàn tất đếm hợp lệ, THE system SHALL từ
  chối gửi duyệt với INVALID_STATE.
- **UC07-09**: WHEN quản lý duyệt phiếu "chờ duyệt", THE system SHALL cộng chênh lệch
  đã chốt của từng lô vào tồn hiện có mới nhất tại thời điểm duyệt, ghi dòng sổ
  kho loại "điều chỉnh tăng" hoặc "điều chỉnh giảm" cho các lô có chênh lệch khác
  0 và chuyển phiếu sang "đã duyệt". Biến động tồn sau khi hoàn tất đếm hợp lệ
  SHALL không làm thay đổi chênh lệch đã chốt.
- **UC07-10**: WHERE việc duyệt làm tồn hiện có của một lô nhỏ hơn 0 hoặc nhỏ hơn số
  lượng đã giữ của lô, THE system SHALL từ chối với lỗi NEGATIVE_STOCK_NOT_ALLOWED và
  không thay đổi dữ liệu.
- **UC07-11**: WHERE quản lý từ chối phiếu "chờ duyệt" kèm lý do, THE system SHALL
  chuyển phiếu sang "bị từ chối" và không thay đổi tồn kho.
- **UC07-12**: THE system SHALL hiển thị danh sách phiếu kiểm kê với lọc theo ngày
  kiểm kê và trạng thái.
- **UC07-13**: WHERE người dùng không có quyền thực hiện thao tác, THE system SHALL
  từ chối với lỗi AUTHORIZATION_DENIED.

### UC08 — Hết hạn và tiêu hủy

- **UC08-01**: THE system SHALL hiển thị danh sách lô sắp hết hạn gồm các lô đang
  lưu còn hàng có hạn sử dụng trong 3 ngày tới tính cả hôm nay.
- **UC08-02**: WHEN kho xác định lô có hạn sử dụng trước hôm nay, THE system
  SHALL đánh dấu lô là "hết hạn"; lô hết hạn SHALL NOT được phân bổ hay xuất kho.
  WHERE lô đang được giữ cho một hoặc nhiều yêu cầu "đã phân bổ" hoặc "chờ xuất",
  THE system SHALL xử lý ngay toàn bộ yêu cầu bị ảnh hưởng theo UC05-14 trong cùng
  thao tác xác định hết hạn, không chờ bước bàn giao. Việc này SHALL NOT giảm
  tồn hiện có hoặc ghi dòng sổ kho; việc tiêu hủy lô hết hạn chỉ được thực hiện
  qua yêu cầu tiêu hủy được duyệt theo UC08-05.
- **UC08-03**: WHEN nhân viên kho tạo yêu cầu tiêu hủy gồm ít nhất một dòng (lô, số
  lượng, lý do: "hết hạn", "hư hỏng", "hỏng bao bì") và mô tả bằng chứng, THE system
  SHALL tạo yêu cầu ở trạng thái "chờ duyệt". WHERE lô đang cách ly theo UC04-08
  và dòng tiêu hủy ghi lý do "hư hỏng" hoặc "hỏng bao bì", dòng đó SHALL tham
  chiếu lần cách ly đang còn hiệu lực; THE system SHALL kiểm tra tổng lượng đã
  duyệt, đang chờ duyệt và mọi dòng mới đề nghị tiêu hủy cùng tham chiếu không
  vượt tổng lượng hỏng đã ghi tại
  UC04-08 và UC04-11. WHERE vượt, THE system SHALL từ chối toàn bộ lần lập với
  INVALID_INPUT. WHERE lần cách ly đã được cho bán lại, THE system SHALL từ chối
  tham chiếu đó với INVALID_STATE.
- **UC08-04**: WHERE tổng số lượng tiêu hủy của mọi dòng cùng lô lớn hơn tồn
  hiện có trừ số lượng đã giữ của lô tại lúc lập yêu cầu, THE system SHALL từ
  chối toàn bộ lần lập với INSUFFICIENT_STOCK và SHALL NOT tạo yêu cầu.
- **UC08-05**: WHEN quản lý duyệt yêu cầu "chờ duyệt", THE system SHALL kiểm tra
  lại tổng số lượng tiêu hủy của từng lô theo UC08-04 trên tồn hiện có và số
  lượng đã giữ mới nhất, trong cùng thao tác duyệt. WHERE bất kỳ lô nào không
  đủ lượng chưa giữ, THE system SHALL từ chối toàn bộ lần duyệt với
  INSUFFICIENT_STOCK; yêu cầu vẫn "chờ duyệt", không đổi tồn hoặc ghi sổ kho.
  Với mọi dòng gắn lần cách ly theo UC04-08, THE system SHALL kiểm tra lại tổng
  lượng đã duyệt và đang chờ duyệt của lần cách ly trên dữ liệu mới nhất không
  vượt tổng lượng hỏng đã ghi; WHERE vượt, THE system SHALL từ chối toàn bộ lần
  duyệt với INVALID_STATE, giữ yêu cầu "chờ duyệt" và không đổi tồn hoặc sổ kho.
  WHERE mọi lô và lần cách ly đều hợp lệ, THE system SHALL giảm tồn hiện có của
  từng lô theo số lượng tiêu hủy, ghi dòng sổ kho loại "tiêu hủy" kèm lý do và
  chuyển yêu cầu sang "đã duyệt" trong cùng thao tác. WHERE dòng tiêu hủy gắn với lần cách ly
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
  cách ly và không đủ hàng thay thế; các trạng thái chưa xuất ("chờ duyệt", "đã
  duyệt", "thiếu hàng", "đã phân bổ", "chờ xuất") → "đã hủy" khi đơn hàng liên kết
  bên bán hàng bị hủy trước lúc xuất kho theo UC05-19. Các bước quay lại hoặc chuyển
  sang "thiếu hàng" do lô không hợp lệ thực hiện theo UC05-14.
* **BR-009 — Sổ kho là nguồn sự thật**: Mọi thay đổi tồn hiện có tương ứng đúng một
  dòng sổ kho; tồn hiện có của lô luôn bằng tổng số lượng thay đổi của các dòng sổ
  kho của lô đó.
* **BR-010 — Không âm tồn và xử lý tuần tự**: Không thao tác nào được làm tồn hiện có
  nhỏ hơn 0 hoặc nhỏ hơn số lượng đã giữ. Khi nhiều yêu cầu cùng tác động đến một lô,
  hệ thống xử lý lần lượt trên giá trị mới nhất; không phân bổ vượt tồn có thể xuất.
* **BR-011 — Chênh lệch nhập kho**: Số lượng thiếu bằng số lượng dự kiến trừ số
  lượng thực nhận; số lượng được nhận bằng số lượng thực nhận trừ số lượng hư hỏng
  và số lượng từ chối. Số lượng từ chối gồm mọi phần thực nhận không đủ điều kiện
  nhập kho chưa ghi vào số lượng hư hỏng; hai số lượng loại trừ nhau. Khi số
  lượng được nhận lớn hơn 0, kết quả kiểm tra trên dòng phiếu áp dụng cho phần
  được nhận; khi số lượng được nhận bằng 0 nhưng có hàng thực nhận, kết quả áp
  dụng cho toàn bộ hàng thực nhận.
* **BR-012 — Điều kiện nhận hàng vào kho**: Hạn sử dụng không trước ngày nhận; nhiệt
  độ đo nằm trong dải nhiệt độ của khu vực lưu trữ đã chọn.
* **BR-013 — Sức chứa khu vực**: Sức chứa và khối lượng đang lưu của khu vực tính bằng
  kg, chỉ tính các lô của sản phẩm theo kg; vượt sức chứa chỉ tạo cảnh báo, không chặn
  thao tác.
* **BR-014 — Hàng trả lại**: Mỗi dòng hàng trả được quyết định "nhập lại kho" hoặc
  "cách ly" tạo một lô riêng với mã duy nhất do hệ thống cấp, kèm tham chiếu lô gốc
  nếu xác định được. Khi dòng hàng trả xác định được lô gốc, hạn sử dụng của dòng
  và của lô mới tạo ra (dù nhập lại kho hay cách ly) luôn lấy từ lô gốc và không
  được ghi khác đi; chỉ dòng không xác định được lô gốc mới tự ghi hạn sử dụng và
  khu vực lưu trữ. Dòng được quyết định "tiêu hủy" không tạo lô hay dòng sổ kho
  và không thay đổi tồn kho; hàng chờ quyết định không tính vào tồn kho. Chỉ dòng
  có nguồn "đã xác minh" theo UC06-02 mới được nhập lại thành lô chất lượng "đạt".
  Dòng nguồn "chưa xác minh" chỉ được cách ly hoặc tiêu hủy, không được cho bán
  lại qua luồng UC04-09. Giới hạn trả được đối chiếu với số lượng **thực xuất** theo
  từng đơn hàng, sản phẩm và lô gốc, không dùng số lượng đặt.
* **BR-015 — Điều chỉnh kiểm kê**: Số theo sổ của từng lô được chốt khi bắt đầu
  đếm lô đó, không phải khi tạo phiếu. Nếu tồn hiện có biến động trong lúc đếm,
  kết quả đếm không hợp lệ và phải đếm lại, kể cả khi các biến động triệt tiêu
  nhau. Chênh lệch hợp lệ bằng số thực tế đếm
  được trừ số theo sổ tại lúc bắt đầu đếm; chênh lệch này được cộng vào tồn hiện
  có mới nhất tại thời điểm duyệt, kể cả khi có biến động hợp lệ sau khi đếm xong.
  Số thực tế phải gồm toàn bộ hàng của lô còn thuộc kho, kể cả hàng đã giữ, đã lấy
  hoặc đóng nhưng chưa xuất. Mỗi lô chỉ được thuộc một phiếu kiểm kê ở trạng thái
  "nháp" hoặc "chờ duyệt" tại một thời điểm; khi nhiều người cùng lập phiếu cho
  một lô, chỉ một phiếu được tạo. Sau khi phiếu được duyệt hoặc từ chối, lô mới
  được chọn vào phiếu kiểm kê khác.
* **BR-016 — Giới hạn tiêu hủy**: Chỉ tiêu hủy trong phạm vi tồn hiện có trừ số
  lượng đã giữ, xét tổng các dòng cùng lô trên số liệu mới nhất khi lập và khi
  duyệt yêu cầu. Nếu không đủ ở bất kỳ lô nào lúc duyệt, không tiêu hủy một phần;
  quản lý có thể từ chối yêu cầu "chờ duyệt" để nhân viên kho lập yêu cầu mới
  với số lượng phù hợp. Lô hết hạn hoặc được cách ly khi đang giữ cho đơn hàng
  chỉ được tiêu hủy phần đã giữ sau khi số lượng đó được giải phóng theo
  UC05-14; việc xác định lô hết hạn không tự tiêu hủy hay giảm tồn. Với lô
  cách ly do phát hiện phần hỏng trong kho, tổng lượng tiêu hủy đã duyệt gắn lần
  cách ly không được vượt tổng lượng hỏng đã ghi. Phần còn lại chỉ được cho bán
  lại sau khi hai lượng này bằng nhau, không còn yêu cầu tiêu hủy phần hỏng chờ
  duyệt và được quản lý kiểm tra đạt theo UC04-09.
* **BR-017 — Duyệt không đảo ngược**: Chứng từ đã duyệt không được sửa nội dung hoặc
  xóa; quyết định duyệt và lịch sử được giữ lại. Riêng yêu cầu nhập kho đã duyệt
  nhưng chưa có phiếu nhập kho được chuyển sang "đã hủy" kèm lý do theo UC02-07, và
  yêu cầu xuất kho chưa bàn giao xuất kho được chuyển sang "đã hủy" kèm lý do khi
  đơn bán hàng bị hủy theo UC05-19, mà không sửa nội dung hoặc xóa quyết định duyệt.
  Sai sót về tồn kho được xử lý bằng chứng từ mới (phiếu kiểm kê, yêu cầu tiêu hủy).
* **BR-018 — Tách kho và bán hàng**: Feature này đọc đơn hàng đã xác nhận để giữ
  hàng và đọc trạng thái, hình thức nhận hàng, shipper được gán khi bàn giao. Kho
  ghi số lượng thực xuất và xác nhận bàn giao; nghiệp vụ bán hàng sở hữu việc đổi
  đơn giao tận nhà từ "sẵn sàng" sang "đang giao" trong cùng thao tác xuất kho, và
  đồng bộ hủy yêu cầu xuất kho chưa xuất khi đơn bị hủy trước lúc xuất kho theo
  UC05-19.
  Lô và số lượng đã phân bổ hoặc đóng chỉ là dự kiến; phiếu "đã xuất kho" sau
  bàn giao là căn cứ cuối cùng về lô và lượng thực xuất của kho. Kho không lập,
  phát hành hay sửa hóa đơn, không tính lại tiền, không sửa trực tiếp dữ liệu đơn
  hàng hay số lượng sản phẩm dùng cho bán hàng.
* **BR-019 — Dung sai số lượng thực đóng**: Dung sai là phần trăm do quản lý cấu hình
  ở UC01, áp dụng cho cả kho. Với sản phẩm theo kg, tổng số lượng thực đóng phải nằm
  trong khoảng từ 100% trừ dung sai đến 100% cộng dung sai so với số lượng đặt. Với
  sản phẩm theo đơn vị đếm, số lượng thực đóng phải bằng số lượng đặt.
* **BR-020 — Một đơn hàng một yêu cầu xuất kho**: Mỗi đơn hàng chỉ có một yêu cầu
  xuất kho đang xử lý tại một thời điểm.
* **BR-021 — Cách ly và cho bán lại lô đang lưu**: Nhân viên kho được cách ly ngay
  cả lô đang lưu khi phát hiện hư hỏng, không cần duyệt trước. Lượng hỏng ban đầu
  và mỗi lượng hỏng bổ sung được ghi riêng, có lý do, bằng chứng, người ghi, thời
  điểm và tham chiếu cùng lần cách ly; bản ghi cũ không được sửa hoặc xóa. Cách
  ly, ghi bổ sung hoặc cho bán lại không đổi tồn hiện có và không ghi dòng sổ kho.
  Chỉ quản lý được cho bán lại phần còn đạt sau khi tổng lượng tiêu hủy đã duyệt
  gắn lần cách ly bằng tổng lượng hỏng đã ghi và phần tồn còn lại được kiểm tra
  đạt; lô hết hạn hoặc không đạt điều kiện bảo quản tiếp tục bị cách ly. Lô tạo
  từ hàng trả ở trạng thái "cách ly" theo UC06-08 không thuộc luồng cho bán lại
  này.
* **BR-022 — Tách người lập và người quyết định**: Nhân viên kho là người lập
  yêu cầu nhập kho, phiếu nhập kho, yêu cầu xuất kho, phiếu kiểm kê và yêu cầu
  tiêu hủy, rồi gửi duyệt nếu luồng chứng từ có bước gửi; quản lý chỉ duyệt hoặc
  từ chối các chứng từ đó. Nhân viên kho lập phiếu nhận hàng trả; quản lý quyết
  định xử lý từng dòng. Trước khi duyệt, từ chối hoặc xử lý hàng trả, hệ thống
  phải kiểm tra người quyết định là quản lý và khác người tạo chứng từ. Nếu không
  thỏa, hệ thống từ chối với AUTHORIZATION_DENIED, không đổi trạng thái chứng
  từ, tồn kho hoặc sổ kho.
  Quản lý không được tạo, sửa nội dung hoặc gửi duyệt các chứng từ nêu trên, kể
  cả khi hiện chưa có chứng từ nào chờ xử lý.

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
  * Rule: `Khi số lượng được nhận lớn hơn 0, mã lô bắt buộc, 1–50 ký tự, không
    trùng mã lô của lô chưa hủy cùng sản phẩm, kể cả lô "chờ duyệt" của phiếu
    khác; mã trên phiếu "nháp" chưa giữ chỗ và phải được kiểm tra lại khi gửi
    duyệt. Ngày sản xuất hoặc đóng gói không sau ngày nhận; hạn sử dụng không
    trước ngày nhận; khu vực lưu trữ đang dùng (được kiểm tra cả khi gửi duyệt
    tại UC03-08 và kiểm tra lại khi duyệt phiếu tại UC03-09).
    Dòng bị từ chối toàn bộ ghi mã lô nếu xác định được và lý do kiểm tra, nhưng
    không cần đạt các điều kiện để tạo lô nhập kho.`
  * Expected result: `Từ chối với INVALID_INPUT, DUPLICATE_BATCH_CODE,
    INVALID_EXPIRY_DATE hoặc STORAGE_AREA_NOT_AVAILABLE.`
* **VR-008 — `Số lượng phiếu nhập kho`**
  * Rule: `Thực nhận, hư hỏng, từ chối không âm và đúng độ chính xác của đơn vị sản
    phẩm; thực nhận không vượt số lượng dự kiến; hư hỏng cộng từ chối không vượt thực
    nhận; khi từ chối lớn hơn 0 phải có ghi chú nêu lý do. Khi số lượng được nhận
    lớn hơn 0, kết quả kiểm tra chất lượng và bao bì của phần được nhận phải đạt.`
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
    hoặc "không đạt"; tình trạng bao bì và nhiệt độ đo bắt buộc. Nếu có lô gốc thì
    lô gốc phải tồn tại và thuộc đúng sản phẩm trên dòng; hạn sử dụng luôn lấy từ
    lô gốc và nếu ghi khác hạn lô gốc thì từ chối; khu vực lưu trữ nếu không chọn
    riêng thì lấy theo lô gốc. Nếu không có lô gốc thì hạn sử dụng và khu vực lưu
    trữ bắt buộc. Chỉ ghi nguồn "đã xác minh" khi đơn hàng, sản phẩm, lô gốc và
    tổng số lượng trả thỏa UC06-02; không đủ bằng chứng hoặc vượt lượng thực xuất
    thì ghi "chưa xác minh".`
  * Expected result: `Từ chối với INVALID_INPUT hoặc DOCUMENT_NOT_FOUND.`
* **VR-012 — `Phiếu kiểm kê`**
  * Rule: `Có ít nhất một lô đang lưu; mọi dòng phải bắt đầu và hoàn tất đếm hợp lệ
    trước khi gửi duyệt; số lượng thực tế không âm và gồm cả hàng đã giữ hoặc đang
    đóng nhưng chưa xuất; dòng có chênh lệch khác 0 phải có lý do; không chọn trùng
    lô trong cùng phiếu hoặc chọn lô đã thuộc phiếu kiểm kê "nháp" hay "chờ duyệt"
    khác.`
  * Expected result: `Từ chối với INVALID_INPUT nếu dữ liệu dòng không hợp lệ;
    INVALID_STATE nếu lô đã thuộc phiếu kiểm kê đang xử lý, có biến động tồn trong
    lúc đếm hoặc còn dòng chưa hoàn tất đếm hợp lệ khi gửi duyệt.`
* **VR-013 — `Yêu cầu tiêu hủy`**
  * Rule: `Có ít nhất một dòng; lô tồn tại; số lượng mỗi dòng lớn hơn 0, tổng
    các dòng cùng lô không vượt tồn hiện có trừ đã giữ tại lúc lập yêu cầu; lý
    do thuộc hết hạn, hư hỏng, hỏng bao bì; mô tả bằng chứng bắt buộc, tối đa
    1.000 ký tự. Dòng xử lý phần hỏng của lô đang cách ly theo UC04-08 phải tham
    chiếu lần cách ly hiện tại; tổng lượng đã duyệt, đang chờ duyệt và mới đề nghị
    của lần cách ly không vượt tổng lượng hỏng đã ghi.`
  * Expected result: `Từ chối với INVALID_INPUT, DOCUMENT_NOT_FOUND hoặc
    INSUFFICIENT_STOCK.`
* **VR-014 — `Dung sai số lượng thực đóng`**
  * Rule: `Số nguyên từ 0 đến 100, đơn vị phần trăm.`
  * Expected result: `Từ chối với INVALID_INPUT.`
* **VR-015 — `Cách ly và kiểm tra cho bán lại`**
  * Rule: `Khi cách ly theo UC04-08, lô phải đang lưu, chất lượng đạt và có tồn hiện
    có lớn hơn 0; lượng hỏng ban đầu lớn hơn 0 và không vượt tồn hiện có; lý do
    và bằng chứng cách ly bắt buộc. Lượng hỏng bổ sung lớn hơn 0, có lý do, bằng
    chứng và tổng lượng hỏng sau bổ sung không vượt tổng đã tiêu hủy được duyệt
    gắn lần cách ly cộng tồn hiện có mới nhất. Cho bán lại cần tổng lượng tiêu
    hủy đã duyệt gắn lần cách ly bằng tổng lượng hỏng đã ghi, không còn dòng tiêu
    hủy chờ duyệt gắn với lần đó, tồn hiện có lớn hơn 0; phần còn lại được kiểm
    tra đạt chất lượng và bao bì, chưa hết hạn, khu vực đang dùng và nhiệt độ đo
    nằm trong dải của khu vực.`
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
accepted_quantity, batch_code, production_date, expiry_date, storage_area_id,
batch_id, quality_result, packaging_condition, temperature_c, note), created_by,
created_at, decided_by, decided_at`.
Persistent. Nội dung phiếu không sửa sau khi gửi duyệt; trạng thái, lý do từ chối
và thông tin quyết định được cập nhật theo UC03. `accepted_quantity` ở dòng phiếu
không làm tăng tồn kho trước khi duyệt. `batch_code`, `production_date` (ngày sản
xuất hoặc đóng gói), `expiry_date` và `storage_area_id` là dữ liệu được lưu trên
dòng phiếu; với dòng được nhận bằng 0, chỉ ghi các thông tin đã xác định được và
không tạo lô. `batch_id` để trống khi phiếu còn "nháp"; khi gửi duyệt hợp lệ,
trường này chỉ có ở dòng có `accepted_quantity > 0` và tham chiếu đúng một lô
"chờ duyệt" được tạo từ thông tin đang lưu trên dòng. `note` ghi lý do khi
`rejected_quantity > 0`.
Phiếu đã duyệt không bị xóa.

`batch` (lô hàng):
`id, product_id, batch_code, production_date, expiry_date, supplier_id,
storage_area_id, on_hand_quantity, reserved_quantity, storage_status (chờ duyệt,
đang lưu, đã hủy), quality_status (đạt, cách ly), origin_batch_id (nếu xác định
được với lô từ hàng trả lại), created_at`.
Persistent. Lô từ phiếu nhập chỉ được tạo khi phiếu chuyển sang "chờ duyệt".
Ràng buộc: (`product_id`, `batch_code`) duy nhất trên các lô chưa hủy;
`on_hand_quantity` không nhỏ hơn 0 và không nhỏ hơn `reserved_quantity`. Trạng thái
"hết hạn" và "hết hàng" được suy ra từ `expiry_date`, `on_hand_quantity` và ngày hiện
tại, không lưu riêng. Lô nhập kho ở trạng thái "chờ duyệt" có `on_hand_quantity = 0`
và `reserved_quantity = 0`; khi phiếu nhập được duyệt, tồn hiện có tăng bằng
`accepted_quantity` trên dòng phiếu và được ghi vào sổ kho. Lô từ hàng trả được hệ
thống cấp `batch_code` duy nhất theo sản phẩm, có `on_hand_quantity` bằng số lượng
thực nhận lại và `reserved_quantity = 0` khi quản lý quyết định nhập lại hoặc cách
ly; lô cách ly không góp vào tồn có thể xuất.

`batch_quality_event` (lịch sử chất lượng lô):
`id, batch_id, event_type (cách ly, ghi nhận hỏng bổ sung, cho bán lại),
quarantine_event_id (với sự kiện ghi nhận hỏng bổ sung hoặc cho bán lại),
damaged_quantity (với sự kiện cách ly hoặc ghi nhận hỏng bổ sung), reason,
evidence_note, quality_result, packaging_condition, temperature_c,
inspection_note, actor_id, created_at`.
Persistent. Chỉ thêm, không sửa, không xóa. Sự kiện cách ly theo UC04-08 đánh dấu
lần cách ly hiện tại và lượng hỏng ban đầu; sự kiện ghi nhận hỏng bổ sung tham
chiếu lần đó và cộng vào tổng lượng hỏng phải xử lý. Dòng tiêu hủy phần hỏng
tham chiếu sự kiện cách ly; sự kiện cho bán lại ghi kết quả kiểm tra phần tồn sau
tiêu hủy và tham chiếu đúng lần cách ly.
Đổi trạng thái chất lượng không tạo dòng sổ kho.

`stock_ledger_entry` (dòng sổ kho):
`id, batch_id, entry_type (nhập kho, xuất kho, nhập trả lại, điều chỉnh tăng, điều
chỉnh giảm, tiêu hủy), quantity_change (có dấu), on_hand_after_quantity, reason,
reference_type (phiếu nhập kho, phiếu xuất kho, phiếu nhận hàng trả, phiếu kiểm kê,
yêu cầu tiêu hủy), reference_id, actor_id, created_at`.
Persistent. Chỉ thêm, không sửa, không xóa.

`outbound_request` (yêu cầu xuất kho):
`id, order_reference, fulfillment_method (giao tận nhà, nhận tại cửa hàng),
delivery_info (tên người nhận, điện thoại, địa chỉ nếu có), status
(chờ duyệt, đã duyệt, bị từ chối, thiếu hàng, đã phân bổ, chờ xuất, đã xuất kho, đã
hủy), reject_reason, cancel_reason, shortage_note, lines (product_id,
ordered_quantity, allocations (batch_id, allocated_quantity, packed_quantity)),
created_by, created_at, decided_by, decided_at, cancelled_at`.
Persistent. Không sửa thông tin lấy từ đơn hàng sau khi tạo; trạng thái, báo cáo thiếu
hàng, phân bổ, số lượng thực đóng và thông tin hủy đồng bộ được cập nhật theo UC05.

`goods_issue_note` (phiếu xuất kho):
`id, outbound_request_id, order_reference, status (chờ xuất, không còn hiệu lực, đã
xuất kho), lines (product_id, batch_id, dispatched_quantity), handover_recipient
(loại: shipper hoặc nhân viên cửa hàng, danh tính, tên), handed_over_at,
confirmed_by, invalidated_reason, invalidated_at`.
Persistent. Nội dung dòng không sửa và phiếu không bị xóa; trạng thái cùng thông
tin bàn giao hoặc vô hiệu hóa được cập nhật theo UC05.
`dispatched_quantity` là số dự kiến khi phiếu còn "chờ xuất"; chỉ khi phiếu
"đã xuất kho" mới là số lượng thực xuất cuối cùng. Phiếu "không còn hiệu lực"
không được dùng làm nguồn dữ liệu thực xuất cuối cùng.

`goods_return` (phiếu nhận hàng trả):
`id, order_reference, received_at, status (chờ xử lý, đã xử lý), lines (product_id,
origin_batch_id, actual_quantity, expiry_date, storage_area_id, quality_result (đạt,
không đạt), packaging_condition, temperature_c, inspection_note,
source_verification (đã xác minh, chưa xác minh), decision (nhập lại kho, cách ly,
tiêu hủy), created_batch_id, decided_by, decided_at), created_by`.
Persistent. Với dòng có `origin_batch_id`, `expiry_date` luôn được hệ thống lấy
bằng hạn sử dụng của lô gốc tại lúc lập phiếu (không cho ghi khác đi) và
`storage_area_id` mặc định theo lô gốc nếu không chọn khu vực khác; với dòng
không có `origin_batch_id`, hai trường này bắt buộc nhập trên dòng. Nguồn
"đã xác minh" giữ phần số lượng được trả của bộ ba đơn hàng, sản
phẩm, lô gốc ngay khi lập phiếu, kể cả khi dòng còn chờ xử lý hoặc về sau được
quyết định cách ly hay tiêu hủy; không tính dòng "chưa xác minh" vào phần này.

`inventory_count` (phiếu kiểm kê):
`id, counted_at, status (nháp, chờ duyệt, đã duyệt, bị từ chối), reject_reason,
lines (batch_id, count_started_at, system_quantity, actual_quantity,
line_counted_at, difference_quantity, reason (hao hụt, hư hỏng,
sai số cân, khác)), created_by, created_at, decided_by, decided_at`.
Persistent. Nội dung phiếu không sửa sau khi gửi duyệt; trạng thái, lý do từ chối
và thông tin quyết định được cập nhật theo UC07. Phiếu đã duyệt không bị xóa. Một
lô chỉ xuất hiện trong tối đa một phiếu "nháp" hoặc "chờ duyệt" tại một thời điểm.
`system_quantity` được ghi lúc bắt đầu đếm từng lô, không ghi lúc lập phiếu;
`line_counted_at` ghi lúc hoàn tất đếm hợp lệ. `counted_at` của
phiếu là thời điểm hoàn tất đếm lô cuối cùng.

`disposal_request` (yêu cầu tiêu hủy):
`id, status (chờ duyệt, đã duyệt, bị từ chối), reject_reason, lines (batch_id,
quantity, reason (hết hạn, hư hỏng, hỏng bao bì), evidence_note,
quarantine_event_id (khi xử lý phần hỏng của lô cách ly theo UC04-08)), created_by,
created_at, decided_by, decided_at`.
Persistent. Nội dung yêu cầu không sửa sau khi tạo; trạng thái, lý do từ chối và
thông tin quyết định được cập nhật theo UC08. Yêu cầu đã duyệt không bị xóa.

## 6. Error Handling

### ERR-001 — AUTHORIZATION_DENIED

* Condition: `Người dùng chưa đăng nhập hoặc không có vai trò phù hợp với thao tác;
  quản lý tìm cách lập, sửa hay gửi chứng từ thuộc nhân viên kho; nhân viên kho
  tìm cách duyệt hoặc quyết định hàng trả; người quyết định trùng người tạo
  chứng từ theo BR-022.`
* System response: `Từ chối, không đọc hay thay đổi dữ liệu; trả mã lỗi
  AUTHORIZATION_DENIED kèm thông báo "Bạn không có quyền thực hiện thao tác này".`
* Retry / recovery: `Không tự thử lại; người có vai trò phù hợp và khác người tạo
  chứng từ thực hiện bước cần thiết theo BR-022.`

### ERR-002 — INVALID_INPUT

* Condition: `Thiếu hoặc vượt độ dài các trường bắt buộc; số lượng, nhiệt độ, sức
  chứa, dung sai không hợp lệ; phiếu không có dòng nào; thiếu lý do khi bắt buộc.`
* System response: `Từ chối toàn bộ thao tác; trả INVALID_INPUT kèm trường bị lỗi.`
* Retry / recovery: `Người dùng sửa trường bị lỗi rồi gửi lại.`

### ERR-003 — INVALID_STATE

* Condition: `Thao tác không phù hợp với trạng thái hiện tại: sửa hay hủy yêu cầu
  nhập kho không còn ở trạng thái cho phép, tạo phiếu nhập khi yêu cầu đã có phiếu
  đang xử lý, tạo yêu cầu xuất khi đơn hàng đã có yêu cầu đang xử lý, nhập lại kho
  hàng trả không đủ điều kiện theo UC06-07, lập phiếu kiểm kê cho lô đã thuộc phiếu
  "nháp" hoặc "chờ duyệt", chốt kết quả đếm sau khi tồn lô biến động trong lúc
  đếm, gửi phiếu kiểm kê còn lô chưa hoàn tất đếm, cho bán lại lô chưa xử lý xong
  phần hỏng hoặc không đạt kiểm tra lại, xóa khu vực còn lô đang lưu, xác
  nhận xuất bằng phiếu xuất không còn hiệu lực, xác nhận bàn giao khi đơn
  không ở "sẵn sàng", đơn giao tận nhà chưa gán shipper, người nhận bàn giao
  không khớp shipper đang được gán, hoặc hủy yêu cầu xuất kho đã ở trạng thái
  "đã xuất kho".`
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
* Retry / recovery: `Nếu phiếu còn ở trạng thái "nháp", người dùng chọn khu vực đang dùng rồi gửi lại. Nếu phiếu đang ở trạng thái "chờ duyệt", quản lý từ chối phiếu theo UC03-10 kèm lý do để nhân viên kho lập phiếu nhập mới chọn khu vực đang dùng.`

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

* Condition: `Đơn hàng không tồn tại, đã bị hủy hoặc chưa được xác nhận (bao gồm đơn
  chuyển khoản chưa được xác nhận đã thanh toán).`
* System response: `Từ chối, không tạo yêu cầu xuất kho; trả ORDER_NOT_CONFIRMED.`
* Retry / recovery: `Chờ nghiệp vụ bán hàng xác nhận đơn và thanh toán hợp lệ rồi tạo
  lại.`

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

* Condition: `Tổng số lượng tiêu hủy của một lô lớn hơn tồn hiện có trừ số lượng
  đã giữ tại lúc lập hoặc lúc duyệt yêu cầu.`
* System response: `Từ chối toàn bộ thao tác; trả INSUFFICIENT_STOCK kèm lô và số
  lượng có thể tiêu hủy.`
* Retry / recovery: `Nếu lần lập bị từ chối, nhân viên kho gửi yêu cầu mới với
  số lượng phù hợp. Nếu lần duyệt bị từ chối, quản lý từ chối yêu cầu "chờ duyệt"
  với lý do và nhân viên kho lập yêu cầu mới; không sửa yêu cầu đang "chờ duyệt".`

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

**Then** hệ thống tính số lượng thiếu 10 kg và số lượng được nhận 85 kg trên
dòng phiếu "nháp"; mã `BN-2401` chỉ nằm trên dòng, chưa tạo lô hoặc dòng sổ
kho và tồn hiện có của "Thịt bò nạm" chưa tăng

**And when** nhân viên kho gửi phiếu đi duyệt với toàn bộ dòng hợp lệ

**Then** phiếu thành "chờ duyệt" và có đúng một lô `BN-2401` liên kết dòng,
với `on_hand_quantity = 0` và `reserved_quantity = 0`; 85 kg chỉ nằm ở
`accepted_quantity` của dòng phiếu, chưa có dòng sổ kho hoặc tăng tồn hiện có

### AC-010 — Điều kiện nhận hàng không đạt

**Given** dòng phiếu nhập kho có khu vực lưu trữ "Mát 1" (từ 0 đến 4 °C), ngày nhận
2026-12-23

**When** nhân viên kho ghi nhiệt độ đo 8 °C với số lượng được nhận lớn hơn 0

**Then** nhận TEMPERATURE_OUT_OF_RANGE

**And when** nhân viên kho ghi hạn sử dụng 2026-12-22 với số lượng được nhận lớn hơn 0

**Then** nhận INVALID_EXPIRY_DATE

**And when** nhân viên kho ghi số lượng thực nhận 110 kg với số lượng dự kiến 100 kg

**Then** nhận INVALID_INPUT

**And when** nhân viên kho ghi thực nhận 90 kg, hư hỏng 0 kg, từ chối 0 kg,
kết quả kiểm tra chất lượng phần được nhận "không đạt"

**Then** nhận INVALID_INPUT; không tạo lô và không tăng tồn kho

**And when** nhân viên kho ghi thực nhận 90 kg, hư hỏng 0 kg, từ chối 90 kg,
kết quả kiểm tra chất lượng "không đạt", ghi rõ lý do và số lượng được nhận bằng 0

**Then** dòng phiếu được lưu với số lượng được nhận bằng 0, không tạo lô;
khi phiếu được duyệt, dòng này không tạo dòng sổ kho hoặc tăng tồn kho

**And when** nhân viên kho ghi thực nhận 90 kg, từ chối toàn bộ 90 kg vì hàng
không có mã lô, ghi rõ lý do và không nhập mã lô

**Then** dòng phiếu được lưu với số lượng được nhận bằng 0, không tạo lô và không
tăng tồn kho khi phiếu được duyệt

**And when** nhân viên kho ghi thực nhận 0 kg cho dòng dự kiến 100 kg

**Then** số lượng thiếu là 100 kg, số lượng được nhận là 0 kg; dòng không cần
kết quả kiểm tra hàng, không tạo lô hoặc dòng sổ kho khi phiếu được duyệt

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

**Given** đã có lô chưa hủy `BN-2401` của "Thịt bò nạm"; một phiếu nhập "nháp"
có dòng cùng sản phẩm và mã lô `BN-2401`

**When** nhân viên kho gửi phiếu đó đi duyệt

**Then** nhận DUPLICATE_BATCH_CODE; phiếu vẫn "nháp" và không tạo lô mới

**And given** hai phiếu nhập kho "nháp" khác đều ghi cùng mã lô mới `BN-2402`
cho "Thịt bò nạm"; chưa có lô `BN-2402`

**When** hai nhân viên gửi hai phiếu đi duyệt gần như cùng lúc

**Then** đúng một phiếu thành "chờ duyệt" và tạo một lô `BN-2402` có tồn hiện
có 0; phiếu còn lại nhận DUPLICATE_BATCH_CODE, vẫn "nháp" và không có lô liên
kết để nhân viên đổi mã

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

**Given** X1 "đã phân bổ" của đơn giao tận nhà `DH-100` ở "sẵn sàng", đã
gán shipper "Nguyễn Văn A", với số lượng thực đóng L3 2 kg, L2 4,8 kg, L1 3 kg

**When** nhân viên kho lập phiếu xuất kho

**Then** phiếu gồm ba dòng (sản phẩm, mã lô, số lượng dự kiến xuất 2, 4,8,
3 kg) và mã đơn hàng `DH-100`; phiếu ở trạng thái "chờ xuất"; X1 ở trạng thái
"chờ xuất"; chưa có dữ liệu thực xuất cuối cùng cho đơn này

**And when** nhân viên kho kiểm tra các lô trước khi bàn giao và cả ba lô đều đang
lưu, chất lượng "đạt", chưa hết hạn

**Then** phiếu vẫn ở trạng thái "chờ xuất" và được phép bàn giao

**And when** nhân viên kho xác nhận xuất kho với shipper "Nguyễn Văn A" lúc 10:30

**Then** X1 và phiếu ở trạng thái "đã xuất kho"; tồn hiện có của L3, L2, L1 giảm 2,
4,8, 3 kg; số lượng đã giữ của ba lô về 0; sổ kho có đúng ba dòng "xuất kho"; chênh
lệch 0,2 kg giữa số lượng đặt và số lượng thực xuất được ghi nhận; đơn `DH-100`
chuyển từ "sẵn sàng" sang "đang giao" cùng thao tác xuất kho và có nhật ký bàn giao

### AC-023 — Nhân viên kho không được duyệt

**Given** người dùng đăng nhập với vai trò nhân viên kho

**When** người dùng gửi thao tác duyệt hoặc từ chối yêu cầu nhập kho, phiếu nhập kho,
yêu cầu xuất kho, phiếu kiểm kê hoặc yêu cầu tiêu hủy

**Then** nhận AUTHORIZATION_DENIED; trạng thái chứng từ và tồn kho không thay đổi

### AC-024 — Nhận hàng trả lại và quyết định xử lý

**Given** hôm nay là 2026-12-25; phiếu xuất kho của đơn `DH-102` đã xuất 1,5 kg
"Thịt bò nạm" từ lô `BN-2401` và chưa ghi nhận hàng trả của bộ ba này; lô gốc
`BN-2401` đang lưu, hạn 2026-12-30, chất lượng "đạt" tại khu "Mát 1" đang dùng
với dải nhiệt độ 0–5 °C

**When** nhân viên kho lập phiếu nhận hàng trả từ `DH-102` gồm một dòng: "Thịt bò
nạm", lô gốc `BN-2401`, thực nhận lại 1,5 kg, chất lượng "đạt", bao bì "nguyên vẹn",
nhiệt độ 3 °C

**Then** phiếu ở trạng thái "chờ xử lý", dòng hàng trả có nguồn "đã xác minh";
tồn kho không thay đổi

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

**When** nhân viên kho lập phiếu kiểm kê gồm L1, L2, lần lượt bắt đầu đếm từng lô,
ghi số lượng thực tế L1 63 kg (lý do "hao hụt"), L2 30 kg và hoàn tất đếm khi
không có biến động tồn trong lúc đếm

**Then** số theo sổ được chốt khi bắt đầu đếm từng lô là L1 64 kg, L2 30 kg;
chênh lệch L1 là −1 kg, L2 là 0 kg; tồn kho chưa thay đổi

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

**Then** phiếu mới được tạo ở trạng thái "nháp" và chưa chốt số theo sổ; khi bắt
đầu đếm L1, số theo sổ được chốt là 63 kg

**And given** một phiếu kiểm kê khác có L3 đã bị quản lý từ chối

**When** nhân viên kho lập phiếu kiểm kê mới có L3

**Then** phiếu mới được tạo ở trạng thái "nháp" và chưa chốt số theo sổ; tồn của
L3 không thay đổi do phiếu đã bị từ chối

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

**Then** nhận INSUFFICIENT_STOCK chỉ rõ L5; không tạo yêu cầu hoặc đổi tồn kho

**And when** nhân viên kho gửi yêu cầu mới với L4 50 kg và L5 20 kg, cùng lý
do và mô tả bằng chứng hợp lệ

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

**Then** hệ thống tính số lượng thiếu 2 và số lượng được nhận 17 đơn vị trên
dòng phiếu "nháp"; chưa tạo lô `UOP-2401` hoặc tăng tồn hiện có

**And when** nhân viên kho ghi số lượng thực nhận của dòng đó là 18,5

**Then** nhận INVALID_INPUT

**And when** nhân viên kho gửi phiếu hợp lệ đi duyệt

**Then** phiếu thành "chờ duyệt" và tạo đúng một lô `UOP-2401` liên kết dòng,
với tồn hiện có 0 đơn vị

### AC-035 — Lô đã giữ hết hạn trước bàn giao, có hàng thay thế

**Given** hôm nay là 2026-12-24; yêu cầu X8 "chờ xuất" cần 5 kg, đã giữ và đóng
5 kg từ lô L1 (hạn 2026-12-23, tồn hiện có 5 kg, đã giữ 5 kg); phiếu xuất N8 đang
"chờ xuất"; lô L2 đang lưu, chất lượng "đạt", còn hạn, tồn chưa giữ 6 kg

**When** kho xác định L1 đã hết hạn, trước khi có thao tác bàn giao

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

**When** kho xác định L3 đã hết hạn, trước khi có thao tác bàn giao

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

**Then** nhận INVALID_STATE vì hàng trả đã hết hạn và nguồn chưa xác minh; tồn kho
không thay đổi

**And given** một dòng hàng trả khác còn hạn, chất lượng "đạt", nhiệt độ đo 8 °C,
chọn khu "Mát 1"

**When** quản lý quyết định "nhập lại kho" cho dòng đó

**Then** nhận INVALID_STATE vì nhiệt độ nằm ngoài dải của khu vực; tồn kho không
thay đổi

**And given** một dòng hàng trả khác còn hạn, chất lượng "đạt", nhiệt độ 3 °C,
chọn khu "Mát 2" đã ngừng dùng

**When** quản lý quyết định "nhập lại kho" cho dòng đó

**Then** nhận INVALID_STATE vì khu vực không còn đang dùng; tồn kho không thay đổi

**And given** một dòng hàng trả khác còn hạn, chất lượng "đạt", nhiệt độ 3 °C,
chọn khu "Mát 1" nhưng không xác định được đơn hàng hoặc lô gốc đã thực xuất

**When** quản lý quyết định "nhập lại kho" cho dòng đó

**Then** nhận INVALID_STATE vì nguồn "chưa xác minh"; quản lý chỉ có thể chọn
"cách ly" hoặc "tiêu hủy"; tồn có thể xuất không tăng

### AC-038 — Tạo lô cách ly từ hàng trả

**Given** phiếu nhận hàng trả "chờ xử lý" có một dòng nguồn "chưa xác minh",
thực nhận lại 2 kg, chất lượng "không đạt" do bao bì hỏng, hạn sử dụng còn hiệu
lực, khu vực "Mát 1" đang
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

**When** nhân viên kho phát hiện 2 kg của L1 bị hỏng, ghi lượng hỏng 2 kg, lý do
và bằng chứng rồi cách ly L1

**Then** cả L1 có chất lượng "cách ly", hiện có vẫn 10 kg, đã giữ 0 kg và tồn có
thể xuất 0 kg; P1 "không còn hiệu lực"; 3 kg được giữ từ L2 cho X1, X1 trở về
"đã phân bổ"; không có dòng sổ kho mới; lịch sử ghi lượng hỏng 2 kg, người và
thời điểm cách ly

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

**When** nhân viên kho phát hiện 1 kg của L1 bị hỏng, ghi lượng hỏng 1 kg, lý do
và bằng chứng rồi cách ly L1

**Then** L1 vẫn hiện có 5 kg, chất lượng "cách ly", đã giữ 0 kg, tồn có thể xuất
0 kg; X1 chuyển sang "thiếu hàng" với báo cáo thiếu hàng; không có dòng sổ kho;
lịch sử ghi 1 kg hỏng và chỉ phần hỏng được lập yêu cầu tiêu hủy theo UC08

### AC-041 — Không nhập lại hàng trả vượt số lượng thực xuất

**Given** phiếu xuất kho của `DH-102` đã thực xuất 1,5 kg sản phẩm S từ lô L;
phiếu nhận hàng trả thứ nhất đã ghi 1 kg cho đúng đơn, sản phẩm và lô, đang "chờ
xử lý" với nguồn "đã xác minh"

**When** nhân viên kho lập phiếu nhận hàng trả thứ hai cho cùng đơn, sản phẩm và
lô với số lượng thực nhận lại 0,6 kg

**Then** phiếu thứ hai vẫn ghi nhận 0,6 kg hàng thực nhận, nhưng dòng có nguồn
"chưa xác minh" vì tổng 1,6 kg vượt 1,5 kg đã thực xuất; tồn kho chưa thay đổi

**And when** quản lý chọn "nhập lại kho" cho dòng 0,6 kg

**Then** nhận INVALID_STATE; không tạo lô chất lượng "đạt", không ghi dòng sổ kho,
không tăng tồn có thể xuất; quản lý chỉ có thể chọn "cách ly" hoặc "tiêu hủy"

**And given** cùng lượng thực xuất 1,5 kg nhưng chưa có hàng trả trước đó

**When** hai phiếu trả 1 kg cho cùng đơn, sản phẩm và lô được lập gần như
đồng thời

**Then** tối đa một dòng có nguồn "đã xác minh"; dòng còn lại "chưa xác minh";
tổng số lượng hàng trả đã xác minh không vượt 1,5 kg đã thực xuất

### AC-042 — Kiểm kê khi tồn biến động quanh thời điểm đếm

**Given** lô L có tồn theo sổ và thực tế đều là 10 kg; nhân viên kho đã tạo phiếu
kiểm kê "nháp" cho L nhưng chưa bắt đầu đếm

**When** kho xuất hợp lệ 2 kg trước lúc nhân viên bắt đầu đếm, sau đó nhân viên
bắt đầu đếm L, ghi thực tế 8 kg và hoàn tất đếm

**Then** số theo sổ tại lúc bắt đầu đếm là 8 kg, chênh lệch bằng 0; khi phiếu
được duyệt, tồn vẫn là 8 kg và không có dòng sổ kho điều chỉnh kiểm kê

**And given** một lần kiểm kê khác bắt đầu đếm L lúc sổ và thực tế đều là 10 kg

**When** kho xuất hợp lệ 2 kg trong lúc đang đếm, rồi nhân viên ghi kết quả 8 kg

**Then** nhận INVALID_STATE; kết quả đếm không được chốt; nhân viên phải bắt đầu
đếm lại với số theo sổ mới là 8 kg

**And given** một lần kiểm kê khác bắt đầu đếm khi L có 10 kg theo sổ, hoàn tất
đếm hợp lệ với thực tế 9 kg và chênh lệch −1 kg

**When** kho xuất hợp lệ 2 kg sau khi đã hoàn tất đếm, rồi quản lý duyệt phiếu

**Then** chênh lệch vẫn là −1 kg; tồn theo sổ mới nhất 8 kg được điều chỉnh còn
7 kg, có đúng một dòng sổ kho "điều chỉnh giảm" −1 kg

**And given** L có 10 kg tồn hiện có, gồm 7 kg trên kệ và 3 kg đã lấy, đóng cho
đơn nhưng chưa xuất kho

**When** nhân viên bắt đầu đếm L và ghi đủ cả 7 kg trên kệ lẫn 3 kg đang đóng

**Then** số lượng thực tế là 10 kg và chênh lệch bằng 0

### AC-043 — Bàn giao đơn nhận tại cửa hàng

**Given** đơn nhận tại cửa hàng `DH-103` ở "sẵn sàng", yêu cầu và phiếu xuất
liên kết đều "chờ xuất", các lô vẫn đủ điều kiện với tổng dự kiến xuất 2 kg

**When** nhân viên kho bàn giao 2 kg cho nhân viên cửa hàng có danh tính được ghi
trên phiếu xuất

**Then** yêu cầu và phiếu thành "đã xuất kho", tồn hiện có giảm 2 kg và sổ kho
ghi "xuất kho"; phiếu ghi người nhận cùng thời điểm bàn giao; đơn `DH-103` vẫn
"sẵn sàng" cho đến khi khách thật sự nhận hàng và nhân viên cửa hàng hoặc quản
lý xác nhận hoàn tất

### AC-044 — Từ chối bàn giao sai điều kiện đơn

**Given** đơn giao tận nhà `DH-104` ở "sẵn sàng", có phiếu xuất "chờ xuất" và
chưa được gán shipper

**When** nhân viên kho xác nhận bàn giao cho shipper "A"

**Then** nhận INVALID_STATE; phiếu vẫn "chờ xuất", tồn và trạng thái đơn không đổi

**And given** `DH-104` được gán shipper "B"

**When** nhân viên kho xác nhận bàn giao cho shipper "A"

**Then** nhận INVALID_STATE; phiếu vẫn "chờ xuất", tồn và trạng thái đơn không đổi

**And given** đơn nhận tại cửa hàng `DH-105` ở "mới", có phiếu xuất "chờ xuất"

**When** nhân viên kho xác nhận bàn giao `DH-105` cho một nhân viên cửa hàng

**Then** nhận INVALID_STATE; phiếu vẫn "chờ xuất", tồn và trạng thái đơn không đổi

### AC-045 — Lỗi khi cập nhật trạng thái đơn lúc bàn giao

**Given** đơn giao tận nhà `DH-106` ở "sẵn sàng", gán đúng shipper "B", có
phiếu xuất "chờ xuất" và lô đủ điều kiện

**When** kho xác nhận bàn giao cho "B" nhưng thao tác đổi trạng thái đơn thất bại

**Then** toàn bộ thao tác xuất kho được hoàn tác: phiếu vẫn "chờ xuất", tồn hiện
có và số lượng đã giữ không đổi, không có dòng sổ kho "xuất kho" hoặc nhật ký
chuyển đơn sang "đang giao"; đơn vẫn "sẵn sàng"

### AC-046 — Dữ liệu lô dự kiến thay đổi trước bàn giao

**Given** đơn nhận tại cửa hàng `DH-107` ở "sẵn sàng" đặt 1 kg, yêu cầu X10 có
phiếu N10 "chờ xuất" ghi dự kiến 1 kg từ lô A; kho chưa bàn giao hàng

**When** nghiệp vụ bán hàng đọc dữ liệu thực xuất cuối cùng của `DH-107`

**Then** chưa có lô hoặc số lượng thực xuất cuối cùng; lô A trên N10 chỉ là dự kiến

**And when** trước bàn giao kho phát hiện lô A không đủ điều kiện, vô hiệu hóa
N10 theo UC05-14, phân bổ và đóng lại 1 kg từ lô B rồi lập phiếu N11 "chờ xuất"

**Then** N10 không được xem là dữ liệu thực xuất; lô B trên N11 vẫn chỉ là dự kiến

**And when** kho bàn giao hàng cho nhân viên cửa hàng có danh tính và xác nhận
xuất theo N11

**Then** N11 và X10 thành "đã xuất kho"; dữ liệu thực xuất cuối cùng của
`DH-107` gồm 1 kg từ lô B cùng mã lô, ngày nhập, hạn sử dụng của B, không gồm
lô A; chênh lệch với số lượng đặt được ghi để nghiệp vụ bán hàng đọc; kho không
lập hoặc sửa hóa đơn

### AC-047 — Quản lý không lập chứng từ cần duyệt

**Given** quản lý Minh và nhân viên kho Lan đã đăng nhập, mỗi người dùng tài
khoản của mình; các dữ liệu đầu vào đều hợp lệ

**When** Minh lần lượt thử tạo yêu cầu nhập kho, phiếu nhập kho, yêu cầu xuất
kho, phiếu kiểm kê và yêu cầu tiêu hủy

**Then** cả năm thao tác nhận AUTHORIZATION_DENIED; không chứng từ nào được
tạo, không đổi tồn kho hoặc sổ kho

**And given** Lan đã tạo một yêu cầu nhập kho ở trạng thái "nháp"

**When** Minh thử sửa nội dung hoặc gửi yêu cầu đó đi duyệt

**Then** cả hai thao tác nhận AUTHORIZATION_DENIED; nội dung và trạng thái vẫn
như trước

**And when** Lan gửi yêu cầu đi duyệt rồi thử tự duyệt

**Then** yêu cầu ở "chờ duyệt"; Lan nhận AUTHORIZATION_DENIED, không có quyết
định duyệt

**And when** Minh duyệt yêu cầu đó

**Then** yêu cầu chuyển từ "chờ duyệt" sang "đã duyệt", ghi Minh là người duyệt
và thời điểm

### AC-048 — Tách người ghi nhận và quyết định hàng trả

**Given** nhân viên kho Lan và quản lý Minh đã đăng nhập; hàng trả 1 kg có dữ
liệu kiểm tra và nguồn gốc hợp lệ để nhập lại kho

**When** Minh thử lập phiếu nhận hàng trả

**Then** nhận AUTHORIZATION_DENIED; không có phiếu mới hoặc thay đổi tồn kho

**And when** Lan lập phiếu nhận hàng trả cho 1 kg này rồi tự gửi quyết định
"nhập lại kho"

**Then** phiếu ở "chờ xử lý"; quyết định của Lan nhận AUTHORIZATION_DENIED,
không tạo lô hoặc dòng sổ kho

**And when** Minh quyết định "nhập lại kho" cho dòng đó

**Then** dòng được xử lý theo UC06-06 và phiếu thành "đã xử lý"; ghi Minh và
thời điểm quyết định

### AC-049 — Không duyệt chứng từ do chính mình tạo

**Given** một yêu cầu tiêu hủy "chờ duyệt" có người tạo được ghi là quản lý
Minh, bất kể chứng từ này đã được tạo bằng cách nào

**When** Minh gửi quyết định duyệt hoặc từ chối yêu cầu đó

**Then** cả hai quyết định nhận AUTHORIZATION_DENIED; chứng từ vẫn "chờ duyệt",
tồn kho và sổ kho không đổi

### AC-050 — Sửa dòng phiếu nhập nháp không để lại lô cũ

**Given** phiếu nhập P1 "nháp" có một dòng sản phẩm S, thực nhận và được nhận
10 kg, mã lô A, ngày đóng gói 2026-12-23, hạn sử dụng 2026-12-27, khu "Mát 1";
chưa có lô nào từ P1

**When** nhân viên kho lưu và mở lại P1 khi phiếu vẫn "nháp"

**Then** dòng phiếu vẫn ghi đúng mã A, ngày đóng gói 2026-12-23, hạn sử dụng
2026-12-27 và khu "Mát 1"; `batch_id` còn trống và không có lô A từ P1

**And when** nhân viên kho sửa thực nhận và được nhận còn 8 kg, đổi mã lô thành
B, hạn sử dụng thành 2026-12-28 và khu lưu trữ thành "Mát 2" đang dùng

**Then** P1 vẫn "nháp", dòng ghi 8 kg, mã B, hạn 2026-12-28 và khu "Mát 2";
`batch_id` còn trống và không có lô A hoặc B từ P1

**And when** nhân viên kho gửi P1 đi duyệt với dữ liệu hợp lệ

**Then** P1 thành "chờ duyệt" và có đúng một lô B "chờ duyệt" liên kết dòng,
ngày đóng gói 2026-12-23, hạn 2026-12-28, khu "Mát 2", tồn hiện có và số đã
giữ đều bằng 0; không có lô A từ P1

**And given** phiếu nhập P2 "nháp" có một dòng sản phẩm T, thực nhận 4 đơn vị,
được nhận 4 đơn vị, mã lô C

**When** nhân viên kho ghi từ chối cả 4 đơn vị với lý do hợp lệ rồi gửi P2 đi duyệt

**Then** P2 thành "chờ duyệt", dòng vẫn ghi mã C đã biết, số được nhận bằng 0
và `batch_id` còn trống; không có lô C từ P2

### AC-051 — Gửi duyệt phiếu nhập thất bại không tạo một phần lô

**Given** đã có lô chưa hủy mã D của sản phẩm S; phiếu nhập P3 "nháp" có hai
dòng đầy đủ thông tin: sản phẩm S ghi mã D và sản phẩm T ghi mã E, đều có số được
nhận lớn hơn 0; chưa có lô nào từ P3

**When** nhân viên kho gửi P3 đi duyệt

**Then** nhận DUPLICATE_BATCH_CODE ở dòng S; P3 vẫn "nháp", không tạo lô E
hoặc bất kỳ lô nào từ P3, tồn kho và sổ kho không đổi

**And when** nhân viên kho đổi mã dòng S thành F rồi gửi lại

**Then** P3 thành "chờ duyệt", tạo đúng hai lô F và E "chờ duyệt" liên kết
đúng hai dòng, mỗi lô có tồn hiện có và số đã giữ bằng 0; sổ kho chưa có dòng mới

### AC-052 — Tồn thay đổi giữa lúc lập và duyệt tiêu hủy

**Given** lô A và B mỗi lô có tồn hiện có 10 kg, đã giữ 0 kg; A vẫn đủ điều
kiện phân bổ cho đơn; nhân viên kho đã lập yêu cầu tiêu hủy "chờ duyệt" gồm
A 8 kg và B 4 kg

**When** một đơn hàng giữ 5 kg của A trước lúc quản lý duyệt, rồi quản lý gửi
quyết định duyệt yêu cầu tiêu hủy

**Then** nhận INSUFFICIENT_STOCK cho A vì chỉ còn 5 kg chưa giữ; yêu cầu vẫn
"chờ duyệt", A vẫn hiện có 10 kg và đã giữ 5 kg, B vẫn hiện có 10 kg; không có
dòng sổ kho "tiêu hủy" mới cho A hoặc B

**And when** quản lý từ chối yêu cầu với lý do không đủ lượng chưa giữ, rồi nhân
viên kho lập yêu cầu mới gồm A 5 kg và B 4 kg

**Then** yêu cầu cũ thành "bị từ chối"; yêu cầu mới ở "chờ duyệt"

**And when** quản lý duyệt yêu cầu mới khi tồn và lượng đã giữ không đổi

**Then** yêu cầu mới thành "đã duyệt"; A còn 5 kg hiện có và 5 kg đã giữ, B
còn 6 kg hiện có; sổ kho có đúng hai dòng "tiêu hủy" tương ứng −5 kg và −4 kg

**And given** lô C có 10 kg hiện có và 0 kg đã giữ

**When** nhân viên kho lập một yêu cầu với hai dòng cùng lô C lần lượt 6 kg và
5 kg

**Then** nhận INSUFFICIENT_STOCK vì tổng 11 kg vượt 10 kg chưa giữ; không tạo
yêu cầu hoặc đổi tồn kho

### AC-053 — Lô hết hạn khi yêu cầu đã phân bổ nhưng chưa lập phiếu xuất

**Given** hôm nay là 2026-12-24; yêu cầu X10 "đã phân bổ" đang giữ 3 kg từ lô
L4 (hạn 2026-12-23, tồn hiện có 3 kg, đã giữ 3 kg), chưa lập phiếu xuất; lô
L5 đang lưu, chất lượng "đạt", còn hạn và có 4 kg tồn chưa giữ

**When** kho xác định L4 đã hết hạn

**Then** trong cùng thao tác, L4 được giải phóng 3 kg đã giữ, X10 được phân bổ
và giữ 3 kg từ L5 theo UC05-14, vẫn "đã phân bổ"; không cần chờ lập phiếu xuất
hoặc bàn giao; tồn hiện có của L4 và L5 không đổi và không có dòng sổ kho mới

### AC-054 — Không cho bán lại khi chưa tiêu hủy đủ lượng hỏng

**Given** lô A đang lưu, chất lượng "đạt", còn hạn, tồn hiện có 10 kg và không
có hàng đã giữ; mọi yêu cầu tiêu hủy trong kịch bản ghi lý do "hư hỏng" và có
bằng chứng hợp lệ

**When** nhân viên kho phát hiện 3 kg hỏng, ghi lượng hỏng 3 kg, lý do, bằng
chứng và cách ly A

**Then** A "cách ly", tồn hiện có vẫn 10 kg, tồn có thể xuất 0 kg; lịch sử ghi
3 kg hỏng cho lần cách ly hiện tại, không có dòng sổ kho mới

**And when** nhân viên kho lập yêu cầu tiêu hủy 4 kg hỏng tham chiếu lần cách ly

**Then** nhận INVALID_INPUT vì vượt 3 kg đã ghi; không tạo yêu cầu

**And when** nhân viên kho lập yêu cầu tiêu hủy 1 kg hỏng tham chiếu lần cách ly,
rồi thử lập thêm yêu cầu 3 kg hỏng cùng tham chiếu khi yêu cầu 1 kg còn "chờ duyệt"

**Then** yêu cầu 1 kg được tạo "chờ duyệt"; yêu cầu 3 kg bị từ chối với
INVALID_INPUT vì tổng 4 kg vượt 3 kg đã ghi

**And when** quản lý duyệt yêu cầu 1 kg rồi thử cho bán lại A

**Then** A còn 9 kg hiện có nhưng vẫn "cách ly"; thao tác cho bán lại nhận
INVALID_STATE vì mới tiêu hủy 1 trong 3 kg hỏng đã ghi

**And when** nhân viên kho lập yêu cầu tiêu hủy 2 kg hỏng còn lại và quản lý
duyệt, rồi quản lý kiểm tra 7 kg còn lại đạt chất lượng, bao bì, hạn dùng và
điều kiện bảo quản để cho bán lại

**Then** tổng lượng tiêu hủy đã duyệt gắn lần cách ly bằng đúng 3 kg, A còn
7 kg hiện có và chuyển về chất lượng "đạt"; sổ kho chỉ có các dòng tiêu hủy
−1 kg và −2 kg, không có dòng mới do cách ly hoặc cho bán lại

### AC-055 — Ghi nhận thêm lượng hỏng khi lô vẫn cách ly

**Given** lô B đang lưu, còn hạn, tồn hiện có 10 kg, không có hàng đã giữ; nhân
viên kho đã cách ly B và ghi 2 kg hỏng cho lần cách ly hiện tại; yêu cầu tiêu
hủy trong kịch bản ghi lý do "hư hỏng" và có bằng chứng hợp lệ

**When** nhân viên kho phát hiện thêm 1 kg hỏng, ghi lượng bổ sung 1 kg, lý do
và bằng chứng

**Then** lịch sử có bản ghi bổ sung 1 kg tham chiếu lần cách ly hiện tại; bản
ghi 2 kg ban đầu giữ nguyên; tổng lượng hỏng cần xử lý là 3 kg, B vẫn "cách ly"
và tồn hiện có vẫn 10 kg, không có dòng sổ kho mới

**And when** nhân viên kho lập yêu cầu tiêu hủy 3 kg hỏng gắn lần cách ly và
quản lý duyệt, rồi quản lý kiểm tra 7 kg còn lại đạt mọi điều kiện theo UC04-09

**Then** B còn 7 kg hiện có; tổng tiêu hủy đã duyệt bằng tổng 3 kg hỏng đã ghi,
quản lý được cho bán lại 7 kg còn đạt; sổ kho có dòng tiêu hủy −3 kg và không
có dòng mới do ghi nhận bổ sung hoặc cho bán lại

### AC-056 — Hàng trả xác định được lô gốc luôn giữ hạn sử dụng của lô gốc

**Given** hôm nay là 2026-12-24; phiếu xuất kho của `DH-108` đã thực xuất 2 kg
sản phẩm S từ lô gốc `L-2312` (đang lưu, chất lượng "đạt", hạn sử dụng
2026-12-26, khu vực "Mát 1" đang dùng với dải nhiệt độ 0–5 °C)

**When** nhân viên kho lập phiếu nhận hàng trả từ `DH-108` cho 1 kg sản phẩm S,
chọn lô gốc `L-2312`, chất lượng "đạt", bao bì "nguyên vẹn", nhiệt độ 3 °C và
ghi hạn sử dụng 2026-12-31

**Then** hệ thống từ chối với INVALID_INPUT; không tạo phiếu nhận hàng trả

**And when** nhân viên kho lập phiếu nhận hàng trả đó với lô gốc `L-2312` mà
không ghi hạn sử dụng khác lô gốc

**Then** phiếu ở trạng thái "chờ xử lý", dòng có nguồn "đã xác minh", `expiry_date`
là 2026-12-26 và khu vực lưu trữ là "Mát 1"

**And when** đến ngày 2026-12-27 (lô gốc `L-2312` đã hết hạn), quản lý gửi quyết
định "nhập lại kho" cho dòng đó

**Then** nhận INVALID_STATE; không tạo lô chất lượng "đạt", không ghi dòng sổ kho
và phiếu vẫn "chờ xử lý"

**And when** quản lý quyết định "cách ly" cho dòng đó trong cùng ngày 2026-12-27

**Then** lô cách ly mới được tạo vẫn mang hạn sử dụng 2026-12-26 và tham chiếu
lô gốc `L-2312`, phiếu chuyển sang "đã xử lý" và sổ kho ghi một dòng "nhập trả
lại" +1 kg; lô mới không được phân bổ hoặc xuất kho

### AC-057 — Từ chối duyệt phiếu nhập khi khu vực lưu trữ đã ngừng dùng

**Given** yêu cầu nhập kho đã ở trạng thái "đã duyệt", nhân viên kho đã lập và
gửi duyệt phiếu nhập `P1` cho 20 kg thịt bò (mã lô `L1`) vào khu vực `"Mát 1"`
khi `"Mát 1"` còn ở trạng thái "đang dùng", nên `P1` và lô `L1` đang ở trạng thái
"chờ duyệt" (tồn hiện có bằng 0)
**When** quản lý chuyển khu vực `"Mát 1"` sang "ngừng dùng" theo UC01-06 trước
lúc duyệt `P1`, sau đó bấm duyệt phiếu `P1` theo UC03-09
**Then** hệ thống từ chối duyệt và trả lỗi `STORAGE_AREA_NOT_AVAILABLE`; phiếu `P1`
và lô `L1` vẫn giữ nguyên trạng thái "chờ duyệt" với tồn hiện có bằng 0, không
ghi sổ kho và yêu cầu nhập kho vẫn ở trạng thái "đã duyệt"; tiếp đó, khi quản lý
từ chối `P1` theo UC03-10 (`P1` chuyển "bị từ chối", `L1` chuyển "đã hủy") và
nhân viên kho lập phiếu nhập mới `P2` từ cùng yêu cầu nhập kho chọn khu vực
`"Mát 2"` đang dùng (có dải nhiệt độ phù hợp nhiệt độ nhận thực tế) rồi gửi
duyệt và quản lý duyệt `P2`, lô mới được tạo ở trạng thái "đang lưu" tại `"Mát 2"`
với tồn hiện có 20 kg và một dòng sổ kho "nhập kho" +20 kg

### AC-058 — Hủy yêu cầu xuất kho chưa bàn giao và giải phóng giữ lô khi đơn bán hàng bị hủy

**Given** yêu cầu xuất kho `X11` của đơn `ORD-8M1P4Z` đang ở trạng thái "chờ xuất",
giữ 3 kg của lô `L1` (tồn hiện có 10 kg, đã giữ 3 kg) và có phiếu xuất `N12` đang
"chờ xuất"; yêu cầu xuất kho `X12` của đơn `ORD-9N2Q5K` đã ở trạng thái "đã xuất kho"
**When** đơn `ORD-8M1P4Z` bên `004-order-management` bị hủy trước lúc bàn giao xuất
kho với lý do `"Khách đổi ý"`
**Then** trong cùng thao tác, `X11` chuyển sang "đã hủy" kèm lý do và thời điểm hủy;
`N12` chuyển sang "không còn hiệu lực" kèm lý do và thời điểm; số lượng đã giữ của
`L1` giảm từ 3 kg về 0 kg; tồn hiện có của `L1` giữ nguyên 10 kg và không có dòng sổ
kho mới
**And when** nhận yêu cầu hủy cho `X12` đã ở trạng thái "đã xuất kho"
**Then** hệ thống từ chối với `INVALID_STATE`; `X12` và tồn kho không thay đổi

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
  yêu cầu nhập kho chưa có phiếu nhập theo UC02-07 và yêu cầu xuất kho chưa bàn giao
  xuất kho khi đơn bán hàng bị hủy theo UC05-19; sửa hoặc xóa lịch sử sổ kho.
* Quản lý và phân công shipper.
* Thông báo qua email, SMS hoặc ứng dụng nhắn tin; xuất báo cáo ra file.
* Lịch sử biến động và báo cáo dành cho nhân viên kho.

### Explicit Boundaries (Chỉ thị bắt buộc cho AI dưới dạng SHALL NOT)

* The AI SHALL NOT `tự thêm luồng xuất kho ngoài đơn hàng đã xác nhận, luồng duyệt
  nào khác với các use case ở mục 3, hay thay đổi thứ tự phân bổ ở BR-005`.
* The AI SHALL NOT `sửa trực tiếp dữ liệu đơn hàng hay số lượng sản phẩm dùng cho
  bán hàng; việc chuyển trạng thái đơn giao tận nhà khi bàn giao thuộc nghiệp vụ
  bán hàng theo UC05-17`.
* The AI SHALL NOT `cho phép quản lý lập, sửa nội dung hoặc gửi duyệt chứng từ
  cần quản lý duyệt, hay lập phiếu nhận hàng trả; cho người tạo chứng từ tự duyệt
  hoặc tự quyết định xử lý hàng trả; cho nhân viên kho duyệt chứng từ`.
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
