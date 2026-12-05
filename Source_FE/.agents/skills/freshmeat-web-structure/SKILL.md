---
name: freshmeat-web-structure
description: Quy ước tổ chức code của web FreshMeat (thư mục web/, Vite + React 19 JSX, Tailwind v4, react-router-dom v7) — chia module, đặt file, đăng ký route và menu, mock, store, quy tắc import. Dùng khi thêm, sửa, đổi tên hoặc xóa trang, module, component, mock, store, route hay mục menu trong web/src. Không nói về nghiệp vụ.
---

# Cấu trúc code web FreshMeat

Phạm vi: **cách chia module và đặt file** trong `web/`. Không nói về nghiệp vụ.
Quy tắc giao diện (PageHeader, Money, màu, ReasonModal…) xem `web/CONVENTIONS.md`.
Mẫu code copy được: [references/templates.md](references/templates.md).

Mọi code chạy nằm trong `web/`; thư mục khác (nếu có) chỉ là tài liệu.

## 1. Bản đồ thư mục

```
web/
  package.json        # npm run dev | build | lint (oxlint)
  vite.config.js      # alias @ = src
  jsconfig.json       # alias @ cho editor
  src/
    main.jsx          # mount <App/>, import index.css — không sửa
    App.jsx           # router + provider toàn cục; gom route của mọi module theo bề mặt
    index.css         # Tailwind v4 + token màu/font trong @theme
    app/
      modules.js      # REGISTRY: import routes.jsx của từng module
      navigation.js   # menu theo vai trò + canAccess() / canUseSurface()
      NotFound.jsx
    layouts/          # 1 layout cho mỗi bề mặt: AppLayout, PosLayout, ShipperLayout, AuthLayout, PublicLayout
    components/
      ui/             # design system dùng chung (export qua index.js)
      Forbidden.jsx  Logo.jsx  Placeholder.jsx
    lib/              # dùng chung toàn app: format.js, permissions.js, session.jsx, pos.jsx
    mocks/data.js     # dữ liệu mẫu GỐC dùng chung (thực thể nhiều module cùng dùng)
    modules/<id>/     # mỗi tính năng một module (xem mục 2)
```

Chiều phụ thuộc (chỉ được import theo chiều mũi tên):

```
App.jsx → app/*, layouts/*, lib/*, components/ui
layouts → app/navigation, lib/*, components/*
modules → components/ui, components/*, lib/*, mocks/data, app/navigation (hiếm)
lib, components/ui, mocks/data → KHÔNG import modules/*
```

## 2. Một module

```
modules/<id>/
  routes.jsx        # BẮT BUỘC — khai báo route của module
  pages/            # mỗi màn hình 1 file PascalCase.jsx, export default
  components/       # component chỉ module này dùng
  mocks.js          # dữ liệu mẫu riêng, dẫn xuất từ @/mocks/data
  store.js          # (tùy chọn) state dùng chung giữa nhiều trang
  utils.js          # (tùy chọn) hàm thuần, không JSX
  useXxx.js         # (tùy chọn) hook riêng của module
```

Các module hiện có: `auth, accounts, stores, catalog, purchasing, inventory, pos, shifts, orders, traceability, delivery, payments, customers, promotions, reports, system`.
`id` viết thường, tiếng Anh, số nhiều nếu là danh sách (`orders`, `customers`).

### routes.jsx

```jsx
import Inventory from './pages/Inventory'
import LotDetail from './pages/LotDetail'

export default {
  app: [
    { path: 'inventory', element: <Inventory /> },
    { path: 'lots/:id', element: <LotDetail /> },
  ],
}
```

- Key là **bề mặt**, chỉ khai báo key module dùng. `path` **tương đối** với tiền tố của bề mặt; `''` = trang index.

| Key | URL | Layout và bảo vệ |
|---|---|---|
| `app` | `/app/...` | `AppLayout` + `RequireAuth`; từng trang lọc theo menu vai trò (`canAccess`) |
| `pos` | `/pos/...` | `PosLayout` + `RequireAuth`; vai trò `owner`, `staff` |
| `shipper` | `/shipper/...` | `ShipperLayout` + `RequireAuth`; vai trò `shipper` |
| `auth` | `/...` | `AuthLayout` (login, quên mật khẩu), không cần đăng nhập |
| `public` | `/...` | `PublicLayout` (trang QR `/t/:code`), không cần đăng nhập |

- **Không khai báo route trực tiếp trong `App.jsx`.** `App.jsx` tự gom `routes.jsx` của mọi module có trong `app/modules.js`.

### pages/

- Một màn hình = một file. Tên file = tên component = `export default function Xxx()`.
- State của màn hình để trong trang (`useState`, `useMemo`). Không có backend: thao tác chỉ đổi state cục bộ hoặc store của module, rồi `useToast()` báo kết quả.
- Component con chỉ trang đó dùng (tab, drawer, modal nhỏ) được viết **cùng file, bên dưới** default export (ví dụ `function OverviewTab()` trong `CustomerDetail.jsx`). Tách sang `components/` khi ≥ 2 trang dùng hoặc file vượt ~400 dòng.

### components/

Hai dạng đang dùng, chọn một:
- **Một component một file**, `export default`: `CreateOrderModal.jsx`, `PaymentModal.jsx`, `ZonesTab.jsx`.
- **File gom nhiều mảnh nhỏ**, named export: `shared.jsx` hoặc `XxxBits.jsx` (badge, ô bảng, chip của module), ví dụ `inventory/components/shared.jsx`, `orders/components/OrderBits.jsx`.

Component cần cho ≥ 2 module và không gắn dữ liệu nghiệp vụ → đưa vào `components/ui` (mục 5).

### mocks.js

- Dòng đầu là comment mô tả, `import` từ `@/mocks/data`, rồi **dẫn xuất** (lọc, ghép, bổ sung trường) thay vì chép lại dữ liệu.
- Đặt tên:
  - map trạng thái/enum: `UPPER_SNAKE` dạng `{ key: { label, tone } }`, dùng với `<StatusBadge map={X_STATUS} value={...} />`;
  - mảng dữ liệu và hàm tra cứu: `camelCase` (`processingBatches`, `findLot`, `xxxOf(id)`).
- Dữ liệu chỉ module này dùng → để trong `mocks.js` của module. **Chỉ sửa `src/mocks/data.js`** khi thực thể được ≥ 2 module dùng (product, lot, order, customer, staff…).
- Quy ước số liệu: trọng lượng = gram, tiền = VND (số nguyên), "hôm nay" cố định là `2026-12-03`.

### store.js — state dùng chung giữa các trang

Dùng khi nhiều trang (hoặc nhiều module) phải thấy cùng một thay đổi trong phiên demo, ví dụ sửa đơn ở trang này thì trang khác cập nhật. Mẫu `createStore` + `useSyncExternalStore`, không cần Provider (mẫu đầy đủ: references/templates.md).

- Đặt ở `modules/<id>/store.js`, export `xxxStore` và hook `useXxx()`.
- Giữ state trong `useState` của trang nếu chỉ trang đó dùng; **không** tạo store "cho chắc".
- Context có Provider (`lib/session.jsx`, `lib/pos.jsx`) chỉ dành cho state toàn app cần ở nhiều bề mặt. Provider bọc trong `App.jsx`.
- Nợ kỹ thuật hiện có: hàm `createStore` đang lặp ở `orders/store.js`, `customers/components/store.js`, `traceability/components/store.js`. Store mới viết theo mẫu tại `modules/<id>/store.js`. Nếu gom `createStore` về `src/lib/store.js` thì cập nhật skill này.

## 3. Quy tắc import

- Trong module dùng đường dẫn tương đối (`./`, `../components/x`, `../mocks`). Ra ngoài module dùng alias `@/` (`@/components/ui`, `@/lib/format`, `@/mocks/data`). **Không bao giờ** `../../<module-khác>/...`.
- UI chỉ import từ barrel `@/components/ui`, không import thẳng `@/components/ui/primitives`.
- Thứ tự: `react` → thư viện (`react-router-dom`, `lucide-react`, `recharts`, `clsx`, `qrcode.react`) → `@/components/ui` → `@/lib/*` → `@/mocks/data` → `@/app/*` → file trong module.
- Import chéo module chỉ khi trỏ tới **chủ sở hữu dữ liệu hoặc state dùng chung**, không import page của module khác. Hiện có:
  - `@/modules/orders/store`, `@/modules/orders/mocks`: đơn hàng dùng chung cho `delivery`, `payments`;
  - `@/modules/delivery/mocks`;
  - `@/modules/pos/components/NoShiftPanel`: `shifts` và `pos` cùng bề mặt POS.

  Thêm import chéo mới: cân nhắc chuyển phần dùng chung về `mocks/data.js`, `lib/` hoặc `components/ui`.
- Bỏ import thừa (icon lucide, component UI) sau mỗi lần xóa code.

## 4. Thêm / xóa — checklist

### Thêm trang vào module có sẵn
1. Tạo `modules/<id>/pages/Xxx.jsx` (`export default`).
2. Thêm `{ path, element }` vào đúng key bề mặt trong `modules/<id>/routes.jsx`.
3. Nếu là trang `/app` cần có trong sidebar, sửa `app/navigation.js` (mục 4.3).
4. Kiểm tra (mục 7).

### Thêm module mới
1. Tạo `modules/<id>/routes.jsx`, `pages/` (và `mocks.js`, `components/` nếu cần).
2. Đăng ký trong `src/app/modules.js`: thêm `import <id> from '@/modules/<id>/routes'` và thêm `<id>` vào object `MODULES`.
3. Menu và quyền: mục 4.3.

### 4.3 Menu, truy cập, quyền (`app/navigation.js`, `lib/permissions.js`)
- Mỗi mục menu là một entry trong object `I`: `{ to: '/app/xxx', label, icon, badge?, end?, also?, external? }`, rồi đưa vào nhóm trong `NAV_BY_ROLE[role]` của từng vai trò (`owner`, `staff`, `shipper`).
- Truy cập `/app` **đi theo menu**:
  - đường dẫn nằm dưới `to` (vd. `/app/xxx/:id` dưới `/app/xxx`), hoặc nằm trong `also: [...]`, chỉ vào được nếu vai trò có mục đó trong menu;
  - đường dẫn không thuộc mục nào được mọi vai trò `/app` vào.

  Trang chi tiết khác tiền tố (vd. `/app/lots/:id` thuộc "Tồn kho") → thêm vào `also`.
- `end: true` cho mục chỉ khớp chính xác (Dashboard `/app`). `external: true` cho link sang bề mặt khác (`/pos`, `/shipper`).
- Bề mặt nào vai trò được dùng: `SURFACE_ROLES` trong `navigation.js`.
- Quyền thao tác (khác quyền vào trang):
  - khóa mới thêm vào `PERMISSIONS` và `ROLE_PERMS` trong `lib/permissions.js`;
  - dùng `const { can } = useSession()` → `can('xxx')`, hoặc `<Can perm="xxx" mode="hide|mask">`.

### Xóa trang / module
Làm ngược lại, rồi `grep` để chắc không còn tham chiếu:
1. Xóa file page và entry trong `routes.jsx`. Nếu xóa cả module: xóa thư mục và dòng trong `app/modules.js`.
2. Xóa entry trong `I` và mọi `I.xxx` trong `NAV_BY_ROLE` của `app/navigation.js`, cùng icon không còn dùng.
3. Tìm và xử lý link trỏ tới URL đó:
   - `navigate('/app/...')`, `to="/app/..."`;
   - thông báo (`BUSINESS_NOTIFS` trong `layouts/AppLayout.jsx`, `modules/system/mocks.js`);
   - nút "Xem tất cả" ở trang khác.
4. Xóa mock, store hoặc export chỉ trang đó dùng (grep tên export trước khi xóa).
5. Kiểm tra (mục 7): URL cũ phải ra trang "Không tìm thấy".

## 5. Lớp dùng chung — khi nào được sửa

| Nơi | Chứa gì | Khi thêm/sửa |
|---|---|---|
| `components/ui/` | Component trình bày **không gắn nghiệp vụ module**: `primitives.jsx` (Button, Input…), `data.jsx` (Table, Tabs…), `overlay.jsx` (Modal, Drawer, Toast…), `domain.jsx` (Money, Weight, LotChip, Can…) | Thêm vào file đúng nhóm. `index.js` đã `export *` nên tự xuất. Đổi props phải grep mọi chỗ dùng. |
| `lib/` | Hàm thuần dùng chung (`format.js`), quyền (`permissions.js`), context toàn app (`session.jsx`, `pos.jsx`) | Chỉ khi ≥ 2 module cần. Không import từ `modules/`. |
| `layouts/` | Khung mỗi bề mặt: sidebar, topbar, guard quyền | Khi đổi khung/hành vi chung của cả bề mặt. |
| `mocks/data.js` | Thực thể dùng chung + helper tra cứu (`productOf`, `orderTotal`…) | Khi dữ liệu được ≥ 2 module dùng. |
| `app/` | Registry module, menu, 404 | Khi thêm/xóa module hoặc mục menu. |

Sửa lớp dùng chung ảnh hưởng mọi module: luôn grep nơi dùng và build lại toàn bộ.

## 6. Đặt tên & style

- File: component/page `PascalCase.jsx`; `mocks.js`, `store.js`, `utils.js` viết thường; hook `useXxx.js`. File có JSX dùng đuôi `.jsx`.
- Chỉ JavaScript (JSX), không TypeScript. Style bằng class Tailwind; điều kiện dùng `clsx`. Không tạo file CSS riêng cho module; token màu ở `src/index.css` (`@theme`).
- Icon: named import từ `lucide-react`.
- File vừa export component vừa export hook/hằng (như `lib/session.jsx`) thêm `// eslint-disable-next-line react-refresh/only-export-components` trên dòng export hook.
- Comment và chữ hiển thị bằng tiếng Việt. Tên biến/hàm/file bằng tiếng Anh.
- Đầu `routes.jsx`, `mocks.js`, `store.js` có 1–2 dòng comment nói file làm gì.

## 7. Kiểm tra sau khi sửa

```bash
cd web
npm run build    # phải "✓ built", không lỗi import/export
npm run lint     # oxlint — không thêm lỗi mới (đang có vài warning cũ)
npm run dev      # http://localhost:5173 — mở trang vừa sửa bằng tài khoản demo của từng vai trò
```

Tài khoản demo: nút "Đăng nhập nhanh" ở `/login` (Chủ tiệm / Staff / Shipper), danh sách ở `modules/auth/mocks.js` (`DEMO_ACCOUNTS`).
Khi xóa trang: mở lại URL cũ, phải ra "Không tìm thấy trang"; menu của từng vai trò không còn mục đó.

---
Bản gốc của skill nằm ở `.agents/skills/freshmeat-web-structure/` (Codex, Antigravity đọc). `.claude/skills/freshmeat-web-structure/` là bản sao cho Claude. Sửa bản gốc rồi chép đè:
`cp -R .agents/skills/freshmeat-web-structure .claude/skills/`
