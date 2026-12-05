// Dữ liệu mẫu dùng chung cho toàn bộ UI (chưa nối backend).
// "Hôm nay" trong demo = 2026-12-03. Trọng lượng tính bằng gram, tiền bằng VND.
// Module có thể tạo thêm mock riêng trong modules/<id>/mocks.js.

export const TODAY = '2026-12-03'

// Hệ thống dùng cho MỘT cửa hàng (không đa chi nhánh). `stores` giữ dạng mảng 1 phần tử cho tương thích; dùng `store`.
export const store = { id: 'st1', code: 'Q3', name: 'FreshMeat Quận 3', address: '125 Võ Văn Tần, P.6, Q.3, TP.HCM', phone: '028 3930 1122', hours: '06:00 – 20:00', status: 'active' }
export const stores = [store]

export const categories = [
  { id: 'heo', name: 'Thịt heo', icon: '🐖' },
  { id: 'bo', name: 'Thịt bò', icon: '🐄' },
  { id: 'ga', name: 'Thịt gà', icon: '🐔' },
  { id: 'noitang', name: 'Nội tạng', icon: '🫀' },
  { id: 'soche', name: 'Sơ chế sẵn', icon: '🔪' },
  { id: 'khac', name: 'Sản phẩm khác', icon: '🧂' },
]

// unit: 'kg' bán theo cân | 'tray' khay | 'pack' gói | 'portion' phần
export const products = [
  { id: 'p01', sku: 'HEO-BACHI', name: 'Ba chỉ heo', category: 'heo', unit: 'kg', price: 165000, cost: 118000, storage: 'chilled', minWeight: 200, step: 50, refWeight: 500, status: 'selling', origin: 'Trang trại Đồng Nai', prep: ['Thái lát', 'Thái miếng', 'Xay'], image: '🥓' },
  { id: 'p02', sku: 'HEO-NAC', name: 'Nạc vai heo', category: 'heo', unit: 'kg', price: 145000, cost: 102000, storage: 'chilled', minWeight: 200, step: 50, refWeight: 500, status: 'selling', origin: 'Trang trại Đồng Nai', prep: ['Thái lát', 'Xay'], image: '🍖' },
  { id: 'p03', sku: 'HEO-SUON', name: 'Sườn non heo', category: 'heo', unit: 'kg', price: 210000, cost: 152000, storage: 'chilled', minWeight: 300, step: 100, refWeight: 500, status: 'selling', origin: 'Trang trại Bình Dương', prep: ['Chặt khúc', 'Chặt nhỏ'], image: '🍖' },
  { id: 'p04', sku: 'HEO-XAY', name: 'Thịt heo xay', category: 'soche', unit: 'pack', price: 48000, cost: 33000, packWeight: 300, storage: 'chilled', status: 'selling', origin: 'Sơ chế tại cửa hàng', prep: [], image: '🥩' },
  { id: 'p05', sku: 'BO-THAN', name: 'Thăn bò Úc', category: 'bo', unit: 'kg', price: 420000, cost: 318000, storage: 'chilled', minWeight: 200, step: 50, refWeight: 500, status: 'selling', origin: 'Nhập khẩu Úc', prep: ['Thái lát', 'Cắt steak', 'Xay'], image: '🥩' },
  { id: 'p06', sku: 'BO-BAP', name: 'Bắp bò', category: 'bo', unit: 'kg', price: 285000, cost: 210000, storage: 'chilled', minWeight: 300, step: 100, refWeight: 500, status: 'selling', origin: 'Trang trại Củ Chi', prep: ['Nguyên miếng', 'Thái lát'], image: '🥩' },
  { id: 'p07', sku: 'BO-GAU', name: 'Gầu bò', category: 'bo', unit: 'kg', price: 260000, cost: 190000, storage: 'chilled', minWeight: 200, step: 50, refWeight: 300, status: 'out', origin: 'Trang trại Củ Chi', prep: ['Thái lát'], image: '🥩' },
  { id: 'p08', sku: 'BO-DONG', name: 'Ba chỉ bò Mỹ (đông lạnh)', category: 'bo', unit: 'tray', price: 129000, cost: 92000, packWeight: 500, storage: 'frozen', status: 'selling', origin: 'Nhập khẩu Mỹ', prep: [], image: '🧊' },
  { id: 'p09', sku: 'GA-DUI', name: 'Đùi gà ta', category: 'ga', unit: 'kg', price: 135000, cost: 96000, storage: 'chilled', minWeight: 300, step: 100, refWeight: 500, status: 'selling', origin: 'Trại gà Long An', prep: ['Chặt miếng', 'Lọc xương'], image: '🍗' },
  { id: 'p10', sku: 'GA-UC', name: 'Ức gà phi lê', category: 'ga', unit: 'kg', price: 98000, cost: 68000, storage: 'chilled', minWeight: 200, step: 50, refWeight: 500, status: 'selling', origin: 'Trại gà Long An', prep: ['Thái lát', 'Xay'], image: '🍗' },
  { id: 'p11', sku: 'GA-NGUYEN', name: 'Gà ta nguyên con', category: 'ga', unit: 'kg', price: 155000, cost: 112000, storage: 'chilled', minWeight: 1200, step: 100, refWeight: 1500, status: 'selling', origin: 'Trại gà Long An', prep: ['Nguyên con', 'Chặt miếng'], image: '🐓' },
  { id: 'p12', sku: 'NT-GAN', name: 'Gan heo', category: 'noitang', unit: 'kg', price: 75000, cost: 48000, storage: 'chilled', minWeight: 200, step: 50, refWeight: 300, status: 'selling', origin: 'Trang trại Đồng Nai', prep: ['Thái lát'], image: '🫀' },
  { id: 'p13', sku: 'NT-LONG', name: 'Lòng non heo', category: 'noitang', unit: 'kg', price: 120000, cost: 82000, storage: 'chilled', minWeight: 200, step: 50, refWeight: 500, status: 'paused', origin: 'Trang trại Đồng Nai', prep: [], image: '🫀' },
  { id: 'p14', sku: 'SC-BOLAT', name: 'Bò thái lát lẩu (khay)', category: 'soche', unit: 'tray', price: 89000, cost: 62000, packWeight: 250, storage: 'chilled', status: 'selling', origin: 'Sơ chế tại cửa hàng', prep: [], image: '🍲' },
  { id: 'p15', sku: 'SC-SUONRAM', name: 'Sườn ram ướp sẵn (phần)', category: 'soche', unit: 'portion', price: 65000, cost: 41000, packWeight: 350, storage: 'chilled', status: 'selling', origin: 'Sơ chế tại cửa hàng', prep: [], image: '🍱' },
  { id: 'p16', sku: 'KH-MUOI', name: 'Muối tiêu chanh', category: 'khac', unit: 'pack', price: 15000, cost: 8000, storage: 'ambient', status: 'selling', origin: '—', prep: [], image: '🧂' },
]

export const suppliers = [
  { id: 's1', code: 'NCC-DN', name: 'Trang trại Heo Sạch Đồng Nai', contact: 'Anh Khoa', phone: '0903 112 334', debt: 48500000, rating: 4.6, products: 'Heo, nội tạng' },
  { id: 's2', code: 'NCC-CC', name: 'HTX Bò Củ Chi', contact: 'Chị Ngân', phone: '0918 445 221', debt: 12000000, rating: 4.4, products: 'Bò nội' },
  { id: 's3', code: 'NCC-LA', name: 'Trại Gà Ta Long An', contact: 'Anh Hùng', phone: '0937 889 120', debt: 0, rating: 4.8, products: 'Gà ta, gà công nghiệp' },
  { id: 's4', code: 'NCC-AU', name: 'Công ty Nhập khẩu Thực phẩm Úc Việt', contact: 'Ms. Thảo', phone: '028 3822 6677', debt: 86200000, rating: 4.2, products: 'Bò Úc, bò Mỹ đông lạnh' },
  { id: 's5', code: 'NCC-BD', name: 'Trang trại Bình Dương Farm', contact: 'Anh Tài', phone: '0909 556 778', debt: 5300000, rating: 4.1, products: 'Heo' },
]

// status: active | near_expiry | expired | locked | recalled | quarantine
export const lots = [
  { id: 'L-1203-01', productId: 'p01', supplierId: 's1', supplierLot: 'DN-88213', receivedAt: '2026-12-03', producedAt: '2026-12-02', expiry: '2026-12-06', qty: 18400, reserved: 2500, location: 'Kho mát A1', storage: 'chilled', status: 'active', parent: null },
  { id: 'L-1202-04', productId: 'p01', supplierId: 's1', supplierLot: 'DN-88190', receivedAt: '2026-12-02', producedAt: '2026-12-01', expiry: '2026-12-04', qty: 4200, reserved: 800, location: 'Kho mát A1', storage: 'chilled', status: 'near_expiry', parent: null },
  { id: 'L-1203-02', productId: 'p03', supplierId: 's5', supplierLot: 'BD-4410', receivedAt: '2026-12-03', producedAt: '2026-12-02', expiry: '2026-12-06', qty: 12600, reserved: 1500, location: 'Kho mát A2', storage: 'chilled', status: 'active', parent: null },
  { id: 'L-1201-07', productId: 'p02', supplierId: 's1', supplierLot: 'DN-88102', receivedAt: '2026-12-01', producedAt: '2026-11-30', expiry: '2026-12-04', qty: 3100, reserved: 0, location: 'Khu cách ly', storage: 'chilled', status: 'recalled', parent: null },
  { id: 'L-1202-01', productId: 'p05', supplierId: 's4', supplierLot: 'AU-77821', receivedAt: '2026-11-28', producedAt: '2026-11-20', expiry: '2026-12-08', qty: 9800, reserved: 1040, location: 'Kho mát B1', storage: 'chilled', status: 'active', parent: null },
  { id: 'L-1130-03', productId: 'p06', supplierId: 's2', supplierLot: 'CC-2201', receivedAt: '2026-11-30', producedAt: '2026-11-29', expiry: '2026-12-02', qty: 1200, reserved: 0, location: 'Kho mát B1', storage: 'chilled', status: 'expired', parent: null },
  { id: 'L-1203-05', productId: 'p06', supplierId: 's2', supplierLot: 'CC-2214', receivedAt: '2026-12-03', producedAt: '2026-12-02', expiry: '2026-12-06', qty: 7600, reserved: 600, location: 'Kho mát B1', storage: 'chilled', status: 'active', parent: null },
  { id: 'L-1120-02', productId: 'p08', supplierId: 's4', supplierLot: 'US-11092', receivedAt: '2026-11-20', producedAt: '2026-10-15', expiry: '2027-04-15', qty: 42, reserved: 4, location: 'Kho đông C1', storage: 'frozen', status: 'active', parent: null, unitCount: true },
  { id: 'L-1203-03', productId: 'p09', supplierId: 's3', supplierLot: 'LA-5521', receivedAt: '2026-12-03', producedAt: '2026-12-03', expiry: '2026-12-05', qty: 10400, reserved: 1200, location: 'Kho mát A3', storage: 'chilled', status: 'active', parent: null },
  { id: 'L-1202-06', productId: 'p10', supplierId: 's3', supplierLot: 'LA-5498', receivedAt: '2026-12-02', producedAt: '2026-12-02', expiry: '2026-12-04', qty: 2600, reserved: 400, location: 'Kho mát A3', storage: 'chilled', status: 'near_expiry', parent: null },
  { id: 'L-1203-07', productId: 'p12', supplierId: 's1', supplierLot: 'DN-88215', receivedAt: '2026-12-03', producedAt: '2026-12-02', expiry: '2026-12-04', qty: 2100, reserved: 0, location: 'Kho mát A1', storage: 'chilled', status: 'locked', parent: null, lockReason: 'Chờ kết quả kiểm tra cảm quan' },
  // Lô con sau sơ chế
  { id: 'SC-1203-01', productId: 'p04', supplierId: null, receivedAt: '2026-12-03', producedAt: '2026-12-03', expiry: '2026-12-04', qty: 24, reserved: 3, location: 'Tủ trưng bày 1', storage: 'chilled', status: 'active', parent: ['L-1202-04', 'L-1203-01'], unitCount: true },
  { id: 'SC-1203-02', productId: 'p14', supplierId: null, receivedAt: '2026-12-03', producedAt: '2026-12-03', expiry: '2026-12-05', qty: 30, reserved: 6, location: 'Tủ trưng bày 2', storage: 'chilled', status: 'active', parent: ['L-1202-01'], unitCount: true },
  { id: 'SC-1203-03', productId: 'p15', supplierId: null, receivedAt: '2026-12-03', producedAt: '2026-12-03', expiry: '2026-12-04', qty: 16, reserved: 2, location: 'Tủ trưng bày 2', storage: 'chilled', status: 'active', parent: ['L-1203-02'], unitCount: true },
]

export const staff = [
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
  { id: 'c1', name: 'Nguyễn Hoàng Minh', phone: '0912 345 678', group: 'regular', address: '22 Trần Quốc Thảo, Q.3', orders: 34, spent: 12850000, note: 'Thích thái lát mỏng, giao trước 18h' },
  { id: 'c2', name: 'Trần Thị Mai', phone: '0987 654 321', group: 'regular', address: '7 Kỳ Đồng, Q.3', orders: 21, spent: 7420000, note: 'Chia túi 300 g' },
  { id: 'c3', name: 'Quán Bún Bò Cô Ba', phone: '0909 111 222', group: 'wholesale', address: '88 Lý Chính Thắng, Q.3', orders: 112, spent: 186400000, note: 'Khách sỉ — giá bảng B, công nợ 7 ngày' },
  { id: 'c4', name: 'Lê Quốc Huy', phone: '0933 222 444', group: 'new', address: '15 Nguyễn Đình Chiểu, Q.1', orders: 1, spent: 420000, note: '' },
  { id: 'c5', name: 'Phạm Ngọc Ánh', phone: '0978 889 900', group: 'regular', address: '102 Cách Mạng Tháng 8, Q.3', orders: 15, spent: 5100000, note: 'Không hành, không sơ chế' },
  { id: 'c6', name: 'Bếp ăn Công ty An Phát', phone: '028 3933 5566', group: 'wholesale', address: 'KCN Tân Bình', orders: 48, spent: 98200000, note: 'Hóa đơn VAT' },
  { id: 'c7', name: 'Đặng Thùy Linh', phone: '0938 777 123', group: 'new', address: '5 Hồ Xuân Hương, Q.3', orders: 2, spent: 690000, note: '' },
  { id: 'c8', name: 'Võ Thanh Sơn', phone: '0905 456 789', group: 'regular', address: '210 Nam Kỳ Khởi Nghĩa, Q.3', orders: 9, spent: 3260000, note: '' },
]

export const ORDER_STATUS = {
  new: { label: 'Mới', tone: 'info' },
  confirmed: { label: 'Đã xác nhận', tone: 'info' },
  preparing: { label: 'Đang chuẩn bị', tone: 'warning' },
  awaiting_customer: { label: 'Chờ khách xác nhận', tone: 'warning' },
  ready: { label: 'Sẵn sàng', tone: 'fresh' },
  delivering: { label: 'Đang giao', tone: 'info' },
  completed: { label: 'Hoàn tất', tone: 'fresh' },
  cancelled: { label: 'Đã hủy', tone: 'neutral' },
  failed: { label: 'Giao thất bại', tone: 'danger' },
  returned: { label: 'Đổi trả', tone: 'danger' },
}
export const PAYMENT_STATUS = {
  unpaid: { label: 'Chưa thanh toán', tone: 'neutral' },
  deposit: { label: 'Đã tạm thu', tone: 'info' },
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
export const LOT_STATUS = {
  active: { label: 'Đang bán', tone: 'fresh' },
  near_expiry: { label: 'Gần hết hạn', tone: 'warning' },
  expired: { label: 'Hết hạn', tone: 'danger' },
  locked: { label: 'Bị khóa', tone: 'danger' },
  recalled: { label: 'Thu hồi', tone: 'danger' },
  quarantine: { label: 'Cách ly', tone: 'warning' },
}

// Dòng đơn: orderedWeight (g) cho hàng theo cân, qty cho hàng theo gói/khay; actualWeight null = chưa cân.
export const orders = [
  { id: 'DH-24120315', channel: 'social', customerId: 'c1', createdAt: '2026-12-03T07:42:00', slot: '17:00 – 18:00', fulfillment: 'delivery', status: 'preparing', payment: 'cod_pending', delivery: 'unassigned', shipperId: null, fee: 15000, address: '22 Trần Quốc Thảo, P.7, Q.3',
    lines: [
      { productId: 'p05', orderedWeight: 500, actualWeight: 540, lotId: 'L-1202-01', prep: 'Thái lát' },
      { productId: 'p01', orderedWeight: 500, actualWeight: null, lotId: null, prep: 'Thái miếng' },
      { productId: 'p14', qty: 2, lotId: 'SC-1203-02' },
    ] },
  { id: 'DH-24120314', channel: 'social', customerId: 'c2', createdAt: '2026-12-03T07:20:00', slot: '10:00 – 11:00', fulfillment: 'delivery', status: 'awaiting_customer', payment: 'deposit', delivery: 'unassigned', shipperId: null, fee: 15000, address: '7 Kỳ Đồng, P.9, Q.3',
    lines: [
      { productId: 'p03', orderedWeight: 1000, actualWeight: 1120, lotId: 'L-1203-02', prep: 'Chặt khúc' },
      { productId: 'p09', orderedWeight: 500, actualWeight: 510, lotId: 'L-1203-03', prep: 'Chặt miếng' },
    ] },
  { id: 'DH-24120313', channel: 'phone', customerId: 'c5', createdAt: '2026-12-03T06:55:00', slot: '09:00 – 10:00', fulfillment: 'delivery', status: 'delivering', payment: 'cod_pending', delivery: 'delivering', shipperId: 'u6', fee: 15000, address: '102 Cách Mạng Tháng 8, Q.3',
    lines: [
      { productId: 'p02', orderedWeight: 700, actualWeight: 690, lotId: 'L-1203-01', prep: 'Xay' },
      { productId: 'p16', qty: 1 },
    ] },
  { id: 'DH-24120312', channel: 'phone', customerId: 'c3', createdAt: '2026-12-03T06:10:00', slot: '08:00 – 09:00', fulfillment: 'delivery', status: 'completed', payment: 'owe', delivery: 'delivered', shipperId: 'u7', fee: 0, address: '88 Lý Chính Thắng, Q.3',
    lines: [
      { productId: 'p06', orderedWeight: 5000, actualWeight: 5080, lotId: 'L-1203-05', prep: 'Nguyên miếng' },
      { productId: 'p05', orderedWeight: 3000, actualWeight: 2960, lotId: 'L-1202-01', prep: 'Thái lát' },
    ] },
  { id: 'DH-24120311', channel: 'social', customerId: 'c4', createdAt: '2026-12-03T05:48:00', slot: '11:00 – 12:00', fulfillment: 'pickup', status: 'ready', payment: 'paid', delivery: 'none', shipperId: null, fee: 0, address: null,
    lines: [{ productId: 'p05', orderedWeight: 1000, actualWeight: 1010, lotId: 'L-1202-01', prep: 'Cắt steak' }] },
  { id: 'DH-24120310', channel: 'social', customerId: 'c7', createdAt: '2026-12-03T05:30:00', slot: '18:00 – 19:00', fulfillment: 'delivery', status: 'new', payment: 'unpaid', delivery: 'unassigned', shipperId: null, fee: 20000, address: '5 Hồ Xuân Hương, Q.3',
    lines: [
      { productId: 'p11', orderedWeight: 1500, actualWeight: null, lotId: null, prep: 'Chặt miếng' },
      { productId: 'p12', orderedWeight: 300, actualWeight: null, lotId: null, prep: 'Thái lát' },
    ] },
  { id: 'DH-24120309', channel: 'phone', customerId: 'c8', createdAt: '2026-12-02T20:15:00', slot: '08:00 – 09:00', fulfillment: 'delivery', status: 'failed', payment: 'cod_pending', delivery: 'failed', shipperId: 'u6', fee: 15000, address: '210 Nam Kỳ Khởi Nghĩa, Q.3', failReason: 'Khách vắng nhà, gọi không nghe máy',
    lines: [{ productId: 'p10', orderedWeight: 1000, actualWeight: 980, lotId: 'L-1202-06', prep: 'Thái lát' }] },
  { id: 'DH-24120308', channel: 'phone', customerId: 'c6', createdAt: '2026-12-02T16:00:00', slot: '06:00 – 07:00', fulfillment: 'delivery', status: 'confirmed', payment: 'unpaid', delivery: 'assigned', shipperId: 'u7', fee: 0, address: 'KCN Tân Bình',
    lines: [
      { productId: 'p09', orderedWeight: 8000, actualWeight: null, lotId: null, prep: 'Chặt miếng' },
      { productId: 'p02', orderedWeight: 6000, actualWeight: null, lotId: null, prep: 'Thái lát' },
    ] },
  { id: 'HD-POS-008812', channel: 'pos', customerId: null, createdAt: '2026-12-03T08:41:00', slot: null, fulfillment: 'counter', status: 'completed', payment: 'paid', delivery: 'none', shipperId: null, fee: 0, address: null,
    lines: [{ productId: 'p01', orderedWeight: null, actualWeight: 520, lotId: 'L-1202-04' }, { productId: 'p04', qty: 1, lotId: 'SC-1203-01' }] },
  { id: 'DH-24120207', channel: 'social', customerId: 'c1', createdAt: '2026-12-02T09:00:00', slot: '17:00 – 18:00', fulfillment: 'delivery', status: 'cancelled', payment: 'refunded', delivery: 'none', shipperId: null, fee: 15000, address: '22 Trần Quốc Thảo, Q.3', cancelReason: 'Khách đổi lịch',
    lines: [{ productId: 'p03', orderedWeight: 500, actualWeight: null, lotId: null }] },
]

// Phạm vi hiện tại: chỉ vận hành nội bộ — không có web bán hàng online. Đơn ngoài quầy do nhân viên nhập từ điện thoại / mạng xã hội.
export const CHANNELS = { pos: 'Tại quầy', phone: 'Điện thoại', social: 'Zalo / Facebook' }

// Tiện ích tra cứu
export const byId = (list, id) => list.find((x) => x.id === id)
export const productOf = (id) => byId(products, id)
export const lotOf = (id) => byId(lots, id)
export const supplierOf = (id) => byId(suppliers, id)
export const customerOf = (id) => byId(customers, id)
export const staffOf = (id) => byId(staff, id)

/** Thành tiền của một dòng đơn: theo cân thực tế nếu có, ngược lại theo đặt (tạm tính). */
export const lineAmount = (line) => {
  const p = productOf(line.productId)
  if (!p) return 0
  if (p.unit === 'kg') return Math.round(((line.actualWeight ?? line.orderedWeight ?? 0) / 1000) * p.price)
  return (line.qty ?? 1) * p.price
}
export const orderTotal = (o) => o.lines.reduce((s, l) => s + lineAmount(l), 0) + (o.fee ?? 0)
export const isOrderFinal = (o) => o.lines.every((l) => productOf(l.productId)?.unit !== 'kg' || l.actualWeight != null)
