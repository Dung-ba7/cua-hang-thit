// Tài khoản mẫu có sẵn trong database (dữ liệu mẫu của FreshMeat_full.sql) — dùng cho nút "Đăng nhập nhanh".
// Mỗi vai trò một tài khoản; tất cả dùng chung mật khẩu mẫu.
export const DEMO_PASSWORD = 'FreshMeat@123'
export const DEMO_ACCOUNTS = [
  { id: 'admin', name: 'Lý Minh Khang', role: 'admin', phone: '0903000999', email: 'admin@freshmeat.vn' },
  { id: 'owner', name: 'Trần Văn Phúc', role: 'owner', phone: '0903000111', email: 'phuc@freshmeat.vn' },
  { id: 'staff', name: 'Lê Thị Hòa', role: 'staff', phone: '0903000222', email: 'hoa@freshmeat.vn' },
  { id: 'shipper', name: 'Võ Minh Tuấn', role: 'shipper', phone: '0903000666', email: 'tuan@freshmeat.vn' },
]
