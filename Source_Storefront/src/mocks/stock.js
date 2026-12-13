// Lượng còn bán được — ảnh chụp từ back-office lúc 09:30 03/12/2026 (chưa nối backend).
// REGULAR: tồn giá thường (gram với hàng cắt, số cái với hàng đóng sẵn). Combo không có tồn riêng.
// DEALS: hàng cận hạn đang bán "giá tốt" — mỗi suất là một sản phẩm × mức giảm, kèm hạn sử dụng gần nhất.
// Đơn thường và combo chỉ lấy tồn giá thường; dòng giá tốt chỉ lấy suất giá tốt cùng mức (giống back-office).
export const REGULAR = {
  p01: 11200, p02: 0, p03: 9000, p04: 18, p05: 7000, p06: 4800, p07: 0, p08: 34,
  p09: 9400, p10: 2100, p11: 6000, p12: 2100, p13: 0, p14: 28, p15: 13, p16: 78,
}

export const DEALS = [
  { productId: 'p05', pct: 20, qty: 1800, expiry: '2026-12-10' },
  { productId: 'p01', pct: 25, qty: 5000, expiry: '2026-12-11' },
  { productId: 'p01', pct: 40, qty: 2600, expiry: '2026-12-10' },
  { productId: 'p03', pct: 25, qty: 2600, expiry: '2026-12-11' },
  { productId: 'p04', pct: 25, qty: 4, expiry: '2026-12-11' },
  { productId: 'p08', pct: 15, qty: 6, expiry: '2026-12-15' },
]

/** Ngưỡng hiện "Sắp hết": dưới 3 kg (hàng cắt) / 5 cái (đóng sẵn) / 3 set */
export const LOW = { kg: 3000, count: 5, set: 3 }
