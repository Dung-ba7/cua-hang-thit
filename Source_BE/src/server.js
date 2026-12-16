// Điểm khởi động: npm run dev (tự chạy lại khi sửa code) hoặc npm start
import { createApp } from './app.js'
import { config } from './config.js'
import { knex } from './db/knex.js'
import { closeSpPool } from './db/sp.js'
import { startDailyJobScheduler } from './jobs/dailyJob.js'
import { startVietqrExpiryScheduler } from './jobs/vietqrExpiryJob.js'

const app = createApp()

const server = app.listen(config.port, async () => {
  console.log(`API FreshMeat chạy tại http://localhost:${config.port}/api`)
  try {
    await knex.raw('SELECT 1')
    console.log(`Đã kết nối SQL Server: ${config.db.server}${config.db.instanceName ? '\\' + config.db.instanceName : ''} / ${config.db.database}`)
    startDailyJobScheduler()
    startVietqrExpiryScheduler()
  } catch (err) {
    console.error('Chưa kết nối được SQL Server — kiểm tra lại file .env:', err.message)
  }
})

let closing = false
async function shutdown() {
  if (closing) return
  closing = true
  server.close()
  await Promise.allSettled([knex.destroy(), closeSpPool()])
  process.exit(0)
}

process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
