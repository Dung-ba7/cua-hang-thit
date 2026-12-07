// Mock riêng cho module POS.
import { lots } from '@/mocks/data'

// Lô bổ sung để quầy có hàng bán (lô gốc của Nạc vai đang bị thu hồi).
export const extraLots = [
  { id: 'L-1203-09', productId: 'p02', supplierId: 's1', supplierLot: 'DN-88220', receivedAt: '2026-12-03', producedAt: '2026-12-02', expiry: '2026-12-06', qty: 6400, reserved: 700, location: 'Kho mát A1', storage: 'chilled', status: 'active', parent: null },
  { id: 'L-1203-08', productId: 'p11', supplierId: 's3', supplierLot: 'LA-5530', receivedAt: '2026-12-03', producedAt: '2026-12-03', expiry: '2026-12-05', qty: 9600, reserved: 3000, location: 'Kho mát A3', storage: 'chilled', status: 'active', parent: null },
]
export const posLots = [...lots, ...extraLots]
export const posLotOf = (id) => posLots.find((l) => l.id === id)

// Hàng không quản lý theo lô (gia vị, bao bì…)
export const nonLotStock = { p16: 86 }

// Tem gói cân sẵn: quét mã → sản phẩm + lô + trọng lượng
export const packTags = {
  'PK-1203-0142': { productId: 'p03', lotId: 'L-1203-02', weight: 735 },
  'PK-1203-0143': { productId: 'p01', lotId: 'L-1203-01', weight: 480 },
  'PK-1203-0151': { productId: 'p05', lotId: 'L-1202-01', weight: 320 },
  'PK-1203-0157': { productId: 'p09', lotId: 'L-1203-03', weight: 610 },
  'PK-1203-0160': { productId: 'p06', lotId: 'L-1203-05', weight: 545 },
  'PK-1201-0017': { productId: 'p02', lotId: 'L-1201-07', weight: 400 },
}

// Bì bao bì
export const TARES = [
  { id: 'none', label: 'Không trừ bì', grams: 0 },
  { id: 'bag', label: 'Túi PE', grams: 5 },
  { id: 'tray', label: 'Khay xốp', grams: 15 },
  { id: 'box', label: 'Hộp nhựa', grams: 25 },
]

export const DISCOUNT_LIMIT_PCT = 5 // hạn mức giảm giá của nhân viên (% tạm tính)

export const DISCOUNT_REASONS = ['Khách quen', 'Hàng gần hết hạn', 'Chương trình khuyến mãi', 'Bù chênh lệch cân', 'Khác']

export const WALLETS = [
  { id: 'momo', label: 'MoMo' },
  { id: 'zalopay', label: 'ZaloPay' },
  { id: 'vnpay', label: 'VNPay QR' },
  { id: 'card', label: 'Thẻ ngân hàng (máy POS)' },
]

export const BANK = { name: 'Vietcombank', bin: '970436', account: '0071 0001 23456', holder: 'CONG TY TNHH FRESHMEAT' }

export const PAY_METHODS = {
  cash: 'Tiền mặt',
  transfer: 'Chuyển khoản / VietQR',
  wallet: 'Ví / thẻ',
}

// Hóa đơn POS gần đây (dùng cho đổi trả). Dòng: weight (g) cho hàng cân; qty cho hàng đếm.
export const recentInvoices = [
  {
    id: 'HD-POS-008812', at: '2026-12-03T08:41:00', staff: 'Phạm Thị Lan', counter: 'Quầy 1', shiftId: 'CA-128', customerId: null,
    payments: [{ method: 'cash', amount: 133800 }],
    lines: [
      { key: 'a', productId: 'p01', lotId: 'L-1202-04', weight: 520, price: 165000, amount: 85800 },
      { key: 'b', productId: 'p04', lotId: 'SC-1203-01', qty: 1, price: 48000, amount: 48000 },
    ],
  },
  {
    id: 'HD-POS-008809', at: '2026-12-03T08:22:00', staff: 'Phạm Thị Lan', counter: 'Quầy 1', shiftId: 'CA-128', customerId: 'c2',
    payments: [{ method: 'transfer', amount: 382900 }],
    lines: [
      { key: 'a', productId: 'p05', lotId: 'L-1202-01', weight: 610, price: 420000, amount: 256200 },
      { key: 'b', productId: 'p09', lotId: 'L-1203-03', weight: 790, price: 135000, amount: 106700 },
      { key: 'c', productId: 'p16', qty: 1, price: 15000, amount: 15000 },
    ],
  },
  {
    id: 'HD-POS-008801', at: '2026-12-03T07:35:00', staff: 'Phạm Thị Lan', counter: 'Quầy 1', shiftId: 'CA-128', customerId: 'c5',
    payments: [{ method: 'cash', amount: 357000 }],
    lines: [
      { key: 'a', productId: 'p14', lotId: 'SC-1203-02', qty: 2, price: 89000, amount: 178000 },
      { key: 'b', productId: 'p03', lotId: 'L-1203-02', weight: 855, price: 210000, amount: 179600 },
    ],
  },
  {
    id: 'HD-POS-008790', at: '2026-12-03T06:48:00', staff: 'Phạm Thị Lan', counter: 'Quầy 1', shiftId: 'CA-128', customerId: null,
    payments: [{ method: 'cash', amount: 263000 }],
    returned: { b: 1 },
    lines: [
      { key: 'a', productId: 'p06', lotId: 'L-1203-05', weight: 610, price: 285000, amount: 173900 },
      { key: 'b', productId: 'p14', lotId: 'SC-1203-02', qty: 1, price: 89000, amount: 89000 },
    ],
  },
  {
    id: 'HD-POS-008741', at: '2026-12-02T17:12:00', staff: 'Nguyễn Văn Bình', counter: 'Quầy 1', shiftId: 'CA-127', customerId: 'c1',
    payments: [{ method: 'wallet', amount: 495600, provider: 'MoMo' }],
    lines: [{ key: 'a', productId: 'p05', lotId: 'L-1202-01', weight: 1180, price: 420000, amount: 495600 }],
  },
]

export const RETURN_REASONS = ['Hàng không đạt chất lượng (mùi, màu)', 'Cân thiếu / sai trọng lượng', 'Sai sản phẩm', 'Khách đổi ý (còn nguyên tem)', 'Khác']
