# Kiến trúc Hệ thống & Thiết kế Giao diện — FreshMeat (`Source_FE`)

Tài liệu này mô tả đầy đủ khung kiến trúc phần mềm, hệ thống thiết kế giao diện (Design System), quy ước tổ chức mã nguồn và trạng thái triển khai hiện tại của dự án **FreshMeat** để các AI agent và lập trình viên khác đọc vào có thể tiếp tục code nhất quán 100% theo chuẩn chung.

---

## 1. Tổng quan dự án & Phạm vi hiện tại

- **Tên hệ thống:** FreshMeat — Hệ thống quản lý vận hành cửa hàng thịt tươi.
- **Vị trí mã nguồn:** `Source_FE/` (mã nguồn backend Java/JSP cũ đã được gỡ bỏ ở commit `eecd45c`). Lưu ý rằng một số tài liệu cũ trong `Source_FE/CONVENTIONS.md` và `Source_FE/.agents/skills/freshmeat-web-structure/SKILL.md` vẫn ghi tên thư mục là `web/`, nhưng thư mục thực tế trong repository hiện tại là **`Source_FE/`**.
- **Mô hình dữ liệu & API:** Hiện tại là **Frontend SPA chạy hoàn toàn bằng dữ liệu mẫu** (`Source_FE/src/mocks/data.js` và `mocks.js` của từng module), chưa nối backend API. Mọi thao tác tạo/sửa/xóa đều cập nhật vào state cục bộ (`useState`) hoặc store cục bộ trong phiên trình duyệt và phản hồi bằng `useToast()`.
- **Phạm vi nghiệp vụ hiện tại:**
  - **Một cửa hàng duy nhất (Single-store):** `store` cố định (`FreshMeat Hòa Lạc`, `id: 'st1'`), không có chọn chi nhánh, không có route `/select-store`, không có bộ chuyển vai trò (role switcher).
  - **Chỉ vận hành nội bộ, chưa có web bán hàng online cho khách tự đặt.** Kênh đơn hàng (`CHANNELS`) gồm: `pos` (Tại quầy), `phone` (Điện thoại), `social` (Zalo / Facebook).
  - **3 vai trò cố định (`ROLES`):**
    - `manager` (**Manager**): Toàn quyền cửa hàng, kể cả cấu hình cửa hàng và quản lý nhân viên (`/app`).
    - `staff` (**Staff**): Vận hành hằng ngày theo menu thu gọn và quyền hạn giới hạn (`/app`, `/pos`).
    - `shipper` (**Shipper**): Chỉ sử dụng app giao hàng di động (`/shipper`).
  - **Quy ước số liệu cố định:**
    - Ngày "hôm nay" mặc định trong demo: `TODAY = '2026-12-03'` (`Source_FE/src/mocks/data.js`, `Source_FE/src/lib/format.js`).
    - Trọng lượng tính bằng **gram** (số nguyên).
    - Tiền tệ tính bằng **VND** (số nguyên).
  - **Ngôn ngữ hiển thị & comment:** Toàn bộ text hiển thị trên UI và comment nghiệp vụ dùng **tiếng Việt**. Tên file, biến, hàm, module dùng **tiếng Anh**.

> **Lưu ý quan trọng về trạng thái build hiện tại:**
> Trong `Source_FE/src/app/modules.js` đã đăng ký sẵn **16 module**, nhưng thư mục `Source_FE/src/modules/` hiện mới có **3 module** được triển khai (`auth`, `accounts`, `catalog`). Do đó:
> - Chạy `npm.cmd run lint` (`oxlint`) hoàn thành với **0 error** (11 warning hiện có).
> - Chạy `npm.cmd run build` (`vite build`) hiện báo **13 lỗi `[UNLOADABLE_DEPENDENCY]`** cho 13 module chưa tạo thư mục (`stores`, `purchasing`, `inventory`, `pos`, `shifts`, `orders`, `traceability`, `delivery`, `payments`, `customers`, `promotions`, `reports`, `system`). Khi phát triển tiếp, cần tạo các module còn thiếu theo đúng quy chuẩn ở Mục 6 & Mục 8.

---

## 2. Tech Stack & Toolchain

Từ `Source_FE/package.json`:

| Thành phần | Thư viện / Phiên bản | Vai trò & Quy ước |
|---|---|---|
| Build tool | `vite` `^8.4.0`, `@vitejs/plugin-react` `^6.3.0` | Alias `@` trỏ tới `Source_FE/src` (`vite.config.js`, `jsconfig.json`) |
| UI Runtime | `react` `^19.3.1`, `react-dom` `^19.3.1` | **Thuần JavaScript (`.jsx`/`.js`), KHÔNG dùng TypeScript** |
| Styling | `tailwindcss` `^4.3.5`, `@tailwindcss/vite` `^4.3.5`, `clsx` `^2.1.1` | Tailwind v4 dùng `@theme` trong `src/index.css`; không tạo file CSS riêng cho module |
| Routing | `react-router-dom` `^7.18.7` | `createBrowserRouter` + `RouterProvider` trong `src/App.jsx` |
| Icons | `lucide-react` `^1.87.0` | Chỉ dùng named import |
| Charts | `recharts` `^3.11.3` | Dùng cho biểu đồ (VD: `ResponsiveContainer`, `LineChart` trong `ProductForm.jsx`) |
| QR Code | `qrcode.react` `^4.2.0` | `import { QRCodeSVG } from 'qrcode.react'` |
| Linter | `oxlint` `^1.94.0` | Cấu hình tại `.oxlintrc.json` (plugin `react`, `oxc`; `react/rules-of-hooks: error`, `react/only-export-components: warn`) |

**Lệnh chạy trong `Source_FE/`** *(trên Windows PowerShell nếu bị chặn execution policy với `npm`, dùng `npm.cmd`)*:
```bash
npm install
npm run dev      # Khởi chạy dev server (mặc định http://localhost:5173)
npm run lint     # Kiểm tra oxlint
npm run build    # Build production kiểm tra import/export
```

---

## 3. Hệ thống thiết kế giao diện (Design System)

### 3.1. Typography & Base Rules (`index.html`, `src/index.css`)

- **Font chữ (`index.html`):**
  - `--font-sans`: `"Be Vietnam Pro", ui-sans-serif, system-ui, sans-serif` (weights `400, 500, 600, 700`).
  - `--font-mono`: `"JetBrains Mono", ui-monospace, monospace` (weights `500, 700`).
- **Base styles (`src/index.css`):**
  - `html, body, #root { height: 100%; }`
  - `body`: `bg-canvas text-ink font-sans text-sm antialiased`
  - `:focus-visible`: `outline: 2px solid var(--color-primary); outline-offset: 2px;`
- **Custom Utilities (`src/index.css`):**
  - `@utility num`: áp dụng `font-family: var(--font-mono); font-variant-numeric: tabular-nums;`. **Bắt buộc** dùng class `num` cho mọi con số, mã SKU/lô/đơn hàng, SĐT, ngày giờ, tiền, trọng lượng, phần trăm; các cột số trong bảng luôn căn phải (`align: 'right'`).
  - `@utility scrollbar-thin`: `scrollbar-width: thin;` dùng cho vùng cuộn sidebar, bảng, tabs.

### 3.2. Bảng màu & Token (`@theme` trong `Source_FE/src/index.css`)

**Nguyên tắc cốt lõi:** Màu sắc mang ngữ nghĩa nghiệp vụ nghiêm ngặt. Không dùng `primary` để báo lỗi; mọi cảnh báo/trạng thái phải đi kèm nhãn chữ rõ ràng.

| Nhóm | Token CSS | Giá trị Hex | Mục đích sử dụng |
|---|---|---|---|
| **Thương hiệu / Hành động chính** | `--color-primary` | `#B42318` | Nút CTA chính, active nav item, active tab border, focus ring, Logo |
| | `--color-primary-hover` | `#912018` | Hover của nút `primary` |
| | `--color-primary-soft` | `#FEF3F2` | Nền nhẹ cho item đang chọn, badge vai trò Manager |
| **Tốt / Tươi / Hoàn tất** | `--color-fresh` | `#0E9F6E` | Trạng thái tốt, đang bán, hoàn tất, nút `fresh`, switch bật, toast thành công |
| | `--color-fresh-soft` | `#ECFDF3` | Nền badge/alert trạng thái tốt, dòng thêm mới trong diff |
| **Cảnh báo / Chờ xử lý** | `--color-warning` | `#DC6803` | Chờ xác nhận, gần hết hạn, lệch cân vượt ngưỡng, ô giá đang sửa draft |
| | `--color-warning-soft` | `#FFFAEB` | Nền badge/alert cảnh báo, thanh lưu nháp thay đổi |
| **Lỗi / Nguy hiểm / Hủy** | `--color-danger` | `#D92D20` | Hết hạn, bị khóa, thu hồi, giao thất bại, hành động phá hủy/cho nghỉ |
| | `--color-danger-soft` | `#FEE4E2` | Nền badge/alert lỗi, dòng bị xóa trong diff |
| **Thông tin / Lên lịch** | `--color-info` | `#1570EF` | Liên kết điều hướng, trạng thái mới/đang giao, giá đã lên lịch, bảo quản mát |
| | `--color-info-soft` | `#EFF8FF` | Nền badge/alert thông tin |
| **Đông lạnh / Shipper** | `--color-cold` | `#0BA5EC` | Hàng đông lạnh (`frozen`), badge vai trò Shipper |
| | `--color-cold-soft` | `#F0F9FF` | Nền badge đông lạnh / shipper |
| **Chữ & Nền trung tính** | `--color-ink` | `#1C1917` | Chữ chính, nền toast |
| | `--color-ink-muted` | `#57534E` | Chữ phụ, label form, header bảng |
| | `--color-ink-subtle` | `#A8A29E` | Placeholder, metadata phụ, đơn vị, icon trống |
| | `--color-line` | `#E7E5E4` | Đường viền card, input, table, divider |
| | `--color-surface` | `#FFFFFF` | Nền card, modal, drawer, topbar, input |
| | `--color-surface-muted` | `#FAFAF9` | Header bảng, nền phụ, ô search topbar |
| | `--color-canvas` | `#F5F5F4` | Nền tổng thể toàn trang |
| | `--color-sidebar` | `#1C1917` | Nền tối Sidebar back-office, Header POS, cột trái Auth |
| | `--color-sidebar-ink` | `#E7E5E4` | Chữ trên nền tối sidebar |

**Border Radius & Shadow tokens:**
- Radius: `--radius-sm: 6px`, `--radius-md: 8px`, `--radius-lg: 12px`, `--radius-xl: 16px`
- Shadows: `--shadow-pop: 0 4px 12px rgba(28, 25, 23, 0.08)`, `--shadow-modal: 0 16px 40px rgba(28, 25, 23, 0.18)`

### 3.3. Thư viện UI dùng chung (`Source_FE/src/components/ui/`)

Tất cả module **chỉ được import qua barrel `@/components/ui`** (không import trực tiếp vào file con như `@/components/ui/primitives`).

1. **`primitives.jsx` — Thành phần cơ bản:**
   - `Button`: `variant` (`primary | secondary | ghost | danger | danger-solid | fresh | dark`), `size` (`xs | sm | md | lg | pos | xl`), `icon`, `iconRight`, `loading`, `block`. Lưu ý `size="pos"` có chiều cao `h-14` (56px) chuẩn cảm ứng POS.
   - `IconButton`: `icon`, `label` (bắt buộc cho accessibility `aria-label` & `title`), `size` (`sm` 32px | `md` 40px).
   - `Card` (`padded = true`, `bg-surface border border-line rounded-lg`) & `CardHeader` (`title`, `subtitle`, `actions`).
   - `Badge` (`tone`: `neutral | primary | fresh | warning | danger | info | cold`, `dot = true`, `icon`) & `StatusBadge` (`map`, `value` — tự tra `{ label, tone }`).
   - `Field` (`label`, `hint`, `error`, `required`), `Input` (`icon`, `suffix`, `size`: `sm | md | lg`), `Select` (`options`: mảng string hoặc `{ value, label, disabled }`, `placeholder`, `size`), `Textarea`, `Checkbox`, `Switch` (`checked`, `onChange`, `label`, `disabled`), `Avatar` (tự lấy 2 chữ cái cuối & màu cố định theo độ dài tên), `Divider`, `Kbd`.

2. **`data.jsx` — Hiển thị dữ liệu & điều hướng nội trang:**
   - `Table`: `columns` (`{ key, header, render?, align?: 'right'|'center', className?, width? }`), `rows`, `rowKey = 'id'`, `onRowClick`, `selectable`, `selected`, `onSelectedChange`, `empty`, `dense`, `rowClassName`.
   - `Pagination`: `page`, `total`, `count`, `onChange`.
   - `FilterBar`: `search`, `onSearch`, `placeholder`, `children` (bộ lọc `<Select size="sm">`), `actions` (căn phải — thường dùng cho bulk actions khi có dòng được chọn).
   - `EmptyState`: `icon`, `title`, `description`, `action`.
   - `StatCard`: thẻ KPI (`label`, `value`, `delta`, `hint`, `icon`, `tone`, `invert` — nếu `invert=true` thì giảm % là màu xanh tốt, VD: hao hụt/tỉ lệ lỗi).
   - `KeyValue`: lưới `<dl>` hiển thị cặp `[nhãn, giá trị]` (`cols = 1 | 2 | 3`).
   - `Timeline`: danh sách sự kiện dọc (`items: [{ title, time, description?, tone? }]`).
   - `Tabs`: hỗ trợ controlled (`value`, `onChange`) hoặc uncontrolled, `variant = 'line' | 'pill'`, hỗ trợ `count` trên từng tab.
   - `Steps`: stepper ngang (`steps: [label]`, `current: index`).
   - `Progress`: thanh tiến độ (`value`, `max`, `tone`).

3. **`overlay.jsx` — Lớp phủ & thông báo:**
   - `Modal`: `open`, `onClose`, `title`, `subtitle`, `children`, `footer`, `size` (`sm | md | lg | xl`), tự bắt phím `Escape`.
   - `Drawer`: ngăn kéo trượt phải (`width = 'max-w-xl'`, hỗ trợ `Escape`).
   - `ReasonModal`: **bắt buộc dùng cho mọi thao tác nhạy cảm** (hủy, hoàn tiền, điều chỉnh kho, khóa lô, sửa HSD, sửa giá, cho nghỉ nhân viên, duyệt chênh lệch). Yêu cầu chọn `reasons` (tự thêm lựa chọn `'Khác'`) và bắt buộc nhập `note` nếu chọn `'Khác'`. Callback `onConfirm({ reason, note })`.
   - `ConfirmDialog`: xác nhận nhanh (`danger` để tô đỏ nút xác nhận).
   - `Alert`: banner trong trang (`tone`: `info | warning | danger | fresh`, `title`, `action`, `children`).
   - `ToastProvider` & `useToast()`: `const toast = useToast(); toast('Thông báo')` hoặc `toast('Lỗi', 'danger')` (tự tắt sau 3.2s, góc dưới phải).

4. **`domain.jsx` — Thành phần gắn nghiệp vụ thịt tươi:**
   - `PageHeader`: đầu trang back-office gồm `breadcrumbs`, `title`, `badge`, `subtitle`, `actions`.
   - `Money`, `Weight`: bọc formatter chuẩn với class `num whitespace-nowrap`.
   - `WeightDiff`: hiển thị `"500 g → 520 g (+4,0%)"`, tô màu `warning` khi vượt `threshold` (mặc định `5%`).
   - `LotChip`: chip mã lô + HSD (`dd/MM`), tự đổi màu đỏ + icon khóa khi `expired|locked|recalled|daysLeft < 0`, đổi màu cam khi `near_expiry|daysLeft <= 1`.
   - `LotStatusBadge`, `ExpiryTag`, `StorageTag` (`chilled` = Mát 0–4°C, `frozen` = Đông lạnh, `ambient` = Thường).
   - `Phase2Badge`: nhãn `GĐ2` cho tính năng giai đoạn 2.
   - `Can`: kiểm soát hiển thị theo quyền (`perm`, `mode = 'hide' | 'mask'`, `fallback`). Khi `mode="mask"`, người không có quyền sẽ thấy `<Lock /> ••••` (dùng cho giá vốn, biên lợi nhuận).
   - `ProductThumb`: khung emoji placeholder (`sm | md | lg | xl`, mặc định `🥩`).
   - `unitLabel(unit)`: trả về `'/kg' | '/khay' | '/gói' | '/phần'`.

5. **Component dùng chung cấp app ngoài `ui/` (`Source_FE/src/components/`):**
   - `Logo.jsx`: icon SVG khối đỏ `#B42318` bo góc + chữ `FreshMeat` / `Thịt tươi mỗi ngày`, props `dark`, `compact`.
   - `Forbidden.jsx`: màn hình chặn truy cập khi thiếu quyền (`standalone` cho bề mặt ngoài `/app`).
   - `Placeholder.jsx`: khung màn hình tạm (`Đang dựng giao diện`) trong quá trình phát triển.

---

## 4. Kiến trúc 5 Bề mặt (Surfaces) & Layouts

`Source_FE/src/App.jsx` tự động gom route từ `MODULES` (`src/app/modules.js`) bằng hàm `collect(surface)` và gắn vào 5 bề mặt với layout và lớp bảo vệ tương ứng:

```
/                      -> HomeRedirect (về /login nếu chưa đăng nhập, hoặc home của role)
├── AuthLayout         -> collect('auth')     : /login, /forgot-password (public)
├── /app/*             -> RequireAuth + AppLayout + collect('app') + NotFound
├── /pos/*             -> RequireAuth + PosLayout + collect('pos')
├── /shipper/*         -> RequireAuth + ShipperLayout + collect('shipper')
├── PublicLayout       -> collect('public')   : /t/:code (public, không cần đăng nhập)
└── *                  -> NotFound standalone
```

Chi tiết từng layout trong `Source_FE/src/layouts/`:

1. **`AuthLayout.jsx` (`auth`):**
   - Desktop chia 2 cột `lg:grid-cols-2`. Cột trái nền tối `bg-sidebar` chứa `<Logo dark />`, slogan *"Từ lô nhập đến tay khách — mọi gram đều rõ ràng."*, 3 giá trị cốt lõi (Cân thực tế, QR lô, Giao hàng COD). Cột phải nền trắng `bg-surface` căn giữa form `max-w-sm`.
2. **`AppLayout.jsx` (`app` — Back-office):**
   - Chỉ cho phép `manager` và `staff`; `shipper` bị `<Navigate to="/shipper" replace />`.
   - **Sidebar (`bg-sidebar`):** Desktop rộng `248px` (thu gọn `72px`), Mobile dạng drawer `260px`. Gồm `<Logo />`, `RoleStrip` (hiển thị tên cửa hàng + tên vai trò), menu nhóm theo `visibleNav(role)`, nút `Thu gọn`.
   - **Topbar (`h-14 bg-surface border-b`):** Nút hamburger mobile, ô tìm kiếm nhanh điều hướng thông minh theo tiền tố (`L-`/`SC-`/`PK-` → `/app/trace?q=`, `DH-`/`HD-` → `/app/orders/:id`, còn lại → `/app/customers?q=`), nút chuông thông báo `BUSINESS_NOTIFS` (tự lọc theo `canAccess(role, n.to)`), menu người dùng (`Avatar`, tên, vai trò, email, nút `Đăng xuất`).
   - **Vùng nội dung (`<main>`):** Khung `max-w-[1440px] mx-auto p-4 lg:p-6`. Kiểm tra `canAccess(role, pathname)` → render `<Outlet />` hoặc `<Forbidden />`, bọc trong `<Fragment key={role}>` để reset state khi đổi tài khoản/vai trò.
3. **`PosLayout.jsx` (`pos` — Quầy bán hàng):**
   - Chặn bởi `canUseSurface(role, 'pos')` (`manager`, `staff`).
   - Header tối `h-14 bg-sidebar`: nút quay về `/app`, `<Logo dark compact />`, tên cửa hàng + thông tin ca (`counter`, `number`, `staff`), 5 tab điều hướng (`/pos`, `/pos/held` kèm badge đếm hóa đơn treo, `/pos/returns`, `/pos/shift/current`, `/pos/shift/close`), badge trạng thái ca (`Ca đang mở` / `Chưa mở ca`), đồng hồ `HH:mm`, tên user, nút đăng xuất.
   - Quy ước UI màn POS: nút chạm tối thiểu 56px (`Button size="pos"`), tổng tiền chữ lớn `num text-4xl font-bold`.
4. **`ShipperLayout.jsx` (`shipper` — App giao hàng di động):**
   - Chặn bởi `canUseSurface(role, 'shipper')` (chỉ `shipper`).
   - Khung 1 cột mobile `max-w-[420px]` căn giữa trên nền `bg-stone-200` khi mở ở desktop. Bottom tab bar cố định dưới đáy (`h-16 grid-cols-4`): `/shipper` (Đơn), `/shipper/map` (Bản đồ), `/shipper/cod` (COD), `/shipper/account` (Tài khoản).
5. **`PublicLayout.jsx` (`public` — Trang truy xuất QR công khai):**
   - Không cần đăng nhập. Khung 1 cột mobile-first `max-w-[480px]` nền `bg-surface-muted`.
   - **Quy tắc bảo mật dữ liệu:** Tuyệt đối không hiển thị giá vốn, ghi chú nội bộ hay thông tin khách hàng trên trang QR công khai.

---

## 5. Kiến trúc State, Phiên đăng nhập & Phân quyền (RBAC)

### 5.1. Global Context Providers (`src/App.jsx`)

Thứ tự bọc ngoài cùng:
`<SessionProvider>` → `<PosProvider>` → `<ToastProvider>` → `<RouterProvider router={router} />`

- **`SessionProvider` (`src/lib/session.jsx`):**
  - Lưu `{ accountId }` vào `localStorage` (nếu `remember: true`) hoặc `sessionStorage` dưới key `'fm.session'`.
  - Khi đọc lại phiên, đối chiếu `staff` trong `@/mocks/data`: tài khoản phải tồn tại, `status === 'active'` và `ROLES[s.role]` hợp lệ.
  - Export hook `useSession()` trả về: `{ isAuthed, account, role, roleLabel, roleInfo, home, store, storeId, user, can(perm), login(acc, { remember }), logout() }`.
  - Export guards: `<RequireAuth>` (redirect về `/login` kèm `state.from`) và `<HomeRedirect>`.
- **`PosProvider` (`src/lib/pos.jsx`):**
  - Quản lý trạng thái dùng chung giữa module `pos` và `shifts`: `shift` (mặc định `DEMO_SHIFT` `CA-128`), `stats` (tự cộng dồn `base` + `sales` + `events`), `openShift`, `updateShift`, `closeShift`, `lastClosed`, `bill`, `setBill`, `clearBill`, `heldBills`, `setHeldBills`, `resumeHeld`, `cashMoves`, `addCashMove`, `sales`, `nextInvoiceId`, `recordSale`, `events`, `logEvent`, `shiftPatches`, `patchShift`.

### 5.2. Cơ chế phân quyền 2 tầng

1. **Tầng 1 — Quyền truy cập bề mặt & route (`src/app/navigation.js`):**
   - `SURFACE_ROLES`: `{ app: ['manager', 'staff'], pos: ['manager', 'staff'], shipper: ['shipper'] }`.
   - `NAV_BY_ROLE`: Định nghĩa toàn bộ menu sidebar cho `manager` (11 nhóm, 34 mục), `staff` (8 nhóm, 15 mục), `shipper` (1 nhóm, 2 mục).
   - `canAccess(role, pathname)`:
     - Đường dẫn thuộc `ALL_APP_ROUTES` (tất cả `to` và `also` của object `I`) chỉ vào được nếu vai trò hiện tại có mục đó trong `NAV_BY_ROLE[role]`.
     - Các trang chi tiết có prefix URL khác với mục menu cha **bắt buộc** khai báo trong thuộc tính `also` (VD: `I.inventory` có `also: ['/app/lots']`; `I.purchaseOrders` có `also: ['/app/receiving']`).
     - Đường dẫn không nằm trong `ALL_APP_ROUTES` thì `canAccess` trả `true` để router xử lý tiếp (rơi vào `<NotFound />` nếu không có route).
2. **Tầng 2 — Quyền thao tác & Che dữ liệu (`src/lib/permissions.js` + `<Can>`):**
   - `PERMISSIONS` gồm 14 khóa:
     - Tài chính/Giá: `cost.view`, `finance.view`, `price.edit`, `discount.override`
     - Bán hàng/Hoàn hủy: `invoice.cancel`, `refund.create`, `customer.view`
     - Kho/Lô: `stock.adjust`, `trace.edit`, `lot.lock`
     - Ca/Hệ thống: `shift.approve`, `shift.adjustClosed`, `staff.manage`, `store.config`
   - `ROLE_PERMS`:
     - `manager`: toàn bộ 14 quyền (`Object.keys(PERMISSIONS)`).
     - `staff`: chỉ có `['customer.view']`.
     - `shipper`: `[]`.
   - **Cách áp dụng trong UI:**
     - Dữ liệu nhạy cảm (giá vốn, biên lợi nhuận): bọc `<Can perm="cost.view" mode="mask">...</Can>`.
     - Nút thao tác bị khóa: dùng `disabled={!can('...')}` và truyền `title` giải thích (VD: `'Chỉ Manager được thao tác'`), kèm `<Alert tone="warning">` hoặc `info` thông báo chế độ chỉ xem nếu cần.
     - Tài khoản `manager` được bảo vệ đặc biệt trong `accounts`: không thể tự hạ vai trò hoặc cho nghỉ (`s.role === 'manager'`).

---

## 6. Cấu trúc thư mục & Chiều phụ thuộc kiến trúc

### 6.1. Bản đồ mã nguồn hiện tại (`Source_FE/src/`)

```text
Source_FE/
├── .oxlintrc.json                  # Cấu hình oxlint
├── CONVENTIONS.md                  # Quy ước giao diện & component
├── README.md                       # Tổng quan & tài khoản demo
├── index.html                      # Nạp Google Fonts (Be Vietnam Pro, JetBrains Mono)
├── jsconfig.json                   # Alias @/* -> src/*
├── package.json
├── vite.config.js                  # React + Tailwind v4 plugin + alias @
├── .agents/skills/freshmeat-web-structure/
│   ├── SKILL.md                    # Quy chuẩn chia module & import
│   └── references/templates.md     # Code mẫu tham chiếu
└── src/
    ├── main.jsx                    # Mount React Root + import index.css
    ├── App.jsx                     # RouterProvider + Global Providers + collect()
    ├── index.css                   # Tailwind v4 + @theme tokens + @utility num/scrollbar-thin
    ├── app/
    │   ├── modules.js              # Registry 16 modules
    │   ├── navigation.js           # Menu theo vai trò + canAccess() / canUseSurface()
    │   └── NotFound.jsx            # Trang 404 (hỗ trợ standalone)
    ├── layouts/
    │   ├── AppLayout.jsx           # Back-office (/app/*)
    │   ├── AuthLayout.jsx          # Xác thực (/login, /forgot-password)
    │   ├── PosLayout.jsx           # POS tại quầy (/pos/*)
    │   ├── PublicLayout.jsx        # Truy xuất QR công khai (/t/:code)
    │   └── ShipperLayout.jsx       # App Shipper mobile (/shipper/*)
    ├── components/
    │   ├── Forbidden.jsx           # Màn chặn quyền
    │   ├── Logo.jsx                # Brand logo
    │   ├── Placeholder.jsx         # Khung tạm
    │   └── ui/                     # Design system dùng chung
    │       ├── index.js            # Barrel export *
    │       ├── primitives.jsx
    │       ├── data.jsx
    │       ├── overlay.jsx
    │       └── domain.jsx
    ├── lib/
    │   ├── format.js               # money, number, weight, diffPct, pct, date, time, dateTime, daysLeft
    │   ├── permissions.js          # ROLES, PERMISSIONS, ROLE_PERMS, can()
    │   ├── pos.jsx                 # PosProvider & usePos()
    │   └── session.jsx             # SessionProvider, useSession(), RequireAuth, HomeRedirect
    ├── mocks/
    │   └── data.js                 # Dữ liệu mẫu gốc dùng chung toàn app
    └── modules/                    # Feature modules (mỗi tính năng 1 thư mục)
        ├── auth/                   # [ĐÃ CÓ] Login, ForgotPassword
        ├── accounts/               # [ĐÃ CÓ] StaffList, StaffDetail, AuditLog
        └── catalog/                # [ĐÃ CÓ] ProductList, ProductForm, Categories, PriceLists
```

### 6.2. Chiều phụ thuộc một chiều (Dependency Rules)

Code bắt buộc tuân thủ đồ thị phụ thuộc có hướng (không tạo vòng lặp):

```text
App.jsx         ──▶ app/*, layouts/*, lib/*, components/ui
layouts/*       ──▶ app/navigation, lib/*, components/*
modules/<id>/*  ──▶ components/ui, components/*, lib/*, mocks/data, app/navigation (hiếm)
lib/*, components/ui/*, mocks/data.js ──▶ KHÔNG BAO GIỜ import từ modules/*
```

**Quy tắc import trong từng module:**
- Trong cùng module: dùng đường dẫn tương đối (`./pages/...`, `../components/...`, `../mocks`, `../store`).
- Ngoài module: dùng alias `@/` (`@/components/ui`, `@/lib/format`, `@/mocks/data`). **Cấm tuyệt đối** import chéo bằng `../../<module-khác>/...`.
- Thứ tự import chuẩn: `react` → thư viện ngoài (`react-router-dom`, `lucide-react`, `recharts`, `clsx`, `qrcode.react`) → `@/components/ui` → `@/lib/*` → `@/mocks/data` → `@/app/*` → file nội bộ module.
- Import chéo module bằng `@/modules/<source-module>/...` chỉ được phép khi trỏ tới module nguồn sở hữu dữ liệu/store dùng chung (không import page của module khác). Các mẫu cross-module được quy ước sẵn trong `SKILL.md`: `@/modules/orders/store`, `@/modules/orders/mocks` (dùng chung cho `delivery`, `payments`), `@/modules/delivery/mocks`, và `@/modules/pos/components/NoShiftPanel` (dùng chung giữa `pos` và `shifts`).

### 6.3. Cấu trúc nội bộ 1 Module (`src/modules/<id>/`)

- `routes.jsx` *(bắt buộc)*: 1–2 dòng comment đầu file + `export default { app: [...], pos: [...], shipper: [...], auth: [...], public: [...] }` (chỉ khai báo các key bề mặt module sử dụng; `path` tương đối, `''` là index). Không khai báo route trực tiếp trong `App.jsx`.
- `pages/*.jsx`: 1 màn hình = 1 file `PascalCase.jsx` (`export default function Xxx()`). Các component con chỉ trang đó dùng (tab, modal phụ) viết **ngay trong file đó, bên dưới** default export (như `OverviewTab`/`ProfileTab` trong `StaffDetail.jsx`, hoặc các Tab trong `ProductForm.jsx`); chỉ tách sang `components/` khi có ≥ 2 trang dùng chung.
- `components/*.jsx`: chọn 1 trong 2 kiểu:
  1. Một component/file `export default` (VD: `CreateOrderModal.jsx`).
  2. File gom nhiều thành phần nhỏ của module (`shared.jsx` hoặc `XxxBits.jsx`) với named export (VD: `accounts/components/shared.jsx`).
- `mocks.js`: dòng đầu comment mô tả, `import` từ `@/mocks/data` rồi dẫn xuất thêm trường/map thay vì copy lặp dữ liệu gốc. Map trạng thái đặt tên `UPPER_SNAKE` dạng `{ key: { label, tone } }` để dùng trực tiếp với `<StatusBadge />`.
- `store.js` *(tùy chọn)*: chỉ tạo khi ≥ 2 trang hoặc module cần dùng chung state trong phiên demo. Chuẩn khuyến nghị theo `templates.md` là mẫu `createStore` + `useSyncExternalStore` (không cần Provider). *(Lưu ý nợ kỹ thuật hiện có: `accounts/components/shared.jsx` đang cài đặt `useStaffStore` và `useAuditStore` bằng biến module + `useState`/`useEffect` listener set ngay trong `shared.jsx`, phát sinh warning `react/only-export-components` khi lint; với module mới nên đặt store vào `store.js` theo `useSyncExternalStore`).*

---

## 7. Mô hình dữ liệu gốc & Helper dùng chung

### 7.1. Thực thể trong `Source_FE/src/mocks/data.js`

- `store` / `stores`: `{ id, code, name, address, phone, hours, status }`
- `categories` (6 mục gốc): `heo`, `bo`, `ga`, `noitang`, `soche`, `khac` (`{ id, name, icon }`)
- `products` (16 SKU mẫu): `{ id, sku, name, category, unit, price, cost, storage, minWeight?, step?, refWeight?, packWeight?, status, origin, prep, image }`
  - `unit`: `'kg'` (bán theo cân) | `'tray'` (khay) | `'pack'` (gói) | `'portion'` (phần).
  - `storage`: `'chilled'` | `'frozen'` | `'ambient'`.
  - `status`: `'selling'` | `'out'` | `'paused'`.
- `suppliers`: `{ id, code, name, contact, phone, debt, rating, products }`
- `lots`: `{ id, productId, supplierId, supplierLot, receivedAt, producedAt, expiry, qty, reserved, location, storage, status, parent, unitCount?, lockReason? }`
  - `id`: lô nhập dạng `L-MMDD-XX`, lô con sau sơ chế dạng `SC-MMDD-XX` có `parent: ['L-...']`.
  - `unitCount: true` với mặt hàng đếm theo khay/gói/phần thay vì gram.
  - `status`: `'active' | 'near_expiry' | 'expired' | 'locked' | 'recalled' | 'quarantine'` (map màu qua `LOT_STATUS`).
- `staff`: `{ id, name, role, phone, email, stores, status, lastLogin }` (`status`: `'active' | 'inactive'`).
  - Tài khoản demo đăng nhập nhanh (`auth/mocks.js`, mật khẩu mock bất kỳ ≥ 6 ký tự trừ `'sai'`, mặc định `'123456'`):
    - `phuc@freshmeat.vn` (`manager` — `/app`)
    - `lan@freshmeat.vn` (`staff` — `/app`)
    - `tuan@freshmeat.vn` (`shipper` — `/shipper`)
    - `cuc@freshmeat.vn` (`inactive` — test cảnh báo khóa tài khoản)
- `customers`: `{ id, name, phone, group, address, orders, spent, note }` (`group`: `'regular' | 'wholesale' | 'new'`).
- `orders`: `{ id, channel, customerId, createdAt, slot, fulfillment, status, payment, delivery, shipperId, fee, address, lines, failReason?, cancelReason? }`
  - `lines`: `{ productId, orderedWeight?, actualWeight?, qty?, lotId?, prep? }` (`actualWeight: null` = chưa cân, tính tiền theo `orderedWeight` tạm tính).
  - Map trạng thái gốc: `ORDER_STATUS`, `PAYMENT_STATUS`, `DELIVERY_STATUS`, `LOT_STATUS`, `CHANNELS`.

### 7.2. Helper nghiệp vụ & định dạng

- Trong `@/mocks/data`: `byId`, `productOf`, `lotOf`, `supplierOf`, `customerOf`, `staffOf`, `lineAmount(line)`, `orderTotal(order)`, `isOrderFinal(order)`.
- Trong `@/lib/format`: `money(v)` → `"1.250.000 ₫"`, `number(v, digits)`, `weight(grams)` → `"520 g"` hoặc `"1,25 kg"`, `diffPct(ordered, actual)`, `pct(v, digits)`, `date(d)`, `time(d)`, `dateTime(d)`, `daysLeft(expiry)`.

---

## 8. Mẫu giao diện chuẩn & Tình trạng các Module

### 8.1. Các Pattern trang đã chuẩn hóa (rút ra từ `accounts`, `catalog` và `templates.md`)

1. **Trang Danh sách (List Page — VD: `StaffList.jsx`, `ProductList.jsx`):**
   - `<PageHeader title subtitle breadcrumbs actions />` (action xuất/nhập dùng `variant="secondary"`, nút tạo mới dùng `variant="primary"`).
   - *(Tùy chọn)* Hàng KPI 4 cột: `<div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">` với `<StatCard />`.
   - Khối dữ liệu chính bọc trong `<Card padded={false}>`:
     - `<Tabs />` lọc nhanh theo trạng thái hoặc danh mục (kèm `count`).
     - `<FilterBar search={...} onSearch={...}>` chứa `<Select size="sm">` và bulk actions khi `selected.length > 0`.
     - `<Table />` hỗ trợ `onRowClick`, `selectable`, cột số `align: 'right'`, `empty={<EmptyState />}`.
     - `<Pagination />` ở đáy Card khi danh sách có nhiều trang (`PAGE_SIZE = 10`).
2. **Trang Chi tiết / Form 2 cột (Detail/Form Page — VD: `StaffDetail.jsx`, `ProductForm.jsx`):**
   - `<PageHeader />` kèm `badge` (`<StatusBadge />`), indicator chưa lưu (`<Badge tone="warning">Chưa lưu</Badge>`) và các nút hành động.
   - `<Alert />` trên đầu trang nếu ở chế độ chỉ đọc / tài khoản được bảo vệ / cảnh báo trạng thái.
   - Grid 2 cột không đối xứng `<div className="grid lg:grid-cols-3 gap-6 items-start">`:
     - Cột trái (`lg:col-span-2`): `<Card>` + `<Tabs />` chia nhóm thông tin (VD: Hồ sơ / Vai trò / Hoạt động; hoặc Thông tin chung / Đơn vị & quy cách / Tùy chọn sơ chế / Giá bán / Lịch sử giá).
     - Cột phải (`space-y-6`): Card tóm tắt (`<Avatar />` hoặc `<ProductThumb />`, nút chuyển trạng thái nhanh dạng `pill`, `<KeyValue cols={2} />`) + Card phụ liên quan (VD: `Lô đang tồn` sắp xếp FEFO).
3. **Trang Master–Detail / Cây danh mục (`Categories.jsx`, `PriceLists.jsx`):**
   - Grid `lg:grid-cols-3`: cột trái danh sách/cây để chọn (highlight bằng `bg-primary-soft/50` và `border-l-2 border-primary`), cột phải (`lg:col-span-2`) hoặc bảng phụ để chỉnh sửa inline + thanh footer nổi (`bg-warning-soft/50`) khi có thay đổi chưa lưu (`changed.length > 0`).
4. **Trang Nhật ký + Drawer kiểm tra chi tiết (`AuditLog.jsx`):**
   - Click dòng trong `<Table />` mở `<Drawer width="max-w-3xl">` hiển thị `<KeyValue cols={3} />`, lý do thao tác và so sánh JSON Trước/Sau song song tô màu `danger-soft` / `fresh-soft`.

### 8.2. Danh sách & Tình trạng 16 Module

**A. 3 Module đã triển khai UI (`Source_FE/src/modules/`):**
1. **`auth`:** `/login` (`Login.jsx` — form + đăng nhập nhanh 3 role demo + xử lý lỗi `invalid`/`inactive`), `/forgot-password` (`ForgotPassword.jsx`).
2. **`accounts`:** `/app/staff` (`StaffList.jsx` + `InviteModal`), `/app/staff/:id` (`StaffDetail.jsx` — 3 tab + `ConfirmDialog` reset pass + `ReasonModal` cho nghỉ), `/app/audit-log` (`AuditLog.jsx` — Drawer `JsonDiff`).
3. **`catalog`:** `/app/products` (`ProductList.jsx` — KPI + tabs danh mục + bulk action), `/app/products/new` & `/app/products/:id` (`ProductForm.jsx` — 5 tab + Recharts `LineChart` + FEFO lots), `/app/categories` (`Categories.jsx` — cây 2 cấp + `CategoryModal`), `/app/price-lists` (`PriceLists.jsx` — bảng giá kênh × nhóm + lên lịch giá + `BulkAdjustModal` + `CreateListModal`).

**B. 13 Module đã khai báo trong `modules.js` & `navigation.js` nhưng CHƯA có code (cần dựng tiếp):**

| Module (`id`) | Bề mặt | Routes cần khai báo (theo `navigation.js` & layouts) | Vai trò truy cập |
|---|---|---|---|
| `orders` | `app` | `orders`, `orders/:id`, `weight-confirmations` | `manager`, `staff` |
| `pos` | `pos` | `''` (index), `held`, `returns` | `manager`, `staff` |
| `shifts` | `app`, `pos` | `app`: `shifts` (`manager`); `pos`: `shift/current`, `shift/close` (`manager`, `staff`) | `manager`, `staff` |
| `inventory` | `app` | `inventory`, `lots/:id`, `processing`, `waste`, `stocktake` | `manager`, `staff` |
| `purchasing` | `app` | `suppliers` (`manager`), `purchase-orders`, `receiving/...` (`manager`, `staff`) | `manager`, `staff` |
| `traceability` | `app`, `public` | `app`: `trace`, `labels`, `recalls` (chỉ `manager`); `public`: `t/:code` | `manager`, `staff`, `public` |
| `delivery` | `app`, `shipper` | `app`: `dispatch`, `cod` (`manager`); `shipper`: `''`, `map`, `cod`, `account` | `manager`, `shipper` |
| `payments` | `app` | `payments`, `refunds`, `reconciliation` | `manager` |
| `customers` | `app` | `customers`, `customers/:id` (nếu có), `feedback` | `manager`, `staff` |
| `promotions` | `app` | `promotions` | `manager` |
| `reports` | `app` | `reports/sales`, `reports/inventory`, `reports/finance`, `reports/delivery`, `reports/traceability` | `manager` |
| `stores` | `app` | `store` | `manager` |
| `system` | `app` | `notifications` | `manager`, `staff`, `shipper` *(redirect về `/shipper` nếu mở `/app`)* |

> **Lưu ý về route Dashboard (`/app` — `path: ''` trên bề mặt `app`):** Trong `src/app/modules.js` không có khóa `dashboard` riêng; màn hình Dashboard (`I.dashboard` trỏ tới `/app` cho `manager` và `staff`) cần được khai báo `path: ''` trong một module phù hợp (ví dụ `reports` hoặc `system`), hoặc tạo module `dashboard` và đăng ký bổ sung vào `MODULES`.

---

## 9. Quy trình chuẩn cho AI Agent khi code thêm tính năng / module

1. **Tạo module mới (hoặc thêm trang vào module có sẵn):**
   - Tạo `Source_FE/src/modules/<id>/routes.jsx`, `pages/*.jsx`, `mocks.js` (dẫn xuất từ `@/mocks/data`), và `components/` hoặc `store.js` (`useSyncExternalStore`) nếu cần.
   - Đảm bảo `<id>` khớp tên đã đăng ký trong `Source_FE/src/app/modules.js`.
2. **Kiểm tra điều hướng & quyền (`navigation.js` & `permissions.js`):**
   - Nếu thêm route mới trong `/app`, kiểm tra `I` và `NAV_BY_ROLE` trong `Source_FE/src/app/navigation.js` (nếu là route chi tiết khác prefix URL với mục menu cha, thêm vào `also: [...]`).
   - Áp dụng `can('...')` cho các thao tác nhạy cảm và `<Can perm="cost.view" mode="mask">` cho giá vốn/lợi nhuận.
3. **Tuân thủ chặt Design System:**
   - Import UI từ `@/components/ui` và format từ `@/lib/format`.
   - Dùng `<PageHeader />`, `<Card />`, `<FilterBar />`, `<Table />`, `<EmptyState />`, `<ReasonModal />`, `useToast()`.
   - Gắn class `num` cho mọi số liệu, mã, tiền, trọng lượng; dùng `<Money />`, `<Weight />`, `<WeightDiff />`, `<LotChip />`.
   - Không tạo CSS riêng; chỉ dùng Tailwind v4 + token trong `src/index.css`.
4. **Kiểm chứng sau khi sửa:**
   - Chạy `npm.cmd run lint` (không để phát sinh lỗi mới).
   - Chạy `npm.cmd run build` (sau khi đủ 16 module hoặc tạm cấu hình `modules.js` tương ứng, phải đạt `✓ built`).
   - Kiểm tra trực quan qua `npm.cmd run dev` trên 3 tài khoản demo (`phuc@freshmeat.vn`, `lan@freshmeat.vn`, `tuan@freshmeat.vn`) để xác nhận đúng menu, đúng quyền khóa/che và responsive theo bề mặt.
