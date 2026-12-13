// Gọi stored procedure bằng thư viện mssql.
// Knex không truyền được bảng làm tham số (ví dụ @Items của sp_Order_Place) và không đọc được tham số OUTPUT,
// nên mọi lời gọi thủ tục đi qua hàm callSp() ở đây.
import sql from 'mssql'
import { config } from '../config.js'

const { db } = config

let poolPromise = null

async function getPool() {
  if (poolPromise) {
    try {
      const existing = await poolPromise
      if (existing.connected) return existing
    } catch {
      // ignore and reconnect below
    }
    poolPromise = null
  }
  const pool = new sql.ConnectionPool({
    server: db.server,
    port: db.port,
    database: db.database,
    user: db.user,
    password: db.password,
    connectionTimeout: 10000,
    requestTimeout: 12000,
    options: {
      instanceName: db.instanceName,
      encrypt: db.encrypt,
      trustServerCertificate: true,
      useUTC: false,
      multiSubnetFailover: !db.instanceName,
    },
    pool: { max: 10, min: 0, idleTimeoutMillis: 25000 },
  })
  pool.on('error', () => {
    poolPromise = null
  })
  poolPromise = pool.connect().catch((err) => {
    poolPromise = null // lần sau thử kết nối lại
    throw err
  })
  return poolPromise
}

/**
 * Gọi một stored procedure.
 *
 *   const { output, rows } = await callSp('sp_Staff_Login', {
 *     input:  { Phone: [sql.VarChar(20), '0903000111'], Password: [sql.NVarChar(100), 'FreshMeat@123'] },
 *     output: { StaffId: sql.Int, RoleCode: sql.VarChar(20) },
 *   })
 *
 * input:  { TenThamSo: [kiểu, giá trị] }  — hoặc chỉ giá trị, để mssql tự đoán kiểu
 * output: { TenThamSo: kiểu }
 * Trả về: output (giá trị các tham số OUTPUT), rows (bảng kết quả đầu tiên), recordsets (tất cả bảng kết quả).
 * Lỗi THROW 51xxx trong thủ tục được ném ra nguyên vẹn (err.number, err.message) để middleware lỗi xử lý.
 */
const TRANSIENT_CODES = new Set(['ETIMEOUT', 'ESOCKET', 'ECONNRESET', 'ECONNCLOSED'])

export async function callSp(name, { input = {}, output = {}, retry = false } = {}) {
  const runOnce = async () => {
    const pool = await getPool()
    const request = pool.request()
    for (const [key, value] of Object.entries(input)) {
      if (Array.isArray(value)) request.input(key, value[0], value[1] ?? null)
      else request.input(key, value ?? null)
    }
    for (const [key, type] of Object.entries(output)) request.output(key, type)
    try {
      const result = await request.execute(`dbo.${name}`)
      return { output: result.output, rows: result.recordset ?? [], recordsets: result.recordsets ?? [] }
    } catch (err) {
      if (TRANSIENT_CODES.has(err?.code)) {
        poolPromise = null
        pool.close().catch(() => {})
      }
      throw err
    }
  }

  try {
    return await runOnce()
  } catch (err) {
    if (retry && TRANSIENT_CODES.has(err?.code)) return await runOnce()
    throw err
  }
}

export async function closeSpPool() {
  if (poolPromise) await (await poolPromise).close()
  poolPromise = null
}

export { sql }
