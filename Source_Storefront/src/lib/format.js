// Định dạng dùng chung — luôn dùng các hàm này để hiển thị tiền, trọng lượng, ngày.
const vnd = new Intl.NumberFormat('vi-VN')

/** 1250000 -> "1.250.000 ₫" */
export const money = (v) => (v == null || Number.isNaN(v) ? '—' : `${vnd.format(Math.round(v))} ₫`)

/** 165000 -> "165k" (nhãn ngắn) */
export const moneyShort = (v) => (v >= 1000 ? `${vnd.format(Math.round(v / 1000))}k` : vnd.format(v))

export const number = (v, digits = 0) =>
  v == null ? '—' : new Intl.NumberFormat('vi-VN', { maximumFractionDigits: digits, minimumFractionDigits: digits }).format(v)

/** gram -> "520 g" hoặc "1,25 kg" */
export const weight = (grams) => {
  if (grams == null) return '—'
  if (Math.abs(grams) >= 1000) return `${number(grams / 1000, grams % 1000 ? (grams % 100 ? 2 : 1) : 0)} kg`
  return `${number(grams)} g`
}

// Tự định dạng (toLocaleDateString('vi-VN') ra "04-12" trên Chromium)
const pad2 = (n) => String(n).padStart(2, '0')
const toDate = (d) => (typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) ? new Date(`${d}T12:00:00`) : new Date(d))
/** "04/12/2026" */
export const date = (d) => {
  if (!d) return '—'
  const x = toDate(d)
  return `${pad2(x.getDate())}/${pad2(x.getMonth() + 1)}/${x.getFullYear()}`
}
/** "04/12" */
export const dayMonth = (d) => {
  if (!d) return '—'
  const x = toDate(d)
  return `${pad2(x.getDate())}/${pad2(x.getMonth() + 1)}`
}
/** "09:30" */
export const time = (d) => {
  if (!d) return '—'
  const x = toDate(d)
  return `${pad2(x.getHours())}:${pad2(x.getMinutes())}`
}
export const dateTime = (d) => (d ? `${time(d)} ${date(d)}` : '—')

/** "0912 345 678" -> "0912345678" */
export const normalizePhone = (s) => String(s ?? '').replace(/\D/g, '')
export const isPhone = (s) => /^0\d{9}$/.test(normalizePhone(s))

/** Nhãn hạn dùng cho hàng giá tốt: "HSD hôm nay" / "HSD 04/12 · còn 1 ngày" (cần daysLeft tính sẵn) */
export const expiryLabel = (expiry, left) => (left <= 0 ? 'HSD hết hôm nay' : `HSD ${dayMonth(expiry)} · còn ${left} ngày`)

/** Lượng còn: gram → "7,6 kg"; đếm → "12 khay" */
export const stockText = (product, amount, unitName) => (product.type === 'cut' ? weight(amount) : `${number(amount)} ${unitName}`)
