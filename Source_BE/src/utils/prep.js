// Cách sơ chế của hàng cắt cố định toàn hệ thống (thay cho PrepOptions nhập tay theo từng sản phẩm).
// Chọn "Nguyên tảng" = không sơ chế → dòng đơn không ghi PrepNote, nên báo cáo "chờ sơ chế" không đếm nhầm.
export const PREP_NONE = 'Nguyên tảng'
export const PREP_OPTIONS = [PREP_NONE, 'Thái miếng']

/**
 * Giá trị ghi vào OrderItems.PrepNote: chỉ giữ cách sơ chế hợp lệ (không phân biệt hoa thường).
 * "Nguyên tảng" hoặc giá trị lạ (giỏ hàng cũ còn lưu "Thái lát"…) → NULL.
 */
export const prepNoteOf = (value) => {
  const v = typeof value === 'string' ? value.trim() : ''
  if (!v || v.toLowerCase() === PREP_NONE.toLowerCase()) return null
  return PREP_OPTIONS.find((o) => o.toLowerCase() === v.toLowerCase()) ?? null
}
