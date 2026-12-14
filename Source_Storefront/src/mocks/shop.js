// Cấu hình bán hàng phía khách (chưa nối backend): khu vực giao, khung giờ, thanh toán, mã giảm giá, chính sách.

/** Khu vực giao & phí. Ngoài danh sách = ngoài vùng phục vụ (bán kính ~5 km quanh Hòa Lạc). */
export const ZONES = [
  { id: 'hl', name: 'Thạch Hòa', fee: 15000, eta: '45–60 phút' },
  { id: 'tx', name: 'Tân Xã', fee: 20000, eta: '60 phút' },
  { id: 'cnc', name: 'Khu CNC Hòa Lạc', fee: 20000, eta: '60 phút' },
  { id: 'by', name: 'Bình Yên', fee: 20000, eta: '60 phút' },
  { id: 'hb', name: 'Hạ Bằng', fee: 30000, eta: '60–90 phút' },
  { id: 'pc', name: 'Phú Cát', fee: 30000, eta: '60–90 phút' },
]
/** Miễn phí giao cho đơn từ mức này (trước giảm giá) */
export const FREE_SHIP_FROM = 500000

/** Khung giờ giao / nhận trong ngày. Hôm nay chỉ đặt được khung bắt đầu sau "bây giờ" + LEAD_MINUTES. */
export const SLOTS = [
  { id: '05', label: '05:00 – 06:00', start: '05:00' },
  { id: '06', label: '06:00 – 07:00', start: '06:00' },
  { id: '07', label: '07:00 – 08:00', start: '07:00' },
  { id: '08', label: '08:00 – 09:00', start: '08:00' },
  { id: '10', label: '10:00 – 11:00', start: '10:00' },
  { id: '11', label: '11:00 – 12:00', start: '11:00' },
  { id: '14', label: '14:00 – 15:00', start: '14:00' },
  { id: '16', label: '16:00 – 17:00', start: '16:00' },
  { id: '17', label: '17:00 – 18:00', start: '17:00' },
  { id: '18', label: '18:00 – 19:00', start: '18:00' },
]
export const LEAD_MINUTES = 90
/** Khung đã kín (demo): `${ngày}_${slotId}` */
export const FULL_SLOTS = ['2026-12-03_17']

export const PAY_METHODS = {
  cod: { label: 'Thanh toán khi nhận hàng (COD)', short: 'COD', hint: 'Trả tiền mặt hoặc chuyển khoản cho shipper' },
  vietqr: { label: 'Chuyển khoản VietQR', short: 'VietQR', hint: 'Quét mã QR sau khi đặt — đơn được xác nhận khi nhận tiền' },
}
export const BANK = { bank: 'Vietcombank', account: '0071 0012 34567', holder: 'CONG TY TNHH FRESHMEAT', bin: '970436' }

/**
 * Mã giảm giá: type 'percent' (giảm % tối đa max) | 'freeship'. min = giá trị hàng tối thiểu.
 * Không áp cho dòng giá tốt (hàng cận hạn đã giảm).
 */
export const PROMO_CODES = [
  { code: 'FRESH10', type: 'percent', value: 10, max: 30000, min: 300000, desc: 'Giảm 10% (tối đa 30.000 ₫) cho đơn từ 300.000 ₫' },
  { code: 'FREESHIP', type: 'freeship', min: 250000, desc: 'Miễn phí giao cho đơn từ 250.000 ₫' },
  { code: 'LAU50', type: 'fixed', value: 50000, min: 0, combo: true, desc: 'Giảm 50.000 ₫ khi đơn có set lẩu / combo' },
]

export const POLICIES = [
  { id: 'giao-hang', title: 'Giao hàng', items: ['Giao trong ngày theo khung giờ bạn chọn, khu vực Hòa Lạc và lân cận (~5 km).', 'Phí giao 15.000–30.000 ₫ theo khu vực; miễn phí cho đơn từ 500.000 ₫.', 'Thịt được đóng túi kín, kèm đá gel giữ lạnh trong suốt quãng đường.'] },
  { id: 'doi-tra', title: 'Đổi trả', items: ['Nhận đổi / hoàn tiền trong 24 giờ nếu thịt có mùi lạ, đổi màu hoặc sai quy cách.', 'Chụp ảnh sản phẩm và gửi qua Zalo hoặc hotline để được xử lý nhanh.', 'Hàng “giá tốt” (cận hạn) vẫn được đổi trả nếu đã quá hạn hoặc hư hỏng khi nhận.'] },
  { id: 'huy-don', title: 'Hủy đơn', items: ['Hủy miễn phí khi đơn chưa được cửa hàng xác nhận.', 'Đơn đã cắt / sơ chế theo yêu cầu: thu phí 30% giá trị dòng đã sơ chế.', 'Đơn đang giao không hủy được — xử lý như đổi trả.'] },
  { id: 'gia-tot', title: 'Hàng giá tốt', items: ['Hàng cận hạn còn 1–2 ngày giảm 25%, hết hạn cuối hôm nay giảm 40%.', 'Hạn sử dụng ghi rõ trên từng sản phẩm — nên chế biến trong ngày. Không bán hàng quá hạn.', 'Mã giảm giá không áp dụng cho hàng giá tốt.'] },
]
