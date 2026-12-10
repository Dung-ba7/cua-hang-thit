// Điểm khởi động: npm run dev (tự chạy lại khi sửa code) hoặc npm start
import { createApp } from './app.js'
import { config } from './config.js'
import { knex } from './db/knex.js'

const app = createApp()

app.listen(config.port, async () => {
  console.log(`API FreshMeat chạy tại http://localhost:${config.port}/api`)
  try {
    await knex.raw('SELECT 1')
    console.log(`Đã kết nối SQL Server: ${config.db.server}${config.db.instanceName ? '\\' + config.db.instanceName : ''} / ${config.db.database}`)
  } catch (err) {
    console.error('Chưa kết nối được SQL Server — kiểm tra lại file .env:', err.message)
  }
})
