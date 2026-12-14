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
    connectionTimeout: 10000,
    requestTimeout: 30000,
    options: {
      instanceName: db.instanceName,
      encrypt: db.encrypt,
      trustServerCertificate: true, // SQL Server cài trên máy dùng chứng chỉ tự ký
      useUTC: false, // database lưu giờ Việt Nam (SYSDATETIME), đọc ra giữ nguyên giờ
      multiSubnetFailover: !db.instanceName,
      connectTimeout: 10000,
      requestTimeout: 30000,
    },
  },
  acquireConnectionTimeout: 12000,
  pool: { min: 0, max: 12, idleTimeoutMillis: 25000 },
})
