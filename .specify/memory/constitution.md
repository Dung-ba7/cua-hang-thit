<!--
Sync Impact Report
- Version change: 1.7.0 → 1.7.1 (PATCH: ghi nhận tên dự án freshmeat).
- Modified principles: không có.
- Added sections: không có; thêm dòng giới thiệu dự án.
- Removed sections: không có.
- Follow-up TODOs: không có.
-->

# freshmeat Constitution

freshmeat là hệ thống quản lý cửa hàng thịt bán lẻ. Constitution này áp dụng cho
mọi đặc tả, kế hoạch và mã nguồn của dự án.

## Core Principles

### I. MVC và kiến trúc ba tầng

Ứng dụng MUST dùng **ReactJS 19.x** cho frontend và **Node.js 24.x (LTS)** với
**Express 5.x** cho backend. Khi khởi tạo dự án, phiên bản Node.js cụ thể MUST được
khai báo trong cấu hình runtime; phiên bản React và Express đã cài MUST được ghi
trong lockfile. Bản vá tương thích không cần sửa Constitution.

Mã nguồn MUST được tổ chức theo ba tầng logic: Presentation, Business Logic và
Data Access. Các tầng quy định trách nhiệm và hướng phụ thuộc trong mã nguồn,
không yêu cầu triển khai thành ba tiến trình, dịch vụ hoặc máy chủ riêng.
Trong MVC, ReactJS đảm nhiệm View và Express đảm nhiệm Controller tại tầng
Presentation. ViewModel thuộc giao diện; mô hình nghiệp vụ thuộc Business Logic,
còn ánh xạ lưu trữ thuộc Data Access. MVC không thay thế kiến trúc ba tầng.
Controller và View MUST NOT chứa quy tắc nghiệp vụ hoặc truy cập cơ sở dữ liệu
trực tiếp.

**Rationale**: Quy tắc bán hàng được dùng nhất quán và kiểm thử độc lập với giao diện
và cách lưu trữ.

### II. Tính toàn vẹn tồn kho theo lô

Khi hệ thống quản lý hàng bán theo lô, mỗi lô MUST có mã truy vết, hạn sử dụng và số
lượng hoặc khối lượng khả dụng theo đơn vị đã định nghĩa. Lô hết hạn hoặc bị khóa
MUST NOT được phân bổ cho đơn hàng. Mọi thay đổi tồn MUST có lịch sử đối chiếu;
thao tác đồng thời MUST NOT làm âm tồn hoặc phân bổ vượt mức khả dụng.

**Rationale**: Có thể truy lại lô đã bán và tránh bán hàng không còn đủ hoặc hết hạn.

### III. Tính nhất quán của giá và đơn hàng

Mỗi mặt hàng MUST có đơn vị bán rõ ràng. Business Logic MUST tính giá trị đơn hàng
ở phía máy chủ với độ chính xác, quy đổi đơn vị và cách làm tròn được quy định trong
spec. Dòng đơn đã xác nhận MUST lưu giá, đơn vị và số lượng hoặc khối lượng tại thời
điểm xác nhận để thay đổi danh mục không làm thay đổi đơn cũ. Mọi chuyển trạng thái
đơn MUST tuân thủ luồng đã được phê duyệt.

**Rationale**: Nhân viên và khách hàng có thể đối chiếu đơn theo giá và khối lượng
đã được xác nhận, bất kể giá hiện hành thay đổi.

### IV. Bảo mật và quyền truy cập

Máy chủ MUST kiểm tra đầu vào, quyền theo vai trò và quyền trên tài nguyên khi áp
dụng. Ẩn thao tác trên giao diện không thay thế kiểm tra quyền ở máy chủ. Dữ liệu
khách hàng MUST chỉ được hiển thị cho bên có quyền và trong phạm vi cần thiết.

Đăng nhập MUST dùng phiên (session) lưu ở phía máy chủ; MUST NOT dùng JWT hay token
tự chứa để xác thực. Một module xác thực duy nhất MUST cung cấp danh tính và vai
trò cho mọi feature khác.

**Rationale**: Ngăn người dùng đọc đơn của người khác hoặc tự ý sửa giá, tồn kho và
trạng thái đơn hàng.

### V. Kiểm thử và khả năng truy vết

Mã ứng dụng MUST có bộ kiểm thử tự động gọn, không có ca trùng lặp, đạt 100% coverage
như quy định tại TEST-003. Thao tác quản trị làm thay đổi giá, tồn kho hoặc trạng
thái đơn MUST có nhật ký đối chiếu ghi chủ thể, thời điểm, đối tượng và thay đổi,
không ghi bí mật hoặc dữ liệu cá nhân không cần thiết.

**Rationale**: Kiểm thử phát hiện lỗi trước khi phát hành; nhật ký giúp đối chiếu
sai lệch khi vận hành.

## Additional Constraints

Các nhãn Layer 1–3 bên dưới là nhóm quy tắc quản trị, không phải ba tầng phần mềm.

### Layer 1 — Hard Rules

- **SEC-001: Bí mật và phân quyền.** MUST NOT lưu mật khẩu, token hoặc khóa thật
  trong mã nguồn, cấu hình đã commit, log hoặc dữ liệu kiểm thử. Thao tác sửa giá,
  điều chỉnh tồn kho và chuyển trạng thái đơn MUST kiểm tra quyền ở máy chủ.
- **SEC-002: Bảo vệ phiên và mật khẩu.** Mật khẩu MUST được băm bằng thuật toán băm
  chuyên dụng cho mật khẩu, có muối; MUST NOT lưu hoặc ghi log mật khẩu ở dạng gốc.
  Định danh phiên MUST NOT đọc được từ JavaScript phía client, MUST NOT đặt trong
  URL hay bộ nhớ trình duyệt. Đăng xuất và việc vô hiệu hóa tài khoản MUST làm phiên
  hết hiệu lực ở phía máy chủ.
- **DATA-001: Bất biến tồn kho.** Kiểm tra điều kiện xuất lô và cập nhật tồn MUST
  nhất quán trong cùng thao tác nguyên tử để ngăn xuất lô hết hạn, lô bị khóa hoặc
  bán vượt tồn. Nếu một thao tác nghiệp vụ thay đổi cả đơn và tồn, hai thay đổi
  MUST cùng thành công hoặc cùng bị hoàn tác.

Vi phạm Layer 1 MUST chặn công việc cho đến khi được sửa. Không có ngoại lệ ad hoc;
thay đổi quy tắc chỉ được thực hiện qua quy trình sửa đổi Constitution.

### Layer 2 — Architectural Constraints

- **ARCH-001: Presentation (MVC).** Route và controller Express MUST tiếp nhận
  yêu cầu HTTP, kiểm tra định dạng đầu vào, gọi Business Logic và trả phản hồi JSON.
  ReactJS MUST giao tiếp với backend qua API; component chỉ phụ trách hiển thị và
  tương tác giao diện. Frontend MUST NOT import mã nội bộ của backend; controller
  MUST NOT gọi repository, ORM hoặc SQL trực tiếp.
- **ARCH-002: Business Logic.** Tầng nghiệp vụ MUST sở hữu use case, quy tắc tính giá,
  tồn kho, trạng thái đơn và hợp đồng truy cập dữ liệu. Tầng này MUST NOT phụ thuộc
  HTTP, View, ORM hoặc triển khai lưu trữ cụ thể.
- **ARCH-003: Data Access.** Repository triển khai hợp đồng do Business Logic định
  nghĩa và chịu trách nhiệm về truy vấn, ánh xạ dữ liệu và cơ chế transaction.
  Data Access MUST NOT quyết định giá bán hay trạng thái đơn. Luồng gọi lúc chạy
  là `Presentation → Business Logic → Data Access` qua hợp đồng; chỉ mã khởi tạo
  ứng dụng được tham chiếu triển khai cụ thể để nối các tầng.
- **ARCH-004: Thay đổi lược đồ.** Thay đổi lược đồ MUST có migration được quản lý
  phiên bản và có cách khôi phục hoặc phương án giảm thiểu rủi ro mất dữ liệu.
- **ARCH-005: Cấu trúc mã nguồn.** Mã ứng dụng MUST tổ chức theo cây sau. Đây là
  vị trí đích theo trách nhiệm, không phải yêu cầu tạo thư mục rỗng hoặc tệp khung.
- **API-001: Hợp đồng frontend–backend.** Khi thêm hoặc thay đổi endpoint mà ReactJS
  sử dụng, plan hoặc tài liệu API MUST nêu phương thức, đường dẫn, cấu trúc yêu cầu
  và phản hồi, mã lỗi và yêu cầu quyền truy cập nếu có. Thay đổi phá vỡ hợp đồng
  MUST được cập nhật đồng bộ ở frontend và backend hoặc có phương án tương thích.
- **ARCH-006: Xác thực tập trung bằng session.** Module xác thực MUST là nơi duy
  nhất kiểm tra mật khẩu và quản lý phiên; phiên MUST được lưu ở phía máy chủ và
  client chỉ giữ định danh phiên qua cookie. Mọi API cần đăng nhập MUST lấy danh
  tính và vai trò từ phiên còn hiệu lực ở máy chủ. Feature khác MUST NOT tự xác
  thực mật khẩu, tạo cơ chế phiên riêng hay dùng JWT. Yêu cầu làm thay đổi dữ liệu
  từ trình duyệt MUST có bảo vệ chống giả mạo yêu cầu (CSRF). Kiểm tra quyền theo
  vai trò thuộc từng feature và thực hiện ở máy chủ.

```text
project/
├── frontend/
│   └── src/
│       ├── components/    # Thành phần giao diện
│       ├── pages/         # Trang gắn với route giao diện
│       ├── services/      # Client gọi API backend
│       ├── hooks/         # Custom React hooks
│       ├── contexts/      # State dùng chung qua React Context
│       ├── assets/        # Hình ảnh và CSS
│       └── App.jsx
└── backend/
    └── src/
        ├── routes/        # Định nghĩa endpoint
        ├── controllers/   # Điều phối yêu cầu và phản hồi HTTP
        ├── services/      # Use case và quy tắc nghiệp vụ
        ├── repositories/  # Truy cập dữ liệu và ánh xạ lưu trữ
        ├── models/        # Model nghiệp vụ, không phụ thuộc ORM
        ├── dtos/          # Cấu trúc yêu cầu và phản hồi API
        ├── middlewares/   # Xác thực, kiểm tra đầu vào HTTP
        ├── config/        # Cấu hình môi trường và database
        └── app.js         # Khởi tạo Express và nối các tầng
```

Ở backend, `routes/`, `controllers/`, `middlewares/` và DTO của API thuộc
Presentation; `services/` và `models/` thuộc Business Logic; `repositories/` thuộc
Data Access. Cấu hình và khởi tạo là phần hỗ trợ, không phải tầng nghiệp vụ mới.
`frontend/src/services/` chỉ gọi API, không thay thế `backend/src/services/`.

Ngoại lệ Layer 2 MUST được ghi rõ quy tắc, lý do, tác động và rủi ro, đồng thời được
người có thẩm quyền phê duyệt trước khi triển khai.

### Layer 3 — Engineering Standards

- **TEST-001: Kiểm thử nghiệp vụ.** Khi thay đổi quy tắc giá, đơn vị bán, hạn sử dụng
  hoặc trạng thái đơn, MUST có unit test cho luồng thành công và các biên liên quan.
- **TEST-002: Kiểm thử tích hợp.** Khi thay đổi luồng ghi đơn và tồn kho, MUST kiểm
  tra hoàn tác khi lỗi và bảo toàn tồn khi hai yêu cầu tranh cùng lượng hàng.
  Khi thay đổi quyền truy cập, MUST kiểm tra cả trường hợp được phép và bị từ chối.
  Khi thay đổi xác thực hoặc phiên, MUST kiểm tra yêu cầu không có phiên, phiên đã
  hết hạn và phiên đã đăng xuất đều bị từ chối.
- **TEST-003: Bộ test tối thiểu, coverage 100%.** Báo cáo coverage của frontend và
  backend MUST đạt riêng 100% cho `statements`, `branches`, `functions` và `lines`.
  Phạm vi đo gồm toàn bộ mã ứng dụng do đội viết, kể cả file chưa được test tải;
  không tính file test, cấu hình công cụ, mã sinh tự động và thư viện bên thứ ba.
  MUST NOT loại trừ hoặc dùng chỉ thị bỏ qua mã ứng dụng để đạt ngưỡng. Dùng ít ca
  nhất đủ để kiểm chứng hành vi và bao phủ các nhánh, không lặp cùng tình huống nếu
  không có mục đích kiểm thử riêng. Mỗi ca MUST có assertion kiểm tra kết quả hoặc
  tác động mong đợi; không chạy qua mã chỉ để tăng số đo.
- **ENG-001: Phụ thuộc và tài liệu.** Phụ thuộc mới MUST có lý do trong plan hoặc PR.
  Nếu thay đổi hợp đồng công khai hoặc cách cấu hình, MUST cập nhật tài liệu tương ứng.
- **ENG-002: Mã tường minh, dễ đọc và dễ lần theo.** Tên file, hàm và biến MUST phản
  ánh nghiệp vụ hoặc trách nhiệm cụ thể, chẳng hạn `createOrder` thay vì `handleData`.
  Luồng xử lý MUST gọi rõ bước tiếp theo; tránh lớp bọc chỉ chuyển tiếp lời gọi.
  Mã phục vụ cùng một trách nhiệm MUST được đặt gần nhau trong cùng tầng. Chỉ tách
  file khi có trách nhiệm riêng, nhu cầu tái sử dụng thực tế hoặc cần giữ ranh giới
  tầng; không tách helper chỉ dùng tại chỗ thành file riêng chỉ để giảm số dòng.
  Tiêu chí review: thành viên mới có thể lần từ route đến controller, use case và
  repository qua tên và lời gọi trực tiếp. Không gộp mã chỉ để giảm số file nếu
  việc đó làm lẫn trách nhiệm hoặc phá ranh giới tầng.
  Tệp backend dành riêng cho một feature MUST dùng mẫu `<feature>-<tên-thư-mục>.js`
  trong `routes/`, `controllers/`, `services/` và `repositories/`. Dùng cùng tên
  feature dạng kebab-case và giữ nguyên tên thư mục số nhiều, ví dụ
  `controllers/order-management-controllers.js` và `services/order-management-services.js`.
  Riêng `models/` và `dtos/` MUST nhóm theo thư mục con `<feature>/`; tên tệp mô tả
  model hoặc dữ liệu, không lặp tên feature: `models/order-management/order.js`,
  `dtos/order-management/order-request.js`. Khi thêm thao tác vào feature sẵn có,
  MUST ưu tiên bổ sung vào tệp theo vai trò hiện có thay vì tạo một tệp cho mỗi
  endpoint hoặc hàm. Frontend MUST dùng PascalCase cho trang và component
  (`OrdersPage.jsx`, `OrderSummary.jsx`), tiền tố `use` cho hook (`useOrders.js`)
  và hậu tố `.api.js` cho client API (`orders.api.js`).

Sai lệch Layer 3 MUST có lý do, tác động, người phụ trách và hạn khắc phục. Chỉ được
tiếp tục nếu quality gate cho phép và không vi phạm Layer 1 hoặc Layer 2 chưa duyệt.

## Development Workflow & Quality Gates

### Constitution Compliance

- Trước khi duyệt spec, plan và tasks, MUST kiểm tra quy tắc áp dụng; plan MUST chỉ
  rõ tầng chịu trách nhiệm và cách xác minh các bất biến bị ảnh hưởng.
- Khi review hoặc merge: vi phạm Layer 1 MUST chặn; sai lệch Layer 2 MUST chặn đến
  khi được duyệt và ghi lại; sai lệch Layer 3 MUST được báo cáo và giải trình.

### AI Agent Self-Check Protocol

- **AI-001: Đọc ngữ cảnh.** Trước khi sửa mã, agent MUST đọc Constitution, spec, plan
  và task liên quan đã được phê duyệt.
- **AI-002: Không tự đặt quy tắc nghiệp vụ.** Nếu spec chưa định nghĩa hành vi ảnh
  hưởng giá, hạn dùng, tồn hoặc quyền truy cập, agent MUST nêu điểm cần làm rõ thay
  vì tự mặc định.
- Trước khi bàn giao, agent MUST báo cáo ngắn gọn quy tắc đã kiểm tra, kết quả kiểm
  thử và mọi ngoại lệ; MUST sửa vi phạm Layer 1 hoặc dừng nếu chưa sửa được, dừng
  nếu có sai lệch Layer 2 chưa duyệt và giải trình sai lệch Layer 3.

### Quality Gates

- Trước khi merge, MUST có bằng chứng các kiểm tra build, lint hoặc phân tích tĩnh,
  và kiểm thử bắt buộc áp dụng cho thay đổi đều đạt; SHOULD chạy tự động khi khả thi.
- Khi repo có mã ứng dụng, kiểm tra coverage theo TEST-003 MUST chạy tự động trước
  khi merge và MUST chặn merge nếu thiếu báo cáo hoặc bất kỳ chỉ số nào dưới 100%.
- Migration, thay đổi ranh giới tầng và thay đổi quy tắc nghiệp vụ MUST được review.
  Công cụ báo đạt không thay thế việc kiểm tra tuân thủ Constitution.

## Governance

Constitution được ưu tiên khi mâu thuẫn với spec, plan, tasks hoặc quy ước cục bộ.
Tài liệu mâu thuẫn MUST được sửa hoặc áp dụng ngoại lệ đúng quy trình. Compliance
MUST được xem xét khi lập kế hoạch và review trước khi merge.

Mọi sửa đổi MUST nêu lý do, quy tắc và tài liệu bị ảnh hưởng, việc chuyển đổi hoặc
việc cần làm tiếp; MUST được chủ dự án hoặc người bảo trì có thẩm quyền duyệt và
cập nhật phiên bản cùng ngày sửa đổi.

- **MAJOR**: thay đổi không tương thích hoặc bỏ hay định nghĩa lại nguyên tắc.
- **MINOR**: thêm nguyên tắc, thêm mục hoặc mở rộng quy tắc đáng kể.
- **PATCH**: làm rõ câu chữ mà không đổi nghĩa.

**Version**: 1.7.1 | **Ratified**: 2026-12-22 | **Last Amended**: 2026-12-23
