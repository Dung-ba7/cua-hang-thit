// Tải ảnh sản phẩm có giấy phép, lưu MinIO và cập nhật sản phẩm chưa có ảnh.
import { readFile } from 'node:fs/promises'
import { Client } from 'minio'
import { config } from '../src/config.js'
import { knex } from '../src/db/knex.js'

const specifications = JSON.parse(await readFile(new URL('./product-images.json', import.meta.url), 'utf8'))
const storage = new Client({
  endPoint: config.minio.endPoint, port: config.minio.port, useSSL: config.minio.useSSL,
  accessKey: config.minio.accessKey, secretKey: config.minio.secretKey,
})
const bucket = config.minio.bucket
const publicBase = `${config.minio.publicUrl}/${bucket}/products/`
const headers = { 'User-Agent': 'FreshMeat/1.0 (product illustration seeder)' }
const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]))

async function getResponse(url) {
  const response = await fetch(url, { headers, signal: AbortSignal.timeout(60_000) })
  if (!response.ok) throw new Error(`HTTP ${response.status}: ${url}`)
  return response
}

async function seed() {
  if (!(await storage.bucketExists(bucket))) await storage.makeBucket(bucket)
  // Chỉ public-read ảnh và trang ghi công; không cấp quyền upload/xóa ẩn danh.
  await storage.setBucketPolicy(bucket, JSON.stringify({ Version: '2012-10-17', Statement: [{
    Effect: 'Allow', Principal: { AWS: ['*'] }, Action: ['s3:GetObject'], Resource: [`arn:aws:s3:::${bucket}/*`],
  }] }))
  const attribution = []
  const uploads = []
  for (const specification of specifications) {
    const product = await knex('Products').where('Sku', specification.sku).first('ProductId', 'ProductName', 'ImageUrl')
    if (!product) throw new Error(`Không có SKU ${specification.sku}`)
    const objectName = `products/${specification.sku.toLowerCase()}.jpg`
    const imageUrl = `${config.minio.publicUrl}/${bucket}/${objectName}`
    if (product.ImageUrl && product.ImageUrl !== imageUrl) {
      console.log(`Giữ ảnh hiện có: ${specification.sku}`)
      continue
    }
    const image = specification
    const response = await getResponse(image.url)
    const contentType = response.headers.get('content-type')?.split(';')[0]
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(contentType)) throw new Error(`Định dạng không hỗ trợ: ${specification.sku} ${contentType}`)
    const bytes = Buffer.from(await response.arrayBuffer())
    if (bytes.length < 5000 || bytes.length > 25_000_000) throw new Error(`Kích thước ảnh không hợp lệ: ${specification.sku}`)
    await storage.putObject(bucket, objectName, bytes, bytes.length, { 'Content-Type': contentType, 'Cache-Control': 'public, max-age=86400' })
    attribution.push({ sku: specification.sku, name: product.ProductName, title: image.title, creator: image.creator,
      license: image.license, version: image.license_version, source: image.foreign_landing_url, original: image.url,
      licenseUrl: image.license === 'cc0' ? 'https://creativecommons.org/publicdomain/zero/1.0/' : image.license === 'pdm' ? 'https://creativecommons.org/publicdomain/mark/1.0/' : `https://creativecommons.org/licenses/${image.license}/${image.license_version}/`,
      imageUrl, changes: 'Ảnh gốc; giao diện hiển thị cắt khung bằng object-fit: cover.' })
    uploads.push({ productId: product.ProductId, imageUrl })
    console.log(`✓ ${specification.sku}: ${image.title} → ${imageUrl}`)
  }
  const rows = attribution.map((item) => `<article><h2>${escapeHtml(item.name)}</h2><img loading="lazy" src="${escapeHtml(item.imageUrl)}" alt="${escapeHtml(item.name)}"><p>${escapeHtml(item.title)} — ${escapeHtml(item.creator ?? 'Tác giả tại trang nguồn')}. <a href="${escapeHtml(item.source)}">Nguồn ảnh</a> · <a href="${escapeHtml(item.licenseUrl)}">${escapeHtml(item.license.toUpperCase())} ${escapeHtml(item.version)}</a></p><p>${escapeHtml(item.changes)}</p></article>`).join('')
  const html = `<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Nguồn ảnh sản phẩm FreshMeat</title><style>body{font:16px system-ui;margin:24px;color:#292524}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:24px}img{width:100%;height:220px;object-fit:cover}h2{font-size:18px}article{border:1px solid #ddd;padding:16px;border-radius:12px}a{color:#b91c1c}</style><h1>Nguồn ảnh sản phẩm FreshMeat</h1><p>Ảnh minh họa sản phẩm. Thông tin tác giả, nguồn gốc và giấy phép của từng ảnh được liệt kê dưới đây.</p><main>${rows}</main></html>`
  for (const [name, contents, type] of [['attribution.json', JSON.stringify(attribution, null, 2), 'application/json'], ['attribution.html', html, 'text/html']]) {
    const data = Buffer.from(contents)
    await storage.putObject(bucket, `products/${name}`, data, data.length, { 'Content-Type': `${type}; charset=utf-8` })
  }
  // Chỉ cập nhật database khi toàn bộ ảnh và ghi công đã upload thành công.
  await knex.transaction(async (transaction) => {
    for (const upload of uploads) await transaction('Products').where('ProductId', upload.productId).update({ ImageUrl: upload.imageUrl })
  })
  console.log(`Đã cập nhật ${uploads.length} ảnh sản phẩm. Nguồn ảnh: ${publicBase}attribution.html`)
}

seed().catch((error) => { console.error(error); process.exitCode = 1 }).finally(() => knex.destroy())
