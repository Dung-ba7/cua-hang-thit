// Hằng số & hàm thuần của module cửa hàng (thông tin & cấu hình).

export const STORE_STATUS = {
  active: { label: 'Đang hoạt động', tone: 'fresh' },
  setup: { label: 'Đang thiết lập', tone: 'warning' },
  paused: { label: 'Tạm ngưng', tone: 'neutral' },
}

/** Giá trị ô nhập dạng số: bỏ ký tự không phải số, rỗng → 0. */
export const intOf = (v) => parseInt(String(v).replace(/\D/g, ''), 10) || 0

/** Giá trị ô nhập dạng số thập phân (km): chấp nhận dấu phẩy, rỗng → 0. */
export const decOf = (v) => parseFloat(String(v).replace(',', '.')) || 0

/** "05:00:00" → "05:00" — input type="time" chỉ nhận HH:MM. */
export const hhmm = (v) => {
  const m = /^(\d{1,2}):(\d{2})/.exec(String(v ?? ''))
  return m ? `${m[1].padStart(2, '0')}:${m[2]}` : ''
}

/** Chỉ giữ các key cho trước — dùng để PUT đúng nhóm trường của từng tab. */
export const pick = (obj, keys) => Object.fromEntries(keys.filter((k) => k in (obj ?? {})).map((k) => [k, obj[k]]))

/** Trường của vùng giao được sửa qua PUT /store-settings/zones/:id — mã vùng bất biến, không xóa vùng. */
export const ZONE_FIELDS = ['name', 'fee', 'etaText', 'isActive']

/** Vùng giao về dạng chuẩn của UI: { id, code, name, fee, etaText, isActive }. */
export const zoneOf = (z) => ({
  id: z?.id,
  code: z?.code ?? '',
  name: z?.name ?? '',
  fee: Number(z?.fee) || 0,
  etaText: z?.etaText ?? '',
  isActive: !!z?.isActive,
})
