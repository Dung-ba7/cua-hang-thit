// Lượng còn bán được — ảnh chụp từ back-office lúc 09:30 03/12/2026 (chưa nối backend).
// REGULAR: tồn giá thường (gram với hàng cắt, số cái với hàng đóng sẵn). Combo không có tồn riêng.
// DEALS: hàng cận hạn đang bán "giá tốt" — mỗi suất là một sản phẩm × mức giảm, kèm hạn sử dụng gần nhất.
// Đơn thường và combo chỉ lấy tồn giá thường; dòng giá tốt chỉ lấy suất giá tốt cùng mức (giống back-office).
export const REGULAR = {
  p01: 15000, p02: 0, p03: 12600, p04: 18, p05: 8000, p06: 8800, p07: 0, p08: 30,
  p09: 10400, p10: 0, p11: 6000, p12: 0, p13: 0, p14: 20, p15: 16, p16: 80,
}

export const DEALS = [
  { productId: 'p05', pct: 20, qty: 1800, expiry: '2026-12-03' },
  { productId: 'p12', pct: 40, qty: 2100, expiry: '2026-12-03' },
  { productId: 'p01', pct: 25, qty: 7600, expiry: '2026-12-04' },
  { productId: 'p10', pct: 25, qty: 2000, expiry: '2026-12-04' },
  { productId: 'p14', pct: 25, qty: 10, expiry: '2026-12-04' },
  { productId: 'p04', pct: 25, qty: 6, expiry: '2026-12-04' },
  { productId: 'p08', pct: 15, qty: 12, expiry: '2026-12-08' },
]

/** Ngưỡng hiện "Sắp hết": dưới 3 kg (hàng cắt) / 5 cái (đóng sẵn) / 3 set */
export const LOW = { kg: 3000, count: 5, set: 3 }
