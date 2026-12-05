# Quy ước dựng UI module — FreshMeat (React)

## Stack
Vite + React 19 (JSX, không TypeScript) · Tailwind v4 (token trong `src/index.css` `@theme`) · react-router-dom v7 · lucide-react · recharts · qrcode.react (`import { QRCodeSVG } from 'qrcode.react'`) · clsx. Alias `@` = `src`.

## Cấu trúc module
```
src/modules/<id>/
  routes.jsx        # export default { app:[], pos:[], shipper:[], public:[], auth:[] }
  pages/*.jsx       # một file / màn hình, export default
  components/*.jsx  # component riêng của module
  mocks.js          # mock riêng của module (tùy chọn)
```
- `routes.jsx`: path tương đối theo surface; `''` = index.
- Chi tiết cách chia module, đặt file, đăng ký route/menu, khi nào sửa lớp dùng chung: skill `freshmeat-web-structure` (`../.agents/skills/freshmeat-web-structure/SKILL.md`).

## Dùng lại có sẵn
- UI: `import { Button, IconButton, Card, CardHeader, Badge, StatusBadge, Field, Input, Select, Textarea, Checkbox, Switch, Avatar, Divider, Kbd, Table, Pagination, FilterBar, EmptyState, StatCard, KeyValue, Timeline, Tabs, Steps, Progress, Modal, Drawer, ReasonModal, ConfirmDialog, Alert, useToast, PageHeader, Money, Weight, WeightDiff, LotChip, LotStatusBadge, ExpiryTag, StorageTag, Phase2Badge, Can, ProductThumb, unitLabel } from '@/components/ui'` — đọc `src/components/ui/*.jsx` để biết props.
- Định dạng: `import { money, number, weight, diffPct, pct, date, time, dateTime, daysLeft } from '@/lib/format'`.
- Dữ liệu mẫu: `@/mocks/data` (stores, categories, products, suppliers, lots, staff, customers, orders, ORDER_STATUS, PAYMENT_STATUS, DELIVERY_STATUS, LOT_STATUS, CHANNELS, productOf, lotOf, supplierOf, customerOf, staffOf, lineAmount, orderTotal, isOrderFinal). Trọng lượng = gram, tiền = VND. "Hôm nay" = 2026-12-03.
- Phiên & quyền: `const { role, can, store, user } = useSession()` từ `@/lib/session` — hệ thống chỉ có **một cửa hàng** (`store` cố định, không chọn/đổi cửa hàng) và 3 vai trò `owner` (Chủ tiệm, toàn quyền) / `staff` / `shipper`; vai trò lấy từ tài khoản đã đăng nhập, không có role switcher; `<Can perm="cost.view" mode="mask">…</Can>`. Danh sách quyền ở `src/lib/permissions.js`.
- POS/ca: `usePos()` từ `@/lib/pos` (shift, openShift, closeShift, heldBills, setHeldBills, cashMoves, addCashMove).
- Điều hướng: `/` → `/login` (hoặc trang chính của vai trò nếu đã đăng nhập); không có launcher, không có `/select-store`. Tài khoản demo: xem `README.md`.
- Kênh đơn (`CHANNELS`): `pos` tại quầy, `phone` điện thoại, `social` Zalo / Facebook. Không có kênh online — chưa làm web bán hàng.

## Quy tắc giao diện
- Tiếng Việt toàn bộ. Tiền `<Money>`; trọng lượng `<Weight>`/`<WeightDiff>`; mã lô `<LotChip>`; mọi số dùng class `num`, cột số căn phải.
- Back-office page: bắt đầu bằng `<PageHeader title breadcrumbs actions />`, nội dung trong `<Card padded={false}>` + `<FilterBar>` + `<Table>` cho danh sách; chi tiết = header + `<Tabs>` + cột phải tóm tắt (grid `lg:grid-cols-3`).
- Màu chỉ mang nghĩa: primary = hành động chính; fresh = tốt; warning = chờ/gần hạn; danger = hết hạn/thu hồi/lỗi (luôn kèm chữ). Không dùng primary cho lỗi.
- Thao tác nhạy cảm (hủy, hoàn tiền, điều chỉnh kho, khóa lô, sửa HSD, duyệt chênh lệch) → `ReasonModal`; nút bị khóa theo quyền dùng `can()` + `disabled` + `title` giải thích.
- Tương tác cục bộ thật: lọc/tìm kiếm, mở modal/drawer, thêm/xóa dòng, chuyển tab, tính toán (tạm tính, chênh lệch, tiền dự kiến) bằng `useState` — không cần backend. Sau thao tác dùng `useToast()`.
- Mỗi danh sách có trạng thái rỗng (`EmptyState`). Tính năng giai đoạn 2 gắn `<Phase2Badge />`.
- POS: vùng chạm ≥ 56px (`size="pos"`), tổng tiền chữ rất lớn (`num text-4xl font-bold`). Mobile (shipper/QR): 1 cột, CTA cố định dưới.
- Không hiển thị giá vốn/ghi chú nội bộ/dữ liệu khách trên trang QR công khai.

## Kiểm tra
`npm run build` (phải "✓ built") và `npm run lint` (oxlint, không thêm lỗi mới).
