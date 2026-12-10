// Tạo ứng dụng Express: middleware chung → các module (modules/index.js) → xử lý lỗi
import cors from 'cors'
import express from 'express'
import { config } from './config.js'
import { knex } from './db/knex.js'
import { errorHandler, notFound } from './middlewares/error.js'
import modules from './modules/index.js'

export function createApp() {
  const app = express()

  app.use(cors({ origin: config.corsOrigins }))
  app.use(express.json({ limit: '1mb' }))

  // Kiểm tra API và kết nối database: GET /api/health
  app.get('/api/health', async (req, res) => {
    const [row] = await knex.raw('SELECT DB_NAME() AS db, SYSDATETIME() AS now')
    res.json({ ok: true, db: row.db, now: row.now })
  })

  for (const m of modules) app.use(`/api${m.path}`, m.router)

  app.use('/api', notFound)
  app.use(errorHandler)
  return app
}
