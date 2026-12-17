import { DEFAULT_CLEARANCE_TIERS } from '@freshmeat/clearance'
// Dữ liệu mẫu dùng chung cho toàn bộ UI (chưa nối backend).
// "Hôm nay" trong demo = 2026-12-03. Trọng lượng tính bằng gram, tiền bằng VND.
// Module có thể tạo thêm mock riêng trong modules/<id>/mocks.js.

export const TODAY = '2026-12-03'

// Hệ thống dùng cho MỘT cửa hàng (không đa chi nhánh). `stores` giữ dạng mảng 1 phần tử cho tương thích; dùng `store`.
export const store = { id: 'st1', code: 'HL', name: 'FreshMeat Hòa Lạc', address: 'Km29 Đại lộ Thăng Long, Khu CNC Hòa Lạc, Thạch Thất, Hà Nội', phone: '024 3930 1122', hours: '05:00 – 20:00', status: 'active' }
export const stores = [store]

export const categories = [
  { id: 'heo', name: 'Thịt heo', icon: 'kebab_dining' },
  { id: 'bo', name: 'Thịt bò', icon: 'outdoor_grill' },
  { id: 'ga', name: 'Thịt gà', icon: 'rice_bowl' },
  { id: 'noitang', name: 'Nội tạng', icon: 'cardiology' },
  { id: 'soche', name: 'Sơ chế sẵn', icon: 'content_cut' },
  { id: 'khac', name: 'Sản phẩm khác', icon: 'grocery' },
  { id: 'combo', name: 'Set lẩu & combo', icon: 'soup_kitchen' },
]

// Kiểu bảo quản (Quản trị hệ thống quản lý ở /app/storage-types; bản sửa trong phiên nằm ở @/modules/inventory/store).
// shelfLifeDays = hạn sử dụng gợi ý khi nhập hàng; guide = hướng dẫn bảo quản hiện cho khách;
// tiers = quy tắc giảm giá cận hạn: còn ≤ `days` ngày tới hạn thì giảm `pct`% (tối đa 2 mức; [] = không giảm).
// icon: 'thermometer' | 'snowflake' | 'package' | 'droplets' · tone: màu Badge.
export const STORAGE_TYPES = [
  { id: 'chilled', name: 'Hàng mát', temp: '0–4°C', shelfLifeDays: 3, icon: 'thermometer', tone: 'info', active: true,
    guide: 'Bảo quản 0–4°C, dùng trong 2–3 ngày kể từ ngày mua.', tiers: DEFAULT_CLEARANCE_TIERS.map((tier) => ({ ...tier })) },
  { id: 'frozen', name: 'Đông lạnh', temp: '≤ -18°C', shelfLifeDays: 180, icon: 'snowflake', tone: 'cold', active: true,
    guide: 'Bảo quản ≤ -18°C. Rã đông trong ngăn mát 8–12 giờ trước khi chế biến.', tiers: DEFAULT_CLEARANCE_TIERS.map((tier) => ({ ...tier })) },
  { id: 'ambient', name: 'Hàng thường', temp: 'Nhiệt độ phòng', shelfLifeDays: 365, icon: 'package', tone: 'neutral', active: true,
    guide: 'Nơi khô ráo, thoáng mát.', tiers: [] },
]

// 3 loại sản phẩm (type):
// - 'cut'   thịt tươi cắt theo đơn: khách chọn quy cách (options); cách sơ chế cố định toàn hệ thống
//           (Nguyên tảng | Thái miếng), không lưu theo sản phẩm. unit 'kg';
//           price = giá bán / 100 g, cost = giá vốn / kg; stock tính bằng gram, dùng chung cho mọi quy cách.
// - 'pack'  hàng sơ chế sẵn (unit 'tray' khay | 'pack' gói | 'portion' phần): một giá, stock đếm theo cái.
// - 'combo' set lẩu/combo: danh sách thành phần (components), không có stock riêng — số set bán được
//           tính từ tồn thành phần (comboAvailable). extras = đồ kèm không theo dõi tồn.

// clearance (tùy chọn) = giảm giá cận hạn riêng cho sản phẩm, ghi đè quy tắc chung theo kiểu bảo quản:
//   { mode: 'custom', tiers: [{ days, pct }] } hoặc { mode: 'none' } (không giảm). Không khai báo = theo quy tắc chung.
export const PRICE_STEP = 500
export const roundPrice = (value) => Math.round(value / PRICE_STEP) * PRICE_STEP
/** Giá quy cách thịt cắt tính từ giá / 100 g, làm tròn đến đồng. */
export const optionPrice = (pricePer100g, grams) => Math.round((pricePer100g * grams) / 100)

const opts = (pricePer100g, grams = [300, 500, 1000]) =>
  grams.map((g) => ({ id: String(g), label: g >= 1000 ? `${String(g / 1000).replace('.', ',')}kg` : `${g}g`, grams: g, price: optionPrice(pricePer100g, g) }))

export const products = [
  { id: 'p01', sku: 'HEO-BACHI', name: 'Ba chỉ heo', category: 'heo', type: 'cut', unit: 'kg', price: 16500, cost: 118000, storage: 'chilled', options: opts(16500), status: 'selling', stock: 22600, origin: 'Trang trại Đồng Nai', image: 'kebab_dining' },
  { id: 'p02', sku: 'HEO-NAC', name: 'Nạc vai heo', category: 'heo', type: 'cut', unit: 'kg', price: 14500, cost: 102000, storage: 'chilled', options: opts(14500), status: 'selling', stock: 0, origin: 'Trang trại Đồng Nai', image: 'outdoor_grill' },
  { id: 'p03', sku: 'HEO-SUON', name: 'Sườn non heo', category: 'heo', type: 'cut', unit: 'kg', price: 21000, cost: 152000, storage: 'chilled', options: opts(21000), status: 'paused', stock: 12600, origin: 'Trang trại Bình Dương', image: 'outdoor_grill' },
  { id: 'p04', sku: 'HEO-XAY', name: 'Thịt heo xay', category: 'soche', type: 'pack', unit: 'pack', price: 48000, cost: 33000, packWeight: 300, storage: 'chilled', status: 'selling', stock: 24, origin: 'Sơ chế tại cửa hàng', image: 'restaurant' },
  { id: 'p05', sku: 'BO-THAN', name: 'Thăn bò Úc', category: 'bo', type: 'cut', unit: 'kg', price: 42000, cost: 318000, storage: 'chilled', options: opts(42000), status: 'selling', stock: 9800, clearance: { mode: 'custom', tiers: DEFAULT_CLEARANCE_TIERS.map((tier) => ({ ...tier })) }, origin: 'Nhập khẩu Úc', image: 'restaurant' },
  { id: 'p06', sku: 'BO-BAP', name: 'Bắp bò', category: 'bo', type: 'cut', unit: 'kg', price: 28500, cost: 210000, storage: 'chilled', options: opts(28500), status: 'selling', stock: 8800, origin: 'Trang trại Củ Chi', image: 'restaurant' },
  { id: 'p07', sku: 'BO-GAU', name: 'Gầu bò', category: 'bo', type: 'cut', unit: 'kg', price: 26000, cost: 190000, storage: 'chilled', options: opts(26000), status: 'out', stock: 0, origin: 'Trang trại Củ Chi', image: 'restaurant' },
  { id: 'p08', sku: 'BO-DONG', name: 'Ba chỉ bò Mỹ (đông lạnh)', category: 'bo', type: 'pack', unit: 'tray', price: 129000, cost: 92000, packWeight: 500, storage: 'frozen', status: 'selling', stock: 42, origin: 'Nhập khẩu Mỹ', image: 'ac_unit' },
  { id: 'p09', sku: 'GA-DUI', name: 'Đùi gà ta', category: 'ga', type: 'cut', unit: 'kg', price: 13500, cost: 96000, storage: 'chilled', options: opts(13500), status: 'selling', stock: 10400, origin: 'Trại gà Long An', image: 'rice_bowl' },
  { id: 'p10', sku: 'GA-UC', name: 'Ức gà phi lê', category: 'ga', type: 'cut', unit: 'kg', price: 9800, cost: 68000, storage: 'chilled', options: opts(9800), status: 'paused', stock: 2600, origin: 'Trại gà Long An', image: 'rice_bowl' },
  { id: 'p11', sku: 'GA-NGUYEN', name: 'Gà ta nguyên con', category: 'ga', type: 'cut', unit: 'kg', price: 15500, cost: 112000, storage: 'chilled', options: opts(15500, [1200, 1500, 2000]), status: 'selling', stock: 6000, origin: 'Trại gà Long An', image: 'dinner_dining' },
  { id: 'p12', sku: 'NT-GAN', name: 'Gan heo', category: 'noitang', type: 'cut', unit: 'kg', price: 7500, cost: 48000, storage: 'chilled', options: opts(7500, [300, 500]), status: 'selling', stock: 2100, origin: 'Trang trại Đồng Nai', image: 'cardiology' },
  { id: 'p13', sku: 'NT-LONG', name: 'Lòng non heo', category: 'noitang', type: 'cut', unit: 'kg', price: 12000, cost: 82000, storage: 'chilled', options: opts(12000, [300, 500]), status: 'paused', stock: 0, origin: 'Trang trại Đồng Nai', image: 'cardiology' },
  { id: 'p14', sku: 'SC-BOLAT', name: 'Bò thái lát lẩu (khay)', category: 'soche', type: 'pack', unit: 'tray', price: 89000, cost: 62000, packWeight: 250, storage: 'chilled', status: 'selling', stock: 30, origin: 'Sơ chế tại cửa hàng', image: 'soup_kitchen' },
  { id: 'p15', sku: 'SC-SUONRAM', name: 'Sườn ram ướp sẵn (phần)', category: 'soche', type: 'pack', unit: 'portion', price: 65000, cost: 41000, packWeight: 350, storage: 'chilled', status: 'selling', stock: 16, origin: 'Sơ chế tại cửa hàng', image: 'bento' },
  { id: 'p16', sku: 'KH-MUOI', name: 'Muối tiêu chanh', category: 'khac', type: 'pack', unit: 'pack', price: 15000, cost: 8000, storage: 'ambient', status: 'selling', stock: 80, origin: '—', image: 'grocery' },
  // Set / combo: components { productId, grams } (hàng cắt, trừ gram) hoặc { productId, qty } (hàng sơ chế sẵn)
  { id: 'p17', sku: 'SET-LAUBO2', name: 'Set lẩu bò 2 người', category: 'combo', type: 'combo', unit: 'set', price: 299000, cost: 257000, serves: 2, storage: 'chilled', status: 'selling', origin: 'Đóng set tại cửa hàng', image: 'soup_kitchen',
    components: [{ productId: 'p06', grams: 500 }, { productId: 'p14', qty: 2 }, { productId: 'p16', qty: 1 }], extras: 'Rau, nấm, nước lẩu' },
  { id: 'p18', sku: 'SET-LAUGA3', name: 'Set lẩu gà lá é 3 người', category: 'combo', type: 'combo', unit: 'set', price: 199000, cost: 177000, serves: 3, storage: 'chilled', status: 'selling', origin: 'Đóng set tại cửa hàng', image: 'rice_bowl',
    components: [{ productId: 'p09', grams: 1500 }, { productId: 'p16', qty: 1 }], extras: 'Lá é, nấm, bún tươi' },
  { id: 'p19', sku: 'CB-NUONG4', name: 'Combo nướng BBQ 4 người', category: 'combo', type: 'combo', unit: 'set', price: 449000, cost: 355000, serves: 4, storage: 'chilled', status: 'selling', origin: 'Đóng set tại cửa hàng', image: 'local_fire_department',
    components: [{ productId: 'p01', grams: 800 }, { productId: 'p05', grams: 500 }, { productId: 'p15', qty: 2 }], extras: 'Sốt ướp, rau sống' },
]

export const staff = [
  { id: 'u9', name: 'Lý Minh Khang', role: 'admin', phone: '0903 000 999', email: 'admin@freshmeat.vn', stores: ['st1'], status: 'active', lastLogin: '2026-12-02T20:30:00' },
  { id: 'u1', name: 'Trần Văn Phúc', role: 'owner', phone: '0903 000 111', email: 'phuc@freshmeat.vn', stores: ['st1'], status: 'active', lastLogin: '2026-12-03T07:12:00' },
  { id: 'u2', name: 'Lê Thị Hòa', role: 'staff', phone: '0903 000 222', email: 'hoa@freshmeat.vn', stores: ['st1'], status: 'active', lastLogin: '2026-12-03T06:05:00' },
  { id: 'u3', name: 'Phạm Thị Lan', role: 'staff', phone: '0903 000 333', email: 'lan@freshmeat.vn', stores: ['st1'], status: 'active', lastLogin: '2026-12-03T05:58:00' },
  { id: 'u4', name: 'Nguyễn Văn Bình', role: 'staff', phone: '0903 000 444', email: 'binh@freshmeat.vn', stores: ['st1'], status: 'active', lastLogin: '2026-12-02T13:40:00' },
  { id: 'u5', name: 'Đỗ Thu Trang', role: 'staff', phone: '0903 000 555', email: 'trang@freshmeat.vn', stores: ['st1'], status: 'active', lastLogin: '2026-12-03T06:30:00' },
  { id: 'u6', name: 'Võ Minh Tuấn', role: 'shipper', phone: '0903 000 666', email: 'tuan@freshmeat.vn', stores: ['st1'], status: 'active', lastLogin: '2026-12-03T08:01:00' },
  { id: 'u7', name: 'Huỳnh Gia Bảo', role: 'shipper', phone: '0903 000 777', email: 'bao@freshmeat.vn', stores: ['st1'], status: 'active', lastLogin: '2026-12-03T07:45:00' },
  { id: 'u8', name: 'Mai Thị Cúc', role: 'staff', phone: '0903 000 888', email: 'cuc@freshmeat.vn', stores: ['st1'], status: 'inactive', lastLogin: '2026-11-20T15:00:00' },
]

export const customers = [
  { id: 'c1', name: 'Nguyễn Hoàng Minh', phone: '0912 345 678', group: 'regular', address: 'Thôn 3, Thạch Hòa, Hòa Lạc', orders: 34, spent: 12850000, note: 'Thích thái lát mỏng, giao trước 18h' },
  { id: 'c2', name: 'Trần Thị Mai', phone: '0987 654 321', group: 'regular', address: 'Thôn 4, Tân Xã, Hòa Lạc', orders: 21, spent: 7420000, note: 'Chia túi 300 g' },
  { id: 'c3', name: 'Quán Bún Bò Cô Ba', phone: '0909 111 222', group: 'wholesale', address: 'Chợ Hòa Lạc, Thạch Hòa, Hòa Lạc', orders: 112, spent: 186400000, note: 'Khách sỉ — giá bảng B, công nợ 7 ngày' },
  { id: 'c4', name: 'Lê Quốc Huy', phone: '0933 222 444', group: 'new', address: 'Khu ĐH FPT, Khu CNC Hòa Lạc', orders: 1, spent: 420000, note: '' },
  { id: 'c5', name: 'Phạm Ngọc Ánh', phone: '0978 889 900', group: 'regular', address: 'Xóm Mới, Thạch Hòa, Hòa Lạc', orders: 15, spent: 5100000, note: 'Không hành, không sơ chế' },
  { id: 'c6', name: 'Bếp ăn Công ty An Phát', phone: '024 3933 5566', group: 'wholesale', address: 'Khu CNC Hòa Lạc, Thạch Thất', orders: 48, spent: 98200000, note: 'Hóa đơn VAT' },
  { id: 'c7', name: 'Đặng Thùy Linh', phone: '0938 777 123', group: 'new', address: 'Thôn 2, Bình Yên, Hòa Lạc', orders: 2, spent: 690000, note: '' },
  { id: 'c8', name: 'Võ Thanh Sơn', phone: '0905 456 789', group: 'regular', address: 'Ngã tư Hòa Lạc, Quốc lộ 21A, Hòa Lạc', orders: 9, spent: 3260000, note: '' },
]

export const ORDER_STATUS = {
  pay_pending: { label: 'Chờ thanh toán', tone: 'warning' },
  new: { label: 'Mới', tone: 'info' },
  preparing: { label: 'Đang chuẩn bị', tone: 'warning' },
  ready: { label: 'Sẵn sàng', tone: 'fresh' },
  delivering: { label: 'Đang giao', tone: 'info' },
  completed: { label: 'Hoàn tất', tone: 'fresh' },
  cancelled: { label: 'Đã hủy', tone: 'neutral' },
  failed: { label: 'Giao thất bại', tone: 'danger' },
  returned: { label: 'Đổi trả', tone: 'danger' },
}
export const PAYMENT_STATUS = {
  unpaid: { label: 'Chưa thanh toán', tone: 'neutral' },
  cod_pending: { label: 'COD chờ thu', tone: 'warning' },
  paid: { label: 'Đã thanh toán', tone: 'fresh' },
  partial_refund: { label: 'Hoàn một phần', tone: 'warning' },
  refunded: { label: 'Đã hoàn tiền', tone: 'neutral' },
  owe: { label: 'Còn phải thu', tone: 'danger' },
}
export const DELIVERY_STATUS = {
  none: { label: 'Nhận tại tiệm', tone: 'neutral' },
  unassigned: { label: 'Chưa phân công', tone: 'warning' },
  assigned: { label: 'Đã phân công', tone: 'info' },
  picked: { label: 'Đã lấy hàng', tone: 'info' },
  delivering: { label: 'Đang giao', tone: 'info' },
  delivered: { label: 'Đã giao', tone: 'fresh' },
  failed: { label: 'Thất bại', tone: 'danger' },
}
// Dòng đơn: { productId, qty } + với hàng 'cut' thêm optionId (quy cách) và prep (cách sơ chế — chỉ còn "Thái miếng";
// đơn mẫu cũ còn các cách đã bỏ như "Thái lát" để giữ nguyên lịch sử).
// Giá cố định theo quy cách — không cân lại, không có chênh lệch phải khách xác nhận.
// deal: { pct } = khách chọn mua hàng cận hạn giá tốt (chỉ trừ vào phần tồn đang giá tốt).
// picks: [{ batchId, productId, amount }] = phần tồn đã trừ theo từng lần nhập (gắn khi tạo đơn; batchId null = thiếu hàng).
export const orders = [
  { id: 'DH-24120315', channel: 'web', customerId: 'c1', createdAt: '2026-12-03T07:42:00', slot: '17:00 – 18:00', fulfillment: 'delivery', status: 'preparing', payment: 'cod_pending', delivery: 'unassigned', shipperId: null, fee: 15000, address: 'Thôn 3, Thạch Hòa, Hòa Lạc',
    lines: [
      { productId: 'p05', optionId: '500', qty: 1, prep: 'Thái lát' },
      { productId: 'p01', optionId: '500', qty: 1, prep: 'Thái miếng' },
      { productId: 'p14', qty: 2 },
    ] },
  { id: 'DH-24120314', channel: 'web', customerId: 'c2', createdAt: '2026-12-03T07:20:00', slot: '10:00 – 11:00', fulfillment: 'delivery', status: 'preparing', payment: 'paid', delivery: 'unassigned', shipperId: null, fee: 15000, address: 'Thôn 4, Tân Xã, Hòa Lạc',
    lines: [
      { productId: 'p03', optionId: '1000', qty: 1, prep: 'Chặt khúc' },
      { productId: 'p09', optionId: '500', qty: 1, prep: 'Chặt miếng' },
    ] },
  { id: 'DH-24120313', channel: 'web', customerId: 'c5', createdAt: '2026-12-03T06:55:00', slot: '09:00 – 10:00', fulfillment: 'delivery', status: 'delivering', payment: 'cod_pending', delivery: 'delivering', shipperId: 'u6', fee: 15000, address: 'Xóm Mới, Thạch Hòa, Hòa Lạc',
    lines: [
      { productId: 'p02', optionId: '500', qty: 1, prep: 'Xay' },
      { productId: 'p16', qty: 1 },
    ] },
  { id: 'DH-24120312', channel: 'web', customerId: 'c3', createdAt: '2026-12-03T06:10:00', slot: '08:00 – 09:00', fulfillment: 'delivery', status: 'completed', payment: 'owe', delivery: 'delivered', shipperId: 'u7', fee: 0, address: 'Chợ Hòa Lạc, Thạch Hòa, Hòa Lạc',
    lines: [
      { productId: 'p06', optionId: '1000', qty: 5, prep: 'Nguyên miếng' },
      { productId: 'p05', optionId: '1000', qty: 3, prep: 'Thái lát' },
    ] },
  { id: 'DH-24120311', channel: 'web', customerId: 'c4', createdAt: '2026-12-03T05:48:00', slot: '11:00 – 12:00', fulfillment: 'pickup', status: 'ready', payment: 'paid', delivery: 'none', shipperId: null, fee: 0, address: null,
    lines: [{ productId: 'p05', optionId: '1000', qty: 1, prep: 'Cắt steak' }] },
  { id: 'DH-24120310', channel: 'web', customerId: 'c7', createdAt: '2026-12-03T05:30:00', slot: '18:00 – 19:00', fulfillment: 'delivery', status: 'new', payment: 'unpaid', delivery: 'unassigned', shipperId: null, fee: 20000, address: 'Thôn 2, Bình Yên, Hòa Lạc',
    lines: [
      { productId: 'p17', qty: 1 },
      { productId: 'p11', optionId: '1500', qty: 1, prep: 'Chặt miếng' },
    ] },
  { id: 'DH-24120309', channel: 'web', customerId: 'c8', createdAt: '2026-12-02T20:15:00', slot: '08:00 – 09:00', fulfillment: 'delivery', status: 'failed', payment: 'cod_pending', delivery: 'failed', shipperId: 'u6', fee: 15000, address: 'Ngã tư Hòa Lạc, Quốc lộ 21A, Hòa Lạc', failReason: 'Khách vắng nhà, gọi không nghe máy',
    lines: [{ productId: 'p10', optionId: '1000', qty: 1, prep: 'Thái lát' }] },
  { id: 'DH-24120308', channel: 'web', customerId: 'c6', createdAt: '2026-12-02T16:00:00', slot: '06:00 – 07:00', fulfillment: 'delivery', status: 'preparing', payment: 'unpaid', delivery: 'assigned', shipperId: 'u7', fee: 0, address: 'Khu CNC Hòa Lạc, Thạch Thất',
    lines: [
      { productId: 'p09', optionId: '1000', qty: 8, prep: 'Chặt miếng' },
      { productId: 'p02', optionId: '1000', qty: 6, prep: 'Thái lát' },
    ] },
  { id: 'DH-24120207', channel: 'web', customerId: 'c1', createdAt: '2026-12-02T09:00:00', slot: '17:00 – 18:00', fulfillment: 'delivery', status: 'cancelled', payment: 'refunded', delivery: 'none', shipperId: null, fee: 15000, address: 'Thôn 3, Thạch Hòa, Hòa Lạc', cancelReason: 'Khách đổi lịch',
    lines: [{ productId: 'p18', qty: 1 }] },
]

// Bán online: mọi đơn hàng đến từ website. Không nhận đơn qua điện thoại / mạng xã hội hay tại quầy.
export const CHANNELS = { web: 'Website' }

// Tiện ích tra cứu
export const byId = (list, id) => list.find((x) => x.id === id)
export const productOf = (id) => byId(products, id)
export const customerOf = (id) => byId(customers, id)
export const staffOf = (id) => byId(staff, id)

export const optionOf = (product, optionId) => product?.options?.find((o) => o.id === optionId)

/** Giá sau giảm cận hạn `pct`% (giá tốt) của hàng đóng sẵn / combo — một giá, làm tròn 500₫. Cùng quy tắc Backend (dbo.fn_DealPrice). */
export const dealPrice = (price, pct) => roundPrice((price * (100 - pct)) / 100)
/** Giá tốt của quy cách thịt cắt: chỉ làm tròn sau khi tính cả trọng lượng và mức giảm. */
export const dealOptionPrice = (pricePer100g, grams, pct) => Math.round((pricePer100g * grams * (100 - pct)) / 10000)

/**
 * Đơn giá của một dòng: giá quy cách (hàng cắt) hoặc giá sản phẩm (sơ chế sẵn / combo).
 * Dòng "giá tốt" (hàng cận hạn) có `deal: { pct }` — giảm theo % đã chốt lúc đặt.
 * Với thịt cắt, tính giảm và trọng lượng trước khi làm tròn đến đồng.
 */
export const unitPrice = (line) => {
  if (typeof line?.unitPrice === 'number') return line.unitPrice
  const p = productOf(line.productId)
  if (!p) return 0
  const opt = optionOf(p, line.optionId)
  if (!line.deal) return p.type === 'cut' ? (opt?.price ?? 0) : p.price
  return p.type === 'cut' ? (opt ? dealOptionPrice(p.price, opt.grams, line.deal.pct) : 0) : dealPrice(p.price, line.deal.pct)
}
/** Thành tiền một dòng = đơn giá × số lượng. */
export const lineAmount = (line) => (typeof line?.lineTotal === 'number' ? line.lineTotal : unitPrice(line) * (line.qty ?? 1))
/** Tổng đơn (bỏ dòng đã gỡ `removed`) + phí giao − giảm giá. */
export const orderTotal = (o) =>
  typeof o?.total === 'number'
    ? o.total
    : o.lines.filter((l) => !l.removed).reduce((s, l) => s + lineAmount(l), 0) + (o.fee ?? 0) - (o.discount ?? 0)
/** Tên hiển thị của dòng: "Ba chỉ heo · 500g · Thái lát", "Set lẩu bò 2 người". */
export const lineLabel = (line) => {
  const p = productOf(line.productId)
  if (!p) return line.productId
  const opt = optionOf(p, line.optionId)
  return [p.name, opt?.label, line.prep, line.deal && `Giá tốt −${line.deal.pct}%`].filter(Boolean).join(' · ')
}

/**
 * Lượng tồn một dòng đơn tiêu hao: [{ productId, amount }] — amount là gram (hàng cắt) hoặc số cái (sơ chế sẵn).
 * Combo được tách ra thành phần.
 */
export const stockUsage = (line) => {
  const p = productOf(line.productId)
  const n = line.qty ?? 1
  if (!p) return []
  if (p.type === 'cut') return [{ productId: p.id, amount: (optionOf(p, line.optionId)?.grams ?? 0) * n }]
  if (p.type === 'combo') return p.components.map((c) => ({ productId: c.productId, amount: (c.grams ?? c.qty ?? 1) * n }))
  return [{ productId: p.id, amount: n }]
}
/** Số set combo còn bán được với tồn hiện có (stockMap: { productId: amount }). */
export const comboAvailable = (product, stockMap) =>
  Math.min(...product.components.map((c) => Math.floor((stockMap[c.productId] ?? 0) / (c.grams ?? c.qty ?? 1))))
