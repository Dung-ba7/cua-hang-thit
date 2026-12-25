# Detail Spec: Authentication

**Feature Branch**: `003-authentication`

**Version**: `1.1.0`

**Owner**: `Dung-ba7`

**Status**: `DRAFT`

**Created**: `2026-12-23`

**Last Updated**: `2026-12-25`

**Input**:

---

## 1. Context & Goal

### Problem

Các feature của hệ thống freshmeat (kho, sản phẩm, bán hàng) đều cần biết ai đang
thao tác và có vai trò gì để kiểm tra quyền và ghi nhật ký, nhưng hiện chưa có cách
đăng nhập nào. Nếu mỗi feature tự kiểm tra mật khẩu thì quy tắc bảo mật bị rải rác, mỗi nơi
một kiểu, và không có chỗ thống nhất để đăng xuất hoặc chấm dứt quyền truy cập.

### Goal

Cung cấp một module xác thực duy nhất: hỗ trợ khách hàng tự đăng ký tài khoản, người
dùng đăng nhập bằng email và mật khẩu, quên và đặt lại mật khẩu, hệ thống tạo phiên
lưu ở phía máy chủ, và mọi yêu cầu sau đó được nhận diện danh tính và vai trò từ phiên
đó. Đăng xuất, hết hạn phiên, đổi mật khẩu qua luồng đặt lại hoặc vô hiệu hóa tài
khoản làm quyền truy cập chấm dứt ngay ở máy chủ.

### User Intent

> Là `khách hàng chưa có tài khoản`, tôi muốn `tự đăng ký tài khoản ngay từ màn hình
> đăng nhập`, để `đặt hàng và theo dõi đơn hàng của mình`.
>
> Là `người dùng có tài khoản`, tôi muốn `đăng nhập một lần rồi làm việc liên tục
> trong phiên, và đặt lại mật khẩu khi quên`, để `không phải đăng nhập lại ở mỗi thao
> tác, thao tác được ghi đúng tên và không bị mất quyền truy cập khi quên mật khẩu`.
>
> Là `người dùng đã đăng nhập`, tôi muốn `đăng xuất ở thiết bị của mình`, để `người
> khác dùng tiếp thiết bị không truy cập được bằng tài khoản của tôi`.
>
> Là `quản lý`, tôi muốn `khi một tài khoản bị vô hiệu hóa thì phiên của tài khoản
> đó hết hiệu lực ngay`, để `người không còn được dùng hệ thống không tiếp tục thao
> tác`.
>
> Là `feature khác trong hệ thống`, tôi muốn `nhận danh tính và vai trò của người
> đang gửi yêu cầu`, để `kiểm tra quyền ở máy chủ mà không cần tự kiểm tra mật
> khẩu`.

### Context

Hệ thống xác thực bằng phiên (session) theo Constitution v1.7.1 (ARCH-006,
SEC-002). Khi đăng nhập hoặc đăng ký thành công, máy chủ tạo phiên và giữ toàn bộ dữ
liệu phiên; trình duyệt chỉ giữ một định danh phiên trong cookie và tự động gửi kèm mọi
yêu cầu. Hệ thống không dùng JWT hay token tự chứa.

Module này chỉ trả lời câu hỏi "ai đang gửi yêu cầu". Việc người đó được làm gì
thuộc từng feature: mỗi feature kiểm tra vai trò ở máy chủ bằng danh tính và vai
trò mà module này cung cấp.

Feature này gồm: đăng nhập, đăng xuất, xem thông tin phiên hiện tại, hết hạn và
thu hồi phiên, chống dò mật khẩu, tự đăng ký tài khoản khách hàng, và quên mật khẩu /
đặt lại mật khẩu.

### Existing System Context

* Related module/service: `Quản lý tài khoản nhân viên và hồ sơ khách hàng (tạo, sửa,
  vô hiệu hóa tài khoản nhân viên, quản lý hồ sơ khách hàng; chưa có trong repo);
  001-warehouse-management v2.12.0, 002-product-management v0.3.0 và
  004-order-management v0.4.0 (dùng danh tính và vai trò từ phiên để kiểm tra quyền;
  riêng 004 điều hướng khách hàng chưa đăng nhập sang màn hình đăng nhập kèm đăng ký và
  quên mật khẩu).`
* Existing functionality: `Không có. Trong repo mới có đặc tả 001, 002, 003 và 004;
  chưa có mã nguồn nào.`
* Existing constraints: `Constitution v1.7.1 (.specify/memory/constitution.md): dùng
  session lưu ở máy chủ, không dùng JWT; mật khẩu phải băm có muối; định danh phiên
  không đọc được từ JavaScript; yêu cầu thay đổi dữ liệu từ trình duyệt phải chống CSRF.`
* Dependencies: `Cần có ít nhất một tài khoản quản lý ban đầu được tạo bằng công cụ
  khởi tạo của hệ thống, vì việc tạo tài khoản nhân viên không thuộc feature này.`
* Assumptions (giả định mặc định đã chốt cùng chủ sở hữu spec):
  * Feature này phục vụ cả nhân viên nội bộ với ba vai trò (`quản lý`, `nhân viên cửa
    hàng`, `nhân viên kho`, do quản lý tạo tài khoản) và `khách hàng` (tự đăng ký với
    vai trò cố định `khách hàng`).
  * Phạm vi gồm đăng nhập, đăng xuất, phiên hiện tại, hết hạn phiên, chống dò mật khẩu,
    tự đăng ký tài khoản khách hàng và quên mật khẩu / đặt lại mật khẩu qua liên kết
    hoặc mã xác nhận gửi về email; không gồm đổi mật khẩu khi đang đăng nhập và quản lý
    hồ sơ cá nhân.
  * Đăng nhập bằng email và mật khẩu.
  * Một tài khoản có thể có nhiều phiên cùng lúc, mỗi trình duyệt một phiên.
  * Phiên hết hạn sau 8 giờ không có yêu cầu nào, hoặc sau 24 giờ kể từ lúc đăng
    nhập; mỗi yêu cầu hợp lệ gia hạn thời gian không hoạt động.
  * Phiên còn hiệu lực khi backend khởi động lại, nghĩa là dữ liệu phiên được lưu
    ngoài bộ nhớ của tiến trình.
  * Tài khoản bị vô hiệu hóa hoặc bị xóa thì mọi phiên của tài khoản đó hết hiệu
    lực.
  * Mã đặt lại mật khẩu chỉ dùng một lần, hết hạn sau 15 phút và lưu dạng băm ở máy chủ.
  * Các thông số hiệu năng ở mục 4 là mục tiêu đề xuất cho quy mô một cửa hàng.

---

## 2. Actors

### Actor: `Người dùng có tài khoản`

* Description: `Người dùng hệ thống với một trong bốn vai trò: quản lý, nhân viên
  cửa hàng, nhân viên kho, khách hàng.`
* Allowed actions: `Đăng nhập; đăng xuất; xem thông tin phiên của mình; đặt lại mật
  khẩu khi quên.`

### Actor: `Người dùng chưa đăng nhập`

* Description: `Người truy cập chưa có phiên hợp lệ, kể cả người từng đăng nhập
  nhưng phiên đã hết hạn hoặc đã đăng xuất.`
* Allowed actions: `Gửi yêu cầu đăng nhập; tự đăng ký tài khoản khách hàng; gửi yêu
  cầu quên mật khẩu và đặt lại mật khẩu.`

### Actor: `Feature khác trong hệ thống`

* Description: `Bên trong hệ thống, không phải người dùng; đọc danh tính và vai trò
  từ phiên để kiểm tra quyền cho nghiệp vụ của mình.`
* Allowed actions: `Hỏi danh tính, vai trò và trạng thái hiệu lực của một phiên
  theo định danh phiên.`

### Actor: `Quản lý tài khoản`

* Description: `Người tạo và vô hiệu hóa tài khoản nhân viên thông qua feature quản lý
  tài khoản; không thao tác trực tiếp trên feature này.`
* Allowed actions: `Không có thao tác nào trong feature này.`

### Authorization Rules

* `Người dùng chưa đăng nhập` SHALL be allowed to `gửi yêu cầu đăng nhập, tự đăng ký
  tài khoản khách hàng, và gửi yêu cầu quên/đặt lại mật khẩu`.
* `Người dùng chưa đăng nhập` SHALL NOT be allowed to `tự đăng ký hoặc nâng cấp thành
  vai trò quản lý, nhân viên cửa hàng hoặc nhân viên kho`.
* `Người dùng có phiên hợp lệ` SHALL be allowed to `xem thông tin phiên của mình
  và đăng xuất phiên của mình`.
* `Người dùng` SHALL NOT be allowed to `xem, gia hạn hay đăng xuất phiên của người
  khác`.
* `Phiên còn hiệu lực thuộc một tài khoản đang được dùng` SHALL be satisfied before
  `mọi yêu cầu cần đăng nhập`; danh tính và vai trò chỉ được lấy từ phiên ở máy
  chủ.
* `Feature khác` SHALL NOT được `kiểm tra mật khẩu, tạo phiên hay đọc bản băm mật
  khẩu của tài khoản`.

---

## 3. Functional Requirements (EARS)

### UC01 — Đăng nhập

- **UC01-01**: WHEN người dùng gửi email và mật khẩu khớp với một tài khoản đang
  được dùng và không bị khóa tạm, THE system SHALL tạo phiên mới ở phía máy chủ,
  gửi cookie chứa định danh phiên về trình duyệt và trả về thông tin người dùng
  (mã người dùng, tên hiển thị, vai trò).
- **UC01-02**: THE system SHALL tạo định danh phiên mới cho mỗi lần đăng nhập thành
  công; định danh phiên SHALL NOT đoán trước được và SHALL NOT dùng lại định danh
  của phiên trước đó của người dùng.
- **UC01-03**: THE system SHALL so khớp mật khẩu với bản băm có muối lưu trong hệ
  thống, và SHALL NOT lưu hay ghi log mật khẩu ở dạng gốc.
- **UC01-04**: WHERE email không thuộc tài khoản nào hoặc mật khẩu không khớp, THE
  system SHALL từ chối với lỗi AUTHENTICATION_FAILED và không tạo phiên; thông báo
  lỗi là giống nhau cho hai trường hợp.
- **UC01-05**: WHERE tài khoản đã bị vô hiệu hóa, THE system SHALL từ chối với lỗi
  ACCOUNT_DISABLED và không tạo phiên.
- **UC01-06**: WHERE tài khoản đang bị khóa tạm vì đăng nhập sai nhiều lần (UC05),
  THE system SHALL từ chối với lỗi ACCOUNT_TEMPORARILY_LOCKED, kể cả khi mật khẩu
  đúng.
- **UC01-07**: THE system SHALL đặt cookie phiên không đọc được từ JavaScript phía
  client, không chứa dữ liệu cá nhân và chỉ gửi qua kết nối mã hóa khi triển khai
  ngoài môi trường phát triển.
- **UC01-08**: THE system SHALL gắn mã chống CSRF riêng cho phiên mới và trả mã
  này cho client sau khi đăng nhập.

### UC02 — Đăng xuất

- **UC02-01**: WHEN người dùng gửi yêu cầu đăng xuất với phiên còn hiệu lực và mã
  chống CSRF hợp lệ, THE system SHALL vô hiệu hóa phiên ở phía máy chủ ngay và xóa
  cookie phiên khỏi trình duyệt.
- **UC02-02**: WHERE yêu cầu đăng xuất không kèm phiên hợp lệ, THE system SHALL xử
  lý như đăng xuất thành công và không báo lỗi.
- **UC02-03**: THE system SHALL NOT cho phép dùng lại phiên đã đăng xuất ở bất kỳ
  yêu cầu nào sau đó.
- **UC02-04**: THE system SHALL NOT ảnh hưởng tới các phiên khác của cùng tài khoản
  khi đăng xuất một phiên.

### UC03 — Xem thông tin phiên hiện tại

- **UC03-01**: WHEN người dùng gửi yêu cầu xem phiên hiện tại với phiên hợp lệ,
  THE system SHALL trả về mã người dùng, tên hiển thị, vai trò, thời điểm đăng nhập
  và thời điểm phiên hết hạn.
- **UC03-02**: WHERE yêu cầu không kèm phiên, kèm phiên không tồn tại, đã đăng
  xuất hoặc đã hết hạn, THE system SHALL từ chối với lỗi UNAUTHENTICATED.
- **UC03-03**: THE system SHALL NOT trả về mật khẩu, bản băm mật khẩu hay dữ liệu
  xác thực khác trong bất kỳ phản hồi nào.

### UC04 — Hết hạn và thu hồi phiên

- **UC04-01**: THE system SHALL để phiên hết hạn khi quá 8 giờ không có yêu cầu
  nào hoặc quá 24 giờ kể từ thời điểm đăng nhập, tùy thời điểm nào đến trước.
- **UC04-02**: WHEN một yêu cầu mang phiên hợp lệ đến trước thời điểm hết hạn,
  THE system SHALL tính lại thời điểm hết hạn do không hoạt động từ thời điểm của
  yêu cầu đó.
- **UC04-03**: WHERE yêu cầu mang phiên đã hết hạn, THE system SHALL từ chối với
  lỗi UNAUTHENTICATED, vô hiệu hóa phiên và xóa cookie phiên.
- **UC04-04**: WHILE tài khoản bị vô hiệu hóa hoặc bị xóa, THE system SHALL từ chối
  mọi yêu cầu mang phiên của tài khoản đó với lỗi UNAUTHENTICATED, kể cả khi phiên
  chưa hết hạn, và vô hiệu hóa các phiên đó.
- **UC04-05**: THE system SHALL kiểm tra hiệu lực của phiên ở phía máy chủ cho mọi
  yêu cầu cần đăng nhập; danh tính và vai trò chỉ được lấy từ phiên đó.
- **UC04-06**: THE system SHALL giữ phiên còn hiệu lực khi tiến trình backend khởi
  động lại.
- **UC04-07**: THE system SHALL cung cấp cho feature khác cách hỏi danh tính, vai
  trò và trạng thái hiệu lực của một phiên theo định danh phiên, và SHALL NOT để
  feature khác đọc được bản băm mật khẩu.

### UC05 — Chống dò mật khẩu

- **UC05-01**: WHEN một tài khoản có 5 lần đăng nhập sai liên tiếp, THE system SHALL
  khóa tạm đăng nhập của tài khoản trong 15 phút kể từ lần sai thứ 5.
- **UC05-02**: WHILE tài khoản đang bị khóa tạm, THE system SHALL từ chối mọi lần
  đăng nhập của tài khoản đó với lỗi ACCOUNT_TEMPORARILY_LOCKED, không kiểm tra
  mật khẩu và báo số phút còn phải chờ, làm tròn lên.
- **UC05-03**: WHEN hết thời gian khóa tạm, THE system SHALL cho phép đăng nhập lại
  và tính bộ đếm từ 0 cho lần sai kế tiếp.
- **UC05-04**: WHEN đăng nhập thành công, THE system SHALL đặt lại bộ đếm đăng nhập
  sai của tài khoản.
- **UC05-05**: WHERE lần đăng nhập sai kế tiếp xảy ra quá 15 phút sau lần sai gần
  nhất mà chưa đủ 5 lần, THE system SHALL tính bộ đếm từ 1 cho lần sai đó.
- **UC05-06**: THE system SHALL đếm số lần sai theo tài khoản, bất kể thiết bị hay
  trình duyệt gửi yêu cầu.

### UC06 — Đăng ký tài khoản khách hàng

- **UC06-01**: WHEN người dùng chưa đăng nhập gửi email, mật khẩu và tên hiển thị hợp
  lệ tại màn hình đăng ký, THE system SHALL tạo tài khoản mới ở trạng thái "đang dùng"
  với vai trò cố định "khách hàng", lưu mật khẩu dạng băm có muối, tạo phiên đăng nhập
  mới (kèm cookie phiên và mã chống CSRF) và trả về thông tin người dùng (mã người
  dùng, tên hiển thị, vai trò "khách hàng").
- **UC06-02**: WHERE email (không phân biệt chữ hoa chữ thường) đã thuộc một tài khoản
  khác đang tồn tại, THE system SHALL từ chối với lỗi EMAIL_EXISTS và không tạo tài
  khoản hay phiên mới.
- **UC06-03**: THE system SHALL NOT chấp nhận trường vai trò từ phía client khi tự đăng
  ký; mọi tài khoản tạo qua UC06 đều mang vai trò "khách hàng".

### UC07 — Quên mật khẩu và đặt lại mật khẩu

- **UC07-01**: WHEN người dùng gửi yêu cầu quên mật khẩu kèm email hợp lệ, THE system
  SHALL luôn trả về cùng một thông báo chung xác nhận đã tiếp nhận yêu cầu (kể cả khi
  email không tồn tại hoặc tài khoản bị vô hiệu hóa) để không tiết lộ tài khoản.
- **UC07-02**: WHERE email thuộc một tài khoản ở trạng thái "đang dùng", THE system
  SHALL tạo một mã đặt lại mật khẩu ngẫu nhiên không đoán trước được, lưu dạng băm tại
  máy chủ với thời hạn hiệu lực 15 phút (vô hiệu hóa các mã đặt lại trước đó chưa dùng
  của tài khoản) và gửi hướng dẫn đặt lại về email đó.
- **UC07-03**: WHEN người dùng gửi mã đặt lại hợp lệ (còn hiệu lực, chưa sử dụng) kèm
  mật khẩu mới hợp lệ, THE system SHALL cập nhật mật khẩu mới (băm có muối), đánh dấu
  mã đặt lại là đã dùng, vô hiệu hóa toàn bộ các phiên hiện có của tài khoản đó ở phía
  máy chủ và đặt lại bộ đếm đăng nhập sai về 0.
- **UC07-04**: WHERE mã đặt lại không tồn tại, đã sử dụng hoặc đã hết hạn 15 phút, THE
  system SHALL từ chối với lỗi INVALID_RESET_TOKEN và không thay đổi mật khẩu hay phiên.
- **UC07-05**: WHERE cùng một email nhận yêu cầu quên mật khẩu liên tiếp trong vòng 60
  giây hoặc cùng một máy khách gửi vượt quá 10 yêu cầu quên mật khẩu/đăng ký trong 15
  phút, THE system SHALL từ chối với lỗi RATE_LIMITED và không làm vô hiệu hóa mã đặt
  lại hiện có.

### Business Rules

* **BR-001 — Phiên ở máy chủ**: Toàn bộ dữ liệu phiên nằm ở máy chủ; trình duyệt
  chỉ giữ định danh phiên. Hệ thống không dùng JWT hay token tự chứa để xác thực.
* **BR-002 — Một phiên cho một lần đăng nhập**: Mỗi lần đăng nhập thành công tạo
  một phiên mới; một tài khoản có thể có nhiều phiên cùng lúc.
* **BR-003 — Thời gian sống phiên**: Phiên hết hạn sau 8 giờ không có yêu cầu, hoặc
  sau 24 giờ kể từ lúc đăng nhập, tùy thời điểm nào đến trước.
* **BR-004 — Phiên vô hiệu**: Phiên hết hiệu lực khi đăng xuất, khi hết hạn hoặc
  khi tài khoản bị vô hiệu hóa, bị xóa; phiên đã vô hiệu không được dùng lại.
* **BR-005 — Không tiết lộ tài khoản**: Thông báo lỗi đăng nhập không cho biết email
  có tồn tại hay không.
* **BR-006 — Khóa tạm**: 5 lần đăng nhập sai liên tiếp làm tài khoản bị khóa tạm 15
  phút; bộ đếm đặt lại khi đăng nhập thành công, khi hết khóa tạm hoặc khi quá 15
  phút không có lần sai nào.
* **BR-007 — Cookie phiên**: Không đọc được từ JavaScript, không chứa dữ liệu cá
  nhân, chỉ gửi qua kết nối mã hóa ngoài môi trường phát triển.
* **BR-008 — Chống CSRF**: Yêu cầu làm thay đổi dữ liệu gửi từ trình duyệt phải kèm
  mã chống CSRF của phiên đang dùng.
* **BR-009 — Tách xác thực và phân quyền**: Module này xác nhận ai đang gửi yêu
  cầu; mỗi feature tự kiểm tra quyền theo vai trò ở máy chủ.
* **BR-010 — Tự đăng ký chỉ cấp vai trò khách hàng**: Tự đăng ký luôn tạo tài khoản với
  vai trò "khách hàng"; tài khoản nhân viên nội bộ chỉ được tạo qua quản trị hệ thống.
* **BR-011 — Mã đặt lại mật khẩu dùng một lần**: Mã đặt lại mật khẩu có thời hạn 15
  phút, chỉ dùng một lần và lưu dạng băm ở máy chủ. Đặt lại mật khẩu thành công vô hiệu
  hóa toàn bộ phiên đang hoạt động của tài khoản đó.

### Validation Rules

* **VR-001 — `Email`**
  * Rule: `Bắt buộc, đúng định dạng email, tối đa 254 ký tự; không phân biệt hoa
    thường khi tìm tài khoản.`
  * Expected result: `Từ chối với INVALID_INPUT.`
* **VR-002 — `Mật khẩu`**
  * Rule: `Bắt buộc, 1–200 ký tự; không cắt khoảng trắng.`
  * Expected result: `Từ chối với INVALID_INPUT.`
* **VR-003 — `Yêu cầu cần đăng nhập`**
  * Rule: `Phải kèm định danh phiên còn hiệu lực của tài khoản đang được dùng.`
  * Expected result: `Từ chối với UNAUTHENTICATED.`
* **VR-004 — `Yêu cầu làm thay đổi dữ liệu`**
  * Rule: `Phải kèm mã chống CSRF khớp với mã của phiên đang dùng.`
  * Expected result: `Từ chối với CSRF_TOKEN_INVALID.`
* **VR-005 — `Tên hiển thị khi đăng ký`**
  * Rule: `Bắt buộc, 1–100 ký tự sau khi bỏ khoảng trắng thừa ở hai đầu.`
  * Expected result: `Từ chối với INVALID_INPUT.`
* **VR-006 — `Mật khẩu mới khi đăng ký hoặc đặt lại mật khẩu`**
  * Rule: `Bắt buộc, 8–200 ký tự; không cắt khoảng trắng.`
  * Expected result: `Từ chối với INVALID_INPUT.`
* **VR-007 — `Mã đặt lại mật khẩu`**
  * Rule: `Bắt buộc, khớp với mã đặt lại còn hiệu lực và chưa sử dụng.`
  * Expected result: `Từ chối với INVALID_INPUT hoặc INVALID_RESET_TOKEN.`

---

## 4. Non-functional Requirements

### Performance

* **NFR-001**: Đăng nhập có thời gian phản hồi P95 không quá 1 giây.
* **NFR-002**: Việc kiểm tra phiên làm tăng thời gian xử lý của một yêu cầu không
  quá 100 ms ở mức P95.

### Security

* **NFR-003**: Mật khẩu được băm bằng thuật toán băm chuyên dụng cho mật khẩu, mỗi
  mật khẩu có muối riêng; hệ số khó của thuật toán điều chỉnh được.
* **NFR-004**: Cookie phiên có cờ không cho JavaScript đọc và chỉ được gửi lại cho
  cùng site; có cờ chỉ gửi qua kết nối mã hóa khi triển khai ngoài môi trường phát
  triển.
* **NFR-005**: Định danh phiên và mã chống CSRF có độ ngẫu nhiên đủ để không đoán
  trước được.
* **NFR-006**: Nhật ký hệ thống không ghi mật khẩu, bản băm mật khẩu, định danh
  phiên, mã đặt lại mật khẩu hay mã chống CSRF.
* **NFR-007**: Việc vô hiệu hóa phiên và vô hiệu hóa tài khoản có hiệu lực với yêu
  cầu kế tiếp, không độ trễ.

### Reliability

* **NFR-008**: Phiên còn hiệu lực không bị mất khi tiến trình backend khởi động
  lại.
* **NFR-009**: Thao tác ghi thất bại trong lúc đăng nhập không để lại phiên nào có
  hiệu lực.

### Availability / Scalability

* **NFR-010**: Feature hỗ trợ tối đa 10.000 tài khoản (nhân viên nội bộ và khách
  hàng) và 2.000 phiên đang hoạt động mà vẫn đạt NFR-001 và NFR-002.
* **NFR-011**: N/A — tính sẵn sàng do hạ tầng chung của hệ thống quyết định;
  feature này không có yêu cầu riêng.

### Other Constraints

* **NFR-012**: Thời điểm hiển thị theo giờ địa phương tại Việt Nam (UTC+7).
* **NFR-013**: Thông báo lỗi hiển thị bằng tiếng Việt; không hiển thị chi tiết kỹ
  thuật nội bộ.

---

## 5. Data Model

`account` (tài khoản đăng nhập):
`id, email (duy nhất, không phân biệt hoa thường), password_hash, display_name,
role (quản lý, nhân viên cửa hàng, nhân viên kho, khách hàng), status (đang dùng, bị
vô hiệu hóa), failed_login_count, last_failed_login_at, locked_until, created_at,
updated_at`.
Persistent. Khách hàng tự tạo tài khoản qua UC06 với vai trò `khách hàng`; việc tạo,
sửa, vô hiệu hóa tài khoản nhân viên thuộc feature quản lý tài khoản. MUST NOT lưu mật
khẩu ở dạng gốc.

`session` (phiên đăng nhập):
`id (định danh phiên, duy nhất, không tái sử dụng), account_id, csrf_token,
created_at (thời điểm đăng nhập), last_seen_at (hoạt động gần nhất), idle_expires_at,
absolute_expires_at, revoked_at, revoke_reason (đăng xuất, hết hạn, tài khoản vô
hiệu hóa, đặt lại mật khẩu)`.
Persistent, lưu ở phía máy chủ. Phiên còn hiệu lực khi chưa bị vô hiệu hóa và chưa
đến thời điểm hết hạn.

`password_reset_token` (mã đặt lại mật khẩu):
`id, account_id, token_hash, expires_at, used_at, created_at`.
Persistent. Lưu dạng băm; hết hạn sau 15 phút; dùng tối đa một lần.

## 6. Error Handling

### ERR-001 — AUTHENTICATION_FAILED

* Condition: `Email không thuộc tài khoản nào, hoặc mật khẩu không khớp với tài
  khoản.`
* System response: `Từ chối, không tạo phiên; trả AUTHENTICATION_FAILED kèm thông
  báo chung "Email hoặc mật khẩu không đúng".`
* Retry / recovery: `Người dùng kiểm tra lại thông tin và gửi lại; số lần sai được
  đếm theo UC05.`

### ERR-002 — ACCOUNT_DISABLED

* Condition: `Tài khoản đã bị vô hiệu hóa.`
* System response: `Từ chối, không tạo phiên; trả ACCOUNT_DISABLED kèm thông báo
  "Tài khoản đã bị khóa".`
* Retry / recovery: `Người dùng liên hệ quản lý.`

### ERR-003 — ACCOUNT_TEMPORARILY_LOCKED

* Condition: `Tài khoản đang bị khóa tạm vì đăng nhập sai nhiều lần.`
* System response: `Từ chối, không kiểm tra mật khẩu, không tạo phiên; trả
  ACCOUNT_TEMPORARILY_LOCKED kèm số phút còn phải chờ.`
* Retry / recovery: `Chờ hết thời gian khóa rồi đăng nhập lại.`

### ERR-004 — UNAUTHENTICATED

* Condition: `Yêu cầu cần đăng nhập mà không kèm phiên, hoặc kèm phiên không tồn
  tại, đã đăng xuất, đã hết hạn hoặc thuộc tài khoản bị vô hiệu hóa.`
* System response: `Từ chối, không trả dữ liệu người dùng; trả UNAUTHENTICATED; nếu
  có cookie phiên không còn hợp lệ thì xóa cookie đó.`
* Retry / recovery: `Người dùng đăng nhập lại rồi gửi lại yêu cầu.`

### ERR-005 — INVALID_INPUT

* Condition: `Email hoặc mật khẩu thiếu, sai định dạng hoặc vượt độ dài.`
* System response: `Từ chối, không kiểm tra thông tin đăng nhập; trả INVALID_INPUT
  kèm trường bị lỗi.`
* Retry / recovery: `Người dùng sửa trường bị lỗi rồi gửi lại.`

### ERR-006 — CSRF_TOKEN_INVALID

* Condition: `Yêu cầu làm thay đổi dữ liệu không kèm mã chống CSRF, hoặc mã không
  khớp với phiên đang dùng.`
* System response: `Từ chối, không thực hiện thao tác; trả CSRF_TOKEN_INVALID.`
* Retry / recovery: `Client lấy lại mã chống CSRF của phiên rồi gửi lại.`

### ERR-007 — EMAIL_EXISTS

* Condition: `Email đăng ký (không phân biệt hoa thường) đã tồn tại trên hệ thống.`
* System response: `Từ chối, không tạo tài khoản hay phiên; trả EMAIL_EXISTS.`
* Retry / recovery: `Người dùng đăng nhập bằng tài khoản hiện có, dùng chức năng
  quên mật khẩu hoặc nhập email khác.`

### ERR-008 — INVALID_RESET_TOKEN

* Condition: `Mã đặt lại mật khẩu không tồn tại, đã sử dụng hoặc đã hết hạn.`
* System response: `Từ chối, không đổi mật khẩu và không thu hồi phiên; trả
  INVALID_RESET_TOKEN.`
* Retry / recovery: `Người dùng gửi yêu cầu quên mật khẩu mới.`

### ERR-009 — RATE_LIMITED

* Condition: `Gửi yêu cầu quên mật khẩu cho cùng một email trong thời gian chờ 60 giây
  hoặc vượt quá 10 yêu cầu quên mật khẩu/đăng ký trong 15 phút từ cùng một máy khách.`
* System response: `Từ chối thao tác; trả RATE_LIMITED và giữ nguyên mã đặt lại hiện
  có (nếu có).`
* Retry / recovery: `Chờ hết thời gian giới hạn rồi thử lại.`

### Error Requirements

* `WHERE xảy ra bất kỳ lỗi ERR-001 đến ERR-009, THE system SHALL không tạo phiên và không thay đổi dữ liệu tài khoản ngoài bộ đếm và khóa tạm theo UC05.`

* `WHERE hệ thống gặp lỗi không dự kiến trong lúc xử lý đăng nhập, THE system SHALL hủy bỏ toàn bộ thay đổi của thao tác đó, không tạo phiên và báo lỗi chung.`

---

## 7. Acceptance Criteria

### AC-001 — Đăng nhập thành công

**Given** tài khoản `quanly@example.com` ở trạng thái "đang dùng" với vai trò quản
lý và mật khẩu `MatKhau@123`

**When** người dùng gửi email và mật khẩu đúng của tài khoản đó

**Then** nhận cookie phiên và thông tin người dùng gồm mã người dùng, tên hiển thị,
vai trò "quản lý"; máy chủ có một phiên mới của tài khoản với thời điểm đăng nhập là
thời điểm hiện tại

### AC-002 — Phiên nằm ở máy chủ

**Given** người dùng vừa đăng nhập và có cookie phiên S1

**When** bản ghi phiên S1 ở máy chủ bị xóa và người dùng gửi yêu cầu tiếp theo với
cookie S1

**Then** nhận UNAUTHENTICATED

**And** cookie phiên có cờ không cho JavaScript đọc và không chứa email, tên, vai
trò hay mật khẩu

### AC-003 — Sai mật khẩu và email không tồn tại nhận cùng thông báo

**Given** tài khoản `quanly@example.com` tồn tại với bộ đếm bằng 0

**When** người dùng đăng nhập với đúng email và sai mật khẩu, rồi đăng nhập với
email `khotontai@example.com`

**Then** cả hai lần nhận AUTHENTICATION_FAILED với thông báo giống nhau; không có
phiên nào được tạo; bộ đếm đăng nhập sai của `quanly@example.com` bằng 1

### AC-004 — Tài khoản bị vô hiệu hóa

**Given** tài khoản A ở trạng thái "bị vô hiệu hóa"

**When** người dùng đăng nhập với đúng email và mật khẩu của A

**Then** nhận ACCOUNT_DISABLED; không có phiên nào được tạo

### AC-005 — Mỗi lần đăng nhập tạo phiên mới

**Given** người dùng của tài khoản A đã có phiên S1 còn hiệu lực

**When** người dùng đăng nhập lại bằng tài khoản A từ trình duyệt khác

**Then** nhận định danh phiên S2 khác S1; cả hai phiên S1 và S2 đều còn hiệu lực

### AC-006 — Đăng xuất

**Given** tài khoản A có hai phiên S1 và S2 còn hiệu lực

**When** người dùng gửi đăng xuất bằng S1 kèm mã chống CSRF hợp lệ

**Then** phiên S1 bị vô hiệu hóa ở máy chủ và cookie phiên bị xóa; yêu cầu tiếp theo
mang S1 nhận UNAUTHENTICATED; S2 vẫn còn hiệu lực

### AC-007 — Đăng xuất khi không có phiên

**Given** người dùng không có phiên hợp lệ

**When** người dùng gửi đăng xuất

**Then** hệ thống xử lý thành công, không báo lỗi và không có dữ liệu nào thay đổi

### AC-008 — Hết hạn do không hoạt động

**Given** phiên S1 đăng nhập lúc 08:00 và hoạt động gần nhất lúc 08:00

**When** có yêu cầu mang S1 lúc 15:59 cùng ngày

**Then** yêu cầu được chấp nhận và thời điểm hết hạn do không hoạt động chuyển thành
23:59 cùng ngày

**And when** có yêu cầu mang S1 lúc 06:00 ngày hôm sau

**Then** nhận UNAUTHENTICATED; S1 bị vô hiệu hóa

### AC-009 — Hết hạn tuyệt đối

**Given** phiên S1 đăng nhập lúc 08:00 ngày 2026-12-23 và có hoạt động liên tục

**When** có yêu cầu mang S1 lúc 08:01 ngày 2026-12-24

**Then** nhận UNAUTHENTICATED; S1 bị vô hiệu hóa

### AC-010 — Vô hiệu hóa tài khoản giữa phiên

**Given** phiên S1 của tài khoản A còn hiệu lực

**When** A được chuyển sang trạng thái "bị vô hiệu hóa" và có yêu cầu mang S1

**Then** nhận UNAUTHENTICATED và S1 bị vô hiệu hóa

**And when** người dùng đăng nhập lại bằng đúng thông tin của A

**Then** nhận ACCOUNT_DISABLED

### AC-011 — Khóa tạm sau 5 lần sai

**Given** tài khoản A đang dùng và bộ đếm đăng nhập sai bằng 0

**When** người dùng đăng nhập sai 5 lần liên tiếp trong vòng 3 phút

**Then** 5 lần đều nhận AUTHENTICATION_FAILED; sau lần thứ 5 tài khoản A bị khóa tạm
đến 15 phút sau

**And when** người dùng đăng nhập bằng đúng mật khẩu của A trong thời gian khóa

**Then** nhận ACCOUNT_TEMPORARILY_LOCKED kèm số phút còn phải chờ; không có phiên nào
được tạo

### AC-012 — Hết thời gian khóa tạm

**Given** tài khoản A bị khóa tạm đến 10:15

**When** người dùng đăng nhập đúng lúc 10:14

**Then** nhận ACCOUNT_TEMPORARILY_LOCKED

**And when** người dùng đăng nhập đúng lúc 10:16

**Then** đăng nhập thành công; bộ đếm đăng nhập sai của A bằng 0

### AC-013 — Bộ đếm đặt lại

**Given** tài khoản A có 4 lần đăng nhập sai, lần gần nhất lúc 09:00, và tài khoản B
có 3 lần đăng nhập sai

**When** người dùng đăng nhập sai của A lúc 09:20

**Then** nhận AUTHENTICATION_FAILED và A không bị khóa tạm

**And when** người dùng đăng nhập đúng của B

**Then** đăng nhập thành công và bộ đếm đăng nhập sai của B bằng 0

### AC-014 — Xem thông tin phiên hiện tại

**Given** phiên S1 của tài khoản A còn hiệu lực

**When** người dùng gửi yêu cầu xem phiên hiện tại với S1

**Then** nhận mã người dùng, tên hiển thị, vai trò, thời điểm đăng nhập và thời điểm
hết hạn của S1; phản hồi không chứa mật khẩu hay bản băm mật khẩu

### AC-015 — Yêu cầu cần đăng nhập mà không có phiên

**Given** người dùng chưa đăng nhập

**When** người dùng gửi yêu cầu xem phiên hiện tại mà không kèm cookie phiên

**Then** nhận UNAUTHENTICATED và không nhận dữ liệu người dùng

### AC-016 — Chống CSRF

**Given** người dùng có phiên S1 còn hiệu lực

**When** người dùng gửi đăng xuất bằng S1 nhưng không kèm mã chống CSRF hợp lệ

**Then** nhận CSRF_TOKEN_INVALID; S1 vẫn còn hiệu lực

### AC-017 — Phiên tồn tại qua lần khởi động lại backend

**Given** phiên S1 còn hiệu lực

**When** backend khởi động lại và người dùng gửi yêu cầu mang S1

**Then** yêu cầu được chấp nhận với đúng danh tính và vai trò của tài khoản

### AC-018 — Feature khác đọc được danh tính từ phiên

**Given** phiên S1 của tài khoản A còn hiệu lực

**When** feature khác hỏi thông tin của phiên S1

**Then** nhận mã người dùng, vai trò và trạng thái còn hiệu lực; không nhận được bản
băm mật khẩu

### AC-019 — Dữ liệu đăng nhập không hợp lệ

**When** người dùng gửi đăng nhập với email sai định dạng hoặc mật khẩu trống

**Then** nhận INVALID_INPUT chỉ rõ trường bị lỗi; không có phiên nào được tạo và bộ
đếm đăng nhập sai không thay đổi

### AC-020 — Tự đăng ký tài khoản khách hàng thành công

**Given** email `khach1@example.com` chưa tồn tại trong hệ thống

**When** người dùng chưa đăng nhập gửi đăng ký với email `khach1@example.com`, mật
khẩu `MatKhau@123`, tên hiển thị "Nguyễn Văn Khách"

**Then** tài khoản được tạo ở trạng thái "đang dùng" với vai trò "khách hàng"; mật
khẩu lưu dạng băm có muối; nhận cookie phiên và mã chống CSRF cho phiên mới

**And when** người dùng gửi thêm trường `role = "quản lý"` trong yêu cầu đăng ký với
email khác

**Then** tài khoản mới vẫn chỉ được gán vai trò "khách hàng"

### AC-021 — Đăng ký trùng email

**Given** đã tồn tại tài khoản với email `khach1@example.com`

**When** người dùng gửi đăng ký với email `KHACH1@example.com`

**Then** nhận EMAIL_EXISTS; không có tài khoản hoặc phiên mới nào được tạo

### AC-022 — Quên mật khẩu không tiết lộ tài khoản

**Given** tài khoản `khach1@example.com` đang dùng và email `khongtontai@example.com`
không tồn tại

**When** người dùng gửi yêu cầu quên mật khẩu cho từng email trên

**Then** cả hai lần đều nhận cùng một thông báo chung; chỉ `khach1@example.com` được
tạo mã đặt lại mật khẩu có thời hạn 15 phút

### AC-023 — Đặt lại mật khẩu vô hiệu hóa phiên cũ và từ chối mã hết hạn

**Given** tài khoản `khach1@example.com` đang có phiên S1 còn hiệu lực và có mã đặt
lại T1 hợp lệ

**When** người dùng đặt lại mật khẩu với T1 và mật khẩu mới `MatKhauMoi@123`

**Then** mật khẩu được cập nhật; T1 bị đánh dấu đã dùng; phiên S1 bị vô hiệu hóa ngay
(yêu cầu mang S1 nhận UNAUTHENTICATED); đăng nhập bằng `MatKhauMoi@123` thành công

**And when** người dùng gửi lại T1 hoặc gửi mã đặt lại đã quá 15 phút

**Then** nhận INVALID_RESET_TOKEN; mật khẩu không thay đổi

### AC-024 — Chống gửi lặp quên mật khẩu

**Given** tài khoản `khach1@example.com` vừa gửi yêu cầu quên mật khẩu tạo ra mã T1

**When** trong vòng 60 giây tiếp theo có thêm yêu cầu quên mật khẩu gửi cho
`khach1@example.com`

**Then** nhận RATE_LIMITED; mã T1 trước đó vẫn còn hiệu lực sử dụng

---

## 8. Out of Scope

### Not Included (Liệt kê các tính năng không thuộc phạm vi)

* Tạo, sửa, vô hiệu hóa tài khoản nhân viên nội bộ và gán vai trò (thuộc feature
  quản lý tài khoản).
* Quản lý hồ sơ cá nhân của khách hàng (thuộc module hồ sơ khách hàng).
* Đổi mật khẩu khi người dùng đang đăng nhập.
* Đăng nhập bằng mạng xã hội, bằng mã OTP, hoặc xác thực hai lớp.
* JWT và các dạng token tự chứa.
* Phân quyền chi tiết trong từng feature; mỗi feature tự kiểm tra vai trò.
* Lịch sử đăng nhập xem được, thông báo khi đăng nhập từ thiết bị mới.
* Lựa chọn "ghi nhớ đăng nhập" để kéo dài phiên.
* Đăng xuất hàng loạt trên mọi thiết bị.

### Explicit Boundaries (Chỉ thị bắt buộc cho AI dưới dạng SHALL NOT)

* The AI SHALL NOT `dùng JWT, token tự chứa, hay lưu thông tin xác thực trong bộ nhớ
  trình duyệt`.
* The AI SHALL NOT `lưu, ghi log hoặc trả về mật khẩu dạng gốc, bản băm mật khẩu hay
  mã đặt lại mật khẩu dạng gốc`.
* The AI SHALL NOT `để feature khác tự kiểm tra mật khẩu hoặc tự tạo phiên`.
* The AI SHALL NOT `cho phép tự đăng ký với bất kỳ vai trò nào khác "khách hàng"`.
* The AI SHALL NOT `bỏ qua kiểm tra mã chống CSRF ở các yêu cầu thay đổi dữ liệu`.
* The AI SHALL NOT `đặt định danh phiên trong URL hay cho JavaScript phía client đọc
  cookie phiên`.

---
