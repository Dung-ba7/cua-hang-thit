// Định dạng dùng chung — luôn dùng các hàm này để hiển thị tiền, trọng lượng, ngày.
const vnd = new Intl.NumberFormat('vi-VN')

/** 1250000 -> "1.250.000 VNĐ" */
export const money = (v) => (v == null || Number.isNaN(v) ? '—' : `${vnd.format(Math.round(v))} VNĐ`)

/** Số thường có phân cách nghìn */
export const number = (v, digits = 0) =>
  v == null ? '—' : new Intl.NumberFormat('vi-VN', { maximumFractionDigits: digits, minimumFractionDigits: digits }).format(v)

/** gram -> "520 g" hoặc "1,25 kg" */
export const weight = (grams) => {
  if (grams == null) return '—'
  if (Math.abs(grams) >= 1000) return `${number(grams / 1000, 2)} kg`
  return `${number(grams)} g`
}

/** Chênh lệch % giữa đặt và thực tế */
export const diffPct = (ordered, actual) => (ordered ? ((actual - ordered) / ordered) * 100 : 0)

export const pct = (v, digits = 1) => `${v > 0 ? '+' : ''}${number(v, digits)}%`

export const date = (d) => (d ? new Date(d).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '—')
export const time = (d) => (d ? new Date(d).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : '—')
export const dateTime = (d) => (d ? `${time(d)} ${date(d)}` : '—')

/** Số ngày còn lại tới HSD (âm = đã hết hạn) */
export const daysLeft = (expiry, now = new Date('2026-12-03T09:00:00')) =>
  Math.floor((new Date(expiry).setHours(23, 59, 59) - now.getTime()) / 86400000)
