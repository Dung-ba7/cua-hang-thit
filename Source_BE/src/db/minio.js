// Client MinIO dùng chung cho việc upload ảnh từ API (ví dụ: ảnh bằng chứng giao hàng).
// Nếu MinIO chưa khởi chạy ở môi trường local, tự động lưu cục bộ vào thư mục uploads/ của Source_BE.
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { Client } from 'minio'
import { config } from '../config.js'

export const LOCAL_UPLOADS_DIR = path.resolve(fileURLToPath(new URL('../../uploads', import.meta.url)))
const CONN_ERRORS = new Set(['ECONNREFUSED', 'ENOTFOUND', 'EAI_AGAIN', 'ETIMEDOUT', 'ECONNRESET', 'EHOSTUNREACH'])

function isConnectionError(err) {
  if (!err) return false
  if (CONN_ERRORS.has(err.code)) return true
  if (Array.isArray(err.errors)) return err.errors.some((e) => CONN_ERRORS.has(e?.code))
  return false
}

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
    try {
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
    } catch (err) {
      bucketReady = null
      throw err
    }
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

async function saveLocalImage(name, buffer) {
  const safeRel = path.posix.normalize(name).replace(/^(\.\.\/)+/, '').replace(/^\/+/, '')
  const dest = path.join(LOCAL_UPLOADS_DIR, safeRel)
  await fs.mkdir(path.dirname(dest), { recursive: true })
  await fs.writeFile(dest, buffer)
  return `/api/uploads/${safeRel}`
}

// Upload buffer ảnh lên MinIO, trả về URL công khai (tự fallback lưu cục bộ nếu MinIO chưa bật).
// objectName tự thêm phần mở rộng theo contentType nếu chưa có.
export async function putImage(objectName, buffer, contentType = 'image/jpeg') {
  const ext = EXT_BY_TYPE[contentType] ?? 'jpg'
  const name = /\.[a-z0-9]+$/i.test(objectName) ? objectName : `${objectName}.${ext}`
  try {
    await ensureBucket()
    await minio.putObject(config.minio.bucket, name, buffer, buffer.length, {
      'Content-Type': contentType,
      'Cache-Control': 'public, max-age=86400',
    })
    return `${config.minio.publicUrl}/${config.minio.bucket}/${name}`
  } catch (err) {
    if (!isConnectionError(err)) throw err
    console.warn(`[MinIO] Không kết nối được ${config.minio.endPoint}:${config.minio.port} — lưu ảnh cục bộ tại /api/uploads/${name}`)
    return saveLocalImage(name, buffer)
  }
}
