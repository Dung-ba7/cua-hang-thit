# FreshMeat — UI (React)

Hệ thống bán thịt tươi online — phần quản trị (back-office) và app shipper. Dữ liệu mẫu, chưa nối backend.

**Phạm vi:** bán hàng online, không bán tại quầy. Đơn đến từ website (kênh `web`) hoặc nhân viên nhập hộ khi khách đặt qua điện thoại, Zalo / Facebook (kênh `phone` / `social`). Back-office lo xử lý đơn và soạn hàng, sản phẩm 3 loại (thịt cắt theo quy cách 300g/500g/1kg, hàng đóng sẵn, set lẩu/combo), tồn kho theo từng lần nhập kèm hạn sử dụng (xuất hàng gần hết hạn trước, tự giảm giá hàng cận hạn theo quy tắc, hủy hàng hết hạn), giao hàng, thanh toán, khuyến mãi, báo cáo. Storefront cho khách (trang chủ, giỏ hàng, thanh toán, tra cứu đơn…) là project riêng ở `../storefront` (cổng 5174).

**Một cửa hàng, 4 vai trò:** `admin` (Quản trị hệ thống — chỉ lo cấu hình: thông tin & cấu hình cửa hàng, kiểu bảo quản kèm quy tắc giá tốt cận hạn, danh mục, tài khoản nhân viên), `owner` (Chủ tiệm — điều hành kinh doanh; xem nhưng không sửa phần cấu hình), `staff` (Staff), `shipper` (Shipper). Không chọn cửa hàng, không đổi vai trò — đăng nhập bằng tài khoản của vai trò muốn xem.

```bash
npm install
npm run dev      # http://localhost:5173
npm run build
```

## Bề mặt
| Route | Bề mặt |
|---|---|
| `/` | Chuyển tới `/login`, hoặc trang chính của vai trò nếu đã đăng nhập |
| `/login`, `/forgot-password` | Xác thực — đăng nhập xong vai trò quyết định trang đích: Quản trị hệ thống → `/app/store`, Chủ tiệm/Staff → `/app`, Shipper → `/shipper` |
| `/app/*` | Back-office (sidebar theo vai trò; đăng xuất ở menu người dùng trên topbar) |
| `/shipper/*` | App shipper (mobile) |
| (công khai) | Không có — website cho khách nằm ở `../storefront` |

## Tài khoản demo
Mật khẩu: bất kỳ chuỗi nào từ 6 ký tự trở lên (dữ liệu mẫu ở `src/mocks/data.js`, không có backend).

| Vai trò | Tài khoản | Trang đích |
|---|---|---|
| Quản trị hệ thống | `admin@freshmeat.vn` | `/app/store` |
| Chủ tiệm | `phuc@freshmeat.vn` | `/app` |
| Staff | `lan@freshmeat.vn` | `/app` (menu thu gọn) |
| Shipper | `tuan@freshmeat.vn` | `/shipper` |

- `cuc@freshmeat.vn` là tài khoản đã ngừng hoạt động → hiện cảnh báo “Tài khoản đã ngừng hoạt động”.
- Nhập mật khẩu `sai` (hoặc ngắn hơn 6 ký tự) → hiện lỗi đăng nhập.
- Trang `/login` có nút **Đăng nhập nhanh** cho 3 tài khoản trên.

## Cấu trúc
- `src/modules/<id>/` — mỗi module tự chứa `routes.jsx`, `pages/`, `components/`, `mocks.js`.
- `src/app/modules.js` — đăng ký module; `src/App.jsx` gom route theo bề mặt.
- `src/components/ui/` — bộ component dùng chung; `src/layouts/` — layout mỗi bề mặt.
- `src/lib/` — định dạng, phiên đăng nhập (một cửa hàng), quyền theo 4 vai trò.
- `src/mocks/data.js` — dữ liệu mẫu dùng chung.

Cách chia module/đặt file: skill `freshmeat-web-structure` (`../.agents/skills/` cho Codex/Antigravity, `../.claude/skills/` cho Claude). Quy ước giao diện: [CONVENTIONS.md](CONVENTIONS.md).
