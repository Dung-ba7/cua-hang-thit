// Cột DATE của SQL Server đọc ra thành Date lúc 00:00 giờ máy; trả cho FE dạng 'YYYY-MM-DD' để không bị lệch ngày theo múi giờ.
export const dateOnly = (d) => {
  if (!d) return null
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
