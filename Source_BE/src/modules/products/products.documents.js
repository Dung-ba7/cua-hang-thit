import { randomUUID } from 'node:crypto'
import { raw } from 'express'
import { Client } from 'minio'
import { config } from '../../config.js'
import { HttpError } from '../../utils/httpError.js'

const maxBytes = 5 * 1024 * 1024
const formats = {
  'application/pdf': { extension: 'pdf', signature: Buffer.from('%PDF-') },
  'image/png': { extension: 'png', signature: Buffer.from('89504e470d0a1a0a', 'hex') },
  'image/jpeg': { extension: 'jpg', signature: Buffer.from('ffd8ff', 'hex') },
  'image/webp': { extension: 'webp', signature: Buffer.from('RIFF'), marker: Buffer.from('WEBP') },
}
const parseRaw = raw({ type: () => true, limit: maxBytes, inflate: false })

function readDocument(req, res, next) {
  const contentType = req.get('Content-Type')?.split(';', 1)[0].trim().toLowerCase()
  if (!Object.hasOwn(formats, contentType)) {
    throw new HttpError(415, 'Chỉ hỗ trợ tài liệu PDF và ảnh PNG, JPEG, WebP')
  }
  res.locals.documentType = contentType

  parseRaw(req, res, (err) => {
    if (err?.status === 413) return next(new HttpError(413, 'Tài liệu không được vượt quá 5 MiB'))
    if (err?.status === 415) return next(new HttpError(415, 'Vui lòng gửi tệp gốc, không dùng Content-Encoding'))
    if (err?.status === 400) return next(new HttpError(400, 'Không đọc được nội dung tài liệu'))
    next(err)
  })
}

export function createDocumentUpload(storage) {
  const { bucket, publicUrl, ...connection } = config.minio

  return [readDocument, async (req, res) => {
    const bytes = req.body
    if (!Buffer.isBuffer(bytes) || !bytes.length) throw new HttpError(400, 'Tệp tài liệu trống')

    const contentType = res.locals.documentType
    const { extension, signature, marker } = formats[contentType]
    if (!bytes.subarray(0, signature.length).equals(signature) ||
        (marker && !bytes.subarray(8, 12).equals(marker))) {
      throw new HttpError(400, 'Nội dung tệp không khớp với định dạng đã khai báo')
    }

    const objectName = `products/documents/${randomUUID()}.${extension}`
    try {
      storage ??= new Client(connection)
      await storage.putObject(bucket, objectName, bytes, bytes.length, { 'Content-Type': contentType })
    } catch (error) {
      console.error('MinIO product document upload failed:', error.code ?? error.name)
      throw new HttpError(502, 'Không lưu được tài liệu, vui lòng thử lại sau')
    }

    res.status(201).json({ url: `${publicUrl}/${bucket}/${objectName}` })
  }]
}
