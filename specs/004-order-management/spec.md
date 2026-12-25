# Detail Spec: Order Management

**Feature Branch**: `004-order-management`

**Version**: `0.4.0`

**Owner**: `Dung-ba7`

**Status**: `DRAFT`

**Created**: `2026-12-23`

**Last Updated**: `2026-12-25`

**Input**: User description: "Danh sách user story cho module Order Management: Customer (xem ưu đãi, danh mục, lọc sản phẩm, chi tiết và tài liệu kiểm định, chọn giá, khối lượng, cách sơ chế, số lượng, giỏ hàng, mua ngay, thanh toán và giao hàng, theo dõi đơn); Staff member (Kanban New, Preparing, Ready; tìm kiếm, lọc; đơn hoàn tất; Prepare Order; Prepare Items; Issue Invoice); Manager (Kanban New, Preparing, Ready, Out for Delivery; tìm kiếm, lọc; điều phối giao hàng; gán và gỡ shipper)"

---

## 1. Context & Goal

### Problem

Khách muốn mua thịt của freshmeat phải đến cửa hàng, khách không xem
trước được sản phẩm từ xa, mức giá tốt cho hàng cận hạn hay giấy kiểm dịch, và không
biết hàng còn hay hết. Đơn hàng được ghi tay thủ công thì nhân viên dễ nhầm lẫn đơn nào
mới, đơn nào đang chuẩn bị, đơn nào đã sẵn sàng; quản lý không có nơi theo dõi đơn nào
đang cần shipper, không có công cụ cấu hình giá tốt, mã giảm giá, shipper, thông tin cửa
hàng hay xử lý hủy đơn, trả hàng, hoàn tiền; hóa đơn viết tay không ghi được lô hàng đã
bán để truy xuất.

### Goal

Cung cấp một kênh bán hàng thống nhất từ lúc khách xem sản phẩm đến khi đơn hoàn tất
hoặc xử lý sau bán: khách được xem sản phẩm, hàng giá tốt cận date và tài liệu kiểm
định, thêm giỏ hàng, đăng nhập để đặt hàng với thanh toán COD hoặc chuyển khoản VietQR
(sẵn sàng tích hợp PayOS) và theo dõi lịch sử đơn hàng; nhân viên cửa hàng xử lý đơn
trên bảng Kanban, kiểm đủ mặt hàng và phát hành hóa đơn có thông tin truy xuất lô;
quản lý thấy toàn bộ trạng thái đơn, điều phối và gán shipper cho đơn cần giao, quản lý
chương trình giá tốt, mã giảm giá, danh mục shipper, cấu hình cửa hàng/khung giờ, và
xử lý hủy đơn, duyệt trả hàng, xác nhận hoàn tiền. Mọi thành phần tiền được tính ở phía
máy chủ, đơn lưu đúng giá và khối lượng tại thời điểm đặt, và tồn kho khả dụng được giữ
nguyên tử ngay khi đặt đơn.

### User Intent

> Là `khách hàng`, tôi muốn `xem sản phẩm theo danh mục, hàng giá tốt và tài liệu kiểm
> định, chọn giá, khối lượng, cách sơ chế, lưu giỏ hàng, đăng nhập để đặt hàng, theo dõi
> đơn, hủy đơn mới hoặc gửi yêu cầu trả toàn bộ đơn khi có vấn đề`, để `mua được thịt
> tươi đúng loại, đúng khối lượng và được bảo vệ quyền lợi sau mua`.
>
> Là `nhân viên cửa hàng`, tôi muốn `xem đơn trên bảng Kanban, tìm và lọc đơn, đánh dấu
> từng mặt hàng đã chuẩn bị và phát hành hóa đơn`, để `chuẩn bị đủ và đúng đơn, không
> bỏ sót mặt hàng`.
>
> Là `quản lý`, tôi muốn `xem toàn bộ trạng thái đơn kể cả đơn đang giao, điều phối và
> quản lý shipper, quản lý giá tốt, mã giảm giá, cấu hình cửa hàng/khung giờ, hủy đơn
> trước khi sẵn sàng, duyệt trả hàng và xác nhận hoàn tiền`, để `vận hành cửa hàng
> thống nhất, giao đúng người và đối soát tiền, tồn kho chính xác`.

### Context

Nghiệp vụ bán hàng của cửa hàng thịt freshmeat. Khách mua sản phẩm theo danh mục: thịt
bán theo cân (đơn vị tính `kg`) hoặc hàng đóng gói, chế biến sẵn bán theo đơn vị đếm
(`khay`). Với sản phẩm theo kg, khách chọn một khối lượng đóng gói trong danh sách mức
khối lượng cửa hàng đang mở bán (mặc định `100g, 500g, 1kg`) và một cách sơ chế (nguyên
miếng hoặc thái lát) cho mỗi gói; số lượng là số gói. Với sản phẩm theo đơn vị đếm, số
lượng là số đơn vị.

Một đơn hàng đi qua luồng chính: mới → đang chuẩn bị → sẵn sàng → hoàn tất (đơn giao
tận nhà được gán shipper khi ở sẵn sàng và chuyển sang trạng thái đang giao khi kho xác
nhận bàn giao hàng thực tế cho đúng shipper đó). Ngoài ra, đơn có
thể chuyển sang trạng thái đã hủy (khi quá hạn thanh toán, khách tự hủy trước khi
chuẩn bị, hoặc quản lý hủy trước khi sẵn sàng) hoặc đã trả hàng (khi khách yêu cầu trả
toàn bộ đơn trong 24 giờ sau hoàn tất và quản lý duyệt). Khách nhận hàng tại cửa hàng
hoặc giao tận nhà theo ngày và khung giờ đã chọn, thanh toán bằng COD hoặc chuyển khoản
VietQR (sẵn sàng tích hợp PayOS; giữ hàng tối đa 10 phút và làm mới mã QR mỗi 5 phút).

Nghiệp vụ bán hàng và nghiệp vụ kho tách biệt nhưng đồng bộ với
`001-warehouse-management`: ngay khi đặt đơn thành công, feature này trừ/giữ nguyên tử
lượng hàng của đơn khỏi tồn bán khả dụng (và cộng hoàn lại khi thanh toán thất bại, hết
hạn 10 phút hoặc hủy đơn); kho đọc đơn đã xác nhận để phân bổ lô, xuất kho và trả về số
lượng thực xuất; khi hủy đơn trước khi kho xuất hàng hoặc duyệt trả hàng, hai bên đồng bộ
nhả giữ lô và tiếp nhận hàng trả.

Tên trạng thái trong spec dùng tiếng Việt kèm nhãn cột Kanban của người dùng: "mới"
(New), "đang chuẩn bị" (Preparing), "sẵn sàng" (Ready), "đang giao" (Out for Delivery),
"hoàn tất" (Completed), cùng các trạng thái kết thúc/sau bán "đã hủy" (Cancelled) và
"đã trả hàng" (Returned). Các nút giữ nguyên nhãn của người dùng: "Prepare Order",
"Prepare Items", "Issue Invoice", "Back".

Danh sách yêu cầu được bố trí thành 23 use case:

* Customer — xem hàng giá tốt, xem danh mục, chọn danh mục: UC01.
* Customer — lọc theo nổi bật (ưu tiên sản phẩm giá tốt), giá tăng dần, giá giảm dần và
  lọc còn hàng: UC02.
* Customer — chọn sản phẩm, xem chi tiết, xem tài liệu kiểm định, chứng nhận: UC03.
* Customer — chọn giá, khối lượng, cách sơ chế, số lượng: UC04.
* Customer — thêm vào giỏ hàng (kể cả giỏ tạm của guest và gộp khi đăng nhập): UC05.
* Customer — mua ngay (yêu cầu đăng nhập nếu chưa đăng nhập): UC06.
* Customer — nhập thông tin thanh toán và giao hàng, chọn phương thức thanh toán, ghi
  chú, giữ hàng khi đặt và thanh toán chuyển khoản 10 phút (sẵn sàng PayOS): UC07.
* Customer — theo dõi danh sách và trạng thái đơn hàng của tài khoản: UC08.
* Staff member — Kanban New, Preparing, Ready và danh sách đơn hoàn tất: UC09.
* Staff member, Manager — tìm kiếm, lọc theo trạng thái, khung giờ, hình thức nhận
  hàng: UC10.
* Staff member — Prepare Order: UC11.
* Staff member — đánh dấu từng mặt hàng và Prepare Items: UC12.
* Staff member — Issue Invoice, màn hình hóa đơn, nút Back: UC13.
* Manager — Kanban New, Preparing, Ready, Out for Delivery và xem chi tiết đơn: UC14.
* Manager — điều phối giao hàng, gán và gỡ shipper: UC15.
* Hoàn tất đơn hàng (xác nhận bàn giao tại cửa hàng / giao thành công): UC16.
* Manager — quản lý giá tốt cho sản phẩm cận hạn (`expiring_stock_quantity > 0`): UC17.
* Manager — quản lý mã giảm giá: UC18.
* Manager — quản lý danh mục shipper (thêm, sửa, bật/ngừng hoạt động): UC19.
* Manager — cấu hình gọn thông tin cửa hàng, VAT, phí giao hàng, mức đơn miễn phí giao
  hàng (mặc định 150.000 đ), các mức khối lượng gói bán và khung giờ nhận hàng: UC20.
* Customer, Manager — hủy đơn hàng và hoàn tồn kho: UC21.
* Customer, Manager — yêu cầu và duyệt trả toàn bộ đơn hàng: UC22.
* Manager — quản lý và xác nhận hoàn tiền: UC23.

### Existing System Context

* Related module/service: `001-warehouse-management v2.12.0 (module nội bộ ngoài phạm vi
  feature này: cung cấp tồn có thể xuất theo sản phẩm, xác nhận bàn giao xuất kho cho
  nhân viên cửa hàng hoặc shipper kèm yêu cầu chuyển đơn giao tận nhà sang "đang giao"
  theo UC05-16/UC05-17, và cung cấp dữ liệu lô cùng số lượng thực xuất cuối cùng khi
  phiếu ở "đã xuất kho" theo UC05-11; chỉ đọc đơn hàng đã xác nhận và số lượng đặt của
  từng dòng, không sửa trực tiếp dữ liệu đơn hàng; đồng bộ hủy yêu cầu xuất kho chưa
  xuất và giải phóng giữ lô theo UC05-19 khi đơn hủy trước lúc xuất kho, và lập phiếu
  nhận hàng trả theo UC06 khi đơn trả hàng được duyệt); 002-product-management
  v0.3.0 (cung cấp chỉ đọc danh mục, tên, đơn vị tính kg/khay, giá bán tính theo 100g
  với kg hoặc theo khay với khay, tồn hàng giá tốt sắp hết hạn
  expiring_stock_quantity, trạng thái bán đang bán/tạm ngừng, mô tả, nguồn gốc, hướng
  dẫn bảo quản, hình ảnh và tài liệu của sản phẩm; chặn đổi giá bán thường xuống <=
  offer_price khi sản phẩm còn tồn kho); 003-authentication v1.1.0 (cung cấp danh
  tính, vai trò từ phiên cho quản lý, nhân viên cửa hàng và khách hàng; đảm nhiệm màn
  hình đăng nhập, đăng ký tài khoản khách hàng và quên mật khẩu); cổng thanh toán
  PayOS (sẵn sàng giao diện kết nối cho thanh toán chuyển khoản VietQR, chạy ở chế độ
  demo xác nhận thanh toán trong bản này).`
* Existing functionality: `Không có. Trong repo mới có đặc tả 001, 002 và 003; chưa có
  mã nguồn cho bán hàng, sản phẩm hay tài khoản.`
* Existing constraints: `Constitution v1.7.1 (.specify/memory/constitution.md): giá trị
  đơn hàng tính ở phía máy chủ với quy đổi đơn vị và cách làm tròn quy định trong spec;
  dòng đơn đã xác nhận lưu giá, đơn vị và số lượng hoặc khối lượng tại thời điểm xác
  nhận; chuyển trạng thái đơn theo luồng đã duyệt và có nhật ký đối chiếu; thay đổi đơn
  và tồn cùng thành công hoặc cùng hoàn tác (DATA-001); thao tác quản trị thay đổi giá
  hoặc trạng thái đơn có nhật ký đối chiếu; kiểm tra quyền theo vai trò ở phía máy chủ;
  dữ liệu khách hàng chỉ hiển thị cho bên có quyền và trong phạm vi cần thiết; yêu cầu
  thay đổi dữ liệu từ trình duyệt phải chống CSRF; xác thực bằng phiên ở máy chủ, không
  dùng JWT (ARCH-006).`
* Dependencies: `001-warehouse-management (tồn kho, lô, thực xuất, giải phóng lô khi
  hủy, nhận hàng trả), 002-product-management (danh mục, sản phẩm, hàng cận hạn và quy
  tắc khóa đổi giá khi còn tồn), 003-authentication (xác thực phiên, vai trò khách
  hàng, đăng ký và quên mật khẩu) và module hồ sơ khách hàng cần có hoặc cập nhật đồng
  bộ khi triển khai.`
* Assumptions (giả định mặc định đã chốt cùng chủ sở hữu spec):
  * "Staff member" trong user story là nhân viên cửa hàng; "manager" là quản lý. Quản lý
    làm được mọi thao tác của nhân viên cửa hàng, cộng thêm điều phối giao hàng, quản lý
    giá tốt, mã giảm giá, shipper, cấu hình cửa hàng/khung giờ, hủy đơn, duyệt trả hàng
    và xác nhận hoàn tiền. Nhân viên kho không truy cập feature này.
  * Khách chưa đăng nhập (guest) chỉ xem được thông tin sản phẩm/giá tốt/tài liệu kiểm
    định và thêm vào giỏ hàng tạm; bắt buộc đăng nhập tài khoản khách hàng (qua
    003-authentication, có đăng ký và quên mật khẩu) mới được đặt hàng, xem lịch sử và
    chi tiết đơn hàng. Khi khách đăng nhập, giỏ hàng tạm (nếu có) được gộp vào giỏ hàng
    của tài khoản.
  * Thanh toán chuyển khoản VietQR thiết kế sẵn sàng để tích hợp PayOS; ở bản demo hiện
    tại hiển thị nút "Xác nhận thanh toán thành công" trên màn hình chờ thanh toán (bên
    cạnh xác nhận nhận tiền từ nhân viên/quản lý). Mỗi phiên chờ thanh toán giữ hàng tối
    đa 10 phút và làm mới mã QR mỗi 5 phút; quá 10 phút hoặc thất bại sẽ tự hủy đơn và
    cộng hoàn tồn khả dụng.
  * Khi khách đặt đơn thành công (COD hoặc chuyển khoản chờ thanh toán), hệ thống trừ
    hoặc giữ ngay lượng đặt khỏi tồn bán khả dụng (`tồn có thể xuất của 001` trừ `tổng
    lượng đang giữ bởi các đơn 004 chưa phân bổ lô`); khi thanh toán thất bại, hết hạn
    10 phút hoặc đơn bị hủy, hệ thống cộng hoàn lại lượng đó vào tồn bán khả dụng. Tiền
    đơn tính cố định theo khối lượng/số lượng đã đặt; số thực xuất từ 001 (sai số cân
    trong dung sai ±5%) chỉ hiển thị để đối chiếu. Khối lượng đặt theo `kg` lưu bằng gam
    và quy đổi chia `1.000` sang `kg` khi đối chiếu với `001-warehouse-management`.
  * Giỏ hàng chỉ bị xóa sau khi khách đặt hàng thành công từ giỏ hàng; thao tác "Mua
    ngay" không xóa hay làm thay đổi các dòng đang có trong giỏ hàng.
  * Giá tốt (`special_offer`) là mức giá thấp hơn giá thường do Quản lý gán cho sản phẩm
    đang có hàng cận date HSD (`expiring_stock_quantity > 0` từ 002); hết hàng cận date
    thì Giá tốt tự hết hiệu lực. Bên 002 không cho Quản lý đổi giá bán thường xuống
    thấp hơn hoặc bằng `offer_price` khi sản phẩm còn tồn kho.
  * Khối lượng đóng gói (mặc định `100g, 500g, 1kg`, do Quản lý điều chỉnh được trên màn
    cấu hình cửa hàng) và cách sơ chế ("Nguyên miếng", "Thái lát") chỉ áp dụng cho sản
    phẩm loại `thịt cắt` bán theo `kg`; sản phẩm bán theo đơn vị đếm `khay` (bao gồm
    `hàng sơ chế sẵn` và `set/combo`) hoặc sản phẩm không thuộc loại `thịt cắt` không có
    hai lựa chọn này.
  * Trong bộ lọc hình thức nhận hàng của nhân viên cửa hàng và quản lý, "COD" là đơn
    giao tận nhà (bất kể đã thanh toán chuyển khoản hay thu tiền khi nhận) và "Pickup at
    store" (màn hình nhân viên) / "In-store pickup" (màn hình quản lý) là đơn nhận tại
    cửa hàng.
  * Đơn giao tận nhà xuất hiện ở màn hình điều phối khi ở trạng thái "sẵn sàng" hoặc
    "đang giao"; việc gán hoặc gỡ shipper thực hiện khi đơn còn ở "sẵn sàng" (trước khi
    kho bàn giao hàng) và giữ nguyên trạng thái đơn là "sẵn sàng". Đơn chỉ chuyển sang
    "đang giao" trong cùng thao tác khi kho xác nhận bàn giao hàng cho đúng shipper đang
    gán trên đơn (`001 UC05-17`), và sau khi đã sang "đang giao" thì không được gỡ
    shipper nữa.
  * Đơn nhận tại cửa hàng được kho bàn giao hàng cho nhân viên cửa hàng có danh tính
    (`001 UC05-16`, phiếu xuất sang "đã xuất kho") trong khi đơn vẫn giữ "sẵn sàng" tại
    quầy, rồi chuyển sang "hoàn tất" khi nhân viên cửa hàng hoặc quản lý xác nhận khách
    đã nhận hàng; đơn giao tận nhà hoàn tất khi quản lý xác nhận đã giao thành công. Ứng
    dụng/màn hình giao hàng cho shipper thuộc phạm vi thành viên khác trong nhóm.
  * Hóa đơn mở xem trước ("Preview") được khi đơn từ "sẵn sàng" trở đi (nếu kho chưa xác
    nhận "đã xuất kho" thì bản xem trước hiển thị "Chưa có" ở thông tin lô), nhưng chỉ
    cho phép xác nhận phát hành ("Issued") sau khi phiếu xuất kho của đơn đã ở trạng thái
    "đã xuất kho" (`001 UC05-11`) để hóa đơn luôn lưu đúng mã lô, ngày nhập, hạn sử dụng
    và số lượng thực xuất cuối cùng. Hóa đơn có thêm dòng số tiền giảm khi đơn có giảm
    giá để tổng cộng khớp với các thành phần.
  * Khi chưa được cấu hình, thuế suất VAT mặc định là `0%`, phí giao hàng mặc định là
    `0 đ`, mức đơn miễn phí giao hàng mặc định là `150.000 đ`, các mức khối lượng gói
    bán cho sản phẩm `kg` mặc định là `100g, 500g, 1kg`, và hệ thống khởi tạo 12 khung
    giờ nhận hàng mặc định cách nhau mỗi 1 tiếng liên tục từ `6:00–7:00`, `7:00–8:00`,
    ..., đến `17:00–18:00`.
  * Mỗi dòng hàng tối đa 99 đơn vị; mỗi giỏ hàng tối đa 50 dòng.
  * Các thông số hiệu năng và quy mô ở mục 4 là mục tiêu đề xuất cho quy mô một cửa
    hàng.

---

## 2. Actors

### Actor: `Khách hàng`

* Description: `Người mua hàng của cửa hàng, gồm khách chưa đăng nhập (guest) và khách
  hàng đã đăng nhập tài khoản từ 003-authentication.`
* Allowed actions: `Guest được xem danh mục, hàng giá tốt, sản phẩm, tài liệu kiểm
  định và thêm sản phẩm vào giỏ hàng tạm. Khách hàng đã đăng nhập được đặt hàng, thanh
  toán, xem danh sách và chi tiết đơn hàng của chính mình, tự hủy đơn ở trạng thái
  "mới" (trước khi Prepare Order) và gửi yêu cầu trả toàn bộ đơn trong vòng 24 giờ sau
  khi hoàn tất.`

### Actor: `Nhân viên cửa hàng`

* Description: `Người phục vụ bán hàng của cửa hàng; tiếp nhận, chuẩn bị và bàn giao đơn
  cho khách hoặc shipper.`
* Allowed actions: `Xem bảng Kanban New, Preparing, Ready và danh sách đơn hoàn tất; tìm
  kiếm, lọc; xem chỉ-đọc danh sách giá tốt và mã giảm giá; Prepare Order; đánh dấu mặt
  hàng; Prepare Items; Issue Invoice; xác nhận đã nhận tiền; xác nhận đã bàn giao đơn
  nhận tại cửa hàng.`

### Actor: `Quản lý`

* Description: `Người điều hành cửa hàng; chịu trách nhiệm điều phối giao hàng, khuyến
  mãi, shipper, cấu hình cửa hàng và xử lý hủy đơn, trả hàng, hoàn tiền.`
* Allowed actions: `Thực hiện mọi thao tác của nhân viên cửa hàng; xem cột Out for
  Delivery và chi tiết đơn; mở màn hình điều phối giao hàng; gán, gỡ shipper; xác nhận
  đơn đã giao; tạo, sửa, bật/ngừng giá tốt và mã giảm giá; thêm, sửa, bật/ngừng hoạt
  động shipper; cấu hình thông tin cửa hàng, VAT, phí giao hàng và khung giờ nhận hàng;
  hủy đơn ở trạng thái "mới" hoặc "đang chuẩn bị"; duyệt hoặc từ chối yêu cầu trả hàng;
  xác nhận đã hoàn tiền.`

### Authorization Rules

* `Guest (chưa đăng nhập)` SHALL be allowed to `xem danh mục, hàng giá tốt, sản phẩm,
  tài liệu kiểm định và thao tác với giỏ hàng tạm trên thiết bị`.
* `Guest (chưa đăng nhập)` SHALL NOT be allowed to `đặt hàng, vào bước thanh toán, xem
  đơn hàng, hủy đơn, yêu cầu trả hàng hay bất kỳ thao tác nội bộ nào`.
* `Khách hàng đã đăng nhập` SHALL be allowed to `đặt hàng, xem danh sách và chi tiết
  đơn hàng có customer_id thuộc về chính mình, hủy đơn ở trạng thái "mới" của chính
  mình và gửi yêu cầu trả toàn bộ đơn đã hoàn tất trong 24 giờ của chính mình`.
* `Khách hàng` SHALL NOT be allowed to `xem hoặc thao tác trên đơn của khách khác, xem
  tồn kho nội bộ, lô hàng, danh mục shipper hay bất kỳ màn hình nào của nhân viên cửa
  hàng và quản lý`.
* `Nhân viên cửa hàng` SHALL be allowed to `thao tác trên đơn theo UC09 đến UC13, UC16-01;
  xác nhận đã nhận tiền của đơn chuyển khoản; xem chỉ-đọc danh sách giá tốt và mã giảm
  giá`.
* `Nhân viên cửa hàng` SHALL NOT be allowed to `xem đơn đang giao, mở màn hình điều phối
  giao hàng, gán hoặc gỡ shipper, xác nhận đơn đã giao; tạo/sửa/ngừng giá tốt và mã
  giảm giá; quản lý shipper; truy cập cấu hình cửa hàng và khung giờ; hủy đơn; duyệt
  trả hàng; xác nhận hoàn tiền`.
* `Quản lý` SHALL be allowed to `thực hiện mọi thao tác của feature này`.
* `Nhân viên kho, người chưa đăng nhập` SHALL NOT be allowed to `truy cập bất kỳ dữ liệu
  hoặc thao tác nào dành cho nhân viên cửa hàng và quản lý`.
* `Đã đăng nhập với vai trò phù hợp` SHALL be satisfied before `mọi thao tác đặt hàng,
  xem/hủy/trả đơn của khách hàng và mọi thao tác của nhân viên cửa hàng, quản lý`; quyền
  được kiểm tra ở phía máy chủ.

---

## 3. Functional Requirements (EARS)

### UC01 — Xem danh mục sản phẩm và hàng giá tốt

* **UC01-01**: THE system SHALL hiển thị cho khách danh sách các danh mục do danh mục
  sản phẩm cung cấp, kèm lựa chọn "Tất cả sản phẩm" được chọn mặc định.
* **UC01-02**: WHEN khách chọn một danh mục, THE system SHALL chỉ hiển thị các sản phẩm
  đang bán thuộc danh mục đó.
* **UC01-03**: THE system SHALL hiển thị mỗi sản phẩm gồm: hình ảnh (nếu có), tên, giá
  hiển thị kèm đơn vị tính theo BR-002, trạng thái "Còn hàng" hoặc "Hết hàng" theo
  BR-004 (sản phẩm "Hết hàng" được hiển thị màu xám và khóa không cho thêm vào giỏ hay
  đặt hàng), và nhãn "Giá tốt" (kèm giá thường bị gạch) khi sản phẩm đang có giá tốt
  hợp lệ theo BR-003.
* **UC01-04**: WHEN khách mở trang "Giá tốt", THE system SHALL chỉ hiển thị các sản phẩm
  đang bán có giá tốt đang áp dụng (sản phẩm cận date HSD có `expiring_stock_quantity > 0`
  và đã được thiết lập mức giá tốt hợp lệ), sắp xếp theo giá hiển thị tăng dần.
* **UC01-05**: THE system SHALL hiển thị sản phẩm theo từng trang, mặc định 20 sản phẩm
  mỗi trang.
* **UC01-06**: WHERE khách mở trực tiếp một sản phẩm tạm ngừng hoặc không tồn tại, THE
  system SHALL từ chối với lỗi PRODUCT_NOT_FOUND.

### UC02 — Lọc và sắp xếp sản phẩm

* **UC02-01**: THE system SHALL cho khách chọn một cách sắp xếp trong: mặc định, "Nổi
  bật", "Giá tăng dần", "Giá giảm dần".
* **UC02-02**: THE system SHALL sắp xếp mặc định theo tên tăng dần.
* **UC02-03**: WHEN khách chọn "Nổi bật", THE system SHALL đặt các sản phẩm đang có
  "Giá tốt" hợp lệ theo BR-003 lên trước theo tên tăng dần, sau đó đến các sản phẩm
  bình thường còn lại theo tên tăng dần.
* **UC02-04**: WHEN khách chọn "Giá tăng dần" hoặc "Giá giảm dần", THE system SHALL sắp
  xếp theo giá hiển thị; cùng giá thì theo tên tăng dần.
* **UC02-05**: WHEN khách bật lọc "Chỉ còn hàng", THE system SHALL chỉ hiển thị sản phẩm
  còn hàng.
* **UC02-06**: THE system SHALL áp dụng đồng thời danh mục đang chọn, cách sắp xếp và
  lọc còn hàng; chỉ sản phẩm thỏa mọi điều kiện được hiển thị.

### UC03 — Xem chi tiết sản phẩm và tài liệu kiểm định

* **UC03-01**: WHEN khách chọn một sản phẩm đang bán, THE system SHALL hiển thị chi
  tiết gồm: hình ảnh, tên, danh mục, mô tả, nguồn gốc, hướng dẫn bảo quản, đơn vị tính,
  giá thường, giá tốt (nếu có), trạng thái còn hàng ("Còn hàng" hoặc "Hết hàng" hiển thị
  màu xám) và các lựa chọn theo UC04.
* **UC03-02**: THE system SHALL liệt kê tài liệu kiểm định, chứng nhận của sản phẩm kèm
  loại tài liệu (giấy kiểm dịch thú y, giấy chứng nhận an toàn thực phẩm) và cho khách
  mở từng tài liệu để xem.

### UC04 — Chọn tùy chọn cho mặt hàng

* **UC04-01**: THE system SHALL cho khách chọn một lựa chọn giá trong "Giá thường" và
  "Giá tốt" đối với sản phẩm có giá tốt đang áp dụng theo BR-003; WHERE sản phẩm không
  có giá tốt đang áp dụng, THE system SHALL chỉ cho chọn "Giá thường".
* **UC04-02**: THE system SHALL cho khách chọn một khối lượng trong các mức khối lượng
  gói đang được cửa hàng cấu hình mở bán (`weight_options_grams`, mặc định `100g, 500g,
  1kg`, hiển thị theo thứ tự tăng dần) đối với sản phẩm loại `thịt cắt` bán theo `kg`;
  mỗi đơn vị mua là một gói có khối lượng đã chọn. WHERE sản phẩm bán theo đơn vị đếm
  `khay` (hoặc không thuộc loại `thịt cắt`), THE system SHALL không hiển thị lựa chọn
  khối lượng.
* **UC04-03**: THE system SHALL cho khách chọn một cách sơ chế trong "Nguyên miếng"
  (whole cut) và "Thái lát" (sliced) đối với sản phẩm loại `thịt cắt` bán theo `kg`.
  WHERE sản phẩm bán theo đơn vị đếm `khay` (hoặc không thuộc loại `thịt cắt`), THE
  system SHALL không hiển thị lựa chọn cách sơ chế.
* **UC04-04**: THE system SHALL cho khách nhập số lượng là số nguyên từ 1 đến 99.
* **UC04-05**: WHEN khách thay đổi lựa chọn giá, khối lượng, cách sơ chế hoặc số lượng,
  THE system SHALL tính lại đơn giá và thành tiền của mặt hàng ở phía máy chủ theo
  BR-005 và hiển thị kết quả.
* **UC04-06**: WHERE khách chưa chọn khối lượng hoặc cách sơ chế đối với sản phẩm loại
  `thịt cắt` bán theo `kg`, THE system SHALL yêu cầu chọn đủ trước khi cho thêm vào giỏ
  hoặc mua ngay.

### UC05 — Giỏ hàng

* **UC05-01**: WHEN khách chọn thêm vào giỏ một mặt hàng đã chọn đủ tùy chọn của một
  sản phẩm còn hàng, THE system SHALL thêm mặt hàng vào giỏ; WHERE giỏ đã có dòng cùng
  sản phẩm, cùng lựa chọn giá, khối lượng và cách sơ chế, THE system SHALL cộng số
  lượng vào dòng đó; WHERE tổng số lượng sau khi cộng vượt quá 99, THE system SHALL từ
  chối với lỗi INVALID_INPUT và giữ nguyên giỏ hàng.
* **UC05-02**: THE system SHALL hiển thị giỏ hàng với từng dòng (tên sản phẩm, lựa chọn
  giá, khối lượng, cách sơ chế, đơn giá, số lượng, thành tiền) và tổng tiền hàng.
* **UC05-03**: WHEN khách đổi số lượng của một dòng, THE system SHALL cập nhật số lượng
  trong khoảng 1 đến 99 và tính lại thành tiền; WHEN khách xóa một dòng, THE system
  SHALL bỏ dòng đó khỏi giỏ.
* **UC05-04**: THE system SHALL tính lại đơn giá, thành tiền và trạng thái của từng dòng
  theo dữ liệu sản phẩm hiện hành mỗi khi khách mở giỏ hoặc sang bước thanh toán.
* **UC05-05**: WHERE sản phẩm của một dòng trong giỏ đã tạm ngừng, THE system SHALL đánh
  dấu dòng là "Không còn bán"; WHERE tồn bán khả dụng của một sản phẩm nhỏ hơn tổng
  khối lượng đặt (với sản phẩm theo `kg`) hoặc tổng số lượng đặt (với sản phẩm theo
  `khay`) cộng dồn từ mọi dòng của sản phẩm đó trong giỏ, hoặc tổng lượng đặt các dòng
  chọn "Giá tốt" vượt quá lượng hàng cận date khả dụng (`expiring_stock_available` theo
  BR-003), THE system SHALL đánh dấu các dòng tương ứng là "Không đủ hàng".
* **UC05-06**: WHILE giỏ còn dòng "Không còn bán" hoặc "Không đủ hàng", THE system SHALL
  không cho khách sang bước thanh toán.
* **UC05-07**: WHEN khách chưa đăng nhập (guest) đã có sản phẩm trong giỏ hàng tạm và
  thực hiện đăng nhập tài khoản khách hàng, THE system SHALL gộp các dòng từ giỏ hàng
  tạm vào giỏ hàng của tài khoản (cùng sản phẩm, lựa chọn giá, khối lượng và cách sơ chế
  thì cộng số lượng và chặn trần tối đa ở 99; tổng dòng giữ tối đa 50 dòng bằng cách
  ưu tiên giữ giỏ tài khoản rồi thêm các dòng mới nhất từ giỏ tạm đến đủ 50 dòng và
  thông báo nếu có dòng vượt trần bị lược bỏ, không làm gián đoạn đăng nhập).

### UC06 — Mua ngay

* **UC06-01**: WHEN khách hàng đã đăng nhập chọn "Mua ngay" trên một mặt hàng đã chọn đủ
  tùy chọn của một sản phẩm còn hàng, THE system SHALL đưa khách thẳng sang bước thanh
  toán với đúng một dòng hàng là mặt hàng đó. WHERE khách chưa đăng nhập (guest) nhấn
  "Mua ngay" hoặc nút đặt hàng/thanh toán từ giỏ hàng, THE system SHALL thông báo yêu cầu
  đăng nhập và hiển thị nút điều hướng sang màn hình đăng nhập (có chức năng đăng ký tài
  khoản và quên mật khẩu thuộc `003-authentication`).
* **UC06-02**: THE system SHALL NOT thêm mặt hàng mua ngay vào giỏ hàng và SHALL NOT làm
  thay đổi các dòng đang có trong giỏ.

### UC07 — Thanh toán và đặt hàng

* **UC07-01**: THE system SHALL yêu cầu khách đã đăng nhập tài khoản khách hàng để truy
  cập bước thanh toán và đặt hàng; hiển thị biểu mẫu thông tin thanh toán và giao hàng
  (tự điền sẵn tên, số điện thoại và địa chỉ mặc định từ hồ sơ khách hàng nếu có, vẫn
  cho chỉnh sửa) gồm: tên người nhận, số điện thoại, hình thức nhận hàng, địa chỉ giao
  hàng, ngày và khung giờ nhận hàng, phương thức thanh toán, mã giảm giá (không bắt buộc),
  ghi chú (không bắt buộc); cùng danh sách dòng hàng và các thành phần tiền.
* **UC07-02**: WHERE khách chọn hình thức nhận hàng giao tận nhà ("Giao tận nhà"), THE
  system SHALL bắt buộc địa chỉ giao hàng; WHERE khách chọn nhận tại cửa hàng ("Nhận
  tại cửa hàng"), THE system SHALL không bắt buộc địa chỉ giao hàng và SHALL tính phí
  giao hàng bằng 0. Nhãn hiển thị của hình thức nhận hàng trên bộ lọc của nhân viên và
  quản lý tuân theo BR-012.
* **UC07-03**: WHEN khách nhập mã giảm giá, THE system SHALL kiểm tra mã ở phía máy chủ
  và hiển thị số tiền giảm theo BR-007; WHERE mã không áp dụng được, THE system SHALL
  báo mã không áp dụng được và cho phép tiếp tục đặt hàng không kèm giảm giá.
* **UC07-04**: WHEN khách hàng đã đăng nhập xác nhận đặt hàng với ít nhất một dòng hàng
  và thông tin hợp lệ, THE system SHALL kiểm tra tồn theo BR-010, tính các thành phần
  tiền ở phía máy chủ theo BR-005 đến BR-009, lưu đơn hàng gắn `customer_id` ở trạng thái
  "mới" với dữ liệu chốt theo BR-011, trừ/giữ ngay lượng hàng của đơn khỏi tồn bán khả
  dụng trong cùng thao tác nguyên tử, xóa giỏ hàng nếu đơn được đặt từ giỏ hàng (giữ nguyên
  giỏ hàng nếu đặt qua "Mua ngay"), và hiển thị xác nhận đặt hàng kèm mã đơn. WHERE
  người gửi chưa đăng nhập, THE system SHALL từ chối với lỗi UNAUTHENTICATED.
* **UC07-05**: WHERE thông tin không hợp lệ hoặc một sản phẩm không đủ tồn bán khả dụng,
  THE system SHALL từ chối toàn bộ đơn với mã lỗi tương ứng và SHALL NOT tạo đơn hàng
  hay trừ tồn giữ chỗ.
* **UC07-06**: WHEN khách chọn thanh toán COD, THE system SHALL ghi đơn với trạng thái
  thanh toán "chưa thanh toán" và giữ hàng cho đơn theo UC07-04.
* **UC07-07**: WHEN khách chọn thanh toán chuyển khoản VietQR (giao diện sẵn sàng tích
  hợp PayOS), THE system SHALL ghi đơn với trạng thái thanh toán "chưa thanh toán", mở
  phiên chờ thanh toán có thời hạn tối đa 10 phút tính từ thời điểm tạo đơn
  (`payment_expires_at`, giữ hàng của đơn trong 10 phút này) và hiển thị mã QR thanh
  toán chứa đúng tổng cộng phải trả cùng nội dung chuyển khoản có mã đơn. Hệ thống SHALL
  tự động làm mới mã QR mỗi 5 phút một lần trong phiên 10 phút; mỗi mã QR khi quét đều
  hiển thị đúng thông tin để thanh toán. Ở chế độ demo/sandbox mô phỏng tích hợp PayOS
  (tắt khi kết nối webhook PayOS thật), màn hình chờ xác nhận thanh toán SHALL hiển
  thị nút "Xác nhận thanh toán thành công". Thời hạn 10 phút SHALL được thực thi ở
  phía máy chủ theo `payment_expires_at` (cả tác vụ quét nền và kiểm tra ngay khi truy
  vấn tồn hoặc thao tác trên đơn, không phụ thuộc trình duyệt của khách còn mở): WHEN
  hết 10 phút hoặc thanh toán thất bại mà đơn chưa được xác nhận thanh toán, THE system
  SHALL tự động chuyển đơn sang "đã hủy" và cộng hoàn lại lượng hàng đã giữ vào tồn bán
  khả dụng.
* **UC07-08**: WHEN nút demo "Xác nhận thanh toán thành công" (chế độ sandbox PayOS)
  trên phiên chờ thanh toán được kích hoạt hoặc nhân viên cửa hàng / quản lý xác nhận đã
  nhận tiền của một đơn thanh toán VietQR ở trạng thái "chưa thanh toán" trước khi
  `payment_expires_at` hết hạn và đơn chưa bị hủy, THE system SHALL chuyển trạng thái
  thanh toán của đơn sang "đã thanh toán" và ghi người/nguồn xác nhận, thời điểm; WHERE
  đơn VietQR đã ở "đã thanh toán", THE system SHALL không thay đổi dữ liệu; WHERE đơn
  có phương thức thanh toán là COD, đã quá hạn `payment_expires_at` hoặc đã ở trạng thái
  "đã hủy", THE system SHALL từ chối với lỗi INVALID_STATE.
* **UC07-09**: THE system SHALL NOT dùng đơn giá, thành tiền hay số tiền giảm do phía
  khách gửi lên; mọi thành phần tiền lấy từ kết quả tính ở phía máy chủ.
* **UC07-10**: THE system SHALL lưu đơn hàng, toàn bộ dòng đơn và lượng giữ hàng vào tồn
  bán khả dụng như một thao tác duy nhất: hoặc tất cả thành công, hoặc toàn bộ hoàn tác.

### UC08 — Theo dõi đơn hàng

* **UC08-01**: WHEN khách hàng đã đăng nhập mở màn hình theo dõi đơn hàng, THE system
  SHALL hiển thị danh sách các đơn hàng của chính tài khoản đó (sắp xếp theo thời điểm
  tạo giảm dần) gồm mã đơn, thời điểm tạo, trạng thái đơn, trạng thái thanh toán/hoàn
  tiền (khi đã xác nhận hoàn tiền hiển thị rõ trạng thái "Đã hoàn tiền") và tổng cộng;
  WHEN khách chọn một đơn hoặc tìm theo mã đơn thuộc tài khoản mình, THE system SHALL
  hiển thị chi tiết gồm hình thức nhận hàng, ngày và khung giờ nhận hàng, phương thức
  thanh toán, trạng thái thanh toán/hoàn tiền, danh sách dòng hàng, các thành phần tiền
  và trạng thái yêu cầu trả hàng/hoàn tiền (nếu có).
* **UC08-02**: WHERE người dùng chưa đăng nhập truy cập danh sách hoặc chi tiết đơn hàng,
  THE system SHALL từ chối với lỗi UNAUTHENTICATED và điều hướng sang màn hình đăng nhập;
  WHERE khách đăng nhập truy cập đơn không thuộc tài khoản của mình, THE system SHALL từ
  chối với lỗi AUTHORIZATION_DENIED.
* **UC08-03**: WHERE mã đơn không tồn tại trong hệ thống, THE system SHALL từ chối với lỗi
  ORDER_NOT_FOUND.

### UC09 — Bảng Kanban và danh sách đơn của nhân viên cửa hàng

* **UC09-01**: THE system SHALL hiển thị bảng Kanban của nhân viên cửa hàng gồm ba cột
  "New" (mới), "Preparing" (đang chuẩn bị), "Ready" (sẵn sàng); mỗi đơn nằm đúng một cột
  theo trạng thái của đơn.
* **UC09-02**: THE system SHALL hiển thị mỗi thẻ đơn gồm: mã đơn, tên khách, số điện
  thoại, hình thức nhận hàng, ngày và khung giờ nhận hàng, trạng thái thanh toán, số
  mặt hàng và tổng cộng.
* **UC09-03**: THE system SHALL sắp xếp thẻ trong mỗi cột theo ngày và khung giờ nhận
  hàng đến sớm trước; cùng khung giờ thì theo thời điểm tạo đơn tăng dần.
* **UC09-04**: THE system SHALL hiển thị danh sách đơn đã hoàn tất riêng khỏi bảng Kanban,
  sắp xếp theo thời điểm hoàn tất giảm dần, mặc định 20 đơn mỗi trang.
* **UC09-05**: THE system SHALL NOT hiển thị đơn ở trạng thái "đang giao" trên bảng
  Kanban của nhân viên cửa hàng.
* **UC09-06**: WHERE người dùng không có vai trò nhân viên cửa hàng hoặc quản lý, THE
  system SHALL từ chối mọi truy vấn và thao tác của UC09 đến UC13 với lỗi
  AUTHORIZATION_DENIED.
* **UC09-07**: WHEN nhân viên cửa hàng chọn một thẻ đơn trên bảng Kanban (New, Preparing,
  Ready) hoặc một đơn trong danh sách đơn đã hoàn tất, THE system SHALL hiển thị chi
  tiết đơn theo BR-016 (và hóa đơn đã phát hành nếu có).

### UC10 — Tìm kiếm và lọc đơn hàng

* **UC10-01**: WHEN người dùng nhập từ khóa tìm kiếm, THE system SHALL chỉ trả về các đơn
  có mã đơn, tên khách, số điện thoại hoặc tên sản phẩm trong đơn chứa từ khóa, không
  phân biệt chữ hoa hay chữ thường.
* **UC10-02**: WHEN nhân viên cửa hàng lọc theo trạng thái, THE system SHALL cho chọn
  "Tất cả" (mặc định), New, Preparing, Ready hoặc hoàn tất; WHEN quản lý lọc theo trạng
  thái, THE system SHALL cho chọn thêm Out for Delivery, "đã hủy" và "đã trả hàng".
* **UC10-03**: WHEN người dùng lọc theo khung giờ nhận hàng với một khung giờ và tùy chọn
  một ngày, THE system SHALL chỉ trả về các đơn có khung giờ nhận hàng khớp và thuộc ngày
  đã chọn (nếu có).
* **UC10-04**: WHEN người dùng lọc theo hình thức nhận hàng với một trong ba giá trị
  "All", "COD", "Pickup at store" (nhãn "In-store pickup" trên màn hình quản lý), THE
  system SHALL trả về tương ứng mọi đơn, đơn giao tận nhà, đơn nhận tại cửa hàng.
* **UC10-05**: THE system SHALL áp dụng đồng thời từ khóa và mọi bộ lọc đang chọn; chỉ
  đơn thỏa mọi điều kiện được hiển thị.
* **UC10-06**: THE system SHALL áp dụng từ khóa và các bộ lọc cho bảng Kanban (thẻ trong
  các cột) và cho danh sách đơn ngoài Kanban (đơn đã hoàn tất đối với nhân viên cửa
  hàng; đơn đã hoàn tất, đã hủy và đã trả hàng đối với quản lý).

### UC11 — Nhận xử lý đơn hàng

* **UC11-01**: THE system SHALL hiển thị nút "Prepare Order" trên thẻ và màn hình chi
  tiết của đơn ở trạng thái "mới" (với đơn chuyển khoản VietQR thì chỉ bật nút này sau
  khi đã xác nhận "đã thanh toán").
* **UC11-02**: WHEN nhân viên cửa hàng hoặc quản lý nhấn "Prepare Order" trên một đơn ở
  trạng thái "mới" (đã thanh toán nếu là đơn VietQR, hoặc thanh toán COD), THE system
  SHALL chuyển đơn sang "đang chuẩn bị", chuyển thẻ đơn sang cột "Preparing" và ghi bản
  ghi chuyển trạng thái theo BR-014.
* **UC11-03**: WHERE đơn không còn ở trạng thái "mới" (đã có người khác nhận xử lý
  trước), THE system SHALL từ chối với lỗi INVALID_STATE; WHERE đơn thanh toán VietQR
  chưa được xác nhận "đã thanh toán", THE system SHALL từ chối với lỗi PAYMENT_PENDING
  và SHALL NOT thay đổi trạng thái.

### UC12 — Chuẩn bị hàng cho đơn

* **UC12-01**: WHEN người dùng mở một thẻ đơn ở trạng thái "đang chuẩn bị", THE system
  SHALL mở màn hình quản lý chi tiết của đơn với danh sách từng mặt hàng kèm ô đánh dấu.
* **UC12-02**: WHEN người dùng đánh dấu một mặt hàng của đơn đang ở trạng thái "đang
  chuẩn bị", THE system SHALL ghi mặt hàng đó là đã kiểm kèm người đánh dấu và thời điểm;
  WHEN người dùng bỏ đánh dấu, THE system SHALL trả mặt hàng về chưa kiểm; WHERE đơn
  không ở trạng thái "đang chuẩn bị", THE system SHALL từ chối với lỗi INVALID_STATE;
  WHERE mặt hàng không thuộc đơn, THE system SHALL từ chối với lỗi INVALID_INPUT.
* **UC12-03**: WHILE còn ít nhất một mặt hàng chưa được đánh dấu hoặc kho
  `001-warehouse-management` chưa hoàn tất đóng hàng lập phiếu xuất `"chờ xuất"` (hoặc
  `"đã xuất kho"`) cho đơn, THE system SHALL giữ nút "Prepare Items" ở trạng thái không
  bấm được; WHERE yêu cầu xuất kho ở trạng thái `"thiếu hàng"`, THE system SHALL hiển
  thị cảnh báo `"Kho thiếu hàng"` trên thẻ và chi tiết đơn.
* **UC12-04**: WHEN mọi mặt hàng đã được đánh dấu, kho `001-warehouse-management` đã
  hoàn tất đóng hàng với phiếu xuất ở trạng thái `"chờ xuất"` (hoặc `"đã xuất kho"`),
  và người dùng nhấn "Prepare Items", THE system SHALL chuyển đơn sang "sẵn sàng",
  chuyển thẻ đơn sang cột "Ready", khóa các ô đánh dấu và ghi bản ghi chuyển trạng thái
  theo BR-014.
* **UC12-05**: WHERE đơn không còn ở trạng thái "đang chuẩn bị", còn mặt hàng chưa
  đánh dấu, hoặc kho chưa hoàn tất đóng hàng (hoặc đang báo `"thiếu hàng"`), THE system
  SHALL từ chối với lỗi INVALID_STATE hoặc ITEMS_NOT_CHECKED và SHALL NOT chuyển trạng
  thái.
* **UC12-06**: THE system SHALL chỉ ghi nhận việc đánh dấu trên dữ liệu đơn của feature
  này và SHALL NOT làm thay đổi tồn kho hay dữ liệu lô.

### UC13 — Phát hành hóa đơn

* **UC13-01**: WHEN người dùng mở một thẻ đơn ở trạng thái "sẵn sàng", THE system SHALL
  hiển thị chi tiết đơn kèm nút "Issue Invoice" và nút "Back"; WHEN người dùng nhấn
  "Back", THE system SHALL quay lại màn hình danh sách đơn.
* **UC13-02**: WHEN người dùng nhấn "Issue Invoice" trên một đơn chưa có hóa đơn, THE
  system SHALL mở màn hình phát hành hóa đơn với bản xem trước có Status "Preview" và đủ
  các trường theo BR-017 (nếu kho `001-warehouse-management` chưa chốt phiếu xuất sang
  `"đã xuất kho"`, bản xem trước hiển thị `"Chưa có"` ở thông tin lô và giữ nút xác nhận
  phát hành ở trạng thái không bấm được).
* **UC13-03**: WHEN phiếu xuất kho của đơn đã ở trạng thái `"đã xuất kho"` và người dùng
  xác nhận phát hành từ bản xem trước, THE system SHALL lưu hóa đơn với Status "Issued"
  theo đúng dữ liệu lô và số lượng thực xuất cuối cùng từ kho (`001 UC05-11`), ghi người
  phát hành và thời điểm phát hành.
* **UC13-04**: WHERE đơn đã có hóa đơn "Issued", THE system SHALL mở hóa đơn đó và SHALL
  NOT tạo bản xem trước mới.
* **UC13-05**: WHEN người dùng rời màn hình phát hành mà chưa xác nhận, THE system SHALL
  không lưu hóa đơn nào cho đơn.
* **UC13-06**: THE system SHALL NOT cho sửa hoặc xóa hóa đơn đã phát hành qua bất kỳ thao
  tác nào của feature này.
* **UC13-07**: THE system SHALL lấy thông tin truy xuất lô (mã lô, ngày nhập, hạn sử
  dụng) và số lượng thực xuất trên hóa đơn từ dữ liệu thực xuất cuối cùng của phiếu xuất
  kho đã ở trạng thái `"đã xuất kho"` (`001 UC05-11`); WHERE phiếu xuất kho chưa ở trạng
  thái `"đã xuất kho"`, bản xem trước "Preview" SHALL hiển thị "Chưa có" cho các trường
  lô của mặt hàng tương ứng và SHALL NOT dùng dữ liệu lô dự kiến để phát hành "Issued".
* **UC13-08**: WHERE đơn chưa có hóa đơn "Issued" và đang ở trạng thái "mới", "đang
  chuẩn bị", "đã hủy", "đã trả hàng", hoặc kho `001-warehouse-management` chưa xác nhận
  phiếu xuất ở trạng thái `"đã xuất kho"`, THE system SHALL từ chối thao tác xác nhận
  phát hành hóa đơn mới với lỗi INVALID_STATE (chỉ cho phép chốt "Issued" khi đơn ở
  "sẵn sàng", "đang giao" hoặc "hoàn tất" và kho đã `"đã xuất kho"`; đơn đã có hóa đơn
  "Issued" vẫn mở xem lại theo UC13-04). WHERE hai người cùng xác nhận phát hành hóa đơn
  cho cùng một đơn, chỉ một lần phát hành được lưu với Status "Issued" theo BR-018.

### UC14 — Bảng Kanban và chi tiết đơn của quản lý

* **UC14-01**: THE system SHALL hiển thị bảng Kanban của quản lý gồm bốn cột "New" (mới),
  "Preparing" (đang chuẩn bị), "Ready" (sẵn sàng) và "Out for Delivery" (đang giao); mỗi
  đơn nằm đúng một cột theo trạng thái của đơn.
* **UC14-02**: THE system SHALL hiển thị thẻ đơn, danh sách đơn kết thúc ngoài Kanban
  (gồm đơn "hoàn tất", và thêm "đã hủy", "đã trả hàng" khi lọc tương ứng, sắp xếp theo
  thời điểm kết thúc giảm dần) và kết quả tìm kiếm, lọc cho quản lý theo cùng nội dung
  và phân trang với UC09 và UC10.
* **UC14-03**: WHEN quản lý chọn một thẻ đơn, THE system SHALL hiển thị chi tiết đơn theo
  BR-016.
* **UC14-04**: THE system SHALL cho phép quản lý thực hiện các thao tác ở UC11, UC12 và
  UC13.

### UC15 — Điều phối giao hàng

* **UC15-01**: THE system SHALL hiển thị trên màn hình đơn hàng của quản lý một nút để mở
  màn hình điều phối giao hàng.
* **UC15-02**: THE system SHALL hiển thị trên màn hình điều phối hai nhóm theo trạng
  thái điều phối: "Chưa gán shipper" (unassigned) gồm các đơn giao tận nhà ở trạng thái
  "sẵn sàng" chưa có shipper, và "Đã gán shipper" (assigned) gồm các đơn giao tận nhà đã
  được gán shipper đang ở trạng thái "sẵn sàng" (chờ kho bàn giao) hoặc "đang giao".
* **UC15-03**: THE system SHALL hiển thị mỗi thẻ đơn chưa gán shipper gồm: mã đơn, tên
  khách, địa chỉ giao hàng và trạng thái thanh toán ("Đã thanh toán", "COD", hoặc "Chưa
  thanh toán (VietQR)" theo BR-015).
* **UC15-04**: THE system SHALL hiển thị mỗi thẻ đơn đã gán shipper gồm: mã đơn, tên
  khách, địa chỉ giao hàng, trạng thái thanh toán, trạng thái đơn ("sẵn sàng — chờ kho
  bàn giao" hoặc "đang giao") và tên shipper.
* **UC15-05**: WHEN quản lý chọn một thẻ đơn chưa giao (chưa gán hoặc đã gán shipper),
  THE system SHALL hiển thị chi tiết đầy đủ của đơn theo BR-016 cùng thông tin gán shipper
  hiện tại (nếu có).
* **UC15-06**: WHEN quản lý chọn một shipper đang hoạt động và xác nhận gán cho một đơn ở
  nhóm "Chưa gán shipper", THE system SHALL ghi shipper, người gán và thời điểm gán vào
  đơn, giữ nguyên trạng thái đơn là "sẵn sàng" (cột "Ready"), chuyển thẻ đơn sang nhóm
  "Đã gán shipper" để chờ kho bàn giao hàng, rồi ghi bản ghi nhật ký theo BR-014.
* **UC15-07**: WHERE đơn không phải hình thức giao tận nhà, không ở trạng thái "sẵn
  sàng" hoặc đã có shipper, THE system SHALL từ chối với lỗi INVALID_STATE và SHALL NOT
  gán.
* **UC15-08**: WHERE đơn thanh toán bằng VietQR chưa được xác nhận đã thanh toán, THE
  system SHALL từ chối việc gán shipper với lỗi PAYMENT_PENDING.
* **UC15-09**: WHEN quản lý xác nhận gỡ shipper khỏi một đơn ở nhóm "Đã gán shipper" khi
  đơn vẫn đang ở trạng thái "sẵn sàng" (kho chưa xác nhận bàn giao xuất kho), THE system
  SHALL xóa shipper hiện tại khỏi đơn, giữ trạng thái đơn là "sẵn sàng", chuyển thẻ đơn
  về nhóm "Chưa gán shipper", rồi ghi bản ghi nhật ký kèm shipper bị gỡ, người gỡ và
  thời điểm.
* **UC15-10**: WHERE đơn đã chuyển sang trạng thái "đang giao" (kho đã bàn giao hàng cho
  shipper), không ở trạng thái "sẵn sàng", hoặc đơn chưa có shipper, THE system SHALL từ
  chối việc gỡ shipper với lỗi INVALID_STATE và SHALL NOT thay đổi dữ liệu.
* **UC15-11**: WHERE shipper được chọn không tồn tại hoặc không còn hoạt động, THE system
  SHALL từ chối với lỗi SHIPPER_NOT_AVAILABLE.
* **UC15-12**: WHERE người dùng không có vai trò quản lý, THE system SHALL từ chối với lỗi
  AUTHORIZATION_DENIED.
* **UC15-13**: WHEN kho `001-warehouse-management` xác nhận đã bàn giao hàng của một đơn
  giao tận nhà ở trạng thái "sẵn sàng" cho đúng shipper đang được gán trên đơn
  (`001 UC05-17`), THE system SHALL chuyển đơn sang "đang giao", chuyển thẻ đơn trên bảng
  Kanban từ cột "Ready" sang cột "Out for Delivery" và ghi bản ghi chuyển trạng thái theo
  BR-014 trong cùng thao tác nguyên tử với việc xuất kho.

### UC16 — Hoàn tất đơn hàng

* **UC16-01**: WHEN nhân viên cửa hàng hoặc quản lý xác nhận đã bàn giao cho khách một
  đơn nhận tại cửa hàng đang ở trạng thái "sẵn sàng" và đã được kho
  `001-warehouse-management` xác nhận bàn giao hàng cho nhân viên cửa hàng ở trạng thái
  `"đã xuất kho"` (`001 UC05-16`), THE system SHALL chuyển đơn sang "hoàn tất" và ghi
  người xác nhận, thời điểm hoàn tất.
* **UC16-02**: WHEN quản lý xác nhận một đơn giao tận nhà ở trạng thái "đang giao" (đã
  được kho `001-warehouse-management` xác nhận bàn giao cho shipper ở trạng thái `"đã
  xuất kho"`) đã giao thành công, THE system SHALL chuyển đơn sang "hoàn tất" và ghi
  người xác nhận, thời điểm hoàn tất.
* **UC16-03**: WHEN đơn chuyển sang "hoàn tất" mà chưa thanh toán, THE system SHALL
  chuyển trạng thái thanh toán sang "đã thanh toán" và ghi người xác nhận (trùng người
  xác nhận hoàn tất), thời điểm.
* **UC16-04**: WHERE đơn không ở trạng thái hoặc hình thức nhận hàng phù hợp với thao tác
  xác nhận (ví dụ xác nhận bàn giao cho đơn giao tận nhà, xác nhận đã giao cho đơn nhận
  tại cửa hàng, hoặc đơn chưa được kho xác nhận `"đã xuất kho"`), THE
  system SHALL từ chối với lỗi INVALID_STATE và SHALL NOT thay đổi dữ liệu.
* **UC16-05**: WHERE người dùng không có vai trò phù hợp với thao tác xác nhận, THE
  system SHALL từ chối với lỗi AUTHORIZATION_DENIED.
* **UC16-06**: WHEN đơn chuyển sang "hoàn tất", THE system SHALL gỡ thẻ đơn khỏi bảng
  Kanban và đưa đơn vào danh sách đơn đã hoàn tất.

### UC17 — Quản lý giá tốt

* **UC17-01**: WHEN quản lý mở màn hình quản lý giá tốt, THE system SHALL hiển thị danh
  sách các chương trình giá tốt theo sản phẩm (tên sản phẩm, giá thường hiện hành, giá
  tốt, thời hạn hiệu lực `valid_from`–`valid_to`, tồn cận hạn `expiring_stock_quantity`,
  trạng thái: sắp áp dụng, đang áp dụng, đã hết hạn, đã ngừng); nhân viên cửa hàng được
  xem ở chế độ chỉ đọc.
* **UC17-02**: WHEN quản lý tạo một mức giá tốt cho sản phẩm đang mở bán có hàng cận hạn
  khả dụng đạt từ đơn vị mua tối thiểu trở lên (`expiring_stock_available` không nhỏ hơn
  mức khối lượng gói nhỏ nhất đang cấu hình — mặc định `100g` — với `kg`, hoặc `>= 1`
  với `khay`) với `offer_price` nguyên dương nhỏ hơn giá thường hiện hành và `valid_from
  < valid_to`, THE system SHALL lưu bản ghi giá tốt ở trạng thái hoạt động và ghi nhật
  ký đối chiếu theo NFR-008.
* **UC17-03**: WHERE sản phẩm không đủ hàng cận hạn khả dụng (`expiring_stock_available <
  đơn vị mua tối thiểu`), đang tạm ngừng, `offer_price >= giá thường hiện hành`, hoặc
  khoảng thời gian bị chồng lấn với một giá tốt khác đang hoạt động của cùng sản phẩm,
  THE system SHALL từ chối với lỗi INVALID_INPUT hoặc OFFER_OVERLAP.
* **UC17-04**: WHEN quản lý chỉnh sửa giá tốt hoặc ngừng áp dụng sớm một giá tốt đang hoạt
  động, THE system SHALL cập nhật bản ghi và ghi nhật ký đối chiếu (giá trước/sau, người
  sửa, thời điểm); thay đổi này SHALL NOT làm thay đổi giá của các đơn hàng đã đặt trước
  đó.
* **UC17-05**: WHERE người dùng không phải quản lý thực hiện tạo, sửa hoặc ngừng giá tốt,
  THE system SHALL từ chối với lỗi AUTHORIZATION_DENIED.

### UC18 — Quản lý mã giảm giá

* **UC18-01**: WHEN quản lý mở màn hình mã giảm giá, THE system SHALL hiển thị danh sách
  mã giảm giá (mã, phần trăm giảm, đơn tối thiểu, mức giảm tối đa, hiệu lực từ–đến, trạng
  thái đang áp dụng / ngừng áp dụng); nhân viên cửa hàng được xem ở chế độ chỉ đọc.
* **UC18-02**: WHEN quản lý tạo mã giảm giá hợp lệ (`code` duy nhất không phân biệt hoa
  thường, phần trăm `1–100`, `valid_from < valid_to`), THE system SHALL lưu mã giảm giá
  và ghi nhật ký đối chiếu.
* **UC18-03**: WHERE `code` bị trùng với mã đã tồn tại hoặc thông tin không hợp lệ, THE
  system SHALL từ chối với lỗi DISCOUNT_CODE_EXISTS hoặc INVALID_INPUT.
* **UC18-04**: WHEN quản lý sửa thông tin mã giảm giá hoặc chuyển trạng thái bật/ngừng áp
  dụng, THE system SHALL lưu thay đổi và ghi nhật ký đối chiếu; thay đổi SHALL NOT ảnh
  hưởng các đơn hàng đã đặt trước đó.
* **UC18-05**: WHERE người dùng không phải quản lý thực hiện tạo, sửa hoặc bật/ngừng mã
  giảm giá, THE system SHALL từ chối với lỗi AUTHORIZATION_DENIED.

### UC19 — Quản lý danh mục shipper

* **UC19-01**: THE system SHALL hiển thị cho quản lý danh sách shipper gồm tên, số điện
  thoại, trạng thái ("đang hoạt động" hoặc "ngừng hoạt động") và số đơn đang giao hiện
  tại; hỗ trợ tìm kiếm theo tên hoặc số điện thoại và lọc theo trạng thái.
* **UC19-02**: WHEN quản lý thêm mới hoặc cập nhật tên, số điện thoại của shipper với dữ
  liệu hợp lệ, THE system SHALL lưu thông tin shipper; cho phép chuyển shipper từ "ngừng
  hoạt động" sang "đang hoạt động".
* **UC19-03**: WHEN shipper không còn đơn nào đang được gán ở trạng thái "sẵn sàng" (chờ
  kho bàn giao) hoặc "đang giao" và quản lý yêu cầu chuyển sang "ngừng hoạt động" (ví dụ
  shipper nghỉ việc), THE system SHALL cập nhật trạng thái shipper sang "ngừng hoạt
  động".
* **UC19-04**: WHILE shipper vẫn còn ít nhất một đơn đang được gán ở trạng thái "sẵn
  sàng" hoặc "đang giao", THE system SHALL vô hiệu hóa thao tác ngừng hoạt động trên giao
  diện và nếu nhận yêu cầu từ chối với lỗi INVALID_STATE (yêu cầu gỡ shipper khỏi đơn
  chờ bàn giao hoặc hoàn tất đơn đang giao trước).
* **UC19-05**: THE system SHALL NOT xóa vĩnh viễn shipper đã từng được gán cho đơn hàng;
  WHERE người dùng không phải quản lý truy cập UC19, THE system SHALL từ chối với lỗi
  AUTHORIZATION_DENIED.

### UC20 — Cấu hình cửa hàng và khung giờ nhận hàng

* **UC20-01**: WHEN quản lý mở màn hình cấu hình cửa hàng (bố trí gọn trên một màn hình
  đơn giản), THE system SHALL hiển thị và cho phép cập nhật trực tiếp: thông tin người
  bán (tên, địa chỉ, số điện thoại, mã số thuế), thuế suất VAT (%), phí giao hàng cố
  định, mức giá trị đơn được miễn phí giao hàng (`free_shipping_min_amount`, để trống
  nếu tắt miễn phí giao hàng), và các mức khối lượng gói hiển thị để bán đối với sản
  phẩm theo `kg` (`weight_options_grams`, thêm/bỏ trực tiếp các mức tính bằng gam); mặc
  định khởi tạo VAT là `0%`, phí giao hàng là `0 đ`, miễn phí giao hàng cho đơn có giá
  trị từ `150.000 đ` trở lên và các mức khối lượng `100g, 500g, 1kg`.
* **UC20-02**: THE system SHALL hiển thị ngay trên cùng màn hình cấu hình danh sách
  khung giờ nhận hàng (`name`, `start_time`, `end_time`, `status`: "đang dùng" hoặc
  "ngừng dùng"), mặc định khởi tạo 12 khung giờ liên tiếp mỗi 1 tiếng từ `6:00–7:00`,
  `7:00–8:00`, ..., đến `17:00–18:00`.
* **UC20-03**: WHEN quản lý thêm mới hoặc sửa một khung giờ ở trạng thái "đang dùng", THE
  system SHALL kiểm tra `start_time < end_time`, tên không trùng (không phân biệt hoa
  thường) và khoảng thời gian không trùng hoặc chồng chéo lên bất kỳ khung giờ "đang dùng"
  nào khác (chạm biên liên tiếp như `6:00–7:00` và `7:00–8:00` là hợp lệ); WHERE vi phạm,
  THE system SHALL từ chối với lỗi TIME_SLOT_OVERLAP hoặc INVALID_INPUT.
* **UC20-04**: WHEN quản lý chuyển một khung giờ sang "ngừng dùng", THE system SHALL ẩn
  khung giờ đó khỏi danh sách chọn cho đơn mới, giữ nguyên hiển thị cho các đơn đã đặt
  trước đó; không cho xóa khung giờ đã có đơn hàng tham chiếu.
* **UC20-05**: THE system SHALL ghi nhật ký đối chiếu mọi thay đổi cấu hình cửa hàng;
  thay đổi VAT, phí giao hàng, mức miễn phí giao hàng, danh sách khối lượng gói hay
  thông tin cửa hàng SHALL NOT làm thay đổi đơn đã đặt hoặc hóa đơn đã "Issued".
* **UC20-06**: WHERE người dùng không phải quản lý truy cập UC20, THE system SHALL từ chối
  với lỗi AUTHORIZATION_DENIED.

### UC21 — Hủy đơn hàng

* **UC21-01**: WHEN khách hàng đã đăng nhập yêu cầu hủy đơn hàng của chính mình khi đơn
  đang ở trạng thái "mới" (trước khi nhân viên cửa hàng nhấn "Prepare Order") kèm lý do hủy,
  THE system SHALL chuyển đơn sang "đã hủy", ghi người hủy, thời điểm, lý do và nhật ký
  chuyển trạng thái.
* **UC21-02**: WHEN quản lý yêu cầu hủy một đơn đang ở trạng thái "mới" hoặc "đang chuẩn
  bị" (hoặc đơn đang bị kho `001-warehouse-management` báo `"thiếu hàng"` trước khi
  `"đã xuất kho"`, kể cả khi trước đó ở `"sẵn sàng"` nhưng bị quay về thiếu hàng do lô
  hỏng/cách ly) và yêu cầu xuất kho liên kết chưa chuyển sang `"đã xuất kho"`, kèm lý do
  hủy, THE system SHALL chuyển đơn sang "đã hủy", ghi người hủy, thời điểm, lý do và nhật
  ký chuyển trạng thái.
* **UC21-03**: WHEN đơn chuyển sang "đã hủy" (do hết hạn thanh toán 10 phút, khách hủy
  hoặc quản lý hủy), THE system SHALL cộng hoàn lại nguyên tử toàn bộ khối lượng/số lượng
  đã giữ của đơn vào tồn bán khả dụng, gỡ thẻ đơn khỏi bảng Kanban, và đồng bộ hủy/nhả giữ
  lô đối với yêu cầu xuất kho chưa xuất bên `001-warehouse-management` (nếu có).
* **UC21-04**: WHERE đơn được hủy có trạng thái thanh toán "đã thanh toán", THE system
  SHALL tự động tạo một yêu cầu hoàn tiền ở trạng thái "chờ hoàn tiền" bằng tổng cộng
  (`grand_total`) của đơn và chuyển trạng thái thanh toán của đơn sang "chờ hoàn tiền".
* **UC21-05**: WHERE khách hàng cố hủy đơn đã sang "đang chuẩn bị" trở đi, hoặc quản lý
  cố hủy đơn đã sang "sẵn sàng", "đang giao", "hoàn tất" hoặc kho đã "đã xuất kho", THE
  system SHALL từ chối với lỗi INVALID_STATE; WHERE nhân viên cửa hàng gửi yêu cầu hủy
  đơn, hoặc khách hủy đơn của người khác, THE system SHALL từ chối với lỗi
  AUTHORIZATION_DENIED.

### UC22 — Yêu cầu và duyệt trả hàng

* **UC22-01**: WHEN khách hàng đã đăng nhập gửi yêu cầu trả toàn bộ một đơn hàng của chính
  mình đã ở trạng thái "hoàn tất" trong vòng 24 giờ kể từ thời điểm hoàn tất (`completed_at`),
  kèm lý do trả hàng hợp lệ (ví dụ sản phẩm/thịt phát hiện hư hỏng hoặc lý do khác), THE
  system SHALL tạo yêu cầu trả hàng cho toàn bộ đơn ở trạng thái "chờ duyệt trả" và ghi
  nhật ký thao tác. Hệ thống SHALL NOT cho phép trả lẻ tẻ từng món hàng trong đơn.
* **UC22-02**: WHERE đơn chưa "hoàn tất", đã quá 24 giờ kể từ `completed_at`, hoặc đơn đã
  có yêu cầu trả hàng đang chờ duyệt hoặc đã duyệt, THE system SHALL từ chối với lỗi
  RETURN_WINDOW_EXPIRED hoặc INVALID_STATE.
* **UC22-03**: WHEN cửa hàng đã thực nhận lại toàn bộ hàng trả của đơn và quản lý duyệt
  yêu cầu trả hàng ở trạng thái "chờ duyệt trả", THE system SHALL chuyển yêu cầu sang "đã
  duyệt trả", chuyển trạng thái đơn sang "đã trả hàng", mở liên kết cho
  `001-warehouse-management` (`UC06`) lập phiếu nhận hàng trả theo mã đơn gốc; WHERE đơn
  có trạng thái thanh toán "đã thanh toán", THE system SHALL tự động tạo bản ghi hoàn
  tiền ở trạng thái "chờ hoàn tiền" bằng `grand_total` của đơn và cập nhật trạng thái
  thanh toán đơn sang "chờ hoàn tiền".
* **UC22-04**: WHEN quản lý từ chối yêu cầu trả hàng ở trạng thái "chờ duyệt trả" kèm lý
  do, THE system SHALL chuyển yêu cầu sang "bị từ chối trả", giữ nguyên trạng thái đơn
  "hoàn tất" và ghi người từ chối, thời điểm, lý do.
* **UC22-05**: WHERE nhân viên cửa hàng hoặc khách hàng thực hiện duyệt/từ chối trả hàng,
  THE system SHALL từ chối với lỗi AUTHORIZATION_DENIED.

### UC23 — Quản lý và xác nhận hoàn tiền

* **UC23-01**: THE system SHALL hiển thị cho quản lý danh sách các yêu cầu hoàn tiền (mã
  đơn, khách hàng, số tiền hoàn, lý do, nguồn phát sinh từ hủy đơn hay trả hàng, trạng
  thái "chờ hoàn tiền" hoặc "đã hoàn tiền", thời điểm tạo).
* **UC23-02**: WHEN quản lý bấm xác nhận "Đã hoàn tiền" trên một yêu cầu hoàn tiền đang ở
  trạng thái "chờ hoàn tiền" (khi đơn có yêu cầu hoàn tiền hợp lệ từ hủy đơn đã thanh toán
  hoặc yêu cầu trả hàng được duyệt), THE system SHALL chuyển yêu cầu hoàn tiền sang "đã hoàn
  tiền", chuyển trạng thái thanh toán của đơn sang "đã hoàn tiền", ghi người xác nhận, thời
  điểm và nhật ký đối chiếu; màn hình theo dõi đơn của khách hàng SHALL hiển thị rõ trạng
  thái thanh toán/hoàn tiền là "Đã hoàn tiền" (kèm trạng thái đơn tương ứng "Đã hủy — Đã
  hoàn tiền" hoặc "Đã trả hàng — Đã hoàn tiền").
* **UC23-03**: WHERE yêu cầu hoàn tiền đã ở "đã hoàn tiền", THE system SHALL từ chối thao
  tác lặp lại với lỗi INVALID_STATE; WHERE người dùng không phải quản lý truy cập hoặc
  xác nhận hoàn tiền, THE system SHALL từ chối với lỗi AUTHORIZATION_DENIED.

### Business Rules

* **BR-001 — Sản phẩm bán cho khách**: Chỉ sản phẩm có trạng thái kinh doanh đang mở bán
  (không bị tạm ngừng) và đã có giá bán từ `002-product-management` được hiển thị và đặt
  được (gồm cả sản phẩm đang bán còn hàng và sản phẩm đang mở bán nhưng tạm hết hàng).
  Sản phẩm "tạm ngừng" không xuất hiện trong bất kỳ danh sách, kết quả lọc, trang giá
  tốt hay chi tiết nào của khách.
* **BR-002 — Giá hiển thị**: Giá hiển thị của một sản phẩm là giá tốt nếu sản phẩm có
  giá tốt đang áp dụng theo BR-003, ngược lại là giá thường. Giá từ danh mục sản phẩm
  được tính theo mỗi `100g` với sản phẩm theo `kg` (`đ/100g`), và theo mỗi `khay` với sản
  phẩm theo đơn vị đếm `khay` (`đ/khay`).
* **BR-003 — Giá tốt, nhãn "Giá tốt" và lựa chọn giá**: Giá thường là giá bán hiện hành
  của sản phẩm trong danh mục sản phẩm (tính theo `100g` với `kg` hoặc `khay` với
  `khay`). Giá tốt (`special_offer`) là mức giá thấp hơn giá thường do Quản lý gán cho
  sản phẩm đang có hàng cận date HSD (`expiring_stock_available` tính bằng giá trị nhỏ
  hơn giữa `expiring_stock_quantity` từ `002-product-management` trừ tổng lượng ở
  `stock_reservation` trạng thái `"đang giữ"` của lựa chọn `"Giá tốt"` và tổng tồn bán
  khả dụng theo BR-004), áp dụng trong một thời hạn hiệu lực; tại một thời điểm một sản
  phẩm có tối đa một giá tốt đang áp dụng. Một giá tốt chỉ hợp lệ và được gắn nhãn "Giá
  tốt" khi đồng thời thỏa: sản phẩm đang mở bán, `expiring_stock_available >= đơn vị mua
  nhỏ nhất` (mức khối lượng gói nhỏ nhất đang cấu hình — mặc định `100g` — với `kg`,
  `1` với `khay`), mức giá tốt đang bật trong thời hạn hiệu lực (`valid_from <= hiện
  tại <= valid_to`), và `offer_price < giá thường hiện hành`. Khi lượng cận date khả
  dụng giảm xuống dưới đơn vị mua nhỏ nhất, giá tốt tự động không còn hiệu lực. Lựa chọn
  giá của một mặt hàng là "Giá thường" hoặc "Giá tốt"; lựa chọn "Giá tốt" chỉ hợp lệ khi
  giá tốt còn hiệu lực tại thời điểm tính tiền và tổng lượng đặt theo "Giá tốt" của sản
  phẩm không vượt quá `expiring_stock_available` (phần mua thêm từ hàng mới nhập phải
  chọn "Giá thường" trên dòng riêng).
* **BR-004 — Còn hàng**: Sản phẩm còn hàng khi đang bán và tồn bán khả dụng (tồn có thể
  xuất đọc từ `001-warehouse-management` trừ đi tổng lượng đang giữ chỗ cho các đơn của
  `004` chưa phân bổ lô bên kho) không nhỏ hơn đơn vị mua nhỏ nhất. Đơn vị mua nhỏ nhất
  là mức khối lượng gói nhỏ nhất đang cấu hình trong `weight_options_grams` (mặc định
  `100g`) với sản phẩm theo kg và `1` với sản phẩm theo đơn vị đếm. Sản phẩm đang bán
  nhưng không còn đủ tồn bán khả dụng hiển thị nhãn "Hết hàng" với giao diện màu xám
  và khóa không cho thêm vào giỏ, mua ngay hay đặt hàng.
* **BR-005 — Đơn giá và thành tiền của dòng hàng**: Với sản phẩm theo kg, đơn giá bằng
  giá đã chọn (tính theo mỗi `100g`) nhân khối lượng gói (g) chia 100, làm tròn đến số
  đồng gần nhất (phần lẻ từ 0,5 đồng trở lên làm tròn lên); thành tiền bằng đơn giá nhân
  số lượng. Với sản phẩm theo đơn vị đếm, đơn giá bằng giá đã chọn; thành tiền bằng đơn
  giá nhân số lượng. Cách sơ chế không làm thay đổi đơn giá. Mọi số tiền là số nguyên đồng.
* **BR-006 — Tổng tiền hàng**: Tổng tiền hàng (Subtotal) bằng tổng thành tiền của các
  dòng hàng.
* **BR-007 — Giảm giá**: Một đơn áp tối đa một mã giảm giá. Mã giảm giá áp dụng được khi
  đang áp dụng, còn trong thời hạn hiệu lực và tổng tiền hàng không nhỏ hơn mức đơn tối
  thiểu của mã (nếu có); không giới hạn số lượt dùng. Số tiền giảm bằng tổng tiền hàng
  nhân phần trăm giảm của mã, làm tròn đến số đồng gần nhất, không vượt mức giảm tối đa
  của mã (nếu có) và không vượt tổng tiền hàng.
* **BR-008 — VAT**: Thuế suất VAT là cài đặt chung của cửa hàng. VAT bằng (tổng tiền
  hàng trừ số tiền giảm) nhân thuế suất, làm tròn đến số đồng gần nhất.
* **BR-009 — Phí giao hàng, miễn phí giao hàng và tổng cộng**: Phí giao hàng (Delivery
  Fee) và mức giá trị đơn được miễn phí giao hàng (`free_shipping_min_amount`, mặc định
  `150.000 đ`) do Quản lý cấu hình tại `UC20`. Đơn nhận tại cửa hàng luôn có phí giao
  hàng bằng `0`. Với đơn giao tận nhà: nếu cửa hàng đang đặt `free_shipping_min_amount`
  và giá trị tiền hàng sau giảm giá (`subtotal - discount_amount`) đạt từ mức
  `free_shipping_min_amount` trở lên (`>= free_shipping_min_amount`, mặc định `150.000 đ`),
  phí giao hàng bằng `0`; ngược lại áp dụng mức phí giao hàng cố định của cửa hàng. Tổng
  cộng (Grand Total) bằng tổng tiền hàng trừ số tiền giảm, cộng VAT, cộng phí giao hàng.
  Tổng cộng là số tiền khách phải thanh toán.
* **BR-010 — Kiểm tra và giữ tồn khi đặt hàng**: Khi đặt hàng, hệ thống cộng dồn theo
  từng sản phẩm trên tất cả các dòng hàng của đơn:
  1) Tổng khối lượng/số lượng đặt của riêng các dòng chọn `"Giá tốt"` không được vượt
     `expiring_stock_available` theo BR-003 (ví dụ chỉ còn `100g` hàng cận date giá
     tốt và `10kg` hàng tươi thì chỉ được đặt tối đa `100g` ở dòng `"Giá tốt"`).
  2) Tổng khối lượng đặt (tính bằng gam từ tất cả các dòng của sản phẩm theo `kg`, quy
     đổi chia `1.000` sang `kg`) hoặc tổng số lượng đặt (với sản phẩm theo đơn vị đếm
     `khay`) không được vượt tổng tồn bán khả dụng theo BR-004 tại thời điểm đặt.
  Thiếu ở bất kỳ sản phẩm hoặc hạn mức Giá tốt nào thì hệ thống từ chối toàn bộ đơn
  với lỗi INSUFFICIENT_STOCK. Khi đặt đơn thành công (kể cả COD và đơn chuyển khoản
  chờ thanh toán 10 phút), hệ thống trừ/giữ ngay lượng đặt đó khỏi tồn bán khả dụng
  (và phần cận date Giá tốt tương ứng) trong cùng thao tác nguyên tử; khi thanh toán
  thất bại, quá hạn 10 phút hoặc đơn bị hủy, hệ thống cộng hoàn lại đúng lượng đó vào
  tồn bán khả dụng.
* **BR-011 — Chốt dữ liệu khi đặt hàng**: Đơn hàng lưu tại thời điểm đặt: tên sản phẩm,
  đơn vị tính, lựa chọn giá, đơn giá, khối lượng gói, khối lượng đặt, cách sơ chế, số
  lượng và thành tiền của từng dòng; số tiền giảm, VAT, phí giao hàng, tổng cộng; thông
  tin người nhận và nhận hàng. Thay đổi giá, tạm ngừng sản phẩm, sửa/ngừng giá tốt, mã
  giảm giá, VAT, phí giao hàng hay khung giờ sau đó không làm thay đổi đơn đã đặt. Dòng
  đơn và các thành phần tiền không sửa sau khi đặt.
* **BR-012 — Hình thức nhận hàng**: Hình thức nhận hàng có hai giá trị: giao tận nhà
  (hiển thị cho khách là "Giao tận nhà"; nhãn lọc của nhân viên và quản lý là "COD") và
  nhận tại cửa hàng (hiển thị cho khách là "Nhận tại cửa hàng"; nhãn lọc là "Pickup at
  store" trên màn hình nhân viên hoặc "In-store pickup" trên màn hình quản lý). Trong bộ
  lọc hình thức nhận hàng, nhãn "COD" chỉ các đơn giao tận nhà, bất kể đơn đã thanh toán
  trước hay sẽ thu tiền khi nhận.
* **BR-013 — Khung giờ nhận hàng**: Khung giờ nhận hàng là các khoảng thời gian trong
  ngày do cửa hàng cấu hình (`UC20`), không trùng tên và các khung giờ đang dùng không
  chồng chéo thời gian. Khách chọn một ngày và một khung giờ; chỉ chọn được khung giờ
  đang dùng và thời điểm bắt đầu (`start_time`) của khung giờ ở ngày đã chọn phải sau
  thời điểm đặt hàng tối thiểu 60 phút (`slot_start_datetime >= thời điểm đặt + 60 phút`).
* **BR-014 — Trạng thái đơn và luồng chuyển**: Đơn hàng có bảy trạng thái. Luồng chính
  của đơn nhận tại cửa hàng: mới (New) → đang chuẩn bị (Preparing) → sẵn sàng (Ready,
  chỉ sau khi kho hoàn tất đóng hàng lập phiếu xuất; kho bàn giao cho nhân viên cửa hàng
  theo `001 UC05-16` vẫn giữ đơn ở sẵn sàng) → hoàn tất (Completed, khi xác nhận khách
  đã nhận hàng sau khi kho đã xuất kho). Luồng chính của đơn giao tận nhà: mới → đang
  chuẩn bị → sẵn sàng (chỉ sau khi kho hoàn tất đóng hàng lập phiếu xuất; gán hoặc gỡ
  shipper tại bước này giữ nguyên trạng thái sẵn sàng) → đang giao (Out for Delivery,
  chuyển nguyên tử khi kho xác nhận bàn giao hàng cho đúng shipper được gán theo
  `001 UC05-17`) → hoàn tất. Luồng hủy và trả hàng: mới → đã hủy (Cancelled) khi quá hạn
  thanh toán 10 phút, khách hủy hoặc quản lý hủy; đang chuẩn bị → đã hủy khi quản lý hủy
  (trước khi kho xuất hàng); sẵn sàng → đã hủy chỉ khi kho `001` báo `"thiếu hàng"` do
  sự cố lô trước khi xuất kho; hoàn tất → đã trả hàng (Returned) khi khách gửi yêu cầu
  trả toàn bộ đơn trong 24 giờ và quản lý duyệt sau khi thực nhận lại hàng. Feature này
  không có chuyển trạng thái nào khác. Mỗi lần chuyển trạng thái (hoặc gán/gỡ shipper ở
  sẵn sàng) ghi một bản ghi nhật ký gồm trạng thái trước, trạng thái sau, thao tác,
  người thực hiện và thời điểm.
* **BR-015 — Trạng thái thanh toán và hoàn tiền**: Trạng thái thanh toán có bốn giá trị
  "chưa thanh toán", "đã thanh toán", "chờ hoàn tiền" và "đã hoàn tiền", độc lập với
  trạng thái đơn. Đơn thanh toán COD ở "chưa thanh toán" cho đến khi hoàn tất; đơn chuyển
  khoản VietQR/PayOS ở "chưa thanh toán" tối đa 10 phút (thực thi ở máy chủ theo
  `payment_expires_at`) và chuyển sang "đã thanh toán" khi xác nhận thanh toán thành
  công (từ nút demo chế độ sandbox PayOS hoặc nhân viên/quản lý xác nhận nhận tiền).
  Đơn "đã thanh toán" khi bị hủy hoặc được duyệt trả hàng sẽ chuyển sang "chờ hoàn tiền",
  và chuyển sang "đã hoàn tiền" khi quản lý xác nhận "Đã hoàn tiền" (giao diện theo dõi
  đơn của khách hiển thị trạng thái đơn là "Đã hủy — Đã hoàn tiền" hoặc "Đã trả hàng —
  Đã hoàn tiền"). Trên màn hình điều phối giao hàng, trạng thái thanh toán hiển thị là
  "Đã thanh toán", "COD", hoặc "Chưa thanh toán (VietQR)".
* **BR-016 — Chi tiết đơn**: Chi tiết một đơn gồm: mã đơn, thời điểm tạo, trạng thái, tên
  khách, số điện thoại, hình thức nhận hàng, địa chỉ giao hàng (nếu có), ngày và khung
  giờ nhận hàng, phương thức thanh toán, trạng thái thanh toán, mã giảm giá (nếu có), ghi
  chú, danh sách dòng hàng (tên sản phẩm, lựa chọn giá, khối lượng, cách sơ chế, đơn giá,
  số lượng đặt, số lượng/khối lượng thực xuất đối chiếu từ kho nếu có, thành tiền, trạng
  thái đã kiểm), tổng tiền hàng, số tiền giảm, VAT, phí giao hàng, tổng cộng, trạng thái
  hóa đơn, shipper đang được gán (nếu có), thông tin hủy (nếu đã hủy) và thông tin yêu
  cầu trả hàng/hoàn tiền (nếu có).
* **BR-017 — Nội dung hóa đơn**: Hóa đơn gồm các trường sau.
  * Loại chứng từ (Document Type): "Invoice".
  * Trạng thái (Status): "Preview" hoặc "Issued".
  * Thông tin người bán: tên, địa chỉ, số điện thoại, mã số thuế, lấy từ thông tin cửa
    hàng.
  * Thông tin người mua: tên, số điện thoại, hình thức nhận hàng, địa chỉ, lấy từ đơn;
    đơn nhận tại cửa hàng ghi địa chỉ "Nhận tại cửa hàng".
  * Chi tiết sản phẩm, mỗi mặt hàng một dòng: tên, cách sơ chế (sản phẩm bán theo
    `khay` ghi "Không áp dụng"), khối lượng (sản phẩm bán theo `khay` ghi "Không áp dụng"),
    đơn giá, số lượng đặt (kèm số lượng/khối lượng thực xuất đối chiếu từ kho nếu đã xuất),
    thành tiền.
  * Thông tin truy xuất của từng mặt hàng: danh sách các lô kho thực xuất cuối cùng của
    đơn từ phiếu xuất kho đã ở trạng thái `"đã xuất kho"` (`001 UC05-11`) gồm mã lô,
    ngày nhập và hạn sử dụng của từng lô (nhiều lô thì liệt kê đủ từng lô; riêng bản xem
    trước "Preview" khi kho chưa chốt `"đã xuất kho"` hiển thị "Chưa có"); hướng dẫn bảo
    quản, xuất xứ lấy từ dữ liệu sản phẩm.
  * Tổng tiền hàng (Subtotal); số tiền giảm (chỉ khi đơn có giảm giá); VAT; phí giao
    hàng (Delivery Fee); tổng cộng (Grand Total).
  * Phương thức và trạng thái thanh toán, ví dụ "VietQR — đã thanh toán", "COD — chưa
    thanh toán".
  * Mã đơn.
* **BR-018 — Một đơn một hóa đơn**: Mỗi đơn có tối đa một hóa đơn. Bản "Preview" không
  được lưu thành chứng từ; hóa đơn "Issued" không sửa, không xóa.
* **BR-019 — Mã đơn**: Mã đơn là duy nhất trên toàn hệ thống, do hệ thống tạo khi đặt
  hàng và có độ ngẫu nhiên đủ để không đoán trước được.
* **BR-020 — Đồng bộ kho và bán hàng**: Đặt hàng thành công (COD hoặc chuyển khoản chờ
  10 phút) trừ/giữ ngay lượng đặt khỏi tồn bán khả dụng; đơn chuyển khoản VietQR chỉ
  được coi là đơn đã xác nhận cho kho lập yêu cầu xuất kho sau khi đã xác nhận thanh
  toán. Thanh toán thất bại, quá hạn 10 phút hoặc hủy đơn cộng hoàn lại đúng lượng đó
  vào tồn bán khả dụng và đồng bộ hủy/nhả giữ lô đối với yêu cầu xuất kho chưa `"đã xuất
  kho"` bên `001-warehouse-management` (`001 UC05-19`). Chỉ sau khi kho `001` hoàn tất
  đóng hàng lập phiếu xuất `"chờ xuất"` (hoặc `"đã xuất kho"`), nhân viên cửa hàng mới
  được chuyển đơn sang `"sẵn sàng"` (`Prepare Items`); nếu sự cố cách ly/hết hạn bên
  `001` làm đơn bị chuyển `"thiếu hàng"`, đơn hiển thị cảnh báo `"Kho thiếu hàng"` để
  quản lý hủy đơn và hoàn tiền nếu đã thanh toán. Đơn giao tận nhà chỉ chuyển từ `"sẵn
  sàng"` sang `"đang giao"` trong cùng thao tác khi kho xác nhận bàn giao hàng cho đúng
  shipper đang gán (`001 UC05-17`); hóa đơn chỉ được xác nhận phát hành `"Issued"` sau
  khi phiếu xuất kho đã `"đã xuất kho"` (`001 UC05-11`). Tiền của đơn tính cố định theo
  khối lượng và số lượng đã đặt, không tính lại theo số lượng thực xuất của kho khi
  chênh lệch trong dung sai `±5%`; số thực xuất từ `001` được hiển thị để đối chiếu trên
  chi tiết đơn và hóa đơn. Trả toàn bộ đơn đã duyệt ở `UC22` liên kết với `UC06` của
  `001` để tiếp nhận hàng trả vào kho.
* **BR-021 — Hủy đơn và hoàn tồn**: Chỉ hủy đơn trước khi kho "đã xuất kho" và theo đúng
  quyền trạng thái (`Khách hàng` chỉ khi `"mới"`; `Quản lý` khi `"mới"`, `"đang chuẩn bị"`,
  hoặc đơn đang bị kho báo `"thiếu hàng"` trước khi `"đã xuất kho"`, không hủy đơn ở
  `"sẵn sàng"` bình thường trở đi; `Nhân viên cửa hàng` không được hủy). Hủy đơn luôn
  giải phóng giữ chỗ tồn kho và tạo yêu cầu hoàn tiền nếu đơn đã thanh toán.
* **BR-022 — Trả hàng toàn bộ trong 24 giờ**: Yêu cầu trả hàng chỉ áp dụng cho toàn bộ
  đơn (không trả từng món lẻ) trong vòng 24 giờ kể từ lúc hoàn tất, do khách gửi và
  Quản lý chỉ duyệt sau khi cửa hàng đã thực nhận lại toàn bộ hàng trả để bàn giao kho
  kiểm tra.

### Validation Rules

* **VR-001 — `Tên người nhận`**
  * Rule: `Bắt buộc, 1–100 ký tự sau khi bỏ khoảng trắng thừa ở hai đầu.`
  * Expected result: `Từ chối với INVALID_INPUT.`
* **VR-002 — `Số điện thoại`**
  * Rule: `Bắt buộc; 9–11 chữ số, cho phép ký tự + ở đầu.`
  * Expected result: `Từ chối với INVALID_INPUT.`
* **VR-003 — `Hình thức nhận hàng`**
  * Rule: `Giao tận nhà hoặc nhận tại cửa hàng.`
  * Expected result: `Từ chối với INVALID_INPUT.`
* **VR-004 — `Địa chỉ giao hàng`**
  * Rule: `Bắt buộc với đơn giao tận nhà, 5–255 ký tự sau khi bỏ khoảng trắng thừa ở
    hai đầu; không bắt buộc với đơn nhận tại cửa hàng.`
  * Expected result: `Từ chối với INVALID_INPUT.`
* **VR-005 — `Ngày và khung giờ nhận hàng`**
  * Rule: `Ngày nhận hàng hợp lệ (không ở quá khứ); khung giờ tồn tại và đang dùng; thời
    điểm bắt đầu (start_time) của khung giờ ở ngày đã chọn phải sau thời điểm đặt hàng
    tối thiểu 60 phút.`
  * Expected result: `Từ chối với TIME_SLOT_UNAVAILABLE.`
* **VR-006 — `Phương thức thanh toán`**
  * Rule: `COD hoặc VietQR.`
  * Expected result: `Từ chối với INVALID_INPUT.`
* **VR-007 — `Mã giảm giá`**
  * Rule: `Không bắt buộc; bỏ khoảng trắng thừa ở hai đầu (nếu rỗng sau khi bỏ khoảng
    trắng thì coi như không nhập mã), 1–50 ký tự.`
  * Expected result: `Không từ chối đơn; báo mã không áp dụng được với
    DISCOUNT_CODE_INVALID.`
* **VR-008 — `Ghi chú`**
  * Rule: `Không bắt buộc, tối đa 500 ký tự.`
  * Expected result: `Từ chối với INVALID_INPUT.`
* **VR-009 — `Lựa chọn giá`**
  * Rule: `"Giá thường" hoặc "Giá tốt"; "Giá tốt" chỉ nhận khi sản phẩm có hàng cận hạn
    khả dụng đạt từ đơn vị mua tối thiểu trở lên (expiring_stock_available >= mức khối
    lượng gói nhỏ nhất đang cấu hình — mặc định 100g — với kg, hoặc >= 1 với khay) và
    giá tốt còn hiệu lực, nhỏ hơn giá thường tại thời điểm tính tiền.`
  * Expected result: `Từ chối với OFFER_NOT_AVAILABLE.`
* **VR-010 — `Khối lượng`**
  * Rule: `Thuộc một trong các mức khối lượng gói đang cấu hình mở bán của cửa hàng
    (weight_options_grams, mặc định 100, 500 hoặc 1000 gam) với sản phẩm loại "thịt cắt"
    bán theo kg; không áp dụng và không được truyền giá trị khác rỗng với sản phẩm bán
    theo khay.`
  * Expected result: `Từ chối với INVALID_INPUT.`
* **VR-011 — `Cách sơ chế`**
  * Rule: `"Nguyên miếng" hoặc "Thái lát" với sản phẩm loại "thịt cắt" bán theo kg; không
    áp dụng và không được truyền giá trị khác rỗng với sản phẩm bán theo khay.`
  * Expected result: `Từ chối với INVALID_INPUT.`
* **VR-012 — `Số lượng`**
  * Rule: `Số nguyên từ 1 đến 99 cho mỗi lần gửi và tổng số lượng của một dòng trong giỏ
    hàng sau khi cộng gộp cũng phải từ 1 đến 99.`
  * Expected result: `Từ chối với INVALID_INPUT.`
* **VR-013 — `Sản phẩm của dòng hàng`**
  * Rule: `Sản phẩm tồn tại và đang bán.`
  * Expected result: `Từ chối với PRODUCT_NOT_FOUND.`
* **VR-014 — `Tồn khi thêm vào giỏ hoặc mua ngay`**
  * Rule: `Sản phẩm còn hàng theo BR-004.`
  * Expected result: `Từ chối với PRODUCT_NOT_AVAILABLE.`
* **VR-015 — `Tồn khi đặt hàng`**
  * Rule: `Theo BR-010.`
  * Expected result: `Từ chối với INSUFFICIENT_STOCK.`
* **VR-016 — `Giỏ hàng`**
  * Rule: `Tối đa 50 dòng.`
  * Expected result: `Từ chối với CART_FULL.`
* **VR-017 — `Trạng thái đơn khi thao tác`**
  * Rule: `Theo luồng chuyển trạng thái ở BR-014.`
  * Expected result: `Từ chối với INVALID_STATE.`
* **VR-018 — `Mã đơn khi tra cứu`**
  * Rule: `Không bắt buộc khi xem danh sách; khi tìm theo mã, 1–50 ký tự.`
  * Expected result: `Từ chối với INVALID_INPUT.`
* **VR-019 — `Từ khóa tìm kiếm`**
  * Rule: `Không bắt buộc; khi có giá trị sau khi bỏ khoảng trắng thừa ở hai đầu, 1–100
    ký tự.`
  * Expected result: `Từ chối với INVALID_INPUT.`
* **VR-020 — `Danh sách dòng hàng khi đặt hàng`**
  * Rule: `Bắt buộc có ít nhất 1 dòng hàng hợp lệ.`
  * Expected result: `Từ chối với INVALID_INPUT.`
* **VR-021 — `Thông tin giá tốt (UC17)`**
  * Rule: `Sản phẩm đang mở bán và expiring_stock_available >= đơn vị mua tối thiểu (mức
    khối lượng gói nhỏ nhất đang cấu hình — mặc định 100g — với kg, 1 với khay);
    offer_price là số nguyên dương nhỏ hơn giá thường hiện hành; valid_from < valid_to;
    không chồng khoảng thời gian với giá tốt khác đang hoạt động của cùng sản phẩm.`
  * Expected result: `Từ chối với INVALID_INPUT hoặc OFFER_OVERLAP.`
* **VR-022 — `Thông tin mã giảm giá (UC18)`**
  * Rule: `code bắt buộc 1–50 ký tự (chữ cái, chữ số, gạch nối, gạch dưới), duy nhất không
    phân biệt hoa thường; percent từ 1 đến 100; min_order_amount và max_discount_amount
    (nếu có) >= 0; valid_from < valid_to.`
  * Expected result: `Từ chối với INVALID_INPUT hoặc DISCOUNT_CODE_EXISTS.`
* **VR-023 — `Thông tin shipper (UC19)`**
  * Rule: `Tên shipper bắt buộc 1–100 ký tự; số điện thoại hợp lệ theo VR-002.`
  * Expected result: `Từ chối với INVALID_INPUT.`
* **VR-024 — `Cấu hình cửa hàng và khung giờ (UC20)`**
  * Rule: `vat_rate từ 0 đến 100; delivery_fee là số nguyên >= 0;
    free_shipping_min_amount không bắt buộc (nếu có là số nguyên >= 0);
    weight_options_grams có từ 1 đến 10 mức khối lượng nguyên dương không trùng nhau
    (50–10000 gam); thông tin người bán hợp lệ; khung giờ có tên duy nhất không phân
    biệt hoa thường, start_time < end_time, không trùng hoặc chồng chéo với khung giờ
    đang dùng khác.`
  * Expected result: `Từ chối với INVALID_INPUT hoặc TIME_SLOT_OVERLAP.`
* **VR-025 — `Lý do hủy đơn, trả hàng, từ chối trả (UC21, UC22)`**
  * Rule: `Bắt buộc, 1–500 ký tự sau khi bỏ khoảng trắng thừa ở hai đầu.`
  * Expected result: `Từ chối với INVALID_INPUT.`
* **VR-026 — `Thời hạn yêu cầu trả hàng (UC22)`**
  * Rule: `Đơn ở trạng thái "hoàn tất" và thời điểm gửi yêu cầu không quá 24 giờ kể từ
    completed_at.`
  * Expected result: `Từ chối với RETURN_WINDOW_EXPIRED hoặc INVALID_STATE.`

---

## 4. Non-functional Requirements

### Performance

* **NFR-001**: Danh sách sản phẩm, trang giá tốt, lọc và sắp xếp (UC01, UC02) với tối đa
  2.000 sản phẩm có thời gian phản hồi P95 không quá 1 giây.
* **NFR-002**: Tính tiền mặt hàng, giỏ hàng và đặt hàng (UC04 đến UC07) có thời gian
  phản hồi P95 không quá 2 giây.
* **NFR-003**: Bảng Kanban, tìm kiếm, lọc đơn hàng, điều phối giao hàng, phát hành hóa
  đơn và các thao tác quản trị (UC09 đến UC23) với tối đa 100.000 đơn có thời gian phản
  hồi P95 không quá 2 giây.

### Security

* **NFR-004**: Mọi thao tác đặt hàng/xem/hủy/trả đơn của khách hàng và mọi thao tác của
  nhân viên cửa hàng, quản lý được kiểm tra phiên đăng nhập và quyền ở phía máy chủ trước
  khi đọc hoặc thay đổi dữ liệu; ẩn thao tác trên giao diện không thay thế kiểm tra quyền.
* **NFR-005**: Mọi thành phần tiền của giỏ hàng, đơn hàng và hoàn tiền được tính ở phía
  máy chủ; hệ thống không sử dụng số tiền do phía khách gửi lên.
* **NFR-006**: Khách hàng chỉ xem, hủy hoặc gửi yêu cầu trả đối với các đơn hàng có
  `customer_id` khớp với tài khoản đang đăng nhập từ phiên ở máy chủ.
* **NFR-007**: Yêu cầu làm thay đổi dữ liệu gửi từ trình duyệt (đặt hàng, xác nhận thanh
  toán, chuyển trạng thái đơn, đánh dấu mặt hàng, gán/gỡ shipper, phát hành hóa đơn, quản
  lý giá tốt/mã giảm giá/shipper/cấu hình, hủy đơn, trả hàng, xác nhận hoàn tiền) được
  bảo vệ chống giả mạo yêu cầu (CSRF) theo Constitution ARCH-006.
* **NFR-008**: Mỗi lần chuyển trạng thái đơn, gán/gỡ shipper, xác nhận thanh toán, phát
  hành hóa đơn, tạo/sửa/ngừng giá tốt và mã giảm giá, thay đổi cấu hình cửa hàng, hủy
  đơn, duyệt/từ chối trả hàng và xác nhận hoàn tiền ghi rõ người thực hiện và thời điểm.
  Nhật ký hệ thống không ghi thông tin nhạy cảm hay dữ liệu cá nhân ngoài phạm vi cần thiết.

### Reliability

* **NFR-009**: Đặt hàng lưu đơn hàng, toàn bộ dòng đơn và lượng giữ hàng vào tồn bán khả
  dụng như một thao tác nguyên tử: hoặc tất cả thành công, hoặc không có gì thay đổi.
* **NFR-010**: Khi hai người dùng hoặc tác nhân (kể cả tác vụ máy chủ tự động quét hết
  hạn phiên thanh toán 10 phút) cùng thao tác trên một đơn (Prepare Order, Prepare Items,
  phát hành hóa đơn, gán hoặc gỡ shipper, hoàn tất đơn, hủy đơn, xác nhận thanh toán,
  duyệt trả hàng, xác nhận hoàn tiền), chỉ một thao tác thành công; thao tác còn lại
  nhận INVALID_STATE (hoặc hóa đơn đã phát hành theo BR-018) và đơn, tồn giữ chỗ luôn
  nhất quán. Thời hạn 10 phút và làm mới QR 5 phút luôn được máy chủ kiểm tra theo
  `payment_expires_at` ngay cả khi khách đóng trình duyệt.
* **NFR-011**: Bản ghi nhật ký chuyển trạng thái, nhật ký khuyến mãi/cấu hình và hóa đơn
  đã phát hành không bị mất hoặc thay đổi bởi lỗi xảy ra sau đó.
* **NFR-012**: Thao tác ghi thất bại để lại dữ liệu đơn hàng, tồn giữ chỗ, hóa đơn và
  nhật ký như trước khi thao tác.

### Availability / Scalability

* **NFR-013**: Feature hỗ trợ tối đa 2.000 sản phẩm, 100.000 đơn và 50 khách đặt hàng
  cùng lúc mà vẫn đạt NFR-001 đến NFR-003.
* **NFR-014**: N/A — tính sẵn sàng do hạ tầng chung của hệ thống quyết định; feature này
  không có yêu cầu riêng.

### Other Constraints

* **NFR-015**: Tiền hiển thị bằng Việt Nam Đồng, không có số thập phân, có dấu phân
  cách hàng nghìn; giá sản phẩm theo `kg` hiển thị kèm đơn vị `đ/100g` và sản phẩm theo
  `khay` hiển thị kèm đơn vị `đ/khay`. Khối lượng của sản phẩm theo `kg` hiển thị bằng
  `g` khi dưới 1 kg (ví dụ 100g, 500g) và bằng `kg` từ 1 kg trở lên (ví dụ 1kg,
  1,500kg).
* **NFR-016**: Ngày và thời điểm hiển thị theo giờ địa phương tại Việt Nam (UTC+7).
* **NFR-017**: Thông báo lỗi hiển thị bằng tiếng Việt, nêu rõ thao tác hoặc trường bị từ
  chối; không hiển thị chi tiết kỹ thuật nội bộ.

---

## 5. Data Model

`order` (đơn hàng):
`id, code, customer_id, status (mới, đang chuẩn bị, sẵn sàng, đang giao, hoàn tất, đã
hủy, đã trả hàng), customer_name, customer_phone, fulfillment_method (giao tận nhà, nhận
tại cửa hàng), delivery_address, receive_date, time_slot_id, payment_method (COD,
VietQR), payment_status (chưa thanh toán, đã thanh toán, chờ hoàn tiền, đã hoàn tiền),
payment_confirmed_by, paid_at, payment_expires_at, qr_refreshed_at, discount_code,
discount_amount, subtotal, vat_rate, vat_amount, delivery_fee, grand_total, note,
shipper_id, assigned_by, assigned_at, completed_by, completed_at, cancel_reason,
cancelled_by, cancelled_at, lines (id, product_id, product_name, product_unit,
price_option (giá thường, giá tốt), weight_grams (giá trị thuộc weight_options_grams tại
thời điểm đặt như 100, 500, 1000 hoặc null với khay),
preparation_method (nguyên miếng, thái lát, không áp dụng), unit_price, quantity,
ordered_weight (tính bằng gam = weight_grams * quantity với kg; null với khay),
actual_weight_or_quantity (chỉ đọc từ 001 để đối chiếu), subtotal, is_checked,
checked_by, checked_at), created_at`.
Persistent. Ràng buộc: `code` duy nhất; `customer_id` bắt buộc thuộc tài khoản khách hàng;
`grand_total` bằng `subtotal` trừ `discount_amount` cộng `vat_amount` cộng `delivery_fee`;
một đơn có nhiều nhất một hóa đơn. Dòng đơn và các thành phần tiền không sửa sau khi đặt.

`stock_reservation` (giữ chỗ tồn bán khả dụng theo đơn):
`id, order_id, product_id, price_option (giá thường, giá tốt), reserved_amount (gam
với kg; đơn vị đếm với khay), status (đang giữ, đã chuyển kho, đã hoàn trả),
created_at, released_at`.
Persistent. Tạo nguyên tử khi đặt đơn thành công; phần có `price_option = giá tốt` được
trừ vào `expiring_stock_available` và toàn bộ bản ghi `đang giữ` được trừ vào tổng
tồn bán khả dụng; chuyển `đã hoàn trả` và cộng lại tồn bán khả dụng khi hết hạn 10 phút
thanh toán, thanh toán thất bại hoặc hủy đơn; chuyển `đã chuyển kho` khi
`001-warehouse-management` đã giữ/xuất lô tương ứng.

`cart` (giỏ hàng):
`customer_id (nullable với giỏ tạm của guest), items (product_id, price_option,
weight_grams, preparation_method, quantity)`.
Runtime-only cho guest trên thiết bị và persistent/session-bound theo `customer_id` cho
khách đã đăng nhập; giỏ tạm của guest được gộp vào giỏ của tài khoản khi đăng nhập và
giỏ chỉ bị xóa khi đặt hàng thành công từ giỏ hàng (không bị xóa hay thay đổi khi dùng
"Mua ngay"). Mọi thành tiền hiển thị của giỏ được tính lại ở phía máy chủ theo dữ liệu
hiện hành.

`order_status_log` (nhật ký chuyển trạng thái đơn):
`id, order_id, from_status, to_status, action (Prepare Order, Prepare Items, gán shipper,
gỡ shipper, kho bàn giao shipper, xác nhận bàn giao, xác nhận đã giao, xác nhận thanh
toán, hủy đơn, quá hạn thanh toán, yêu cầu trả hàng, duyệt trả hàng, từ chối trả hàng,
xác nhận hoàn tiền), shipper_id (với gán, gỡ shipper, kho bàn giao shipper), reason (với
hủy/trả), actor_id, created_at`.
Persistent. Chỉ thêm, không sửa, không xóa. Với `action` là `gán shipper`, `gỡ shipper`,
`xác nhận thanh toán` hoặc `xác nhận hoàn tiền` không làm đổi trạng thái đơn,
`from_status` và `to_status` ghi nhận trạng thái hiện tại của đơn.

`invoice` (hóa đơn):
`id, order_id, order_code, document_type (Invoice), status (Issued), seller (name,
address, phone, tax_id), buyer (name, phone, fulfillment_method, address), lines
(product_name, preparation_method, weight_grams, unit_price, quantity,
actual_exported_amount, subtotal, batches (batch_code, entry_date, expiry_date),
storage_instructions, origin), subtotal, discount_amount, vat_amount, delivery_fee,
grand_total, payment_method, payment_status, issued_by, issued_at`.
Persistent. Mỗi đơn tối đa một hóa đơn; không sửa, không xóa sau khi phát hành. Lưu giá
trị của đơn và sản phẩm tại thời điểm phát hành.

`special_offer` (giá tốt cho sản phẩm cận hạn):
`id, product_id, offer_price, valid_from, valid_to, status (đang áp dụng, đã ngừng),
created_by, created_at, updated_by, updated_at`.
Persistent. Ràng buộc: chỉ tạo cho sản phẩm đang mở bán có `expiring_stock_available >=
đơn vị mua tối thiểu`; không chồng khoảng thời gian hoạt động trên cùng `product_id`.

`discount_code` (mã giảm giá):
`id, code, percent, max_discount_amount, min_order_amount, valid_from, valid_to,
status (đang áp dụng, ngừng áp dụng), created_by, created_at, updated_by, updated_at`.
Persistent. Ràng buộc: `code` duy nhất không phân biệt chữ hoa chữ thường.

`promotion_audit_log` (nhật ký khuyến mãi và cấu hình):
`id, target_type (special_offer, discount_code, store_setting, time_slot), target_id,
action (tạo, sửa, bật/ngừng), before_value, after_value, actor_id, created_at`.
Persistent. Chỉ thêm, không sửa, không xóa.

`shipper`:
`id, name, phone, status (đang hoạt động, ngừng hoạt động), created_at, updated_at`.
Persistent. Không xóa vĩnh viễn khi đã có đơn tham chiếu.

`store_setting` (cài đặt cửa hàng):
`id, seller_name, seller_address, seller_phone, tax_id, vat_rate, delivery_fee,
free_shipping_min_amount, weight_options_grams, updated_by, updated_at`.
Persistent. Mặc định khởi tạo `vat_rate = 0`, `delivery_fee = 0`,
`free_shipping_min_amount = 150000`, `weight_options_grams = [100, 500, 1000]`.

`time_slot` (khung giờ nhận hàng):
`id, name, start_time, end_time, status (đang dùng, ngừng dùng), created_at,
updated_at`.
Persistent. Mặc định khởi tạo 12 khung giờ liên tiếp mỗi 1 tiếng từ `6:00–7:00` đến
`17:00–18:00`. Ràng buộc: các khung giờ `đang dùng` không trùng tên và không chồng chéo
thời gian.

`return_request` (yêu cầu trả toàn bộ đơn):
`id, order_id, customer_id, reason, status (chờ duyệt trả, đã duyệt trả, bị từ chối trả),
decision_reason, decided_by, decided_at, created_at`.
Persistent. Mỗi đơn tối đa một yêu cầu đang chờ duyệt hoặc đã duyệt.

`refund` (yêu cầu hoàn tiền):
`id, order_id, return_request_id, amount, reason, source (hủy đơn, trả hàng), status
(chờ hoàn tiền, đã hoàn tiền), confirmed_by, confirmed_at, created_at`.
Persistent. Mỗi đơn tối đa một hoàn tiền cho cùng sự kiện hủy/trả.

Dữ liệu chỉ đọc từ feature khác (feature này không tạo, không sửa):

* `product`, `product_document` (002-product-management): tên, đơn vị tính (`kg`, `khay`),
  giá bán (tính theo `100g` với `kg` hoặc `khay` với `khay`), tồn hàng giá tốt sắp hết hạn
  (`expiring_stock_quantity`), trạng thái bán (`đang bán`, `tạm ngừng`), mô tả, nguồn gốc,
  hướng dẫn bảo quản, hình ảnh, tài liệu.
* Tồn kho (001-warehouse-management): tồn có thể xuất theo sản phẩm; dữ liệu thực xuất
  cuối cùng từ phiếu xuất kho đã ở trạng thái `"đã xuất kho"` (mã lô, ngày nhập, hạn sử
  dụng, số lượng thực xuất) và trạng thái yêu cầu/phiếu xuất kho của đơn.
* Tài khoản và hồ sơ người dùng (003-authentication và module hồ sơ): danh tính
  (`user_id` / `customer_id`), vai trò (`khách hàng`, `nhân viên cửa hàng`, `quản lý`) và
  thông tin nhận hàng mặc định của khách hàng (nếu có).

## 6. Error Handling

### ERR-001 — AUTHORIZATION_DENIED

* Condition: `Người dùng không có vai trò hoặc quyền sở hữu phù hợp với thao tác: nhân
  viên kho truy cập màn hình bán hàng; nhân viên cửa hàng mở điều phối, gán/gỡ shipper,
  xác nhận đã giao, sửa giá tốt/mã giảm giá, quản lý shipper, sửa cấu hình cửa hàng, hủy
  đơn, duyệt trả hàng hoặc xác nhận hoàn tiền; khách hàng thao tác trên đơn của khách
  khác.`
* System response: `Từ chối, không đọc hay thay đổi dữ liệu; trả mã lỗi
  AUTHORIZATION_DENIED kèm thông báo "Bạn không có quyền thực hiện thao tác này".`
* Retry / recovery: `Không tự thử lại; đăng nhập bằng tài khoản có vai trò phù hợp.`

### ERR-002 — INVALID_INPUT

* Condition: `Thiếu hoặc sai định dạng trường bắt buộc: tên người nhận, số điện thoại,
  hình thức nhận hàng, địa chỉ giao hàng, phương thức thanh toán, ghi chú, lựa chọn giá,
  khối lượng, cách sơ chế, số lượng, mã đơn khi tìm, từ khóa tìm kiếm, thông tin giá tốt,
  mã giảm giá, shipper, cấu hình cửa hàng, khung giờ, lý do hủy/trả/từ chối.`
* System response: `Từ chối toàn bộ thao tác; trả INVALID_INPUT kèm trường bị lỗi.`
* Retry / recovery: `Người dùng bổ sung hoặc sửa trường bị lỗi rồi gửi lại.`

### ERR-003 — INVALID_STATE

* Condition: `Thao tác không phù hợp với trạng thái hoặc hình thức của đơn/đối tượng:
  Prepare Order trên đơn không ở "mới"; đánh dấu mặt hàng trên đơn không ở "đang chuẩn
  bị"; Prepare Items trên đơn không ở "đang chuẩn bị" hoặc kho chưa hoàn tất đóng hàng
  lập phiếu xuất; xác nhận phát hành hóa đơn mới khi đơn ở "mới", "đang chuẩn bị", "đã
  hủy", "đã trả hàng" hoặc kho chưa chốt phiếu xuất sang "đã xuất kho"; xác nhận đã nhận
  tiền VietQR cho đơn COD hoặc đơn đã hủy/hết hạn 10 phút; gán shipper cho đơn nhận tại
  cửa hàng, không ở "sẵn sàng" hoặc đã có shipper; gỡ shipper cho đơn đã sang "đang
  giao", không ở "sẵn sàng" hoặc chưa có shipper; xác nhận bàn giao cho khách đối với
  đơn không phải nhận tại cửa hàng, không ở "sẵn sàng" hoặc kho chưa xác nhận "đã xuất
  kho"; xác nhận đã giao cho đơn không phải giao tận nhà, không ở "đang giao" hoặc kho
  chưa xác nhận "đã xuất kho"; ngừng hoạt động shipper đang còn đơn được gán ở "sẵn
  sàng" hoặc "đang giao"; khách hủy đơn không ở "mới"; quản lý hủy đơn ở "sẵn sàng" bình
  thường trở đi hoặc kho đã "đã xuất kho"; duyệt/từ chối trả đơn không ở "chờ duyệt
  trả"; xác nhận hoàn tiền cho yêu cầu không ở "chờ hoàn tiền".`
* System response: `Từ chối, không thay đổi dữ liệu; trả INVALID_STATE kèm trạng thái
  hiện tại và làm mới thông tin hiển thị.`
* Retry / recovery: `Người dùng xem lại trạng thái mới nhất và chọn thao tác phù hợp.`

### ERR-004 — PRODUCT_NOT_FOUND

* Condition: `Sản phẩm không tồn tại hoặc ở trạng thái tạm ngừng khi khách mở chi tiết,
  thêm vào giỏ, mua ngay hoặc đặt hàng.`
* System response: `Từ chối; trả PRODUCT_NOT_FOUND và không hiển thị dữ liệu sản phẩm.`
* Retry / recovery: `Khách chọn sản phẩm đang bán trong danh mục.`

### ERR-005 — PRODUCT_NOT_AVAILABLE

* Condition: `Sản phẩm đang bán nhưng hết hàng khi khách thêm vào giỏ, mua ngay hoặc đặt
  hàng.`
* System response: `Từ chối thao tác với mặt hàng đó; trả PRODUCT_NOT_AVAILABLE kèm tên
  sản phẩm.`
* Retry / recovery: `Khách chọn sản phẩm khác hoặc bật lọc "Chỉ còn hàng".`

### ERR-006 — OFFER_NOT_AVAILABLE

* Condition: `Lựa chọn giá "Giá tốt" cho sản phẩm không đủ hàng cận hạn khả dụng tối
  thiểu (mức khối lượng gói nhỏ nhất đang cấu hình — mặc định 100g — với kg, 1 với khay)
  hoặc không có giá tốt hợp lệ tại thời điểm tính tiền.`
* System response: `Từ chối thao tác với mặt hàng đó; trả OFFER_NOT_AVAILABLE kèm tên
  sản phẩm.`
* Retry / recovery: `Khách chọn lại "Giá thường".`

### ERR-007 — INSUFFICIENT_STOCK

* Condition: `Tổng khối lượng hoặc tổng số lượng đặt của một sản phẩm vượt tổng tồn bán
  khả dụng, hoặc phần đặt với "Giá tốt" vượt quá lượng hàng cận hạn khả dụng tại thời
  điểm đặt hàng.`
* System response: `Từ chối toàn bộ đơn; trả INSUFFICIENT_STOCK kèm tên sản phẩm, số
  lượng đặt và tồn khả dụng (hoặc tồn cận hạn khả dụng cho Giá tốt).`
* Retry / recovery: `Khách giảm số lượng, chuyển phần vượt sang dòng "Giá thường" hoặc
  bỏ dòng hàng rồi đặt lại.`

### ERR-008 — ORDER_NOT_FOUND

* Condition: `Mã đơn không tồn tại khi khách hàng tìm/mở đơn hàng.`
* System response: `Trả ORDER_NOT_FOUND kèm thông báo "Không tìm thấy đơn".`
* Retry / recovery: `Khách kiểm tra lại mã đơn trong danh sách đơn của mình.`

### ERR-009 — TIME_SLOT_UNAVAILABLE

* Condition: `Ngày nhận hàng không hợp lệ hoặc khung giờ nhận hàng không đang dùng, hoặc
  thời điểm bắt đầu (start_time) của khung giờ ở ngày đã chọn cách thời điểm đặt hàng
  dưới 60 phút.`
* System response: `Từ chối toàn bộ đơn; trả TIME_SLOT_UNAVAILABLE kèm khung giờ bị
  lỗi.`
* Retry / recovery: `Khách chọn khung giờ khác cách thời điểm đặt ít nhất 60 phút.`

### ERR-010 — PAYMENT_PENDING

* Condition: `Nhấn "Prepare Order" hoặc gán shipper cho đơn thanh toán VietQR chưa được
  xác nhận đã nhận tiền.`
* System response: `Từ chối thao tác; trả PAYMENT_PENDING kèm mã đơn.`
* Retry / recovery: `Xác nhận đã nhận tiền của đơn rồi thực hiện lại.`

### ERR-011 — SHIPPER_NOT_AVAILABLE

* Condition: `Shipper được chọn không tồn tại hoặc không còn hoạt động.`
* System response: `Từ chối, không gán; trả SHIPPER_NOT_AVAILABLE.`
* Retry / recovery: `Quản lý chọn shipper đang hoạt động.`

### ERR-012 — ITEMS_NOT_CHECKED

* Condition: `Gửi "Prepare Items" khi còn mặt hàng chưa được đánh dấu.`
* System response: `Từ chối, không chuyển trạng thái; trả ITEMS_NOT_CHECKED kèm số mặt
  hàng chưa đánh dấu.`
* Retry / recovery: `Đánh dấu đủ các mặt hàng còn lại rồi gửi lại.`

### ERR-013 — DISCOUNT_CODE_INVALID

* Condition: `Mã giảm giá không tồn tại, đang ngừng áp dụng, đã hết hạn, hoặc tổng tiền
  hàng thấp hơn mức đơn tối thiểu của mã.`
* System response: `Báo mã không áp dụng được kèm lý do; số tiền giảm bằng 0; không chặn
  việc đặt hàng.`
* Retry / recovery: `Khách nhập mã khác hoặc tiếp tục đặt hàng không kèm giảm giá.`

### ERR-014 — UNAUTHENTICATED

* Condition: `Người dùng chưa đăng nhập thực hiện đặt hàng, vào bước thanh toán, xem đơn
  hàng, hủy đơn, yêu cầu trả hàng hoặc truy cập các chức năng nội bộ.`
* System response: `Từ chối thao tác; trả UNAUTHENTICATED và giao diện thông báo yêu cầu
  đăng nhập kèm nút điều hướng sang màn hình đăng nhập.`
* Retry / recovery: `Đăng nhập tài khoản (hoặc đăng ký / đặt lại mật khẩu) rồi tiếp tục.`

### ERR-015 — CART_FULL

* Condition: `Giỏ hàng đã có 50 dòng và khách thêm một dòng mới khác.`
* System response: `Từ chối thêm; trả CART_FULL.`
* Retry / recovery: `Khách xóa bớt dòng trong giỏ.`

### ERR-016 — OFFER_OVERLAP

* Condition: `Tạo hoặc sửa giá tốt có khoảng thời gian trùng hoặc chồng lấn với một giá
  tốt khác đang hoạt động của cùng sản phẩm.`
* System response: `Từ chối, không lưu; trả OFFER_OVERLAP.`
* Retry / recovery: `Quản lý chọn khoảng thời gian khác hoặc ngừng giá tốt cũ trước.`

### ERR-017 — DISCOUNT_CODE_EXISTS

* Condition: `Tạo hoặc sửa mã giảm giá trùng mã code (không phân biệt hoa thường) với mã
  khác đã tồn tại.`
* System response: `Từ chối, không lưu; trả DISCOUNT_CODE_EXISTS.`
* Retry / recovery: `Quản lý nhập mã khác.`

### ERR-018 — TIME_SLOT_OVERLAP

* Condition: `Tạo hoặc sửa khung giờ nhận hàng "đang dùng" trùng tên hoặc chồng chéo
  khoảng thời gian với khung giờ "đang dùng" khác.`
* System response: `Từ chối, không lưu; trả TIME_SLOT_OVERLAP.`
* Retry / recovery: `Quản lý điều chỉnh tên hoặc khoảng thời gian không chồng chéo.`

### ERR-019 — RETURN_WINDOW_EXPIRED

* Condition: `Khách hàng gửi yêu cầu trả đơn khi đã quá 24 giờ kể từ thời điểm đơn hoàn
  tất.`
* System response: `Từ chối yêu cầu trả hàng; trả RETURN_WINDOW_EXPIRED.`
* Retry / recovery: `Không tạo yêu cầu trả sau thời hạn 24 giờ.`

### Error Requirements

* `WHERE xảy ra bất kỳ lỗi ERR-001 đến ERR-019, THE system SHALL không thay đổi dữ liệu đơn hàng, tồn giữ chỗ, khuyến mãi, shipper, cấu hình, hóa đơn hay nhật ký.`

* `WHERE xảy ra lỗi ERR-013, THE system SHALL không chặn việc đặt hàng và SHALL để số tiền giảm bằng 0.`

* `WHERE một thao tác bị từ chối vì nhiều trường không hợp lệ, THE system SHALL báo tất cả các trường bị lỗi trong cùng một phản hồi.`

* `WHERE hệ thống gặp lỗi không dự kiến trong lúc xử lý thao tác ghi, THE system SHALL hủy bỏ toàn bộ thay đổi của thao tác đó và báo lỗi chung, không để lại dữ liệu một nửa.`

---

## 7. Acceptance Criteria

### AC-001 — Xem danh mục và chọn danh mục

**Given** có bốn sản phẩm: P "Thịt bò nạm" (Thịt bò, đang bán), Q "Sườn heo" (Thịt heo,
đang bán), R "Gà ta nguyên con" (Thịt gà, đang bán) và S "Thịt dê nướng" (Thịt bò, tạm
ngưng)

**When** khách mở trang sản phẩm

**Then** thấy "Tất cả sản phẩm" được chọn và ba sản phẩm theo tên tăng dần: R, Q, P; S
không xuất hiện

**And when** khách chọn danh mục "Thịt bò"

**Then** chỉ thấy P

**And when** số sản phẩm đang bán nhiều hơn 20

**Then** danh sách hiển thị theo từng trang 20 sản phẩm

### AC-002 — Sản phẩm tạm ngừng không truy cập được

**Given** sản phẩm S ở trạng thái tạm ngừng

**When** khách mở trực tiếp trang chi tiết của S hoặc gửi thêm S vào giỏ

**Then** nhận PRODUCT_NOT_FOUND; không thấy dữ liệu của S và giỏ không đổi

### AC-003 — Trang giá tốt và nhãn "Giá tốt"

**Given** các mức khối lượng gói mặc định là `100g, 500g, 1kg`; P có giá thường 35000
đ/100g, `expiring_stock_available = 500g` (≥ 100g) và giá tốt 29000 đ/100g đang áp dụng;
Q có giá tốt đã hết hạn và không có hàng cận hạn; R không có giá tốt dù có
`expiring_stock_available = 500g`; S có giá tốt đang bật nhưng `expiring_stock_available
= 50g` (< 100g tối thiểu)

**When** khách mở trang "Giá tốt"

**Then** chỉ thấy P (với nhãn "Giá tốt", giá thường 35000 đ/100g bị gạch và giá tốt
29000 đ/100g); Q, R và S không xuất hiện và không được gắn nhãn "Giá tốt"

### AC-004 — Sắp xếp và lọc còn hàng

**Given** bốn sản phẩm: P "Thịt bò nạm" (giá thường 35000 đ/100g, `expiring_stock_quantity > 0`,
giá tốt 33000 đ/100g đang áp dụng, còn hàng), T "Ba chỉ heo" (giá thường 38000 đ/100g,
`expiring_stock_quantity > 0`, giá tốt 36000 đ/100g đang áp dụng, còn hàng), Q "Sườn
heo" (32000 đ/100g, sản phẩm bình thường, còn hàng), R "Gà ta nguyên con" (18000 đ/100g,
sản phẩm bình thường, hết hàng)

**When** khách chọn sắp xếp "Nổi bật"

**Then** thấy nhóm đang có "Giá tốt" hợp lệ đứng đầu theo tên tăng dần (`T` rồi `P`), sau
đó đến nhóm sản phẩm bình thường theo tên tăng dần (`R` rồi `Q`); R hiển thị nhãn "Hết
hàng" với màu xám và không bấm thêm vào giỏ được

**And when** khách chọn "Giá tăng dần"

**Then** thấy R, Q, P, T theo thứ tự đó

**And when** khách chọn "Giá tăng dần" và bật lọc "Chỉ còn hàng"

**Then** chỉ thấy Q, P, T theo thứ tự đó

### AC-005 — Chi tiết sản phẩm và tài liệu kiểm định

**Given** P có hai tài liệu: một giấy kiểm dịch thú y và một giấy chứng nhận an toàn thực
phẩm

**When** khách mở chi tiết P

**Then** thấy đủ thông tin theo UC03-01, hai tài liệu kèm loại tài liệu, và mở được từng
tài liệu để xem

### AC-006 — Tính tiền mặt hàng theo kg

**Given** P bán theo kg với giá thường 35000 đ/100g và cửa hàng đang mở các mức `100g,
500g, 1kg`

**When** khách chọn P với "Giá thường", 100g, "Thái lát", số lượng 2

**Then** đơn giá là 35000 và thành tiền là 70000

**And when** khách đổi sang 1kg, "Nguyên miếng", số lượng 1

**Then** đơn giá là 350000 và thành tiền là 350000

**And when** khách thêm P vào giỏ mà chưa chọn khối lượng

**Then** hệ thống yêu cầu chọn khối lượng; giỏ không thay đổi

### AC-007 — Sản phẩm bán theo đơn vị đếm

**When** khách chọn Q bán theo khay với giá 210000, số lượng 2

**Then** không có lựa chọn khối lượng và cách sơ chế; đơn giá là 210000 và thành tiền là
420000

### AC-008 — Lựa chọn giá

**Given** P có giá thường 35000 đ/100g, `expiring_stock_quantity > 0` và giá tốt
29000 đ/100g đang áp dụng; R không có giá tốt

**When** khách chọn P với "Giá tốt", 500g, số lượng 1

**Then** đơn giá là 145000 và thành tiền là 145000

**And when** khách gửi lựa chọn "Giá tốt" cho R

**Then** nhận OFFER_NOT_AVAILABLE

### AC-009 — Thêm vào giỏ và gộp dòng

**When** khách thêm P ("Giá thường", 500g, "Thái lát") số lượng 1, rồi thêm tiếp P ("Giá
thường", 500g, "Thái lát") số lượng 2

**Then** giỏ có một dòng P với số lượng 3 và thành tiền 525000

**And when** khách thêm P ("Giá thường", 500g, "Nguyên miếng") số lượng 1

**Then** giỏ có hai dòng; dòng mới có số lượng 1 và thành tiền 175000

### AC-010 — Sửa giỏ hàng

**Given** giỏ có một dòng P với số lượng 3

**When** khách đổi số lượng thành 1

**Then** dòng có số lượng 1 và thành tiền được tính lại theo số mới

**And when** khách xóa dòng đó

**Then** giỏ không còn dòng nào

**And when** khách gửi số lượng 0 hoặc 100 cho một dòng

**Then** nhận INVALID_INPUT; giỏ không thay đổi

**And when** giỏ đã có 50 dòng và khách thêm một dòng mới khác

**Then** nhận CART_FULL; giỏ vẫn có 50 dòng

### AC-011 — Dòng trong giỏ không đặt được

**Given** giỏ có một dòng P và một dòng Q số lượng 2

**When** Q được đặt tạm ngừng

**Then** dòng Q hiện "Không còn bán"

**And when** Q đang bán nhưng tồn có thể sử dụng của Q chỉ còn 1

**Then** dòng Q hiện "Không đủ hàng"

**And when** khách chọn sang bước thanh toán trong khi dòng Q còn "Không đủ hàng"

**Then** hệ thống không cho sang bước thanh toán

### AC-012 — Mua ngay và yêu cầu đăng nhập cho Guest

**Given** guest chưa đăng nhập đang có một dòng P số lượng 2 trong giỏ hàng tạm; khách
hàng đã đăng nhập có giỏ đang có một dòng P số lượng 2

**When** guest nhấn đặt hàng từ giỏ hoặc nhấn "Mua ngay" với Q số lượng 1

**Then** nhận UNAUTHENTICATED cùng thông báo yêu cầu đăng nhập và nút điều hướng sang
màn hình đăng nhập (có đăng ký và quên mật khẩu); giỏ tạm vẫn giữ nguyên P số lượng 2

**And when** guest đó đăng nhập tài khoản khách hàng (tài khoản chưa có dòng P)

**Then** giỏ tạm P số lượng 2 được gộp vào giỏ của tài khoản

**And when** khách hàng đã đăng nhập chọn "Mua ngay" với Q số lượng 1

**Then** bước thanh toán chỉ có một dòng Q số lượng 1; giỏ vẫn còn một dòng P số lượng 2

### AC-013 — Đặt hàng giao tận nhà, thanh toán COD và miễn phí giao hàng

**Given** thuế suất VAT của cửa hàng là 10%, phí giao hàng cố định là 30000, mức đơn miễn
phí giao hàng đang cấu hình là `600000`; mã giảm giá `FRESH10` giảm 10% với mức giảm tối
đa 50000; P (kg, giá thường 35000 đ/100g) và Q (khay, giá 210000) còn đủ hàng

**When** khách đặt đơn giao tận nhà với hai dòng: P ("Giá thường", 500g, "Thái lát") số
lượng 2 và Q số lượng 1; mã giảm giá `FRESH10`; thanh toán COD

**Then** đơn được tạo ở trạng thái "mới" với trạng thái thanh toán "chưa thanh toán";
dòng P có đơn giá 175000 và thành tiền 350000; dòng Q có thành tiền 210000; tổng tiền
hàng 560000; số tiền giảm 50000 (tiền hàng sau giảm là 510000 < 600000); VAT 51000; phí
giao hàng 30000; tổng cộng 591000; xác nhận đặt hàng hiển thị mã đơn

**And when** mức đơn miễn phí giao hàng ở mặc định `150000` và khách đặt cùng đơn trên
(tiền hàng sau giảm 510000 ≥ 150000)

**Then** phí giao hàng của đơn là `0` và tổng cộng là `561000`

**And when** mức đơn miễn phí giao hàng là `150000` và khách đặt 1 gói P `100g` số lượng
2 (tổng tiền hàng 70000 < 150000)

**Then** phí giao hàng của đơn vẫn là `30000`

### AC-014 — Đặt hàng nhận tại cửa hàng

**Given** thuế suất VAT của cửa hàng là 0% và phí giao hàng là 30000

**When** khách đặt đơn nhận tại cửa hàng với một dòng Q số lượng 1, không nhập địa chỉ,
thanh toán COD

**Then** đơn được tạo ở trạng thái "mới"; phí giao hàng 0; VAT 0; tổng cộng 210000

### AC-015 — Mã giảm giá

**Given** tổng tiền hàng của giỏ là 560000; mã `FRESH10` (giảm 10%, tối đa 50000) còn
hiệu lực; mã `BIG99` (giảm 99%) đã hết hạn; mã `MIN1TR` yêu cầu đơn tối thiểu 1000000

**When** khách nhập `FRESH10`

**Then** số tiền giảm là 50000

**And when** khách nhập `BIG99` hoặc `MIN1TR`

**Then** hệ thống báo mã không áp dụng được; số tiền giảm là 0

**And when** khách tiếp tục đặt hàng với mã `BIG99`

**Then** đơn vẫn được tạo với số tiền giảm 0

### AC-016 — Không đủ tồn

**Given** P có tồn có thể sử dụng 0,700 kg

**When** khách đặt một dòng P (500g) số lượng 2

**Then** nhận INSUFFICIENT_STOCK chỉ rõ sản phẩm P; không có đơn nào được tạo

**And when** khách đặt một đơn có hai dòng cùng sản phẩm P: 500g "Thái lát" số lượng 1
và 500g "Nguyên miếng" số lượng 1 (tổng 1,000 kg)

**Then** nhận INSUFFICIENT_STOCK chỉ rõ sản phẩm P; không có đơn nào được tạo

**And when** khách đặt một dòng P (500g) số lượng 1

**Then** đơn được tạo

### AC-017 — Thông tin giao hàng và khung giờ đặt trước tối thiểu 60 phút không hợp lệ

**When** lúc `10:05` ngày 25/12, khách đặt đơn giao tận nhà mà để trống địa chỉ, nhập số
điện thoại `123`, hoặc chọn khung giờ `11:00–12:00` ngày 25/12 (còn 55 phút trước giờ
bắt đầu, nhỏ hơn 60 phút)

**Then** nhận INVALID_INPUT chỉ rõ trường bị lỗi hoặc TIME_SLOT_UNAVAILABLE; không có đơn
nào được tạo

**And when** khách chọn khung giờ `12:00–13:00` ngày 25/12 (còn 115 phút, ≥ 60 phút) với
thông tin hợp lệ

**Then** đơn được tạo thành công

### AC-018 — Máy chủ tự tính tiền

**Given** P có giá thường 35000 đ/100g

**When** phía khách gửi yêu cầu đặt một dòng P ("Giá thường", 500g) số lượng 1 kèm đơn
giá 1 và thành tiền 1

**Then** đơn được lưu với đơn giá 175000 và thành tiền 175000; các số tiền do phía khách
gửi bị bỏ qua

### AC-019 — Thanh toán chuyển khoản VietQR (PayOS demo), giữ hàng 10 phút và đổi QR 5 phút

**Given** sản phẩm Q đang có tồn bán khả dụng 5 khay

**When** khách hàng đã đăng nhập đặt đơn thanh toán VietQR với Q số lượng 2

**Then** đơn được tạo ở trạng thái "mới" với trạng thái thanh toán "chưa thanh toán"; tồn
bán khả dụng của Q giảm ngay còn 3 khay; màn hình chờ thanh toán hiển thị mã QR (chứa
số tiền và nội dung chuyển khoản kèm mã đơn) và nút demo "Xác nhận thanh toán thành
công"

**And when** đã qua 5 phút mà phiên chưa kết thúc

**Then** hệ thống làm mới mã QR thanh toán mới cho đơn và vẫn giữ tồn 3 khay của Q

**And when** khách bấm "Xác nhận thanh toán thành công" (hoặc nhân viên xác nhận nhận
tiền) trước khi hết 10 phút

**Then** trạng thái thanh toán chuyển thành "đã thanh toán"; nhật ký ghi người/nguồn xác
nhận và thời điểm; bấm xác nhận lần nữa không ghi nhật ký mới

**And when** một đơn VietQR khác hết 10 phút (hoặc thanh toán thất bại) mà chưa được xác
nhận thanh toán

**Then** đơn tự động chuyển sang "đã hủy" và lượng hàng đã giữ được cộng hoàn lại vào
tồn bán khả dụng

### AC-020 — Theo dõi danh sách và chi tiết đơn của khách hàng

**Given** khách hàng K1 đã đăng nhập có đơn `ORD-7K2Q9X` ở trạng thái "đang chuẩn bị"

**When** K1 mở màn hình theo dõi đơn hàng và chọn `ORD-7K2Q9X`

**Then** thấy danh sách đơn của K1 và chi tiết đơn `ORD-7K2Q9X` gồm trạng thái
"Preparing", hình thức nhận hàng, ngày và khung giờ nhận hàng, phương thức thanh toán,
trạng thái thanh toán, danh sách dòng hàng và các thành phần tiền

### AC-021 — Chặn truy cập đơn khi chưa đăng nhập hoặc xem đơn người khác

**Given** tồn tại đơn `ORD-7K2Q9X` của khách hàng K1

**When** guest chưa đăng nhập mở trang theo dõi đơn hoặc chi tiết `ORD-7K2Q9X`

**Then** nhận UNAUTHENTICATED và thông báo điều hướng sang màn hình đăng nhập

**And when** khách hàng K2 đã đăng nhập truy cập chi tiết `ORD-7K2Q9X`

**Then** nhận AUTHORIZATION_DENIED và không thấy dữ liệu đơn của K1

### AC-022 — Bảng Kanban của nhân viên cửa hàng

**Given** có bốn đơn: A ở trạng thái "mới", B ở "đang chuẩn bị", C ở "sẵn sàng", D ở "đang
giao"

**When** nhân viên cửa hàng mở bảng Kanban

**Then** thấy ba cột New, Preparing, Ready; A ở cột New, B ở cột Preparing, C ở cột
Ready; D không xuất hiện

### AC-023 — Tìm kiếm đơn hàng

**Given** đơn A của "Nguyễn Văn An", số điện thoại `0901234567`, có dòng "Thịt bò nạm";
đơn B của "Trần Bình", số điện thoại `0907654321`, có dòng "Sườn heo"

**When** nhân viên cửa hàng tìm với từ khóa `văn an`

**Then** chỉ thấy A

**And when** nhân viên cửa hàng tìm với từ khóa `0907654`

**Then** chỉ thấy B

**And when** nhân viên cửa hàng tìm với từ khóa `nạm`

**Then** chỉ thấy A

**And when** nhân viên cửa hàng tìm với mã đơn của B

**Then** chỉ thấy B

### AC-024 — Lọc đơn hàng

**Given** đơn A nhận tại cửa hàng với khung giờ `7:00–8:00` ngày 23/12; đơn B giao tận
nhà, đã thanh toán trước, khung giờ `13:00–14:00` ngày 23/12; đơn C giao tận nhà, thanh
toán COD, khung giờ `13:00–14:00` ngày 23/12

**When** quản lý lọc hình thức nhận hàng "COD"

**Then** thấy B và C

**And when** quản lý lọc tiếp theo khung giờ `7:00–8:00`

**Then** không thấy đơn nào

**And when** quản lý lọc hình thức nhận hàng "Pickup at store"

**Then** chỉ thấy A

**And when** nhân viên cửa hàng mở bộ lọc trạng thái

**Then** không có lựa chọn Out for Delivery

### AC-025 — Prepare Order

**Given** đơn A ở trạng thái "mới"

**When** nhân viên cửa hàng nhấn "Prepare Order" trên A

**Then** A ở trạng thái "đang chuẩn bị" và thẻ của A sang cột "Preparing"; nhật ký có một
bản ghi từ "mới" sang "đang chuẩn bị" kèm tên nhân viên và thời điểm

**And when** một người khác nhấn "Prepare Order" trên A lần nữa

**Then** nhận INVALID_STATE; A vẫn ở "đang chuẩn bị"

### AC-026 — Đánh dấu mặt hàng, điều kiện kho đóng hàng và Prepare Items

**Given** đơn B ở "đang chuẩn bị", có ba mặt hàng và kho `001` đã lập phiếu xuất ở trạng
thái "chờ xuất"

**When** nhân viên cửa hàng đánh dấu hai mặt hàng

**Then** hai mặt hàng hiện đã kiểm; nút "Prepare Items" không bấm được

**And when** nhân viên đánh dấu mặt hàng thứ ba

**Then** nút "Prepare Items" bấm được

**And when** nhân viên nhấn "Prepare Items"

**Then** B ở "sẵn sàng"; thẻ của B sang cột "Ready"; các ô đánh dấu không đổi được; nhật
ký có một bản ghi từ "đang chuẩn bị" sang "sẵn sàng"

### AC-027 — Prepare Items khi chưa đủ mặt hàng hoặc kho chưa đóng hàng xong

**When** nhân viên cửa hàng gửi "Prepare Items" trên một đơn còn một mặt hàng chưa đánh
dấu, trên đơn mà kho `001` chưa hoàn tất đóng hàng lập phiếu xuất (hoặc đang `"thiếu
hàng"`), hoặc trên một đơn đã ở "sẵn sàng"

**Then** nhận ITEMS_NOT_CHECKED hoặc INVALID_STATE; trạng thái của đơn không đổi

### AC-028 — Issue Invoice

**Given** đơn C ở "sẵn sàng", nhận tại cửa hàng, có một dòng "Thịt bò nạm" 500g "Thái
lát" số lượng 1, thanh toán COD và chưa thanh toán; kho `001` đã bàn giao hàng cho nhân
viên cửa hàng với phiếu xuất ở trạng thái "đã xuất kho" từ lô `BO-241215-01` nhập ngày
15/12/2026 với hạn sử dụng 25/12/2026; "Thịt bò nạm" có hướng dẫn bảo quản và xuất xứ

**When** nhân viên cửa hàng mở thẻ của C

**Then** thấy chi tiết đơn, nút "Issue Invoice" và nút "Back"; nhấn "Back" thì quay lại
danh sách đơn

**And when** nhân viên nhấn "Issue Invoice"

**Then** thấy màn hình phát hành hóa đơn với Document Type "Invoice", Status "Preview" và
đủ các trường theo BR-017, trong đó dòng sản phẩm có mã lô `BO-241215-01`, ngày nhập
15/12/2026, hạn sử dụng 25/12/2026, hướng dẫn bảo quản và xuất xứ của sản phẩm

**And when** nhân viên xác nhận phát hành

**Then** hóa đơn được lưu với Status "Issued", ghi tên nhân viên và thời điểm phát hành

### AC-029 — Hóa đơn không sửa và không phát hành lần hai

**Given** đơn C đã có hóa đơn "Issued"

**When** nhân viên cửa hàng nhấn "Issue Invoice" trên C lần nữa

**Then** thấy hóa đơn đã phát hành; không có hóa đơn mới

**And when** nhân viên rời màn hình phát hành của một đơn chưa có hóa đơn mà chưa xác nhận

**Then** đơn đó không có hóa đơn

### AC-030 — Bảng Kanban của quản lý và chi tiết đơn

**Given** bốn đơn như AC-022

**When** quản lý mở bảng Kanban

**Then** thấy bốn cột New, Preparing, Ready, Out for Delivery; D ở cột Out for Delivery

**And when** quản lý chọn thẻ của D

**Then** thấy chi tiết đơn theo BR-016, gồm cả tên shipper đang được gán

**And when** quản lý nhấn "Prepare Order" trên thẻ của A

**Then** A ở "đang chuẩn bị" và thẻ của A sang cột "Preparing"

### AC-031 — Màn hình điều phối giao hàng

**Given** đơn C giao tận nhà, ở "sẵn sàng", chưa gán shipper, đã thanh toán trước; đơn
C2 giao tận nhà, ở "sẵn sàng", đã gán shipper "Phạm Ship" (chờ kho bàn giao); đơn D
giao tận nhà, ở "đang giao", đã gán shipper "Lê Ship", thanh toán COD; đơn A ở "mới"

**When** quản lý nhấn nút đi tới màn hình điều phối giao hàng

**Then** nhóm "Chưa gán shipper" có C với mã đơn, tên khách, địa chỉ và "Đã thanh toán";
nhóm "Đã gán shipper" có C2 (trạng thái chờ kho bàn giao, shipper "Phạm Ship") và D
(trạng thái "đang giao", "COD", shipper "Lê Ship"); A không xuất hiện

### AC-032 — Gán shipper và chuyển sang đang giao khi kho bàn giao

**When** quản lý chọn thẻ của C

**Then** thấy chi tiết đầy đủ của C theo BR-016

**And when** quản lý chọn shipper "Trần Ship" và xác nhận gán

**Then** C vẫn ở trạng thái "sẵn sàng" (cột "Ready" trên Kanban), thẻ của C trên màn điều
phối sang nhóm "Đã gán shipper" (chờ kho bàn giao); nhật ký có một bản ghi gán shipper
kèm "Trần Ship", tên quản lý và thời điểm

**And when** kho `001` xác nhận bàn giao hàng của C cho đúng "Trần Ship" (`001 UC05-17`)

**Then** C chuyển sang trạng thái "đang giao" và thẻ của C trên Kanban sang cột "Out for
Delivery" trong cùng thao tác xuất kho

**And when** quản lý chọn một shipper đã ngừng hoạt động cho một đơn khác ở "sẵn sàng"

**Then** nhận SHIPPER_NOT_AVAILABLE; đơn đó vẫn ở "sẵn sàng" và chưa có shipper

### AC-033 — Gỡ shipper trước và sau khi kho bàn giao

**When** quản lý xác nhận gỡ shipper khỏi C2 (đang ở "sẵn sàng", kho chưa bàn giao)

**Then** C2 không còn shipper, vẫn giữ trạng thái "sẵn sàng" và thẻ của C2 về nhóm "Chưa
gán shipper"; nhật ký có một bản ghi kèm "Phạm Ship", tên quản lý và thời điểm

**And when** quản lý gửi gỡ shipper cho D (đã ở "đang giao" sau khi kho bàn giao) hoặc
gửi gỡ shipper cho C2 thêm lần nữa

**Then** nhận INVALID_STATE; D và C2 không thay đổi

### AC-034 — Chặn Prepare Order hoặc gán shipper cho đơn VietQR chưa thanh toán

**Given** đơn E thanh toán VietQR đang ở trạng thái "mới", chưa được xác nhận đã thanh
toán (còn trong phiên 10 phút)

**When** nhân viên cửa hàng nhấn "Prepare Order" trên E (hoặc quản lý gửi gán shipper cho
một đơn VietQR chưa thanh toán)

**Then** nhận PAYMENT_PENDING; E vẫn ở "mới"

**And when** E được xác nhận đã thanh toán, hoàn tất chuẩn bị lên "sẵn sàng" và quản lý
gán shipper cho E

**Then** gán thành công; E ở nhóm "Đã gán shipper" (trạng thái "sẵn sàng") và chuyển sang
"đang giao" ngay khi kho xác nhận bàn giao hàng cho shipper

### AC-035 — Hoàn tất đơn hàng

**Given** đơn C nhận tại cửa hàng, ở "sẵn sàng" và đã được kho bàn giao cho nhân viên
cửa hàng ("đã xuất kho"), thanh toán COD và chưa thanh toán; đơn C0 nhận tại cửa hàng, ở
"sẵn sàng" nhưng phiếu xuất kho vẫn đang "chờ xuất"; đơn D và đơn F giao tận nhà, đều ở
"đang giao"

**When** nhân viên cửa hàng xác nhận khách đã nhận C

**Then** C ở "hoàn tất" với trạng thái thanh toán "đã thanh toán"; thẻ của C rời bảng
Kanban; C có trong danh sách đơn đã hoàn tất

**And when** nhân viên cửa hàng gửi xác nhận khách đã nhận C0 khi kho chưa bàn giao xuất
kho

**Then** nhận INVALID_STATE; C0 vẫn ở "sẵn sàng"

**And when** quản lý xác nhận D đã giao thành công

**Then** D ở "hoàn tất"

**And when** quản lý xác nhận D đã giao thêm lần nữa

**Then** nhận INVALID_STATE; D không thay đổi

**And when** nhân viên cửa hàng gửi xác nhận F đã giao

**Then** nhận AUTHORIZATION_DENIED; F vẫn ở "đang giao"

### AC-036 — Phân quyền

**Given** người dùng đăng nhập với vai trò nhân viên cửa hàng

**When** người dùng mở màn hình điều phối giao hàng, gửi gán shipper, gửi hủy đơn, duyệt
trả hàng, xác nhận hoàn tiền, sửa giá tốt/mã giảm giá, hoặc truy cập cấu hình cửa hàng

**Then** nhận AUTHORIZATION_DENIED; dữ liệu không thay đổi

**And when** nhân viên cửa hàng mở danh sách giá tốt hoặc mã giảm giá để xem

**Then** xem được ở chế độ chỉ đọc

**And when** người dùng là nhân viên kho hoặc chưa đăng nhập và truy cập bảng Kanban, tìm
kiếm đơn hay chi tiết đơn dành cho nhân viên

**Then** nhận AUTHORIZATION_DENIED hoặc UNAUTHENTICATED và không nhận được dữ liệu đơn

### AC-037 — Lỗi giữa chừng khi đặt hàng

**Given** khách gửi một đơn hàng hợp lệ có hai dòng

**When** lỗi không dự kiến xảy ra sau khi một phần dữ liệu của đơn đã được ghi

**Then** không có đơn hàng hay dòng đơn nào của lần đặt này được lưu; khách nhận thông
báo lỗi chung; tồn kho và nhật ký không thay đổi

### AC-038 — Xem trước và chặn phát hành hóa đơn khi kho chưa xuất kho

**Given** đơn G ở "sẵn sàng" có một dòng "Sườn heo" nhưng phiếu xuất kho bên `001` vẫn
đang ở trạng thái "chờ xuất" (chưa bàn giao sang "đã xuất kho")

**When** nhân viên cửa hàng nhấn "Issue Invoice" trên G

**Then** bản xem trước "Preview" hiển thị "Chưa có" ở mã lô, ngày nhập và hạn sử dụng của
dòng "Sườn heo", hướng dẫn bảo quản và xuất xứ vẫn lấy từ dữ liệu sản phẩm, và nút xác
nhận phát hành bị vô hiệu hóa; nếu gửi yêu cầu xác nhận phát hành trực tiếp thì nhận
INVALID_STATE và không có hóa đơn "Issued" nào được lưu

### AC-039 — Hóa đơn nhiều lô thực xuất và trạng thái chưa sẵn sàng

**Given** đơn A ở trạng thái "đang chuẩn bị"; đơn H đã được kho xác nhận "đã xuất kho" có
một dòng "Thịt bò nạm" thực xuất từ hai lô: `BO-241215-01` (nhập 15/12/2026, HSD
25/12/2026) và `BO-241218-02` (nhập 18/12/2026, HSD 28/12/2026)

**When** nhân viên cửa hàng gửi phát hành hóa đơn cho A

**Then** nhận INVALID_STATE; không có hóa đơn nào được tạo cho A

**And when** nhân viên nhấn "Issue Invoice" trên H và xác nhận phát hành

**Then** hóa đơn "Issued" của H liệt kê đủ cả hai lô thực xuất kèm ngày nhập và hạn sử
dụng tương ứng của từng lô

### AC-040 — Ràng buộc hình thức đơn và phương thức thanh toán khi thao tác

**Given** đơn K nhận tại cửa hàng, ở trạng thái "sẵn sàng", thanh toán COD; đơn N đã ở
trạng thái "đã hủy" và chưa có hóa đơn

**When** quản lý gửi gán shipper cho K, nhân viên xác nhận đã nhận tiền VietQR cho K,
hoặc nhân viên gửi phát hành hóa đơn mới cho N

**Then** nhận INVALID_STATE; dữ liệu của K và N không thay đổi

### AC-041 — Quản lý giá tốt (`UC17`)

**Given** mức khối lượng gói nhỏ nhất đang cấu hình là `100g`; sản phẩm P đang mở bán có
giá thường 35000 đ/100g và `expiring_stock_available = 500g` (≥ 100g); sản phẩm Q đang
mở bán nhưng `expiring_stock_available = 50g` (< 100g)

**When** quản lý tạo giá tốt 29000 đ/100g cho P từ ngày 25/12 đến 27/12

**Then** giá tốt được lưu và ghi nhật ký; P hiển thị nhãn "Giá tốt"

**And when** quản lý tạo thêm một giá tốt khác cho P từ ngày 26/12 đến 28/12, hoặc tạo
giá tốt cho Q, hoặc nhập giá tốt 35000 đ/100g cho P

**Then** nhận OFFER_OVERLAP hoặc INVALID_INPUT; dữ liệu không thay đổi

### AC-042 — Quản lý mã giảm giá (`UC18`)

**Given** chưa có mã `FRESH10`

**When** quản lý tạo mã `FRESH10` giảm 10%, tối đa 50000, hiệu lực hợp lệ

**Then** mã được lưu và ghi nhật ký đối chiếu

**And when** quản lý tạo mã `fresh10` khác

**Then** nhận DISCOUNT_CODE_EXISTS

### AC-043 — Quản lý danh mục shipper (`UC19`)

**Given** shipper "Lê Ship" đang ở trạng thái "đang hoạt động" và đang được gán cho đơn D
ở trạng thái "đang giao" (hoặc một đơn ở "sẵn sàng" chờ kho bàn giao); shipper "Trần
Ship" không có đơn nào đang được gán ở "sẵn sàng" hay "đang giao"

**When** quản lý mở danh sách shipper

**Then** thao tác ngừng hoạt động với "Lê Ship" bị vô hiệu hóa trên giao diện; nếu gửi
yêu cầu ngừng hoạt động "Lê Ship" trực tiếp, nhận INVALID_STATE

**And when** quản lý chuyển "Trần Ship" sang "ngừng hoạt động"

**Then** "Trần Ship" có trạng thái "ngừng hoạt động" và không thể được chọn khi gán đơn

### AC-044 — Cấu hình cửa hàng, khối lượng bán, freeship và khung giờ (`UC20`)

**Given** hệ thống có cấu hình mặc định: `vat_rate = 0`, `delivery_fee = 0`,
`free_shipping_min_amount = 150000`, `weight_options_grams = [100, 500, 1000]` và 12
khung giờ `6:00–7:00` đến `17:00–18:00` đang dùng

**When** quản lý cập nhật trên màn cấu hình: `vat_rate = 8`, `delivery_fee = 25000`,
`free_shipping_min_amount = 200000`, và các mức khối lượng `100g, 250g, 500g, 1kg`

**Then** cấu hình mới được lưu kèm nhật ký; trang chi tiết sản phẩm `kg` của khách hiển
thị đúng bốn mức `100g, 250g, 500g, 1kg`; các đơn đã đặt trước đó không thay đổi tiền
hay khối lượng gói

**And when** quản lý gửi danh sách mức khối lượng rỗng hoặc thêm khung giờ đang dùng
`7:30–8:30`

**Then** nhận INVALID_INPUT hoặc TIME_SLOT_OVERLAP; cấu hình không thay đổi

**And when** quản lý thêm khung giờ đang dùng `18:00–19:00`

**Then** thêm thành công

### AC-045 — Hủy đơn hàng và hoàn tồn (`UC21`)

**Given** sản phẩm Q còn tồn bán khả dụng 5 khay; khách hàng K1 có đơn D1 (Q số lượng 2,
thanh toán COD) ở trạng thái "mới" và đơn D2 (Q số lượng 1, đã thanh toán VietQR) ở
trạng thái "đang chuẩn bị"; đơn D3 ở trạng thái "sẵn sàng"

**When** K1 gửi hủy D1 kèm lý do hợp lệ

**Then** D1 chuyển sang "đã hủy"; tồn bán khả dụng của Q tăng lại 2 khay

**And when** K1 gửi hủy D2, hoặc nhân viên cửa hàng gửi hủy D1

**Then** K1 nhận INVALID_STATE; nhân viên nhận AUTHORIZATION_DENIED

**And when** quản lý gửi hủy D2 (kho chưa xuất kho) kèm lý do hợp lệ

**Then** D2 chuyển sang "đã hủy", hoàn tồn cho Q, đồng bộ hủy giữ lô bên kho (nếu có)
và tạo yêu cầu hoàn tiền ở trạng thái "chờ hoàn tiền"

**And when** quản lý gửi hủy D3 (đã ở "sẵn sàng")

**Then** nhận INVALID_STATE; D3 giữ nguyên trạng thái "sẵn sàng"

### AC-046 — Trả toàn bộ đơn trong 24 giờ và hoàn tiền (`UC22`, `UC23`)

**Given** khách hàng K1 có đơn D4 (đã thanh toán VietQR, tổng cộng 591000) đã hoàn tất
cách đây 5 giờ, và đơn D5 đã hoàn tất cách đây 30 giờ

**When** K1 gửi yêu cầu trả toàn bộ đơn D4 với lý do "Thịt có mùi lạ"

**Then** yêu cầu trả hàng cho toàn bộ đơn D4 được tạo ở trạng thái "chờ duyệt trả"

**And when** K1 gửi yêu cầu trả đơn D5

**Then** nhận RETURN_WINDOW_EXPIRED

**And when** quản lý duyệt yêu cầu trả hàng của D4

**Then** D4 chuyển sang "đã trả hàng", liên kết sang kho tiếp nhận hàng trả và tạo yêu
cầu hoàn tiền 591000 ở trạng thái "chờ hoàn tiền"

**And when** quản lý bấm xác nhận "Đã hoàn tiền" trên yêu cầu hoàn tiền của D4

**Then** yêu cầu hoàn tiền chuyển sang "đã hoàn tiền"; màn hình theo dõi đơn của K1 hiển
thị "Đã trả hàng — Đã hoàn tiền"

### AC-047 — Giới hạn đặt hàng theo lượng cận date "Giá tốt"

**Given** sản phẩm P có `100g` hàng cận date khả dụng (`expiring_stock_available = 100g`)
và `10 kg` hàng mới nhập (`fresh_stock_quantity = 10 kg`), giá thường 35000 đ/100g, giá
tốt 29000 đ/100g đang áp dụng

**When** khách đặt 1 dòng P chọn "Giá tốt" với gói `500g` số lượng 1 (hoặc `100g` số lượng 2)

**Then** nhận INSUFFICIENT_STOCK vì vượt lượng cận date Giá tốt `100g`; không tạo đơn

**And when** khách đặt 1 đơn gồm: dòng 1 là P chọn "Giá tốt" `100g` số lượng 1, và dòng 2
là P chọn "Giá thường" `1kg` số lượng 2

**Then** đơn được tạo thành công với dòng 1 tính theo giá tốt (29000 đ) và dòng 2 tính
theo giá thường (700000 đ); `expiring_stock_available` của P giảm về `0g` và P tự hết
hiển thị nhãn "Giá tốt"

### AC-048 — Chế độ kho báo thiếu hàng và hoàn tiền sau nhận trả hàng

**Given** đơn M ở trạng thái "sẵn sàng" (chưa xuất kho) có lô bị kho `001` cách ly dẫn
đến yêu cầu xuất kho chuyển sang `"thiếu hàng"`

**When** quản lý mở màn hình đơn hàng thấy cảnh báo `"Kho thiếu hàng"` trên M và gửi hủy
đơn M kèm lý do "Kho hết lô đạt chuẩn"

**Then** M chuyển sang "đã hủy", hoàn giữ chỗ tồn và tạo yêu cầu hoàn tiền nếu M đã thanh
toán

---

## 8. Out of Scope

### Not Included (Liệt kê các tính năng không thuộc phạm vi)

* Ứng dụng và màn hình cho shipper cập nhật tình trạng giao hàng (do thành viên khác
  trong nhóm phụ trách thành feature riêng).
* Đăng ký tài khoản, đăng nhập, quên mật khẩu (thuộc `003-authentication`) và màn hình
  quản lý hồ sơ cá nhân của khách hàng.
* Kết nối webhook thanh toán thật của PayOS trong môi trường sản xuất (bản này chỉ ở mức
  sẵn sàng giao diện tích hợp và dùng nút demo xác nhận thanh toán).
* Cổng thanh toán trực tuyến khác VietQR/PayOS; thanh toán bằng thẻ hay ví điện tử.
* Hóa đơn điện tử có mã của cơ quan thuế; xuất hóa đơn ra file.
* Đánh giá sản phẩm, sản phẩm yêu thích, gợi ý sản phẩm.
* Thông báo qua email, SMS hoặc ứng dụng nhắn tin.
* Màn hình lịch sử thay đổi trạng thái đơn; nhật ký chỉ được ghi nhận để đối chiếu.
* Nhiều cửa hàng, nhiều ngôn ngữ.

### Explicit Boundaries (Chỉ thị bắt buộc cho AI dưới dạng SHALL NOT)

* The AI SHALL NOT `tính tiền ở phía khách hay sử dụng số tiền do phía khách gửi lên`.
* The AI SHALL NOT `sửa các dòng hàng hay các thành phần tiền của đơn đã đặt; chỉ cập
  nhật trạng thái đơn, trạng thái thanh toán/hoàn tiền, đánh dấu mặt hàng, shipper,
  thông tin hủy và yêu cầu trả hàng theo các luồng UC11 đến UC23`.
* The AI SHALL NOT `thêm chuyển trạng thái đơn nào ngoài luồng ở BR-014`.
* The AI SHALL NOT `tự sửa sổ tồn hiện có hay phân bổ lô của 001-warehouse-management;
  chỉ quản lý giữ chỗ bán khả dụng trên 004 và đồng bộ nhả giữ lô hoặc tiếp nhận trả
  hàng theo hợp đồng với 001`.
* The AI SHALL NOT `hiển thị dữ liệu đơn của một khách cho người khác ngoài nhân viên cửa
  hàng, quản lý và chính khách hàng sở hữu đơn đó`.
* The AI SHALL NOT `bỏ qua kiểm tra phiên và quyền ở máy chủ cho bất kỳ thao tác nào
  của feature này`.
* The AI SHALL NOT `sửa hoặc xóa hóa đơn đã phát hành hay bản ghi nhật ký`.
* The AI SHALL NOT `thêm màn hình đăng ký, đăng nhập, quên mật khẩu hay màn hình giao
  hàng cho shipper vào feature này`.
* The AI SHALL NOT `tự định nghĩa thêm quy tắc về giá, làm tròn, thuế, phí giao hàng hay
  hoàn tiền khi spec chưa nêu`.

---
