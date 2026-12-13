// Tải ảnh danh mục CC0/public-domain, lưu vào MinIO và cập nhật URL trong SQL Server.
import { Client } from 'minio'
import { config } from '../src/config.js'
import { knex } from '../src/db/knex.js'

const images = [
  {
    categoryCode: 'heo',
    objectName: 'categories/thit-heo.jpg',
    title: 'Raw meat',
    license: 'CC0',
    source: 'https://www.rawpixel.com/image/5905578/raw-meat-free-public-domain-cc0-photo',
    downloadUrl: 'https://images.rawpixel.com/editor_1024/cHJpdmF0ZS9zdGF0aWMvaW1hZ2Uvd2Vic2l0ZS8yMDIyLTA0L2xyL3B4NzczNDU5LWltYWdlLWt3dnV6eXBtLmpwZw.jpg',
  },
  {
    categoryCode: 'bo',
    objectName: 'categories/thit-bo.jpg',
    title: 'Entrecote, raw beef cut',
    license: 'CC0',
    source: 'https://www.rawpixel.com/image/6038234/photo-image-public-domain-free',
    downloadUrl: 'https://images.rawpixel.com/editor_1024/cHJpdmF0ZS9zdGF0aWMvaW1hZ2Uvd2Vic2l0ZS8yMDIyLTA0L2xyL2ZyZW50cmVjb3RlX21lYXRfYmVlZl9iZW5lZml0LWltYWdlLWt5YmRzNzg5LmpwZw.jpg',
  },
  {
    categoryCode: 'ga',
    objectName: 'categories/thit-ga.jpg',
    title: 'Free raw chicken be cooked',
    license: 'CC0',
    source: 'https://www.rawpixel.com/image/5925270/photo-image-public-domain-food-branch',
    downloadUrl: 'https://images.rawpixel.com/editor_1024/czNmcy1wcml2YXRlL3Jhd3BpeGVsX2ltYWdlcy93ZWJzaXRlX2NvbnRlbnQvbHIvcHgxMTY3NTM2LWltYWdlLWt3dnk1eWV6LmpwZw.jpg',
  },
  {
    categoryCode: 'noitang',
    objectName: 'categories/noi-tang.jpg',
    title: 'Beef Liver Sashimi - Japanese',
    license: 'CC0',
    source: 'https://www.rawpixel.com/image/5966419/beef-liver-sashimi-japanese-food',
    downloadUrl: 'https://images.rawpixel.com/editor_1024/czNmcy1wcml2YXRlL3Jhd3BpeGVsX2ltYWdlcy93ZWJzaXRlX2NvbnRlbnQvbHIvcHUyMzE5NTQ4LWltYWdlLWt3eXJ1ZWxjLmpwZw.jpg',
  },
  {
    categoryCode: 'soche',
    objectName: 'categories/so-che-san.jpg',
    title: 'Marinated raw meat in a cast iron skillet',
    license: 'CC0',
    source: 'https://wordpress.org/photos/photo/3076a11a25/',
    downloadUrl: 'https://pd.w.org/2026/05/3076a11a254e36771.50201187-1536x2048.jpeg',
  },
  {
    categoryCode: 'khac',
    objectName: 'categories/san-pham-khac.jpg',
    title: 'Free assortment spices image',
    license: 'CC0',
    source: 'https://www.rawpixel.com/image/5909401/image-public-domain-food-free',
    downloadUrl: 'https://images.rawpixel.com/editor_1024/cHJpdmF0ZS9zdGF0aWMvaW1hZ2Uvd2Vic2l0ZS8yMDIyLTA0L2xyL3B4MTYwMjY4NC1pbWFnZS1rd3Z2bXB2cC5qcGc.jpg',
  },
  {
    categoryCode: 'combo',
    objectName: 'categories/combo-lau.jpg',
    title: 'Chinese Hot Pot at Great China Hot Pot - 22',
    license: 'CC0',
    source: 'https://www.flickr.com/photos/35034347371@N01/2276961',
    downloadUrl: 'https://live.staticflickr.com/1/2276961_bfd2cb5102_b.jpg',
  },
]

const minio = new Client({
  endPoint: config.minio.endPoint,
  port: config.minio.port,
  useSSL: config.minio.useSSL,
  accessKey: config.minio.accessKey,
  secretKey: config.minio.secretKey,
})

async function ensureBucket() {
  if (!(await minio.bucketExists(config.minio.bucket))) {
    await minio.makeBucket(config.minio.bucket)
  }

  await minio.setBucketPolicy(
    config.minio.bucket,
    JSON.stringify({
      Version: '2012-10-17',
      Statement: [
        {
          Effect: 'Allow',
          Principal: { AWS: ['*'] },
          Action: ['s3:GetObject'],
          Resource: [`arn:aws:s3:::${config.minio.bucket}/*`],
        },
      ],
    }),
  )
}

async function downloadImage(image) {
  const response = await fetch(image.downloadUrl, {
    headers: { 'User-Agent': 'FreshMeat/1.0 (category image seeder)' },
    signal: AbortSignal.timeout(60_000),
  })
  if (!response.ok) throw new Error(`Không tải được ${image.categoryCode}: HTTP ${response.status}`)

  const contentType = response.headers.get('content-type')?.split(';')[0] ?? 'image/jpeg'
  if (!contentType.startsWith('image/')) throw new Error(`${image.categoryCode} không trả về file ảnh`)

  const bytes = Buffer.from(await response.arrayBuffer())
  if (bytes.length < 10_000 || bytes.length > 20_000_000) {
    throw new Error(`Kích thước ảnh ${image.categoryCode} không hợp lệ: ${bytes.length} byte`)
  }
  return { bytes, contentType }
}

async function ensureImageColumn() {
  if (!(await knex.schema.hasColumn('Categories', 'ImageUrl'))) {
    await knex.schema.alterTable('Categories', (table) => {
      table.string('ImageUrl', 500).nullable()
    })
  }
}

async function seed() {
  await ensureBucket()
  await ensureImageColumn()

  for (const image of images) {
    const { bytes, contentType } = await downloadImage(image)
    await minio.putObject(config.minio.bucket, image.objectName, bytes, bytes.length, {
      'Content-Type': contentType,
      'Cache-Control': 'public, max-age=86400',
      'X-Amz-Meta-License': image.license,
      'X-Amz-Meta-Source': image.source,
    })

    const imageUrl = `${config.minio.publicUrl}/${config.minio.bucket}/${image.objectName}`
    const updated = await knex('Categories')
      .where({ CategoryCode: image.categoryCode })
      .whereNull('ParentId')
      .update({ ImageUrl: imageUrl })
    if (updated !== 1) throw new Error(`Không tìm thấy danh mục gốc ${image.categoryCode}`)
    console.log(`✓ ${image.categoryCode}: ${imageUrl}`)
  }

  const attribution = Buffer.from(
    JSON.stringify(
      images.map(({ categoryCode, objectName, title, license, source }) => ({ categoryCode, objectName, title, license, source })),
      null,
      2,
    ),
  )
  await minio.putObject(config.minio.bucket, 'categories/attribution.json', attribution, attribution.length, {
    'Content-Type': 'application/json; charset=utf-8',
  })
}

seed()
  .then(() => console.log(`Đã nạp ${images.length} ảnh danh mục vào MinIO.`))
  .catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
  .finally(() => knex.destroy())
