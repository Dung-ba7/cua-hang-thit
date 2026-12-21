export const PRODUCT_DOCUMENTS = {
  originVeterinaryDocumentUrl: 'Nguồn gốc và kiểm soát thú y',
  foodSafetyCertificateUrl: 'Giấy chứng nhận an toàn thực phẩm',
}

export const DOCUMENT_URL_LIMIT = 2048
const DOCUMENT_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
export const DOCUMENT_ACCEPT = DOCUMENT_MIME_TYPES.join(',')
const DOCUMENT_SIZE_LIMIT = 5 * 1024 * 1024

export function documentFileError(file) {
  if (!DOCUMENT_MIME_TYPES.includes(file.type)) return 'Chỉ chấp nhận tệp JPG, PNG, WebP hoặc PDF'
  if (file.size === 0 || file.size > DOCUMENT_SIZE_LIMIT) return 'Tệp không được rỗng hoặc lớn hơn 5 MiB'
}

export function documentHref(value) {
  const url = typeof value === 'string' ? value.trim() : ''
  if (url.length > DOCUMENT_URL_LIMIT || /[\s\\]/.test(url) || !/^https?:\/\/[^/?#]/i.test(url) || !URL.canParse(url)) return null
  const parsed = new URL(url)
  return parsed.username || parsed.password ? null : url
}

export const documentsFromProduct = (product) =>
  Object.fromEntries(Object.keys(PRODUCT_DOCUMENTS).map((field) => [field, product?.[field] ?? '']))

export const documentsToBody = (form) =>
  Object.fromEntries(Object.keys(PRODUCT_DOCUMENTS).map((field) => [field, form[field].trim() || null]))

