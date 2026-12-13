// Quy tắc cận hạn dùng chung cho backend, storefront và web quản trị.
export const DEFAULT_CLEARANCE_TIERS = Object.freeze([
  Object.freeze({ days: 2, pct: 25 }), Object.freeze({ days: 0, pct: 40 }),
])

/** Ngày lịch, giống DATEDIFF(DAY) của SQL: hôm nay = 0; hôm qua = -1. */
export function calendarDaysLeft(expiry, today) {
  const dayNumber = (value) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value ?? '')) return NaN
    const [year, month, day] = value.split('-').map(Number)
    const time = Date.UTC(year, month - 1, day)
    return new Date(time).toISOString().slice(0, 10) === value ? time / 86400000 : NaN
  }
  return dayNumber(expiry) - dayNumber(today)
}

/** Mức gấp hơn luôn được xét trước, hàng quá hạn không được giảm để bán tiếp. */
export function discountForDays(daysLeft, tiers = DEFAULT_CLEARANCE_TIERS) {
  if (!Number.isInteger(daysLeft) || daysLeft < 0) return 0
  return [...tiers].sort((a, b) => a.days - b.days).find((tier) => daysLeft <= tier.days)?.pct ?? 0
}
