// Đồng hồ demo dùng chung: "bây giờ" bắt đầu lúc 09:30 ngày 03/12/2026 và chạy theo thời gian thật.
import { calendarDaysLeft } from '@freshmeat/clearance'
const BASE = new Date('2026-12-03T09:30:00').getTime()
const LOADED = Date.now()
export const nowDate = () => new Date(BASE + (Date.now() - LOADED))
const pad = (n) => String(n).padStart(2, '0')
/** Thời điểm hiện tại dạng giờ địa phương (không 'Z') để so ngày ổn định theo múi giờ */
export const nowIso = () => {
  const d = nowDate()
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}
/** Số phút từ thời điểm iso đến "bây giờ" */
export const minutesSince = (iso) => Math.max(0, Math.round((nowDate().getTime() - new Date(iso).getTime()) / 60000))
/** Ngày hôm nay dạng 'YYYY-MM-DD' theo đồng hồ demo */
export const todayIso = () => nowIso().slice(0, 10)
/** Cộng n ngày vào ngày 'YYYY-MM-DD' */
export const addDays = (isoDate, n) => {
  const d = new Date(`${isoDate}T12:00:00`)
  d.setDate(d.getDate() + n)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
/** Số ngày còn tới hết hạn sử dụng (tính hết ngày `expiry`): 0 = hết hạn cuối hôm nay, âm = đã quá hạn */
export const daysLeft = (expiry) => calendarDaysLeft(expiry, todayIso())
