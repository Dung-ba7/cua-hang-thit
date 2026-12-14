// Mã tự sinh từ tên tiếng Việt: "Bò nhập khẩu" → "bo-nhap-khau"; trùng thì thêm -2, -3…
export const slugOf = (text, max = 16) =>
  String(text ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, max)
    .replace(/-+$/g, '')

/** Mã chưa dùng: base, base-2, base-3… (taken: Set mã đã có, so sánh không phân biệt hoa thường) */
export function uniqueCode(base, taken, max = 20) {
  const has = (c) => taken.has(c.toLowerCase())
  const root = (base || 'ma').slice(0, max)
  if (!has(root)) return root
  for (let i = 2; ; i++) {
    const c = `${root.slice(0, max - String(i).length - 1)}-${i}`
    if (!has(c)) return c
  }
}
