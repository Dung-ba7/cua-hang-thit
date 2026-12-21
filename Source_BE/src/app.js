// Tạo ứng dụng Express: middleware chung → các module (modules/index.js) → xử lý lỗi
import cors from 'cors'
import express from 'express'
import { config } from './config.js'
import { knex } from './db/knex.js'
import { LOCAL_UPLOADS_DIR } from './db/minio.js'
import { errorHandler, notFound } from './middlewares/error.js'
import modules from './modules/index.js'

export function createApp() {
  const app = express()

  app.use(cors({ origin: config.corsOrigins }))
  // Nới giới hạn để nhận ảnh bằng chứng giao hàng gửi kèm dưới dạng base64 (ảnh nguyên gốc, tối đa ~20MB).
  // TRẦN CỨNG cho mọi body JSON; body quá cỡ bị chặn 413 (xem error.js 'entity.too.large').
  // [Sửa nhanh] Đổi trần body (đổi cỡ ảnh nhớ chỉnh đồng bộ cả buffer.length ở delivery.service + file.size ở FE).
  //   Trước: app.use(express.json({ limit: '30mb' }))
  //   Sau:   app.use(express.json({ limit: '50mb' }))
  app.use(express.json({ limit: '30mb' }))

  // Kiểm tra API và kết nối database: GET /api/health
  app.get('/api/health', async (req, res) => {
    const [row] = await knex.raw('SELECT DB_NAME() AS db, SYSDATETIME() AS now')
    res.json({ ok: true, db: row.db, now: row.now })
  })

  app.use('/api/uploads', express.static(LOCAL_UPLOADS_DIR))
  app.use('/uploads', express.static(LOCAL_UPLOADS_DIR))
  for (const m of modules) app.use(`/api${m.path}`, m.router)

  app.use('/api', notFound)
  app.use(errorHandler)
  return app
}
