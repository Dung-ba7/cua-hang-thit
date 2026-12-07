# FreshMeat — UI (React)

Giao diện vận hành nội bộ của hệ thống quản lý cửa hàng thịt tươi. Dữ liệu mẫu, chưa nối backend.

**Phạm vi hiện tại:** chỉ vận hành nội bộ, chưa có web bán hàng online. Khách đặt qua điện thoại hoặc Zalo / Facebook; nhân viên ghi nhận đơn trong back-office (kênh `phone` / `social`), bán tại quầy qua POS (kênh `pos`).

**Một cửa hàng, 3 vai trò:** `owner` (Chủ tiệm — toàn quyền, kể cả cấu hình cửa hàng và nhân viên), `staff` (Staff), `shipper` (Shipper). Không có Admin hệ thống / Manager, không chọn cửa hàng, không đổi vai trò — đăng nhập bằng tài khoản của vai trò muốn xem.

```bash
npm install
npm run dev      # http://localhost:5173
npm run build
```

## Bề mặt
| Route | Bề mặt |
|---|---|
| `/` | Chuyển tới `/login`, hoặc trang chính của vai trò nếu đã đăng nhập |
| `/login`, `/forgot-password` | Xác thực — đăng nhập xong vai trò quyết định trang đích: Chủ tiệm/Staff → `/app`, Shipper → `/shipper` |
| `/app/*` | Back-office (sidebar theo vai trò; đăng xuất ở menu người dùng trên topbar) |
| `/pos/*` | POS tại quầy + mở/đóng ca |
| `/shipper/*` | App shipper (mobile) |
| `/t/:code` | Trang truy xuất QR công khai — thử `PK-1203-0042`, `L-1201-07` |

## Tài khoản demo
Mật khẩu: bất kỳ chuỗi nào từ 6 ký tự trở lên (dữ liệu mẫu ở `src/mocks/data.js`, không có backend).

| Vai trò | Tài khoản | Trang đích |
|---|---|---|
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
- `src/lib/` — định dạng, phiên đăng nhập (một cửa hàng), quyền theo 3 vai trò, trạng thái POS.
- `src/mocks/data.js` — dữ liệu mẫu dùng chung.

Cách chia module/đặt file: skill `freshmeat-web-structure` (`../.agents/skills/` cho Codex/Antigravity, `../.claude/skills/` cho Claude). Quy ước giao diện: [CONVENTIONS.md](CONVENTIONS.md).
