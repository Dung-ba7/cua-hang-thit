// Mock riêng cho module ca bán hàng.

export const DENOMS = [500000, 200000, 100000, 50000, 20000, 10000, 5000, 2000, 1000]

export const COUNTERS = ['Quầy 1', 'Quầy 2']

// Ca đang mở trên quầy khác (để chặn mở trùng)
export const otherOpenShifts = [
  { id: 'CA-Q2-041', counter: 'Quầy 2', staff: 'Nguyễn Văn Bình', openedAt: '2026-12-03T07:00:00' },
]

// Bàn giao từ ca trước của từng quầy
export const previousHandover = {
  shiftId: 'CA-127',
  staff: 'Nguyễn Văn Bình',
  at: '2026-12-02T20:05:00',
  amount: 2000000,
  denominations: { 500000: 2, 200000: 3, 100000: 2, 50000: 2, 20000: 3, 10000: 3, 5000: 1, 2000: 2, 1000: 1 },
}

// Loại biến động tiền mặt trong két
export const CASH_TYPES = {
  sale_cash: { label: 'Bán hàng tiền mặt', dir: 1, tone: 'fresh' },
  topup: { label: 'Bổ sung tiền lẻ', dir: 1, tone: 'info' },
  other_in: { label: 'Thu khác', dir: 1, tone: 'info' },
  cod_in: { label: 'Nộp COD shipper', dir: 1, tone: 'cold' },
  refund: { label: 'Hoàn tiền', dir: -1, tone: 'danger' },
  expense: { label: 'Chi phát sinh', dir: -1, tone: 'warning' },
  deposit: { label: 'Nộp tiền về quỹ', dir: -1, tone: 'neutral' },
}

// Loại phiếu tạo tay (không gồm bán hàng / hoàn tiền — phát sinh tự động)
export const VOUCHER_TYPES = ['topup', 'deposit', 'expense', 'other_in', 'cod_in']

export const VOUCHER_REASONS = {
  topup: ['Đổi tiền lẻ từ quỹ cửa hàng', 'Chủ tiệm bổ sung tiền thối'],
  deposit: ['Nộp bớt tiền mặt về quỹ (vượt hạn mức két)', 'Nộp tiền cuối ca'],
  expense: ['Mua đá lạnh', 'Mua túi, bao bì', 'Phí gửi xe / vận chuyển', 'Sửa chữa nhỏ'],
  other_in: ['Thu nợ khách sỉ', 'Thu tiền bán phế phẩm (xương, mỡ)', 'Thu lại tiền tạm ứng'],
  cod_in: ['Shipper nộp COD cuối tuyến'],
}

// Bàn giao COD của shipper chờ nộp tại quầy
export const codHandovers = [
  { id: 'BG-0315', shipper: 'Võ Minh Tuấn', orders: ['DH-24120313', 'DH-24120309', 'DH-24120305'], expected: 1540000, at: '2026-12-03T09:10:00' },
  { id: 'BG-0316', shipper: 'Huỳnh Gia Bảo', orders: ['DH-24120306', 'DH-24120304'], expected: 865000, at: '2026-12-03T09:25:00' },
]

// Giao dịch điện tử chưa được ngân hàng báo có trong ca hiện tại
export const pendingElectronic = { transfer: 180000, wallet: 0 }

export const SHIFT_STATUS = {
  open: { label: 'Đang mở', tone: 'info' },
  pending: { label: 'Chờ duyệt', tone: 'warning' },
  closed: { label: 'Đã đóng', tone: 'fresh' },
  locked: { label: 'Đã khóa', tone: 'neutral' },
}

const mk = (s) => {
  const cin = s.cashIn
  const cout = s.cashOut
  const totalIn = Object.values(cin).reduce((a, b) => a + b, 0)
  const totalOut = Object.values(cout).reduce((a, b) => a + b, 0)
  const expectedCash = s.openingCash + totalIn - totalOut
  const actualCash = s.status === 'open' ? null : expectedCash + (s.diff ?? 0)
  const revenue = s.byMethod.cash + s.byMethod.transfer + s.byMethod.wallet
  return { ...s, totalIn, totalOut, expectedCash, actualCash, revenue, diff: s.status === 'open' ? null : (s.diff ?? 0) }
}

export const shiftsMock = [
  mk({
    id: 'CA-Q2-041', number: 41, counter: 'Quầy 2', staff: 'Nguyễn Văn Bình', cashHolder: 'Nguyễn Văn Bình', openedAt: '2026-12-03T07:00:00', closedAt: null, status: 'open',
    openingCash: 1500000, invoices: 14, discount: 30000, cancelled: 0, refundAmount: 0, refunds: 0,
    byMethod: { cash: 1260000, transfer: 890000, wallet: 0 }, cashIn: { sale_cash: 1260000, topup: 0, other_in: 0, cod_in: 0 }, cashOut: { refund: 0, expense: 0, deposit: 0 },
  }),
  mk({
    id: 'CA-127', number: 127, counter: 'Quầy 1', staff: 'Nguyễn Văn Bình', cashHolder: 'Nguyễn Văn Bình', openedAt: '2026-12-02T13:00:00', closedAt: '2026-12-02T20:05:00', status: 'pending',
    openingCash: 2000000, invoices: 52, discount: 180000, cancelled: 2, refunds: 1, refundAmount: 96000,
    byMethod: { cash: 6480000, transfer: 5120000, wallet: 740000 }, cashIn: { sale_cash: 6480000, topup: 0, other_in: 150000, cod_in: 2310000 }, cashOut: { refund: 96000, expense: 85000, deposit: 8000000 },
    diff: -20000, diffReason: 'Thối nhầm cho khách lúc cao điểm 18h', deposit: 739000, leave: 2000000, submittedAt: '2026-12-02T20:06:00',
    denominations: { 500000: 4, 200000: 3, 100000: 1, 50000: 0, 20000: 1, 10000: 1, 5000: 1, 2000: 2, 1000: 0 },
  }),
  mk({
    id: 'CA-126', number: 126, counter: 'Quầy 1', staff: 'Phạm Thị Lan', cashHolder: 'Phạm Thị Lan', openedAt: '2026-12-02T06:00:00', closedAt: '2026-12-02T13:00:00', status: 'closed',
    openingCash: 2000000, invoices: 61, discount: 210000, cancelled: 1, refunds: 0, refundAmount: 0,
    byMethod: { cash: 7350000, transfer: 6040000, wallet: 520000 }, cashIn: { sale_cash: 7350000, topup: 500000, other_in: 0, cod_in: 1245000 }, cashOut: { refund: 0, expense: 120000, deposit: 6000000 },
    diff: 0, deposit: 2975000, leave: 2000000, approver: 'Trần Văn Phúc', approvedAt: '2026-12-02T13:20:00',
  }),
  mk({
    id: 'CA-Q2-040', number: 40, counter: 'Quầy 2', staff: 'Nguyễn Văn Bình', cashHolder: 'Nguyễn Văn Bình', openedAt: '2026-12-01T13:00:00', closedAt: '2026-12-01T20:10:00', status: 'locked',
    openingCash: 1500000, invoices: 38, discount: 95000, cancelled: 0, refunds: 1, refundAmount: 64000,
    byMethod: { cash: 4210000, transfer: 3380000, wallet: 260000 }, cashIn: { sale_cash: 4210000, topup: 0, other_in: 0, cod_in: 980000 }, cashOut: { refund: 64000, expense: 0, deposit: 4500000 },
    diff: 10000, diffReason: 'Khách không lấy tiền thối', deposit: 636000, leave: 1500000, approver: 'Trần Văn Phúc', approvedAt: '2026-12-01T20:30:00',
  }),
  mk({
    id: 'CA-124', number: 124, counter: 'Quầy 1', staff: 'Phạm Thị Lan', cashHolder: 'Phạm Thị Lan', openedAt: '2026-12-01T06:00:00', closedAt: '2026-12-01T13:00:00', status: 'locked',
    openingCash: 2000000, invoices: 57, discount: 160000, cancelled: 1, refunds: 0, refundAmount: 0,
    byMethod: { cash: 6920000, transfer: 5410000, wallet: 380000 }, cashIn: { sale_cash: 6920000, topup: 0, other_in: 0, cod_in: 0 }, cashOut: { refund: 0, expense: 150000, deposit: 5000000 },
    diff: 0, deposit: 1770000, leave: 2000000, approver: 'Trần Văn Phúc', approvedAt: '2026-12-01T13:15:00',
  }),
]

export const DIFF_REASONS = ['Thối nhầm cho khách', 'Khách không lấy tiền thối', 'Nhận nhầm tiền giả / rách', 'Quên ghi phiếu chi', 'Chưa xác định — cần kiểm tra camera']
