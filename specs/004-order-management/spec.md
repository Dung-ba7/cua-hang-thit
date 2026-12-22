# Detail Spec: Order Management

**Feature Branch**: `004-order-management`

**Version**: `0.1.0`

**Owner**: `Dung-ba7`

**Status**: `DRAFT`

**Created**: `2026-12-23`

**Last Updated**: `2026-12-23`

**Input**: User description: "Danh sách user story cho module Order Management: Customer (xem ưu đãi, danh mục, lọc sản phẩm, chi tiết và tài liệu kiểm định, chọn giá, khối lượng, cách sơ chế, số lượng, giỏ hàng, mua ngay, thanh toán và giao hàng, theo dõi đơn); Staff member (Kanban New, Preparing, Ready; tìm kiếm, lọc; đơn hoàn tất; Prepare Order; Prepare Items; Issue Invoice); Manager (Kanban New, Preparing, Ready, Out for Delivery; tìm kiếm, lọc; điều phối giao hàng; gán và gỡ shipper)"

---

## 1. Context & Goal

### Problem

Khách muốn mua thịt của freshmeat phải đến cửa hàng hoặc gọi điện: khách không xem
trước được sản phẩm, mức giá ưu đãi hay giấy kiểm dịch, và không biết hàng còn hay
hết. Đơn hàng được ghi tay nên nhân viên không phân biệt được đơn nào mới, đơn nào
đang chuẩn bị, đơn nào đã sẵn sàng; quản lý không có nơi theo dõi đơn nào đang cần
shipper; hóa đơn viết tay không ghi được lô hàng đã bán để truy xuất.

### Goal

Cung cấp một kênh bán hàng duy nhất từ lúc khách xem sản phẩm đến khi đơn hoàn tất:
khách tự chọn sản phẩm, giá, khối lượng, cách sơ chế và số lượng, đặt hàng với thanh
toán và nhận hàng như mong muốn rồi theo dõi đơn; nhân viên cửa hàng xử lý đơn trên
bảng Kanban, kiểm đủ mặt hàng và phát hành hóa đơn có thông tin truy xuất lô; quản lý
thấy toàn bộ trạng thái đơn, điều phối và gán shipper cho đơn cần giao. Mọi thành
phần tiền được tính ở phía máy chủ và đơn lưu đúng giá, khối lượng tại thời điểm đặt.

### User Intent

> Là `khách hàng`, tôi muốn `xem sản phẩm theo danh mục, ưu đãi và tài liệu kiểm định,
> chọn giá, khối lượng, cách sơ chế rồi đặt hàng và theo dõi đơn`, để `mua được thịt
> tươi đúng loại, đúng khối lượng và biết đơn của mình đang ở bước nào`.
>
> Là `nhân viên cửa hàng`, tôi muốn `xem đơn trên bảng Kanban, tìm và lọc đơn, đánh dấu
> từng mặt hàng đã chuẩn bị và phát hành hóa đơn`, để `chuẩn bị đủ và đúng đơn, không
> bỏ sót mặt hàng`.
>
> Là `quản lý`, tôi muốn `xem toàn bộ trạng thái đơn kể cả đơn đang giao, và gán hoặc
> gỡ shipper cho đơn cần giao`, để `đơn được giao đúng người và thu tiền đúng`.

### Context

Nghiệp vụ bán hàng của cửa hàng thịt freshmeat. Khách mua sản phẩm theo danh mục: thịt
bán theo cân (đơn vị tính `kg`) hoặc hàng đóng gói, chế biến sẵn bán theo đơn vị đếm
(`khay`). Với sản phẩm theo kg, khách chọn một khối lượng đóng gói (300g, 500g hoặc
1kg) và một cách sơ chế (nguyên miếng hoặc thái lát) cho mỗi gói; số lượng là số gói.
Với sản phẩm theo đơn vị đếm, số lượng là số đơn vị.

Một đơn hàng đi qua các trạng thái: mới → đang chuẩn bị → sẵn sàng → hoàn tất. Đơn
giao tận nhà đi qua thêm trạng thái đang giao sau khi được gán shipper. Khách nhận
hàng tại cửa hàng hoặc giao tận nhà theo ngày và khung giờ đã chọn, và thanh toán bằng
COD hoặc chuyển khoản qua mã QR VietQR.

Nghiệp vụ bán hàng và nghiệp vụ kho tách biệt như đã định trong 001-warehouse-management:
feature này tạo đơn hàng đã xác nhận và chỉ đọc tồn kho; kho đọc đơn đã xác nhận để giữ
và xuất hàng theo lô.

Tên trạng thái trong spec dùng tiếng Việt kèm nhãn cột Kanban của người dùng: "mới"
(New), "đang chuẩn bị" (Preparing), "sẵn sàng" (Ready), "đang giao" (Out for Delivery),
"hoàn tất" (Completed). Các nút giữ nguyên nhãn của người dùng: "Prepare Order",
"Prepare Items", "Issue Invoice", "Back".

Danh sách user story được bố trí thành 16 use case:

* Customer — xem ưu đãi, xem danh mục, chọn danh mục: UC01.
* Customer — lọc theo nổi bật, giá tăng dần, giá giảm dần và lọc còn hàng: UC02.
* Customer — chọn sản phẩm, xem chi tiết, xem tài liệu kiểm định, chứng nhận: UC03.
* Customer — chọn giá, khối lượng, cách sơ chế, số lượng: UC04.
* Customer — thêm vào giỏ hàng: UC05.
* Customer — mua ngay: UC06.
* Customer — nhập thông tin thanh toán và giao hàng, chọn phương thức thanh toán, ghi
  chú, hoàn tất thanh toán giỏ hàng: UC07.
* Customer — theo dõi trạng thái đơn: UC08.
* Staff member — Kanban New, Preparing, Ready và danh sách đơn hoàn tất: UC09.
* Staff member, Manager — tìm kiếm, lọc theo trạng thái, khung giờ, hình thức nhận
  hàng: UC10.
* Staff member — Prepare Order: UC11.
* Staff member — đánh dấu từng mặt hàng và Prepare Items: UC12.
* Staff member — Issue Invoice, màn hình hóa đơn, nút Back: UC13.
* Manager — Kanban New, Preparing, Ready, Out for Delivery và xem chi tiết đơn: UC14.
* Manager — nút sang màn hình điều phối giao hàng, trạng thái điều phối, gán và gỡ
  shipper: UC15.
* Hoàn tất đơn hàng (giả định bổ sung để có danh sách đơn hoàn tất): UC16.

### Existing System Context

* Related module/service: `001-warehouse-management v2.0.0 (cung cấp tồn có thể sử
  dụng theo sản phẩm, các lô phân bổ và số lượng thực xuất của đơn; đọc đơn hàng đã xác
  nhận); 002-product-management v0.2.0, bản nháp đang cập nhật (cung cấp danh mục, tên,
  đơn vị tính, giá bán, trạng thái bán, mô tả, nguồn gốc, hướng dẫn bảo quản, hình ảnh
  và tài liệu của sản phẩm); 003-authentication v1.0.0 (cung cấp danh tính, vai trò);
  các dữ liệu chưa có đặc tả: giá ưu đãi, mã giảm giá, danh mục shipper, thông tin và
  cài đặt cửa hàng, khung giờ nhận hàng, trường "nổi bật" của sản phẩm.`
* Existing functionality: `Không có. Trong repo mới có đặc tả 001, 002 và 003; chưa có
  mã nguồn cho bán hàng, sản phẩm hay tài khoản.`
* Existing constraints: `Constitution v1.7.1 (.specify/memory/constitution.md): giá trị
  đơn hàng tính ở phía máy chủ với quy đổi đơn vị và cách làm tròn quy định trong spec;
  dòng đơn đã xác nhận lưu giá, đơn vị và số lượng hoặc khối lượng tại thời điểm xác
  nhận; chuyển trạng thái đơn theo luồng đã duyệt và có nhật ký đối chiếu; thay đổi đơn
  và tồn cùng thành công hoặc cùng hoàn tác; kiểm tra quyền theo vai trò ở phía máy chủ;
  dữ liệu khách hàng chỉ hiển thị cho bên có quyền và trong phạm vi cần thiết; yêu cầu
  thay đổi dữ liệu từ trình duyệt phải chống CSRF; xác thực bằng phiên ở máy chủ, không
  dùng JWT.`
* Dependencies: `Danh mục sản phẩm, xác thực và tồn kho theo lô phải có trước hoặc cùng
  lúc khi triển khai feature này. Giá ưu đãi, mã giảm giá, danh mục shipper, thông tin
  và cài đặt cửa hàng, khung giờ nhận hàng và trường "nổi bật" của sản phẩm chưa có đặc
  tả và cần có nguồn quản lý trước khi triển khai.`
* Assumptions (giả định mặc định, sẽ được xác nhận lại):
  * "Staff member" trong user story là nhân viên cửa hàng; "manager" là quản lý. Quản lý
    làm được mọi thao tác của nhân viên cửa hàng, cộng thêm thao tác điều phối giao
    hàng. Nhân viên kho không truy cập feature này.
  * Khách hàng không cần tài khoản: khách đặt hàng với thông tin người nhận nhập ở bước
    thanh toán, giỏ hàng gắn với một lượt mua hàng trên một thiết bị, và tra cứu đơn bằng
    mã đơn kèm số điện thoại người nhận. Giả định này phụ thuộc câu hỏi còn mở về tài
    khoản khách hàng ở 003-authentication (mục 1).
  * Thanh toán VietQR không tích hợp cổng thanh toán: hệ thống sinh mã QR, và nhân viên
    cửa hàng hoặc quản lý xác nhận đã nhận tiền.
  * Đặt hàng chỉ kiểm tra tồn có thể sử dụng, không giữ hàng và không sửa tồn kho; tiền
    đơn tính theo khối lượng, số lượng đã đặt (xem BR-020).
  * Giá ưu đãi, mã giảm giá, danh mục shipper, thông tin và cài đặt cửa hàng, khung giờ
    nhận hàng và trường "nổi bật" của sản phẩm do feature khác quản lý; feature này chỉ
    đọc. Giá ưu đãi là một mức giá thấp hơn giá thường của sản phẩm, áp dụng trong một
    thời hạn.
  * Khối lượng (300g, 500g, 1kg) và cách sơ chế ("Nguyên miếng", "Thái lát") chỉ áp dụng
    cho sản phẩm bán theo kg; sản phẩm bán theo đơn vị đếm không có hai lựa chọn này.
  * Trong bộ lọc hình thức nhận hàng, "COD" là đơn giao tận nhà và "Pickup at store" là
    đơn nhận tại cửa hàng, bất kể cách thanh toán.
  * Đơn giao tận nhà chỉ xuất hiện ở màn hình điều phối khi ở trạng thái "sẵn sàng"; đơn
    sang "đang giao" ngay khi được gán shipper và trở về "sẵn sàng" khi bị gỡ shipper.
  * Đơn nhận tại cửa hàng hoàn tất khi nhân viên cửa hàng hoặc quản lý xác nhận đã bàn
    giao; đơn giao tận nhà hoàn tất khi quản lý xác nhận đã giao thành công. Hai thao
    tác xác nhận này không có trong danh sách user story và được bổ sung để có danh sách
    đơn hoàn tất.
  * Hóa đơn lấy mã lô, ngày nhập, hạn sử dụng từ dữ liệu kho của đơn; kho chưa ghi nhận
    thì hiển thị "Chưa có" và vẫn phát hành được. Hóa đơn có thêm dòng số tiền giảm khi
    đơn có giảm giá để tổng cộng khớp với các thành phần.
  * Khi chưa được cấu hình, thuế suất VAT là 0% và phí giao hàng là 0 đ. Khung giờ nhận
    hàng mặc định của cửa hàng: Sáng 7:00–11:00, Chiều 13:00–17:00, Tối 17:00–20:00.
  * Mỗi dòng hàng tối đa 99 đơn vị; mỗi giỏ hàng tối đa 50 dòng.
  * Các thông số hiệu năng và quy mô ở mục 4 là mục tiêu đề xuất cho quy mô một cửa
    hàng.

---

## 2. Actors

### Actor: `Khách hàng`

* Description: `Người mua hàng của cửa hàng; có thể chưa đăng nhập.`
* Allowed actions: `Xem danh mục, ưu đãi, sản phẩm và tài liệu kiểm định; chọn tùy chọn
  mặt hàng; dùng giỏ hàng hoặc mua ngay; đặt hàng, thanh toán; tra cứu đơn của chính
  mình.`

### Actor: `Nhân viên cửa hàng`

* Description: `Người phục vụ bán hàng của cửa hàng; tiếp nhận, chuẩn bị và bàn giao đơn
  cho khách hoặc shipper.`
* Allowed actions: `Xem bảng Kanban New, Preparing, Ready và danh sách đơn hoàn tất; tìm
  kiếm, lọc; Prepare Order; đánh dấu mặt hàng; Prepare Items; Issue Invoice; xác nhận đã
  nhận tiền; xác nhận đã bàn giao đơn nhận tại cửa hàng.`

### Actor: `Quản lý`

* Description: `Người điều hành cửa hàng; chịu trách nhiệm điều phối giao hàng và gán
  shipper.`
* Allowed actions: `Thực hiện mọi thao tác của nhân viên cửa hàng; xem cột Out for
  Delivery và chi tiết đơn; mở màn hình điều phối giao hàng; gán, gỡ shipper; xác nhận
  đơn đã giao.`

### Actor: `Nghiệp vụ kho`

* Description: `Bên trong hệ thống, không phải người dùng (001-warehouse-management);
  cung cấp tồn kho, các lô phân bổ và số lượng thực xuất của từng đơn.`
* Allowed actions: `Cung cấp tồn có thể sử dụng theo sản phẩm và dữ liệu lô của đơn; đọc
  đơn hàng đã xác nhận và số lượng đặt của từng dòng.`

### Actor: `Các module cung cấp dữ liệu`

* Description: `Bên trong hệ thống, không phải người dùng; gồm danh mục sản phẩm
  (002-product-management) và các dữ liệu tham chiếu chưa có đặc tả: giá ưu đãi, mã
  giảm giá, danh mục shipper, thông tin và cài đặt cửa hàng, khung giờ nhận hàng.`
* Allowed actions: `Cung cấp dữ liệu chỉ đọc cho feature này.`

### Authorization Rules

* `Khách hàng` SHALL be allowed to `xem danh mục, sản phẩm và tài liệu kiểm định; đặt
  hàng; tra cứu đơn của chính mình`.
* `Khách hàng` SHALL NOT be allowed to `xem đơn của khách khác, tồn kho, lô hàng, danh
  mục shipper hay bất kỳ màn hình nào của nhân viên cửa hàng và quản lý`.
* `Mã đơn và số điện thoại người nhận khớp với một đơn` SHALL be satisfied before `khách
  xem chi tiết và trạng thái của đơn đó`.
* `Nhân viên cửa hàng` SHALL be allowed to `thao tác trên đơn theo UC09 đến UC13; xác
  nhận đã nhận tiền của đơn thanh toán VietQR; xác nhận đã bàn giao đơn nhận tại cửa
  hàng`.
* `Nhân viên cửa hàng` SHALL NOT be allowed to `xem đơn đang giao, mở màn hình điều phối
  giao hàng, gán hoặc gỡ shipper, xác nhận đơn đã giao`.
* `Quản lý` SHALL be allowed to `thực hiện mọi thao tác của feature này`.
* `Nhân viên kho, người chưa đăng nhập` SHALL NOT be allowed to `truy cập bất kỳ dữ liệu
  hoặc thao tác nào dành cho nhân viên cửa hàng và quản lý`.
* `Đã đăng nhập với vai trò phù hợp` SHALL be satisfied before `mọi thao tác của nhân
  viên cửa hàng và quản lý`; quyền được kiểm tra ở phía máy chủ.

---

## 3. Functional Requirements (EARS)

### UC01 — Xem danh mục sản phẩm và ưu đãi

- **UC01-01**: THE system SHALL hiển thị cho khách danh sách các danh mục do danh mục
  sản phẩm cung cấp, kèm lựa chọn "Tất cả sản phẩm" được chọn mặc định.
- **UC01-02**: WHEN khách chọn một danh mục, THE system SHALL chỉ hiển thị các sản phẩm
  đang bán thuộc danh mục đó.
- **UC01-03**: THE system SHALL hiển thị mỗi sản phẩm gồm: hình ảnh (nếu có), tên, giá
  hiển thị kèm đơn vị tính theo BR-002, trạng thái "Còn hàng" hoặc "Hết hàng" theo
  BR-004, và nhãn "Ưu đãi" kèm giá thường bị gạch nếu sản phẩm có giá ưu đãi đang áp
  dụng.
- **UC01-04**: WHEN khách mở trang ưu đãi, THE system SHALL chỉ hiển thị các sản phẩm
  đang bán có giá ưu đãi đang áp dụng, sắp xếp theo giá ưu đãi tăng dần.
- **UC01-05**: THE system SHALL hiển thị sản phẩm theo từng trang, mặc định 20 sản phẩm
  mỗi trang.
- **UC01-06**: WHERE khách mở trực tiếp một sản phẩm tạm ngưng hoặc không tồn tại, THE
  system SHALL từ chối với lỗi PRODUCT_NOT_FOUND.

### UC02 — Lọc và sắp xếp sản phẩm

- **UC02-01**: THE system SHALL cho khách chọn một cách sắp xếp trong: mặc định, "Nổi
  bật", "Giá tăng dần", "Giá giảm dần".
- **UC02-02**: THE system SHALL sắp xếp mặc định theo tên tăng dần.
- **UC02-03**: WHEN khách chọn "Nổi bật", THE system SHALL đặt các sản phẩm nổi bật lên
  trước, sau đó đến các sản phẩm còn lại theo tên tăng dần.
- **UC02-04**: WHEN khách chọn "Giá tăng dần" hoặc "Giá giảm dần", THE system SHALL sắp
  xếp theo giá hiển thị; cùng giá thì theo tên tăng dần.
- **UC02-05**: WHEN khách bật lọc "Chỉ còn hàng", THE system SHALL chỉ hiển thị sản phẩm
  còn hàng.
- **UC02-06**: THE system SHALL áp dụng đồng thời danh mục đang chọn, cách sắp xếp và
  lọc còn hàng; chỉ sản phẩm thỏa mọi điều kiện được hiển thị.

### UC03 — Xem chi tiết sản phẩm và tài liệu kiểm định

- **UC03-01**: WHEN khách chọn một sản phẩm đang bán, THE system SHALL hiển thị chi
  tiết gồm: hình ảnh, tên, danh mục, mô tả, nguồn gốc, hướng dẫn bảo quản, đơn vị tính,
  giá thường, giá ưu đãi (nếu có), trạng thái còn hàng và các lựa chọn theo UC04.
- **UC03-02**: THE system SHALL liệt kê tài liệu kiểm định, chứng nhận của sản phẩm kèm
  loại tài liệu (giấy tờ nguồn gốc, giấy kiểm dịch thú y, giấy chứng nhận an toàn thực
  phẩm) và cho khách mở từng tài liệu để xem.

### UC04 — Chọn tùy chọn cho mặt hàng

- **UC04-01**: THE system SHALL cho khách chọn một lựa chọn giá trong "Giá thường" và
  "Giá ưu đãi" đối với sản phẩm có giá ưu đãi đang áp dụng; WHERE sản phẩm không có giá
  ưu đãi đang áp dụng, THE system SHALL chỉ cho chọn "Giá thường".
- **UC04-02**: THE system SHALL cho khách chọn một khối lượng trong 300g, 500g, 1kg đối
  với sản phẩm bán theo kg; mỗi đơn vị mua là một gói có khối lượng đã chọn. WHERE sản
  phẩm bán theo đơn vị đếm, THE system SHALL không hiển thị lựa chọn khối lượng.
- **UC04-03**: THE system SHALL cho khách chọn một cách sơ chế trong "Nguyên miếng"
  (whole cut) và "Thái lát" (sliced) đối với sản phẩm bán theo kg. WHERE sản phẩm bán
  theo đơn vị đếm, THE system SHALL không hiển thị lựa chọn cách sơ chế.
- **UC04-04**: THE system SHALL cho khách nhập số lượng là số nguyên từ 1 đến 99.
- **UC04-05**: WHEN khách thay đổi lựa chọn giá, khối lượng, cách sơ chế hoặc số lượng,
  THE system SHALL tính lại đơn giá và thành tiền của mặt hàng ở phía máy chủ theo
  BR-005 và hiển thị kết quả.
- **UC04-06**: WHERE khách chưa chọn khối lượng hoặc cách sơ chế đối với sản phẩm bán
  theo kg, THE system SHALL yêu cầu chọn đủ trước khi cho thêm vào giỏ hoặc mua ngay.

### UC05 — Giỏ hàng

- **UC05-01**: WHEN khách chọn thêm vào giỏ một mặt hàng đã chọn đủ tùy chọn của một
  sản phẩm còn hàng, THE system SHALL thêm mặt hàng vào giỏ; WHERE giỏ đã có dòng cùng
  sản phẩm, cùng lựa chọn giá, khối lượng và cách sơ chế, THE system SHALL cộng số
  lượng vào dòng đó.
- **UC05-02**: THE system SHALL hiển thị giỏ hàng với từng dòng (tên sản phẩm, lựa chọn
  giá, khối lượng, cách sơ chế, đơn giá, số lượng, thành tiền) và tổng tiền hàng.
- **UC05-03**: WHEN khách đổi số lượng của một dòng, THE system SHALL cập nhật số lượng
  trong khoảng 1 đến 99 và tính lại thành tiền; WHEN khách xóa một dòng, THE system
  SHALL bỏ dòng đó khỏi giỏ.
- **UC05-04**: THE system SHALL tính lại đơn giá, thành tiền và trạng thái của từng dòng
  theo dữ liệu sản phẩm hiện hành mỗi khi khách mở giỏ hoặc sang bước thanh toán.
- **UC05-05**: WHERE sản phẩm của một dòng trong giỏ đã tạm ngưng, THE system SHALL đánh
  dấu dòng là "Không còn bán"; WHERE tồn có thể sử dụng không còn đủ cho số lượng của
  dòng, THE system SHALL đánh dấu dòng là "Không đủ hàng".
- **UC05-06**: WHILE giỏ còn dòng "Không còn bán" hoặc "Không đủ hàng", THE system SHALL
  không cho khách sang bước thanh toán.

### UC06 — Mua ngay

- **UC06-01**: WHEN khách chọn "Mua ngay" trên một mặt hàng đã chọn đủ tùy chọn của một
  sản phẩm còn hàng, THE system SHALL đưa khách thẳng sang bước thanh toán với đúng một
  dòng hàng là mặt hàng đó.
- **UC06-02**: THE system SHALL NOT thêm mặt hàng mua ngay vào giỏ hàng và SHALL NOT làm
  thay đổi các dòng đang có trong giỏ.

### UC07 — Thanh toán và đặt hàng

- **UC07-01**: THE system SHALL hiển thị biểu mẫu thông tin thanh toán và giao hàng gồm:
  tên người nhận, số điện thoại, hình thức nhận hàng, địa chỉ giao hàng, ngày và khung
  giờ nhận hàng, phương thức thanh toán, mã giảm giá (không bắt buộc), ghi chú (không
  bắt buộc); cùng danh sách dòng hàng và các thành phần tiền.
- **UC07-02**: WHERE khách chọn hình thức nhận hàng giao tận nhà (nhãn "COD"), THE
  system SHALL bắt buộc địa chỉ giao hàng; WHERE khách chọn nhận tại cửa hàng (nhãn
  "Pickup at store"), THE system SHALL không bắt buộc địa chỉ giao hàng và SHALL tính
  phí giao hàng bằng 0.
- **UC07-03**: WHEN khách nhập mã giảm giá, THE system SHALL kiểm tra mã ở phía máy chủ
  và hiển thị số tiền giảm theo BR-007; WHERE mã không áp dụng được, THE system SHALL
  báo mã không áp dụng được và cho phép tiếp tục đặt hàng không kèm giảm giá.
- **UC07-04**: WHEN khách xác nhận đặt hàng với thông tin hợp lệ, THE system SHALL kiểm
  tra tồn theo BR-010, tính các thành phần tiền ở phía máy chủ theo BR-005 đến BR-009,
  lưu đơn hàng ở trạng thái "mới" với dữ liệu chốt theo BR-011 và hiển thị xác nhận đặt
  hàng kèm mã đơn.
- **UC07-05**: WHERE thông tin không hợp lệ hoặc một dòng không đủ tồn, THE system SHALL
  từ chối toàn bộ đơn với mã lỗi tương ứng và SHALL NOT tạo đơn hàng.
- **UC07-06**: WHEN khách chọn thanh toán COD, THE system SHALL ghi đơn với trạng thái
  thanh toán "chưa thanh toán".
- **UC07-07**: WHEN khách chọn thanh toán VietQR, THE system SHALL ghi đơn với trạng
  thái thanh toán "chưa thanh toán" và hiển thị mã QR VietQR chứa đúng tổng cộng phải
  trả và nội dung chuyển khoản có mã đơn.
  [NEEDS CLARIFICATION: Thanh toán VietQR có tích hợp với cổng thanh toán để tự xác nhận, hay hệ thống chỉ sinh mã QR và nhân viên xác nhận đã nhận tiền thủ công?]
- **UC07-08**: WHEN nhân viên cửa hàng hoặc quản lý xác nhận đã nhận tiền của một đơn
  thanh toán VietQR, THE system SHALL chuyển trạng thái thanh toán của đơn sang "đã
  thanh toán" và ghi người xác nhận, thời điểm; WHERE đơn đã ở "đã thanh toán", THE
  system SHALL không thay đổi dữ liệu.
- **UC07-09**: THE system SHALL NOT dùng đơn giá, thành tiền hay số tiền giảm do phía
  khách gửi lên; mọi thành phần tiền lấy từ kết quả tính ở phía máy chủ.
- **UC07-10**: THE system SHALL lưu đơn hàng và toàn bộ dòng đơn như một thao tác duy
  nhất: hoặc cả đơn được lưu, hoặc không có gì được lưu.

### UC08 — Theo dõi đơn hàng

- **UC08-01**: WHEN khách tra cứu bằng mã đơn và số điện thoại người nhận, THE system
  SHALL hiển thị của đơn đó: mã đơn, trạng thái đơn, hình thức nhận hàng, ngày và khung
  giờ nhận hàng, phương thức thanh toán, trạng thái thanh toán, danh sách dòng hàng và
  các thành phần tiền.
  [NEEDS CLARIFICATION: Khách hàng có phải đăng nhập tài khoản để đặt hàng và theo dõi đơn, hay đặt hàng không cần tài khoản và tra cứu bằng mã đơn cùng số điện thoại người nhận?]
- **UC08-02**: WHERE mã đơn không tồn tại hoặc số điện thoại không khớp, THE system SHALL
  báo "Không tìm thấy đơn" và SHALL NOT hiển thị dữ liệu đơn hay cho biết mã đơn có tồn
  tại hay không.
- **UC08-03**: WHERE cùng một máy khách tra cứu thất bại quá 10 lần trong 10 phút, THE
  system SHALL từ chối mọi tra cứu từ máy khách đó trong 10 phút tiếp theo với lỗi
  TRACKING_RATE_LIMITED.

### UC09 — Bảng Kanban và danh sách đơn của nhân viên cửa hàng

- **UC09-01**: THE system SHALL hiển thị bảng Kanban của nhân viên cửa hàng gồm ba cột
  "New" (mới), "Preparing" (đang chuẩn bị), "Ready" (sẵn sàng); mỗi đơn nằm đúng một cột
  theo trạng thái của đơn.
- **UC09-02**: THE system SHALL hiển thị mỗi thẻ đơn gồm: mã đơn, tên khách, số điện
  thoại, hình thức nhận hàng, ngày và khung giờ nhận hàng, trạng thái thanh toán, số
  mặt hàng và tổng cộng.
- **UC09-03**: THE system SHALL sắp xếp thẻ trong mỗi cột theo ngày và khung giờ nhận
  hàng đến sớm trước; cùng khung giờ thì theo thời điểm tạo đơn tăng dần.
- **UC09-04**: THE system SHALL hiển thị danh sách đơn đã hoàn tất riêng khỏi bảng Kanban,
  sắp xếp theo thời điểm hoàn tất giảm dần, mặc định 20 đơn mỗi trang.
- **UC09-05**: THE system SHALL NOT hiển thị đơn ở trạng thái "đang giao" trên bảng
  Kanban của nhân viên cửa hàng.
- **UC09-06**: WHERE người dùng không có vai trò nhân viên cửa hàng hoặc quản lý, THE
  system SHALL từ chối mọi truy vấn và thao tác của UC09 đến UC13 với lỗi
  AUTHORIZATION_DENIED.

### UC10 — Tìm kiếm và lọc đơn hàng

- **UC10-01**: WHEN người dùng nhập từ khóa tìm kiếm, THE system SHALL chỉ trả về các đơn
  có mã đơn, tên khách, số điện thoại hoặc tên sản phẩm trong đơn chứa từ khóa, không
  phân biệt chữ hoa hay chữ thường.
- **UC10-02**: WHEN nhân viên cửa hàng lọc theo trạng thái, THE system SHALL cho chọn
  New, Preparing, Ready hoặc hoàn tất; WHEN quản lý lọc theo trạng thái, THE system
  SHALL cho chọn thêm Out for Delivery.
- **UC10-03**: WHEN người dùng lọc theo khung giờ nhận hàng với một khung giờ và tùy chọn
  một ngày, THE system SHALL chỉ trả về các đơn có khung giờ nhận hàng khớp và thuộc ngày
  đã chọn (nếu có).
- **UC10-04**: WHEN người dùng lọc theo hình thức nhận hàng với một trong ba giá trị
  "All", "COD", "Pickup at store", THE system SHALL trả về tương ứng mọi đơn, đơn giao
  tận nhà, đơn nhận tại cửa hàng.
- **UC10-05**: THE system SHALL áp dụng đồng thời từ khóa và mọi bộ lọc đang chọn; chỉ
  đơn thỏa mọi điều kiện được hiển thị.
- **UC10-06**: THE system SHALL áp dụng từ khóa và các bộ lọc cho bảng Kanban (thẻ trong
  các cột) và cho danh sách đơn đã hoàn tất.

### UC11 — Nhận xử lý đơn hàng

- **UC11-01**: THE system SHALL hiển thị nút "Prepare Order" trên thẻ và màn hình chi
  tiết của đơn ở trạng thái "mới".
- **UC11-02**: WHEN nhân viên cửa hàng hoặc quản lý nhấn "Prepare Order" trên một đơn ở
  trạng thái "mới", THE system SHALL chuyển đơn sang "đang chuẩn bị", chuyển thẻ đơn
  sang cột "Preparing" và ghi bản ghi chuyển trạng thái theo BR-014.
- **UC11-03**: WHERE đơn không còn ở trạng thái "mới" (đã có người khác nhận xử lý
  trước), THE system SHALL từ chối với lỗi INVALID_STATE và SHALL NOT thay đổi trạng
  thái.

### UC12 — Chuẩn bị hàng cho đơn

- **UC12-01**: WHEN người dùng mở một thẻ đơn ở trạng thái "đang chuẩn bị", THE system
  SHALL mở màn hình quản lý chi tiết của đơn với danh sách từng mặt hàng kèm ô đánh dấu.
- **UC12-02**: WHEN người dùng đánh dấu một mặt hàng, THE system SHALL ghi mặt hàng đó là
  đã kiểm kèm người đánh dấu và thời điểm; WHEN người dùng bỏ đánh dấu, THE system SHALL
  trả mặt hàng về chưa kiểm.
- **UC12-03**: WHILE còn ít nhất một mặt hàng chưa được đánh dấu, THE system SHALL giữ
  nút "Prepare Items" ở trạng thái không bấm được.
- **UC12-04**: WHEN mọi mặt hàng đã được đánh dấu và người dùng nhấn "Prepare Items", THE
  system SHALL chuyển đơn sang "sẵn sàng", chuyển thẻ đơn sang cột "Ready", khóa các ô
  đánh dấu và ghi bản ghi chuyển trạng thái theo BR-014.
- **UC12-05**: WHERE đơn không còn ở trạng thái "đang chuẩn bị" hoặc còn mặt hàng chưa
  đánh dấu, THE system SHALL từ chối với lỗi INVALID_STATE hoặc ITEMS_NOT_CHECKED và
  SHALL NOT chuyển trạng thái.
- **UC12-06**: THE system SHALL chỉ ghi nhận việc đánh dấu trên dữ liệu đơn của feature
  này và SHALL NOT làm thay đổi tồn kho hay dữ liệu lô.

### UC13 — Phát hành hóa đơn

- **UC13-01**: WHEN người dùng mở một thẻ đơn ở trạng thái "sẵn sàng", THE system SHALL
  hiển thị chi tiết đơn kèm nút "Issue Invoice" và nút "Back"; WHEN người dùng nhấn
  "Back", THE system SHALL quay lại màn hình danh sách đơn.
- **UC13-02**: WHEN người dùng nhấn "Issue Invoice" trên một đơn chưa có hóa đơn, THE
  system SHALL mở màn hình phát hành hóa đơn với bản xem trước có Status "Preview" và đủ
  các trường theo BR-017.
- **UC13-03**: WHEN người dùng xác nhận phát hành từ bản xem trước, THE system SHALL lưu
  hóa đơn với Status "Issued", ghi người phát hành và thời điểm phát hành.
- **UC13-04**: WHERE đơn đã có hóa đơn "Issued", THE system SHALL mở hóa đơn đó và SHALL
  NOT tạo bản xem trước mới.
- **UC13-05**: WHEN người dùng rời màn hình phát hành mà chưa xác nhận, THE system SHALL
  không lưu hóa đơn nào cho đơn.
- **UC13-06**: THE system SHALL NOT cho sửa hoặc xóa hóa đơn đã phát hành qua bất kỳ thao
  tác nào của feature này.
- **UC13-07**: THE system SHALL lấy thông tin truy xuất lô (mã lô, ngày nhập, hạn sử
  dụng) từ các lô kho đã phân bổ hoặc đã xuất cho đơn; WHERE chưa có lô nào, THE system
  SHALL hiển thị "Chưa có" cho các trường này của mặt hàng tương ứng.

### UC14 — Bảng Kanban và chi tiết đơn của quản lý

- **UC14-01**: THE system SHALL hiển thị bảng Kanban của quản lý gồm bốn cột "New" (mới),
  "Preparing" (đang chuẩn bị), "Ready" (sẵn sàng) và "Out for Delivery" (đang giao); mỗi
  đơn nằm đúng một cột theo trạng thái của đơn.
- **UC14-02**: THE system SHALL hiển thị thẻ đơn, danh sách đơn đã hoàn tất và kết quả
  tìm kiếm, lọc cho quản lý theo cùng nội dung, thứ tự và phân trang với UC09 và UC10.
- **UC14-03**: WHEN quản lý chọn một thẻ đơn, THE system SHALL hiển thị chi tiết đơn theo
  BR-016.
- **UC14-04**: THE system SHALL cho phép quản lý thực hiện các thao tác ở UC11, UC12 và
  UC13.

### UC15 — Điều phối giao hàng

- **UC15-01**: THE system SHALL hiển thị trên màn hình đơn hàng của quản lý một nút để mở
  màn hình điều phối giao hàng.
- **UC15-02**: THE system SHALL hiển thị trên màn hình điều phối hai nhóm theo trạng
  thái điều phối: "Chưa gán shipper" (unassigned) gồm các đơn giao tận nhà ở trạng thái
  "sẵn sàng", và "Đã gán shipper" (assigned) gồm các đơn giao tận nhà ở trạng thái "đang
  giao".
- **UC15-03**: THE system SHALL hiển thị mỗi thẻ đơn chưa gán shipper gồm: mã đơn, tên
  khách, địa chỉ giao hàng và trạng thái thanh toán ("Đã thanh toán" hoặc "COD").
- **UC15-04**: THE system SHALL hiển thị mỗi thẻ đơn đã gán shipper gồm: mã đơn, tên
  khách, địa chỉ giao hàng, trạng thái thanh toán và tên shipper.
- **UC15-05**: WHEN quản lý chọn một thẻ đơn chưa giao (chưa gán hoặc đã gán shipper),
  THE system SHALL hiển thị chi tiết đầy đủ của đơn theo BR-016 cùng thông tin gán shipper
  hiện tại (nếu có).
- **UC15-06**: WHEN quản lý chọn một shipper đang hoạt động và xác nhận gán cho một đơn ở
  nhóm "Chưa gán shipper", THE system SHALL ghi shipper, người gán và thời điểm gán vào
  đơn, chuyển đơn sang "đang giao", chuyển thẻ đơn sang nhóm "Đã gán shipper" và cột
  "Out for Delivery", rồi ghi bản ghi chuyển trạng thái theo BR-014.
- **UC15-07**: WHERE đơn không còn ở trạng thái "sẵn sàng" hoặc đã có shipper, THE system
  SHALL từ chối với lỗi INVALID_STATE và SHALL NOT gán.
- **UC15-08**: WHERE đơn thanh toán bằng VietQR chưa được xác nhận đã thanh toán, THE
  system SHALL từ chối việc gán shipper với lỗi PAYMENT_PENDING.
- **UC15-09**: WHEN quản lý xác nhận gỡ shipper khỏi một đơn ở nhóm "Đã gán shipper", THE
  system SHALL xóa shipper hiện tại khỏi đơn, chuyển đơn về "sẵn sàng", chuyển thẻ đơn về
  nhóm "Chưa gán shipper" và cột "Ready", rồi ghi bản ghi chuyển trạng thái kèm shipper
  bị gỡ, người gỡ và thời điểm.
- **UC15-10**: WHERE đơn không ở trạng thái "đang giao" hoặc không có shipper, THE system
  SHALL từ chối với lỗi INVALID_STATE và SHALL NOT thay đổi dữ liệu.
- **UC15-11**: WHERE shipper được chọn không tồn tại hoặc không còn hoạt động, THE system
  SHALL từ chối với lỗi SHIPPER_NOT_AVAILABLE.
- **UC15-12**: WHERE người dùng không có vai trò quản lý, THE system SHALL từ chối với lỗi
  AUTHORIZATION_DENIED.

### UC16 — Hoàn tất đơn hàng

- **UC16-01**: WHEN nhân viên cửa hàng hoặc quản lý xác nhận đã bàn giao một đơn nhận tại
  cửa hàng ở trạng thái "sẵn sàng", THE system SHALL chuyển đơn sang "hoàn tất" và ghi
  người xác nhận, thời điểm hoàn tất.
- **UC16-02**: WHEN quản lý xác nhận một đơn giao tận nhà ở trạng thái "đang giao" đã
  giao thành công, THE system SHALL chuyển đơn sang "hoàn tất" và ghi người xác nhận,
  thời điểm hoàn tất.
- **UC16-03**: WHEN đơn chuyển sang "hoàn tất" mà chưa thanh toán, THE system SHALL
  chuyển trạng thái thanh toán sang "đã thanh toán" và ghi thời điểm.
- **UC16-04**: WHERE đơn không ở trạng thái phù hợp với thao tác xác nhận, THE system
  SHALL từ chối với lỗi INVALID_STATE và SHALL NOT thay đổi dữ liệu.
- **UC16-05**: WHERE người dùng không có vai trò phù hợp với thao tác xác nhận, THE
  system SHALL từ chối với lỗi AUTHORIZATION_DENIED.
- **UC16-06**: WHEN đơn chuyển sang "hoàn tất", THE system SHALL gỡ thẻ đơn khỏi bảng
  Kanban và đưa đơn vào danh sách đơn đã hoàn tất.

### Business Rules

* **BR-001 — Sản phẩm bán cho khách**: Chỉ sản phẩm ở trạng thái bán "đang bán" của
  danh mục sản phẩm được hiển thị và đặt được. Sản phẩm "tạm ngưng" không xuất hiện
  trong bất kỳ danh sách, kết quả lọc, trang ưu đãi hay chi tiết nào của khách.
* **BR-002 — Giá hiển thị**: Giá hiển thị của một sản phẩm là giá ưu đãi nếu sản phẩm có
  giá ưu đãi đang áp dụng, ngược lại là giá thường. Giá tính theo đơn vị tính của sản
  phẩm: đồng mỗi kg với sản phẩm theo kg, đồng mỗi đơn vị với sản phẩm theo đơn vị đếm.
* **BR-003 — Giá ưu đãi và lựa chọn giá**: Giá thường là giá bán hiện hành của sản phẩm
  trong danh mục sản phẩm. Giá ưu đãi là mức giá thấp hơn giá thường, áp dụng trong một
  thời hạn hiệu lực; tại một thời điểm một sản phẩm có tối đa một giá ưu đãi đang áp
  dụng. Lựa chọn giá của một mặt hàng là "Giá thường" hoặc "Giá ưu đãi"; lựa chọn "Giá
  ưu đãi" chỉ hợp lệ khi giá ưu đãi còn hiệu lực tại thời điểm tính tiền.
* **BR-004 — Còn hàng**: Sản phẩm còn hàng khi đang bán và tồn có thể sử dụng của sản
  phẩm không nhỏ hơn đơn vị mua nhỏ nhất. Đơn vị mua nhỏ nhất là 300g với sản phẩm theo
  kg và 1 với sản phẩm theo đơn vị đếm. Tồn có thể sử dụng lấy theo quy tắc tồn kho của
  001-warehouse-management (chỉ các lô đang lưu, chất lượng đạt, chưa hết hạn). Sản phẩm
  đang bán nhưng không còn hàng hiển thị "Hết hàng" và không đặt được.
* **BR-005 — Đơn giá và thành tiền của dòng hàng**: Với sản phẩm theo kg, đơn giá bằng
  giá đã chọn nhân khối lượng gói (g) chia 1000, làm tròn đến số đồng gần nhất (phần lẻ
  từ 0,5 đồng trở lên làm tròn lên); thành tiền bằng đơn giá nhân số lượng. Với sản phẩm
  theo đơn vị đếm, đơn giá bằng giá đã chọn; thành tiền bằng đơn giá nhân số lượng. Cách
  sơ chế không làm thay đổi đơn giá. Mọi số tiền là số nguyên đồng.
* **BR-006 — Tổng tiền hàng**: Tổng tiền hàng (Subtotal) bằng tổng thành tiền của các
  dòng hàng.
* **BR-007 — Giảm giá**: Một đơn áp tối đa một mã giảm giá. Mã giảm giá áp dụng được khi
  còn trong thời hạn hiệu lực và tổng tiền hàng không nhỏ hơn mức đơn tối thiểu của mã
  (nếu có). Số tiền giảm bằng tổng tiền hàng nhân phần trăm giảm của mã, làm tròn đến số
  đồng gần nhất, không vượt mức giảm tối đa của mã (nếu có) và không vượt tổng tiền hàng.
* **BR-008 — VAT**: Thuế suất VAT là cài đặt chung của cửa hàng. VAT bằng (tổng tiền
  hàng trừ số tiền giảm) nhân thuế suất, làm tròn đến số đồng gần nhất.
* **BR-009 — Phí giao hàng và tổng cộng**: Phí giao hàng (Delivery Fee) là một mức cố
  định trong cài đặt của cửa hàng, chỉ áp dụng cho đơn giao tận nhà; đơn nhận tại cửa
  hàng có phí giao hàng bằng 0. Tổng cộng (Grand Total) bằng tổng tiền hàng trừ số tiền
  giảm, cộng VAT, cộng phí giao hàng. Tổng cộng là số tiền khách phải thanh toán.
* **BR-010 — Kiểm tra tồn khi đặt hàng**: Khi đặt hàng, hệ thống kiểm tra từng dòng:
  khối lượng đặt (với sản phẩm theo kg) hoặc số lượng đặt (với sản phẩm theo đơn vị đếm)
  không được vượt tồn có thể sử dụng của sản phẩm tại thời điểm đặt. Thiếu ở bất kỳ dòng
  nào thì hệ thống từ chối toàn bộ đơn với lỗi INSUFFICIENT_STOCK.
* **BR-011 — Chốt dữ liệu khi đặt hàng**: Đơn hàng lưu tại thời điểm đặt: tên sản phẩm,
  đơn vị tính, lựa chọn giá, đơn giá, khối lượng gói, khối lượng đặt, cách sơ chế, số
  lượng và thành tiền của từng dòng; số tiền giảm, VAT, phí giao hàng, tổng cộng; thông
  tin người nhận và nhận hàng. Thay đổi giá, tạm ngưng sản phẩm hay kết thúc ưu đãi sau
  đó không làm thay đổi đơn đã đặt. Dòng đơn và các thành phần tiền không sửa sau khi
  đặt.
* **BR-012 — Hình thức nhận hàng**: Hình thức nhận hàng có hai giá trị: giao tận nhà
  (nhãn hiển thị "COD") và nhận tại cửa hàng (nhãn hiển thị "Pickup at store"). Trong bộ
  lọc hình thức nhận hàng, nhãn "COD" chỉ các đơn giao tận nhà, bất kể đơn đã thanh toán
  trước hay sẽ thu tiền khi nhận.
* **BR-013 — Khung giờ nhận hàng**: Khung giờ nhận hàng là các khoảng thời gian trong
  ngày do cửa hàng định nghĩa trước. Khách chọn một ngày và một khung giờ; chỉ chọn được
  khung giờ đang dùng và chưa kết thúc tại thời điểm đặt hàng.
* **BR-014 — Trạng thái đơn và luồng chuyển**: Đơn hàng có năm trạng thái. Đơn nhận tại
  cửa hàng đi theo luồng: mới (New) → đang chuẩn bị (Preparing) → sẵn sàng (Ready) →
  hoàn tất (Completed). Đơn giao tận nhà đi theo luồng: mới → đang chuẩn bị → sẵn sàng →
  đang giao (Out for Delivery) → hoàn tất, và quay về "sẵn sàng" khi bị gỡ shipper.
  Feature này không có chuyển trạng thái nào khác. Mỗi lần chuyển trạng thái ghi một bản
  ghi nhật ký gồm trạng thái trước, trạng thái sau, thao tác, người thực hiện và thời
  điểm.
* **BR-015 — Trạng thái thanh toán**: Trạng thái thanh toán có hai giá trị "chưa thanh
  toán" và "đã thanh toán", độc lập với trạng thái đơn. Đơn thanh toán COD ở "chưa thanh
  toán" cho đến khi hoàn tất; đơn thanh toán VietQR chuyển sang "đã thanh toán" khi được
  xác nhận đã nhận tiền. Trên màn hình điều phối giao hàng, trạng thái thanh toán hiển
  thị là "Đã thanh toán" hoặc "COD".
* **BR-016 — Chi tiết đơn**: Chi tiết một đơn gồm: mã đơn, thời điểm tạo, trạng thái, tên
  khách, số điện thoại, hình thức nhận hàng, địa chỉ giao hàng (nếu có), ngày và khung
  giờ nhận hàng, phương thức thanh toán, trạng thái thanh toán, ghi chú, danh sách dòng
  hàng (tên sản phẩm, lựa chọn giá, khối lượng, cách sơ chế, đơn giá, số lượng, thành
  tiền), tổng tiền hàng, số tiền giảm, VAT, phí giao hàng, tổng cộng và shipper đang
  được gán (nếu có).
* **BR-017 — Nội dung hóa đơn**: Hóa đơn gồm các trường sau.
  * Loại chứng từ (Document Type): "Invoice".
  * Trạng thái (Status): "Preview" hoặc "Issued".
  * Thông tin người bán: tên, địa chỉ, số điện thoại, mã số thuế, lấy từ thông tin cửa
    hàng.
  * Thông tin người mua: tên, số điện thoại, hình thức nhận hàng, địa chỉ, lấy từ đơn;
    đơn nhận tại cửa hàng ghi địa chỉ "Nhận tại cửa hàng".
  * Chi tiết sản phẩm, mỗi mặt hàng một dòng: tên, cách sơ chế, khối lượng, đơn giá, số
    lượng, thành tiền.
  * Thông tin truy xuất của từng mặt hàng: mã lô (nhiều lô thì liệt kê đủ), ngày nhập,
    hạn sử dụng lấy từ các lô kho đã phân bổ hoặc đã xuất cho đơn; hướng dẫn bảo quản,
    xuất xứ lấy từ dữ liệu sản phẩm.
  * Tổng tiền hàng (Subtotal); số tiền giảm (chỉ khi đơn có giảm giá); VAT; phí giao
    hàng (Delivery Fee); tổng cộng (Grand Total).
  * Phương thức và trạng thái thanh toán, ví dụ "VietQR — đã thanh toán", "COD — chưa
    thanh toán".
  * Mã đơn.
* **BR-018 — Một đơn một hóa đơn**: Mỗi đơn có tối đa một hóa đơn. Bản "Preview" không
  được lưu thành chứng từ; hóa đơn "Issued" không sửa, không xóa.
* **BR-019 — Mã đơn**: Mã đơn là duy nhất trên toàn hệ thống, do hệ thống tạo khi đặt
  hàng và có độ ngẫu nhiên đủ để không đoán trước được.
* **BR-020 — Tách kho và bán hàng**: Feature này chỉ đọc tồn kho để hiển thị còn hàng và
  kiểm tra khi đặt hàng. Việc giữ hàng, phân bổ lô và xuất hàng thuộc
  001-warehouse-management; feature này không sửa tồn kho hay dữ liệu lô. Tiền của đơn
  tính theo khối lượng và số lượng đã đặt, không tính lại theo số lượng thực xuất của
  kho.
  [NEEDS CLARIFICATION: Khi đặt hàng, hệ thống có giữ hàng ngay không, và khi kho báo thiếu hàng hoặc số thực xuất khác số đặt thì đơn và tiền được xử lý thế nào?]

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
  * Rule: `Khung giờ đang dùng; thời điểm kết thúc của khung giờ ở ngày đã chọn phải sau
    thời điểm đặt hàng.`
  * Expected result: `Từ chối với TIME_SLOT_UNAVAILABLE.`
* **VR-006 — `Phương thức thanh toán`**
  * Rule: `COD hoặc VietQR.`
  * Expected result: `Từ chối với INVALID_INPUT.`
* **VR-007 — `Mã giảm giá`**
  * Rule: `Không bắt buộc, 1–50 ký tự.`
  * Expected result: `Không từ chối đơn; báo mã không áp dụng được với
    DISCOUNT_CODE_INVALID.`
* **VR-008 — `Ghi chú`**
  * Rule: `Không bắt buộc, tối đa 500 ký tự.`
  * Expected result: `Từ chối với INVALID_INPUT.`
* **VR-009 — `Lựa chọn giá`**
  * Rule: `"Giá thường" hoặc "Giá ưu đãi"; "Giá ưu đãi" chỉ nhận khi giá ưu đãi còn hiệu
    lực tại thời điểm tính tiền.`
  * Expected result: `Từ chối với OFFER_NOT_AVAILABLE.`
* **VR-010 — `Khối lượng`**
  * Rule: `300, 500 hoặc 1000 gam; chỉ với sản phẩm bán theo kg.`
  * Expected result: `Từ chối với INVALID_INPUT.`
* **VR-011 — `Cách sơ chế`**
  * Rule: `"Nguyên miếng" hoặc "Thái lát"; chỉ với sản phẩm bán theo kg.`
  * Expected result: `Từ chối với INVALID_INPUT.`
* **VR-012 — `Số lượng`**
  * Rule: `Số nguyên từ 1 đến 99.`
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
  * Rule: `Bắt buộc, 1–50 ký tự.`
  * Expected result: `Từ chối với INVALID_INPUT.`
* **VR-019 — `Từ khóa tìm kiếm`**
  * Rule: `1–100 ký tự sau khi bỏ khoảng trắng thừa ở hai đầu.`
  * Expected result: `Từ chối với INVALID_INPUT.`

---

## 4. Non-functional Requirements

### Performance

* **NFR-001**: Danh sách sản phẩm, trang ưu đãi, lọc và sắp xếp (UC01, UC02) với tối đa
  2.000 sản phẩm có thời gian phản hồi P95 không quá 1 giây.
* **NFR-002**: Tính tiền mặt hàng, giỏ hàng và đặt hàng (UC04 đến UC07) có thời gian
  phản hồi P95 không quá 2 giây.
* **NFR-003**: Bảng Kanban, tìm kiếm, lọc đơn hàng, điều phối giao hàng và phát hành hóa
  đơn (UC09 đến UC15) với tối đa 100.000 đơn có thời gian phản hồi P95 không quá 2 giây.

### Security

* **NFR-004**: Mọi thao tác và truy vấn của nhân viên cửa hàng và quản lý được kiểm tra
  quyền ở phía máy chủ trước khi đọc hoặc thay đổi dữ liệu; ẩn thao tác trên giao diện
  không thay thế kiểm tra quyền.
* **NFR-005**: Mọi thành phần tiền của giỏ hàng và đơn hàng được tính ở phía máy chủ;
  hệ thống không sử dụng số tiền do phía khách gửi lên.
* **NFR-006**: Khách chỉ xem được một đơn khi cung cấp đúng cả mã đơn và số điện thoại
  người nhận của đơn đó; thông báo lỗi không cho biết mã đơn có tồn tại hay không.
* **NFR-007**: Yêu cầu làm thay đổi dữ liệu gửi từ trình duyệt (đặt hàng, chuyển trạng
  thái đơn, đánh dấu mặt hàng, gán hoặc gỡ shipper, phát hành hóa đơn) được bảo vệ chống
  giả mạo yêu cầu (CSRF) theo Constitution ARCH-006.
* **NFR-008**: Mỗi lần chuyển trạng thái đơn, gán hoặc gỡ shipper, xác nhận thanh toán
  và phát hành hóa đơn ghi rõ người thực hiện và thời điểm. Nhật ký hệ thống không ghi
  thông tin khách hàng (tên, số điện thoại, địa chỉ) ngoài bản ghi của chính đơn đó.

### Reliability

* **NFR-009**: Đặt hàng lưu đơn hàng và toàn bộ dòng đơn như một thao tác duy nhất: hoặc
  tất cả được lưu, hoặc không có gì được lưu.
* **NFR-010**: Khi hai người cùng thao tác trên một đơn (Prepare Order, Prepare Items, gán
  hoặc gỡ shipper, hoàn tất đơn), chỉ một thao tác thành công; thao tác còn lại nhận
  INVALID_STATE và đơn luôn ở đúng một trạng thái.
* **NFR-011**: Bản ghi nhật ký chuyển trạng thái và hóa đơn đã phát hành không bị mất
  hoặc thay đổi bởi lỗi xảy ra sau đó.
* **NFR-012**: Thao tác ghi thất bại để lại dữ liệu đơn hàng, hóa đơn và nhật ký như
  trước khi thao tác.

### Availability / Scalability

* **NFR-013**: Feature hỗ trợ tối đa 2.000 sản phẩm, 100.000 đơn và 50 khách đặt hàng
  cùng lúc mà vẫn đạt NFR-001 đến NFR-003.
* **NFR-014**: N/A — tính sẵn sàng do hạ tầng chung của hệ thống quyết định; feature này
  không có yêu cầu riêng.

### Other Constraints

* **NFR-015**: Tiền hiển thị bằng Việt Nam Đồng, không có số thập phân, có dấu phân
  cách hàng nghìn. Khối lượng gói hiển thị bằng gam (300g, 500g, 1kg); khối lượng đặt của
  sản phẩm theo kg hiển thị bằng kg với ba chữ số thập phân.
* **NFR-016**: Ngày và thời điểm hiển thị theo giờ địa phương tại Việt Nam (UTC+7).
* **NFR-017**: Thông báo lỗi hiển thị bằng tiếng Việt, nêu rõ thao tác hoặc trường bị từ
  chối; không hiển thị chi tiết kỹ thuật nội bộ.

---

## 5. Data Model

`order` (đơn hàng):
`id, code, status (mới, đang chuẩn bị, sẵn sàng, đang giao, hoàn tất), customer_name,
customer_phone, fulfillment_method (giao tận nhà, nhận tại cửa hàng), delivery_address,
receive_date, time_slot_id, payment_method (COD, VietQR), payment_status (chưa thanh
toán, đã thanh toán), paid_at, discount_code, discount_amount, subtotal, vat_rate,
vat_amount, delivery_fee, grand_total, note, shipper_id, assigned_by, assigned_at,
completed_by, completed_at, lines (product_id, product_name, product_unit, price_option
(giá thường, giá ưu đãi), weight_grams, preparation_method (nguyên miếng, thái lát,
không áp dụng), unit_price, quantity, ordered_weight, subtotal, is_checked, checked_by,
checked_at), created_at`.
Persistent. Ràng buộc: `code` duy nhất; `grand_total` bằng `subtotal` trừ
`discount_amount` cộng `vat_amount` cộng `delivery_fee`; một đơn có nhiều nhất một hóa
đơn. Dòng đơn và các thành phần tiền không sửa sau khi đặt.

`cart` (giỏ hàng):
`items (product_id, price_option, weight_grams, preparation_method, quantity)`.
Runtime-only. Thuộc về một lượt mua hàng trên một thiết bị của khách, không chia sẻ giữa
các khách và bị xóa khi khách đặt hàng xong. Mọi thành tiền hiển thị của giỏ được tính
lại ở phía máy chủ theo dữ liệu hiện hành.

`order_status_log` (nhật ký chuyển trạng thái đơn):
`id, order_id, from_status, to_status, action (Prepare Order, Prepare Items, gán shipper,
gỡ shipper, xác nhận bàn giao, xác nhận đã giao, xác nhận thanh toán), shipper_id (với
gán, gỡ shipper), actor_id, created_at`.
Persistent. Chỉ thêm, không sửa, không xóa.

`invoice` (hóa đơn):
`id, order_id, order_code, document_type (Invoice), status (Issued), seller (name,
address, phone, tax_id), buyer (name, phone, fulfillment_method, address), lines
(product_name, preparation_method, weight_grams, unit_price, quantity, subtotal,
batch_codes, entry_date, storage_instructions, expiry_date, origin), subtotal,
discount_amount, vat_amount, delivery_fee, grand_total, payment_method, payment_status,
issued_by, issued_at`.
Persistent. Mỗi đơn tối đa một hóa đơn; không sửa, không xóa sau khi phát hành. Lưu giá
trị của đơn và sản phẩm tại thời điểm phát hành.

Dữ liệu chỉ đọc từ feature khác (feature này không tạo, không sửa):

* `product`, `product_document` (002-product-management): tên, đơn vị tính, giá bán,
  trạng thái bán, mô tả, nguồn gốc, hướng dẫn bảo quản, hình ảnh, tài liệu; cộng trường
  "nổi bật" chưa có trong 002.
* Tồn kho (001-warehouse-management): tồn có thể sử dụng theo sản phẩm; các lô đã phân
  bổ hoặc đã xuất của đơn (mã lô, ngày nhập, hạn sử dụng) và số lượng thực xuất.
* `special_offer` (giá ưu đãi): `product_id, offer_price, valid_from, valid_to`.
* `discount_code` (mã giảm giá): `code, percent, max_discount_amount, min_order_amount,
  valid_from, valid_to`.
* `shipper`: `id, name, status (đang hoạt động, ngừng hoạt động)`.
* `store_setting` (cài đặt cửa hàng): `seller_name, seller_address, seller_phone, tax_id,
  vat_rate, delivery_fee`.
* `time_slot` (khung giờ nhận hàng): `id, name, start_time, end_time, status (đang dùng,
  ngừng dùng)`.

## 6. Error Handling

### ERR-001 — AUTHORIZATION_DENIED

* Condition: `Người dùng chưa đăng nhập hoặc không có vai trò phù hợp với thao tác: nhân
  viên kho hoặc người chưa đăng nhập truy cập màn hình của nhân viên cửa hàng, quản lý;
  nhân viên cửa hàng mở màn hình điều phối giao hàng, gán hoặc gỡ shipper, xác nhận đơn
  đã giao.`
* System response: `Từ chối, không đọc hay thay đổi dữ liệu; trả mã lỗi
  AUTHORIZATION_DENIED kèm thông báo "Bạn không có quyền thực hiện thao tác này".`
* Retry / recovery: `Không tự thử lại; đăng nhập bằng tài khoản có vai trò phù hợp.`

### ERR-002 — INVALID_INPUT

* Condition: `Thiếu hoặc sai định dạng trường bắt buộc: tên người nhận, số điện thoại,
  hình thức nhận hàng, địa chỉ giao hàng, phương thức thanh toán, ghi chú, lựa chọn giá,
  khối lượng, cách sơ chế, số lượng, mã đơn khi tra cứu, từ khóa tìm kiếm.`
* System response: `Từ chối toàn bộ thao tác; trả INVALID_INPUT kèm trường bị lỗi.`
* Retry / recovery: `Người dùng bổ sung hoặc sửa trường bị lỗi rồi gửi lại.`

### ERR-003 — INVALID_STATE

* Condition: `Thao tác không phù hợp với trạng thái hiện tại của đơn: Prepare Order trên
  đơn không ở "mới"; Prepare Items trên đơn không ở "đang chuẩn bị"; gán shipper cho đơn
  không ở "sẵn sàng" hoặc đã có shipper; gỡ shipper cho đơn không ở "đang giao"; xác nhận
  bàn giao hoặc xác nhận đã giao cho đơn không ở trạng thái phù hợp.`
* System response: `Từ chối, không thay đổi dữ liệu; trả INVALID_STATE kèm trạng thái
  hiện tại của đơn và làm mới thông tin đơn hiển thị.`
* Retry / recovery: `Người dùng xem lại trạng thái mới nhất của đơn và chọn thao tác phù
  hợp.`

### ERR-004 — PRODUCT_NOT_FOUND

* Condition: `Sản phẩm không tồn tại hoặc ở trạng thái tạm ngưng khi khách mở chi tiết,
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

* Condition: `Lựa chọn giá "Giá ưu đãi" cho sản phẩm không có giá ưu đãi còn hiệu lực tại
  thời điểm tính tiền.`
* System response: `Từ chối thao tác với mặt hàng đó; trả OFFER_NOT_AVAILABLE kèm tên
  sản phẩm.`
* Retry / recovery: `Khách chọn lại "Giá thường".`

### ERR-007 — INSUFFICIENT_STOCK

* Condition: `Khối lượng hoặc số lượng đặt của một dòng vượt tồn có thể sử dụng của sản
  phẩm tại thời điểm đặt hàng.`
* System response: `Từ chối toàn bộ đơn; trả INSUFFICIENT_STOCK kèm tên sản phẩm, số
  lượng đặt và tồn có thể sử dụng.`
* Retry / recovery: `Khách giảm số lượng, đổi khối lượng hoặc bỏ dòng hàng rồi đặt lại.`

### ERR-008 — ORDER_NOT_FOUND

* Condition: `Mã đơn không tồn tại hoặc số điện thoại người nhận không khớp khi khách
  tra cứu đơn.`
* System response: `Trả ORDER_NOT_FOUND kèm thông báo "Không tìm thấy đơn"; không kèm dữ
  liệu đơn và không cho biết mã đơn có tồn tại hay không.`
* Retry / recovery: `Khách kiểm tra lại mã đơn và số điện thoại.`

### ERR-009 — TIME_SLOT_UNAVAILABLE

* Condition: `Khung giờ nhận hàng không đang dùng hoặc đã kết thúc tại thời điểm đặt
  hàng.`
* System response: `Từ chối toàn bộ đơn; trả TIME_SLOT_UNAVAILABLE kèm khung giờ bị
  lỗi.`
* Retry / recovery: `Khách chọn khung giờ khác.`

### ERR-010 — PAYMENT_PENDING

* Condition: `Gán shipper cho đơn thanh toán VietQR chưa được xác nhận đã nhận tiền.`
* System response: `Từ chối, không gán shipper; trả PAYMENT_PENDING kèm mã đơn.`
* Retry / recovery: `Xác nhận đã nhận tiền của đơn rồi gán lại.`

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

* Condition: `Mã giảm giá không tồn tại, đã hết hạn, hoặc tổng tiền hàng thấp hơn mức đơn
  tối thiểu của mã.`
* System response: `Báo mã không áp dụng được kèm lý do; số tiền giảm bằng 0; không chặn
  việc đặt hàng.`
* Retry / recovery: `Khách nhập mã khác hoặc tiếp tục đặt hàng không kèm giảm giá.`

### ERR-014 — TRACKING_RATE_LIMITED

* Condition: `Cùng một máy khách tra cứu đơn thất bại quá 10 lần trong 10 phút.`
* System response: `Từ chối mọi tra cứu từ máy khách đó trong 10 phút tiếp theo; trả
  TRACKING_RATE_LIMITED.`
* Retry / recovery: `Chờ hết 10 phút rồi tra cứu lại.`

### ERR-015 — CART_FULL

* Condition: `Giỏ hàng đã có 50 dòng và khách thêm một dòng mới khác.`
* System response: `Từ chối thêm; trả CART_FULL.`
* Retry / recovery: `Khách xóa bớt dòng trong giỏ.`

### Error Requirements

* `WHERE xảy ra bất kỳ lỗi ERR-001 đến ERR-015, THE system SHALL không thay đổi dữ liệu đơn hàng, hóa đơn hay nhật ký chuyển trạng thái.`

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

### AC-002 — Sản phẩm tạm ngưng không truy cập được

**Given** sản phẩm S ở trạng thái tạm ngưng

**When** khách mở trực tiếp trang chi tiết của S hoặc gửi thêm S vào giỏ

**Then** nhận PRODUCT_NOT_FOUND; không thấy dữ liệu của S và giỏ không đổi

### AC-003 — Trang ưu đãi

**Given** P có giá thường 350000 và giá ưu đãi 290000 đang áp dụng; Q có giá ưu đãi đã
hết hạn; R không có giá ưu đãi

**When** khách mở trang ưu đãi

**Then** chỉ thấy P với giá thường 350000 bị gạch và giá ưu đãi 290000

### AC-004 — Sắp xếp và lọc còn hàng

**Given** P (350000, nổi bật, còn hàng), Q (320000, còn hàng), R (180000, hết hàng)

**When** khách chọn sắp xếp "Nổi bật"

**Then** thấy P đứng đầu, sau đó R rồi Q

**And when** khách chọn "Giá tăng dần"

**Then** thấy R, Q, P theo thứ tự đó

**And when** khách chọn "Giá tăng dần" và bật lọc "Chỉ còn hàng"

**Then** chỉ thấy Q rồi P

### AC-005 — Chi tiết sản phẩm và tài liệu kiểm định

**Given** P có hai tài liệu: một giấy kiểm dịch thú y và một giấy chứng nhận an toàn thực
phẩm

**When** khách mở chi tiết P

**Then** thấy đủ thông tin theo UC03-01, hai tài liệu kèm loại tài liệu, và mở được từng
tài liệu để xem

### AC-006 — Tính tiền mặt hàng theo kg

**Given** P bán theo kg với giá thường 333333 đ/kg

**When** khách chọn P với "Giá thường", 300g, "Thái lát", số lượng 2

**Then** đơn giá là 100000 (99999,9 làm tròn lên) và thành tiền là 200000

**And when** khách đổi sang 1kg, "Nguyên miếng", số lượng 1

**Then** đơn giá là 333333 và thành tiền là 333333

**And when** khách thêm P vào giỏ mà chưa chọn khối lượng

**Then** hệ thống yêu cầu chọn khối lượng; giỏ không thay đổi

### AC-007 — Sản phẩm bán theo đơn vị đếm

**When** khách chọn Q bán theo khay với giá 210000, số lượng 2

**Then** không có lựa chọn khối lượng và cách sơ chế; đơn giá là 210000 và thành tiền là
420000

### AC-008 — Lựa chọn giá

**Given** P có giá thường 350000 và giá ưu đãi 290000 đang áp dụng; R không có giá ưu đãi

**When** khách chọn P với "Giá ưu đãi", 500g, số lượng 1

**Then** đơn giá là 145000 và thành tiền là 145000

**And when** khách gửi lựa chọn "Giá ưu đãi" cho R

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

**When** Q được đặt tạm ngưng

**Then** dòng Q hiện "Không còn bán"

**And when** Q đang bán nhưng tồn có thể sử dụng của Q chỉ còn 1

**Then** dòng Q hiện "Không đủ hàng"

**And when** khách chọn sang bước thanh toán trong khi dòng Q còn "Không đủ hàng"

**Then** hệ thống không cho sang bước thanh toán

### AC-012 — Mua ngay

**Given** giỏ đang có một dòng P số lượng 2

**When** khách chọn "Mua ngay" với Q số lượng 1

**Then** bước thanh toán chỉ có một dòng Q số lượng 1; giỏ vẫn còn một dòng P số lượng 2

### AC-013 — Đặt hàng giao tận nhà, thanh toán COD

**Given** thuế suất VAT của cửa hàng là 10%, phí giao hàng là 30000; mã giảm giá `FRESH10`
giảm 10% với mức giảm tối đa 50000; P (kg, giá thường 350000) và Q (khay, giá 210000)
còn đủ hàng

**When** khách đặt đơn giao tận nhà với hai dòng: P ("Giá thường", 500g, "Thái lát") số
lượng 2 và Q số lượng 1; mã giảm giá `FRESH10`; thanh toán COD

**Then** đơn được tạo ở trạng thái "mới" với trạng thái thanh toán "chưa thanh toán";
dòng P có đơn giá 175000 và thành tiền 350000; dòng Q có thành tiền 210000; tổng tiền
hàng 560000; số tiền giảm 50000; VAT 51000; phí giao hàng 30000; tổng cộng 591000; xác
nhận đặt hàng hiển thị mã đơn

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

**Then** nhận INSUFFICIENT_STOCK chỉ rõ dòng P; không có đơn nào được tạo

**And when** khách đặt một dòng P (500g) số lượng 1

**Then** đơn được tạo

### AC-017 — Thông tin giao hàng không hợp lệ

**When** khách đặt đơn giao tận nhà mà để trống địa chỉ, hoặc nhập số điện thoại `123`,
hoặc chọn một khung giờ đã kết thúc

**Then** nhận INVALID_INPUT chỉ rõ trường bị lỗi hoặc TIME_SLOT_UNAVAILABLE; không có đơn
nào được tạo

### AC-018 — Máy chủ tự tính tiền

**Given** P có giá thường 350000

**When** phía khách gửi yêu cầu đặt một dòng P ("Giá thường", 500g) số lượng 1 kèm đơn
giá 1 và thành tiền 1

**Then** đơn được lưu với đơn giá 175000 và thành tiền 175000; các số tiền do phía khách
gửi bị bỏ qua

### AC-019 — Thanh toán VietQR và xác nhận đã nhận tiền

**When** khách đặt đơn thanh toán VietQR với tổng cộng 591000

**Then** đơn được tạo ở trạng thái "mới" với trạng thái thanh toán "chưa thanh toán";
màn hình hiển thị mã QR VietQR chứa số tiền 591000 và nội dung chuyển khoản có mã đơn

**And when** nhân viên cửa hàng xác nhận đã nhận tiền của đơn

**Then** trạng thái thanh toán chuyển thành "đã thanh toán"; nhật ký ghi người xác nhận và
thời điểm

**And when** nhân viên xác nhận thêm lần nữa

**Then** trạng thái vẫn là "đã thanh toán"; không có bản ghi nhật ký mới

### AC-020 — Tra cứu đơn hàng

**Given** khách đã đặt đơn có mã `ORD-7K2Q9X` với số điện thoại người nhận `0901234567`;
đơn đang ở trạng thái "đang chuẩn bị"

**When** khách tra cứu bằng mã đơn và số điện thoại đó

**Then** thấy trạng thái "Preparing", hình thức nhận hàng, ngày và khung giờ nhận hàng,
phương thức thanh toán, trạng thái thanh toán, danh sách dòng hàng và các thành phần tiền
của đơn

### AC-021 — Tra cứu sai và giới hạn tra cứu

**Given** tồn tại đơn có mã `ORD-7K2Q9X` với số điện thoại người nhận `0901234567`

**When** khách tra cứu bằng mã `ORD-7K2Q9X` với số điện thoại `0909999999`, hoặc bằng một
mã không tồn tại

**Then** nhận cùng thông báo "Không tìm thấy đơn"; không thấy dữ liệu của đơn nào

**And when** cùng một máy khách tra cứu thất bại 11 lần trong 10 phút

**Then** lần tra cứu kế tiếp nhận TRACKING_RATE_LIMITED kể cả với mã và số điện thoại đúng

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

**Given** đơn A nhận tại cửa hàng với khung giờ "Sáng" ngày 23/12; đơn B giao tận nhà,
đã thanh toán trước, khung giờ "Chiều" ngày 23/12; đơn C giao tận nhà, thanh toán COD,
khung giờ "Chiều" ngày 23/12

**When** quản lý lọc hình thức nhận hàng "COD"

**Then** thấy B và C

**And when** quản lý lọc tiếp theo khung giờ "Sáng"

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

### AC-026 — Đánh dấu mặt hàng và Prepare Items

**Given** đơn B ở "đang chuẩn bị" và có ba mặt hàng

**When** nhân viên cửa hàng đánh dấu hai mặt hàng

**Then** hai mặt hàng hiện đã kiểm; nút "Prepare Items" không bấm được

**And when** nhân viên đánh dấu mặt hàng thứ ba

**Then** nút "Prepare Items" bấm được

**And when** nhân viên nhấn "Prepare Items"

**Then** B ở "sẵn sàng"; thẻ của B sang cột "Ready"; các ô đánh dấu không đổi được; nhật
ký có một bản ghi từ "đang chuẩn bị" sang "sẵn sàng"; tồn kho và dữ liệu lô không thay
đổi

### AC-027 — Prepare Items khi chưa đủ mặt hàng

**When** nhân viên cửa hàng gửi "Prepare Items" trên một đơn còn một mặt hàng chưa đánh
dấu, hoặc trên một đơn đã ở "sẵn sàng"

**Then** nhận ITEMS_NOT_CHECKED hoặc INVALID_STATE; trạng thái của đơn không đổi

### AC-028 — Issue Invoice

**Given** đơn C ở "sẵn sàng", nhận tại cửa hàng, có một dòng "Thịt bò nạm" 500g "Thái
lát" số lượng 1, thanh toán COD và chưa thanh toán; kho đã phân bổ cho dòng này lô
`BO-241215-01` nhập ngày 15/12/2026 với hạn sử dụng 25/12/2026; "Thịt bò nạm" có hướng
dẫn bảo quản và xuất xứ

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

**Given** đơn C giao tận nhà, ở "sẵn sàng", chưa gán shipper, đã thanh toán trước; đơn D
giao tận nhà, ở "đang giao", đã gán shipper "Lê Ship", thanh toán COD; đơn A ở "mới"

**When** quản lý nhấn nút đi tới màn hình điều phối giao hàng

**Then** nhóm "Chưa gán shipper" có C với mã đơn, tên khách, địa chỉ và "Đã thanh toán";
nhóm "Đã gán shipper" có D với mã đơn, tên khách, địa chỉ, "COD" và tên shipper "Lê
Ship"; A không xuất hiện

### AC-032 — Gán shipper

**When** quản lý chọn thẻ của C

**Then** thấy chi tiết đầy đủ của C theo BR-016

**And when** quản lý chọn shipper "Trần Ship" và xác nhận gán

**Then** C ở trạng thái "đang giao"; thẻ của C sang nhóm "Đã gán shipper" và cột "Out for
Delivery"; nhật ký có một bản ghi kèm "Trần Ship", tên quản lý và thời điểm

**And when** quản lý chọn một shipper đã ngừng hoạt động cho một đơn khác ở "sẵn sàng"

**Then** nhận SHIPPER_NOT_AVAILABLE; đơn đó vẫn ở "sẵn sàng" và chưa có shipper

### AC-033 — Gỡ shipper

**When** quản lý xác nhận gỡ shipper khỏi D

**Then** D không còn shipper và trở về "sẵn sàng"; thẻ của D về nhóm "Chưa gán shipper" và
cột "Ready"; nhật ký có một bản ghi kèm "Lê Ship", tên quản lý và thời điểm

**And when** quản lý gửi gỡ shipper cho D lần nữa

**Then** nhận INVALID_STATE; D không thay đổi

### AC-034 — Gán shipper cho đơn VietQR chưa thanh toán

**Given** đơn E thanh toán VietQR, ở "sẵn sàng", chưa được xác nhận đã nhận tiền

**When** quản lý gán shipper cho E

**Then** nhận PAYMENT_PENDING; E vẫn ở "sẵn sàng" và chưa có shipper

**And when** E được xác nhận đã nhận tiền và quản lý gán shipper lại

**Then** gán thành công; E ở "đang giao"

### AC-035 — Hoàn tất đơn hàng

**Given** đơn C nhận tại cửa hàng, ở "sẵn sàng", thanh toán COD và chưa thanh toán; đơn D
và đơn F giao tận nhà, đều ở "đang giao"

**When** nhân viên cửa hàng xác nhận đã bàn giao C

**Then** C ở "hoàn tất" với trạng thái thanh toán "đã thanh toán"; thẻ của C rời bảng
Kanban; C có trong danh sách đơn đã hoàn tất

**And when** quản lý xác nhận D đã giao thành công

**Then** D ở "hoàn tất"

**And when** quản lý xác nhận D đã giao thêm lần nữa

**Then** nhận INVALID_STATE; D không thay đổi

**And when** nhân viên cửa hàng gửi xác nhận F đã giao

**Then** nhận AUTHORIZATION_DENIED; F vẫn ở "đang giao"

### AC-036 — Phân quyền

**Given** người dùng đăng nhập với vai trò nhân viên cửa hàng

**When** người dùng mở màn hình điều phối giao hàng hoặc gửi gán shipper cho một đơn

**Then** nhận AUTHORIZATION_DENIED; dữ liệu đơn không thay đổi

**And when** người dùng là nhân viên kho hoặc chưa đăng nhập và truy cập bảng Kanban, tìm
kiếm đơn hay chi tiết đơn dành cho nhân viên

**Then** nhận AUTHORIZATION_DENIED và không nhận được dữ liệu đơn

### AC-037 — Lỗi giữa chừng khi đặt hàng

**Given** khách gửi một đơn hàng hợp lệ có hai dòng

**When** lỗi không dự kiến xảy ra sau khi một phần dữ liệu của đơn đã được ghi

**Then** không có đơn hàng hay dòng đơn nào của lần đặt này được lưu; khách nhận thông
báo lỗi chung; tồn kho và nhật ký không thay đổi

### AC-038 — Hóa đơn khi kho chưa ghi nhận lô

**Given** đơn G ở "sẵn sàng" có một dòng "Sườn heo" và kho chưa ghi nhận lô nào cho đơn

**When** nhân viên cửa hàng nhấn "Issue Invoice" trên G và xác nhận phát hành

**Then** bản xem trước và hóa đơn "Issued" hiển thị "Chưa có" ở mã lô, ngày nhập và hạn
sử dụng của dòng "Sườn heo"; hướng dẫn bảo quản và xuất xứ vẫn lấy từ dữ liệu sản phẩm

---

## 8. Out of Scope

### Not Included (Liệt kê các tính năng không thuộc phạm vi)

* Tạo, sửa sản phẩm và tài liệu sản phẩm (thuộc 002-product-management).
* Tạo, sửa giá ưu đãi và mã giảm giá; quản lý chương trình khuyến mãi.
* Nhập kho, xuất kho, phân bổ lô, giữ hàng và điều chỉnh tồn kho (thuộc
  001-warehouse-management).
* Quản lý danh mục shipper (thêm, sửa, ngừng hoạt động); ứng dụng cho shipper cập nhật
  tình trạng giao hàng.
* Cấu hình thông tin cửa hàng, thuế suất VAT, phí giao hàng và khung giờ nhận hàng.
* Tài khoản khách hàng: đăng ký, đăng nhập, quản lý hồ sơ.
* Cổng thanh toán trực tuyến khác VietQR; thanh toán bằng thẻ hay ví điện tử.
* Hóa đơn điện tử có mã của cơ quan thuế; xuất hóa đơn ra file.
* Hủy đơn, sửa đơn sau khi đặt, trả hàng và hoàn tiền (nhận hàng trả lại thuộc
  001-warehouse-management).
* Xử lý đơn khi kho báo thiếu hàng hoặc số lượng thực xuất khác số lượng đặt; chờ chốt
  câu hỏi ở BR-020.
* Đánh giá sản phẩm, sản phẩm yêu thích, gợi ý sản phẩm.
* Thông báo qua email, SMS hoặc ứng dụng nhắn tin.
* Màn hình lịch sử thay đổi trạng thái đơn; nhật ký chỉ được ghi nhận để đối chiếu.
* Nhiều cửa hàng, nhiều ngôn ngữ.

### Explicit Boundaries (Chỉ thị bắt buộc cho AI dưới dạng SHALL NOT)

* The AI SHALL NOT `tính tiền ở phía khách hay sử dụng số tiền do phía khách gửi lên`.
* The AI SHALL NOT `sửa dữ liệu đơn đã đặt, trừ trạng thái, trạng thái thanh toán, đánh
  dấu mặt hàng và shipper theo các luồng UC11 đến UC16`.
* The AI SHALL NOT `thêm chuyển trạng thái đơn nào ngoài luồng ở BR-014`.
* The AI SHALL NOT `sửa tồn kho, phân bổ hay xuất lô từ feature này`.
* The AI SHALL NOT `hiển thị dữ liệu đơn của một khách cho người khác ngoài nhân viên cửa
  hàng, quản lý và chính khách đó`.
* The AI SHALL NOT `bỏ qua kiểm tra quyền ở máy chủ cho bất kỳ thao tác nào của feature
  này`.
* The AI SHALL NOT `sửa hoặc xóa hóa đơn đã phát hành hay bản ghi nhật ký chuyển trạng
  thái`.
* The AI SHALL NOT `thêm trường, bảng hay màn hình quản lý cho sản phẩm, khuyến mãi,
  shipper hay tài khoản`.
* The AI SHALL NOT `tự định nghĩa thêm quy tắc về giá, làm tròn, thuế, phí giao hàng hay
  tồn khi spec chưa nêu`.

---
