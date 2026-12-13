// Nạp bộ ảnh minh họa bán lẻ được tạo bằng AI vào MinIO, giữ bản sao URL cũ để khôi phục.
import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { Client } from 'minio'
import { config } from '../src/config.js'
import { knex } from '../src/db/knex.js'

const manifest = JSON.parse(await readFile(new URL('../assets/retail-products/manifest.json', import.meta.url), 'utf8'))
const storage = new Client({ endPoint: config.minio.endPoint, port: config.minio.port, useSSL: config.minio.useSSL,
  accessKey: config.minio.accessKey, secretKey: config.minio.secretKey })
const bucket = config.minio.bucket
const prefix = 'products/retail-v2'
const escape = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]))
const categorySku = { heo: 'HEO-BACHI', bo: 'BO-THAN', ga: 'GA-NGUYEN', noitang: 'NT-GAN', soche: 'SC-BOLAT', khac: 'KH-MUOI', combo: 'SET-LAUBO2' }

async function putText(name, value, type) {
  const bytes = Buffer.from(value)
  await storage.putObject(bucket, `${prefix}/${name}`, bytes, bytes.length, { 'Content-Type': `${type}; charset=utf-8`, 'Cache-Control': 'no-cache' })
}

async function seed() {
  if (manifest.images.length !== 19 || new Set(manifest.images.map((image) => image.sku)).size !== 19) throw new Error('Bộ ảnh phải có đủ 19 SKU duy nhất')
  const products = await knex('Products').select('ProductId', 'Sku', 'ProductName', 'ImageUrl')
  const categories = await knex('Categories').whereNull('ParentId').select('CategoryId', 'CategoryCode', 'ImageUrl')
  // Kiểm tra toàn bộ file trước khi upload hoặc cập nhật database.
  const images = await Promise.all(manifest.images.map(async (image) => {
    const product = products.find((row) => row.Sku === image.sku)
    if (!product) throw new Error(`Không có SKU ${image.sku}`)
    if (!/^[a-z0-9-]+\.png$/.test(image.file)) throw new Error(`Tên file không hợp lệ: ${image.file}`)
    const bytes = await readFile(new URL(`../assets/retail-products/${image.file}`, import.meta.url))
    if (bytes.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') throw new Error(`File không phải PNG: ${image.file}`)
    const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 12)
    const objectName = `${prefix}/${image.sku.toLowerCase()}-${hash}.png`
    return { ...image, product, bytes, objectName, imageUrl: `${config.minio.publicUrl}/${bucket}/${objectName}` }
  }))
  for (const code of Object.keys(categorySku)) {
    if (!categories.some((category) => category.CategoryCode === code)) throw new Error(`Thiếu danh mục ${code}`)
  }
  if (!(await storage.bucketExists(bucket))) await storage.makeBucket(bucket)
  // Public-read riêng các hình minh họa; không cấp quyền ghi/xóa ẩn danh.
  await storage.setBucketPolicy(bucket, JSON.stringify({ Version: '2012-10-17', Statement: [{ Effect: 'Allow',
    Principal: { AWS: ['*'] }, Action: ['s3:GetObject'], Resource: [`arn:aws:s3:::${bucket}/*`] }] }))
  const backupName = `previous-urls-${new Date().toISOString().replace(/[:.]/g, '-')}.json`
  await putText(backupName, JSON.stringify({ products, categories }, null, 2), 'application/json')
  for (const image of images) {
    await storage.putObject(bucket, image.objectName, image.bytes, image.bytes.length, {
      'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Amz-Meta-Generated': 'AI product illustration',
    })
    const response = await fetch(image.imageUrl, { method: 'HEAD', signal: AbortSignal.timeout(15000) })
    if (!response.ok) throw new Error(`Ảnh chưa truy cập được: ${image.imageUrl}`)
    console.log(`✓ ${image.sku}: ${image.imageUrl}`)
  }
  const attribution = images.map(({ sku, product, imageUrl, prompt }) => ({ sku, name: product.ProductName, imageUrl,
    source: 'Ảnh minh họa sản phẩm được tạo bằng AI cho FreshMeat', prompt }))
  await putText('attribution.json', JSON.stringify(attribution, null, 2), 'application/json')
  const cards = attribution.map((image) => `<article><h2>${escape(image.name)}</h2><img loading="lazy" src="${escape(image.imageUrl)}" alt="${escape(image.name)}"><p>${escape(image.source)}</p></article>`).join('')
  await putText('attribution.html', `<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Bộ ảnh sản phẩm FreshMeat</title><style>body{font:16px system-ui;color:#292524;margin:24px}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:20px}article{border:1px solid #eee;border-radius:12px;padding:14px}img{width:100%;aspect-ratio:4/3;object-fit:cover}h2{font-size:18px}</style><h1>Bộ ảnh sản phẩm FreshMeat</h1><p>Ảnh minh họa được tạo bằng AI theo phong cách chụp sản phẩm cửa hàng thịt. Hình ảnh không phải ảnh chụp lô hàng thực tế.</p><main>${cards}</main></html>`, 'text/html')
  await knex.transaction(async (transaction) => {
    for (const image of images) await transaction('Products').where('ProductId', image.product.ProductId).update({ ImageUrl: image.imageUrl })
    for (const [code, sku] of Object.entries(categorySku)) {
      await transaction('Categories').where({ CategoryCode: code }).whereNull('ParentId').update({ ImageUrl: images.find((image) => image.sku === sku).imageUrl })
    }
  })
  console.log(`Đã thay ${images.length} ảnh sản phẩm và 7 ảnh danh mục. Bản sao URL cũ: ${config.minio.publicUrl}/${bucket}/${prefix}/${backupName}`)
}

seed().catch((error) => { console.error(error); process.exitCode = 1 }).finally(() => knex.destroy())
