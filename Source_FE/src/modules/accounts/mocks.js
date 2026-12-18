// Hằng số hiển thị của module tài khoản nhân viên — dữ liệu thật lấy qua backend (xem api.js).

export const ROLE_TONE = { admin: 'info', owner: 'primary', staff: 'neutral', shipper: 'cold' }

export const STAFF_STATUS = {
  active: { label: 'Đang làm', tone: 'fresh' },
  inactive: { label: 'Nghỉ', tone: 'neutral' },
  invited: { label: 'Đã mời', tone: 'warning' },
}
