// Knex: dùng cho câu truy vấn thường (danh sách, chi tiết, thêm / sửa đơn giản).
// Nghiệp vụ nhiều bước (đặt đơn, giao hàng, hoàn tiền…) gọi stored procedure qua db/sp.js.
import knexFactory from 'knex'
import { config } from '../config.js'

const { db } = config

export const knex = knexFactory({
  client: 'mssql',
  connection: {
    server: db.server,
    port: db.port,
    database: db.database,
    user: db.user,
    password: db.password,
    options: {
      instanceName: db.instanceName,
      encrypt: db.encrypt,
      trustServerCertificate: true, // SQL Server cài trên máy dùng chứng chỉ tự ký
      useUTC: false, // database lưu giờ Việt Nam (SYSDATETIME), đọc ra giữ nguyên giờ
      connectTimeout: 30000,
      requestTimeout: 60000,
    },
  },
  pool: { min: 0, max: 6, idleTimeoutMillis: 30000 },
})
