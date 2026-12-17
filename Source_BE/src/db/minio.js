// Client MinIO dùng chung cho việc upload ảnh từ API (ví dụ: ảnh bằng chứng giao hàng).
// Các seed script trong /scripts tự tạo client riêng; module runtime dùng client ở đây.
import { Client } from 'minio'
import { config } from '../config.js'

export const minio = new Client({
  endPoint: config.minio.endPoint,
  port: config.minio.port,
  useSSL: config.minio.useSSL,
  accessKey: config.minio.accessKey,
  secretKey: config.minio.secretKey,
})

// Tạo bucket (nếu chưa có) và mở quyền đọc công khai để FE hiển thị ảnh qua publicUrl.
let bucketReady = null
export async function ensureBucket() {
  if (bucketReady) return bucketReady
  bucketReady = (async () => {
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
  })()
  return bucketReady
}

// Tách data URL "data:image/jpeg;base64,...." thành { buffer, contentType }.
// Trả về null nếu chuỗi không phải ảnh base64 hợp lệ.
export function decodeDataUrl(dataUrl) {
  if (typeof dataUrl !== 'string') return null
  const match = /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/s.exec(dataUrl.trim())
  if (!match) return null
  const contentType = match[1]
  const buffer = Buffer.from(match[2], 'base64')
  if (buffer.length === 0) return null
  return { buffer, contentType }
}

const EXT_BY_TYPE = { 'image/jpeg': 'jpg', 'image/jpg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }

// Upload buffer ảnh lên MinIO, trả về URL công khai.
// objectName tự thêm phần mở rộng theo contentType nếu chưa có.
export async function putImage(objectName, buffer, contentType = 'image/jpeg') {
  await ensureBucket()
  const ext = EXT_BY_TYPE[contentType] ?? 'jpg'
  const name = /\.[a-z0-9]+$/i.test(objectName) ? objectName : `${objectName}.${ext}`
  await minio.putObject(config.minio.bucket, name, buffer, buffer.length, {
    'Content-Type': contentType,
    'Cache-Control': 'public, max-age=86400',
  })
  return `${config.minio.publicUrl}/${config.minio.bucket}/${name}`
}
