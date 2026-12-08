# Quy ước dựng UI module — FreshMeat (React)

## Stack
Vite + React 19 (JSX, không TypeScript) · Tailwind v4 (token trong `src/index.css` `@theme`) · react-router-dom v7 · lucide-react · recharts · qrcode.react (`import { QRCodeSVG } from 'qrcode.react'`) · clsx. Alias `@` = `src`.

## Cấu trúc module
```
src/modules/<id>/
  routes.jsx        # export default { app:[], shipper:[], public:[], auth:[] }
  pages/*.jsx       # một file / màn hình, export default
  components/*.jsx  # component riêng của module
  mocks.js          # mock riêng của module (tùy chọn)
```
- `routes.jsx`: path tương đối theo surface; `''` = index.
- Chi tiết cách chia module, đặt file, đăng ký route/menu, khi nào sửa lớp dùng chung: skill `freshmeat-web-structure` (`../.agents/skills/freshmeat-web-structure/SKILL.md`).

## Dùng lại có sẵn
- UI: `import { Button, IconButton, Card, CardHeader, Badge, StatusBadge, Field, Input, Select, Textarea, Checkbox, Switch, Avatar, Divider, Kbd, Table, Pagination, FilterBar, EmptyState, StatCard, KeyValue, Timeline, Tabs, Steps, Progress, Modal, Drawer, ReasonModal, ConfirmDialog, Alert, useToast, PageHeader, Money, Weight, StorageTag, Phase2Badge, Can, ProductThumb, unitLabel } from '@/components/ui'` — đọc `src/components/ui/*.jsx` để biết props.
- Định dạng: `import { money, number, weight, diffPct, pct, date, time, dateTime } from '@/lib/format'`.
- Dữ liệu mẫu: `@/mocks/data` (store, categories, products, staff, customers, orders, ORDER_STATUS, PAYMENT_STATUS, DELIVERY_STATUS, CHANNELS, productOf, customerOf, staffOf, optionOf, dealPrice, unitPrice, lineAmount, orderTotal, lineLabel, stockUsage, comboAvailable).
- Sản phẩm có 3 loại (`type`): `cut` thịt cắt theo đơn — khách chọn quy cách `options` (300g/500g/1kg, giá cố định) + cách sơ chế, tồn tính gram; `pack` hàng đóng sẵn (khay/gói/phần), tồn đếm cái; `combo` set lẩu/combo — `components` lấy từ sản phẩm cut/pack, không có tồn riêng, số set bán được = `comboAvailable`. Dòng đơn: `{ productId, qty, optionId?, prep?, deal?, picks? }`; giá cố định, không cân lại, không có bước khách xác nhận chênh lệch.
- Tồn kho theo **lần nhập** (`modules/inventory/store.js`): mỗi lần nhập có hạn sử dụng. Tình trạng: giá thường / giá tốt (cận hạn, giảm theo quy tắc) / hết hạn (chỉ được hủy). Quy tắc giảm: chung theo kiểu bảo quản (`STORAGE_TYPES` trong `@/mocks/data`, Quản trị hệ thống sửa ở `/app/storage-types`), sản phẩm có thể đặt riêng hoặc tắt (`product.clearance`), nhân viên có thể tắt cho từng lần nhập. Bán trừ lần nhập hạn gần nhất trước; dòng thường và combo chỉ lấy hàng giá thường, dòng `deal: { pct }` chỉ lấy hàng giá tốt cùng mức. `consumeStock` gắn `picks` (lấy từ lần nhập nào) vào dòng đơn; hủy đơn hoàn về đúng lần nhập đó. Trọng lượng = gram, tiền = VND. "Hôm nay" = 2026-12-03.
- Phiên & quyền: `const { role, can, store, user } = useSession()` từ `@/lib/session` — hệ thống chỉ có **một cửa hàng** (`store` cố định, không chọn/đổi cửa hàng) và 4 vai trò `admin` (Quản trị hệ thống, cấu hình) / `owner` (Chủ tiệm, kinh doanh) / `staff` / `shipper`; vai trò lấy từ tài khoản đã đăng nhập, không có role switcher; `<Can perm="cost.view" mode="mask">…</Can>`. Danh sách quyền ở `src/lib/permissions.js`.
- Điều hướng: `/` → `/login` (hoặc trang chính của vai trò nếu đã đăng nhập); không có launcher, không có `/select-store`. Tài khoản demo: xem `README.md`.
- Kênh đơn (`CHANNELS`): `web` website, `phone` điện thoại, `social` Zalo / Facebook. Không bán tại quầy.

## Quy tắc giao diện
- Tiếng Việt toàn bộ. Tiền `<Money>`; trọng lượng `<Weight>`; mọi số dùng class `num`, cột số căn phải.
- Back-office page: bắt đầu bằng `<PageHeader title breadcrumbs actions />`, nội dung trong `<Card padded={false}>` + `<FilterBar>` + `<Table>` cho danh sách; chi tiết = header + `<Tabs>` + cột phải tóm tắt (grid `lg:grid-cols-3`).
- Màu chỉ mang nghĩa: primary = hành động chính; fresh = tốt; warning = chờ/sắp hết; danger = hết hàng/hủy/lỗi (luôn kèm chữ). Không dùng primary cho lỗi.
- Thao tác nhạy cảm (hủy đơn, hoàn tiền, điều chỉnh kho) → `ReasonModal`; nút bị khóa theo quyền dùng `can()` + `disabled` + `title` giải thích.
- Tương tác cục bộ thật: lọc/tìm kiếm, mở modal/drawer, thêm/xóa dòng, chuyển tab, tính toán (tạm tính, chênh lệch, tiền dự kiến) bằng `useState` — không cần backend. Sau thao tác dùng `useToast()`.
- Mỗi danh sách có trạng thái rỗng (`EmptyState`). Tính năng giai đoạn 2 gắn `<Phase2Badge />`.
- Mobile (app shipper): 1 cột, CTA cố định dưới.
- Không hiển thị giá vốn/ghi chú nội bộ trên trang công khai (storefront).

## Kiểm tra
`npm run build` (phải "✓ built") và `npm run lint` (oxlint, không thêm lỗi mới).
