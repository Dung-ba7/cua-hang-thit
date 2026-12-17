import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'

const vite = await createServer({ optimizeDeps: { noDiscovery: true }, server: { middlewareMode: true, ws: false, watch: null } })
after(() => vite.close())
const { productsApi, toProduct } = await vite.ssrLoadModule('/src/modules/catalog/api.js')
const { documentHref, documentsFromProduct, documentsToBody } = await vite.ssrLoadModule('/src/modules/catalog/documents.js')
const { default: ProductDocuments } = await vite.ssrLoadModule('/src/modules/catalog/components/ProductDocuments.jsx')

const originField = 'originVeterinaryDocumentUrl'
const safetyField = 'foodSafetyCertificateUrl'
const uploadedPath = 'http://localhost:9000/freshmeat/products/documents/certificate.pdf'

test('mapper giữ cả hai URL và gửi null khi xóa tài liệu', () => {
  const dto = toProduct({ type: 'pack', options: [], [originField]: 'https://example.com/origin.pdf', [safetyField]: uploadedPath })
  const form = documentsFromProduct(dto)
  assert.deepEqual(form, { [originField]: dto[originField], [safetyField]: uploadedPath })
  assert.deepEqual(documentsToBody(documentsFromProduct()), { [originField]: null, [safetyField]: null })
  assert.deepEqual(documentsToBody({ ...form, [originField]: ` ${form[originField]} `, [safetyField]: '' }), {
    [originField]: dto[originField],
    [safetyField]: null,
  })
})

test('URL công khai chỉ nhận HTTP(S) tối đa 2048 ký tự và không nhúng thông tin đăng nhập', () => {
  const url = 'https://example.com/'.padEnd(2048, 'a')
  assert.equal(documentHref(url), url)
  assert.equal(documentHref(' http://example.com/file.pdf '), 'http://example.com/file.pdf')
  assert.equal(documentHref(`${url}a`), null)
  assert.equal(documentHref(uploadedPath), uploadedPath)
  assert.equal(documentHref('/certificate.pdf'), null)
  assert.equal(documentHref('https://user:password@example.com/certificate.pdf'), null)
  for (const invalid of ['', 'https:', 'https:///bad', 'https://', 'javascript:alert(1)', 'data:application/pdf,abc', '//external.example/file', '/\\external.example/file', '/\n/external.example/file', 'https://bad host']) {
    assert.equal(documentHref(invalid), null, invalid)
  }
})

test('chế độ chỉ xem hiện liên kết an toàn nhưng không hiện ô nhập hoặc tải tệp', () => {
  const product = { [originField]: 'javascript:alert(1)', [safetyField]: uploadedPath }
  const props = { form: documentsFromProduct(product), errors: {}, set: () => () => {} }
  const readOnly = renderToStaticMarkup(createElement(ProductDocuments, { ...props, lock: true }))
  assert.match(readOnly, /certificate\.pdf" target="_blank" rel="noopener noreferrer"/)
  assert.match(readOnly, /Không thể mở liên kết/)
  assert.doesNotMatch(readOnly, /javascript:|<input/)
  const editing = renderToStaticMarkup(createElement(ProductDocuments, { ...props, uploadingDocument: safetyField }))
  assert.equal((editing.match(/type="file"[^>]*disabled/g) ?? []).length, 2)
  assert.equal((editing.match(/maxLength="2048"/g) ?? []).length, 2)
  assert.match(editing, /Đang tải tệp lên/)
  assert.match(editing, /công khai/)
})

test('tải tệp dùng POST xác thực với File thô và đúng MIME; không ghi sản phẩm', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({ url: uploadedPath }))
  t.mock.getter(globalThis, 'localStorage', () => ({ getItem: () => 'test-token' }))
  const types = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
  for (const type of types) {
    const file = new File([new Uint8Array(5 * 1024 * 1024)], 'document', { type })
    assert.equal(await productsApi.uploadDocument(file), uploadedPath)
    const [path, request] = globalThis.fetch.mock.calls.at(-1).arguments
    assert.match(path, /\/api\/products\/documents$/)
    assert.equal(request.method, 'POST')
    assert.deepEqual(request.headers, { 'Content-Type': type, Authorization: 'Bearer test-token' })
    assert.equal(request.body, file)
  }
  for (const [size, type] of [[5 * 1024 * 1024 + 1, 'application/pdf'], [1, 'image/gif'], [0, 'image/png']]) {
    await assert.rejects(productsApi.uploadDocument(new File([new Uint8Array(size)], 'document', { type })))
  }
  assert.equal(globalThis.fetch.mock.callCount(), types.length)

  globalThis.fetch.mock.mockImplementation(async () => Response.json({ url: '//unsafe.example/file' }))
  await assert.rejects(productsApi.uploadDocument(new File(['document'], 'document.pdf', { type: 'application/pdf' })), /liên kết tài liệu hợp lệ/)
  globalThis.fetch.mock.mockImplementation(async () => Response.json({ type: 'pack', options: [] }))
  const payload = { [originField]: null, [safetyField]: uploadedPath }
  await productsApi.update(1, payload)
  const [, request] = globalThis.fetch.mock.calls.at(-1).arguments
  assert.equal(request.headers['Content-Type'], 'application/json')
  assert.equal(request.body, JSON.stringify(payload))
})
