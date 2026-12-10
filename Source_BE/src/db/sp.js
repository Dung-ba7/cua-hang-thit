// Gọi stored procedure bằng thư viện mssql.
// Knex không truyền được bảng làm tham số (ví dụ @Items của sp_Order_Place) và không đọc được tham số OUTPUT,
// nên mọi lời gọi thủ tục đi qua hàm callSp() ở đây.
import sql from 'mssql'
import { config } from '../config.js'

const { db } = config

let poolPromise = null

function getPool() {
  if (!poolPromise) {
    poolPromise = new sql.ConnectionPool({
      server: db.server,
      port: db.port,
      database: db.database,
      user: db.user,
      password: db.password,
      options: {
        instanceName: db.instanceName,
        encrypt: db.encrypt,
        trustServerCertificate: true,
        useUTC: false,
      },
      pool: { max: 10, min: 0 },
    })
      .connect()
      .catch((err) => {
        poolPromise = null // lần sau thử kết nối lại
        throw err
      })
  }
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
export async function callSp(name, { input = {}, output = {} } = {}) {
  const request = (await getPool()).request()
  for (const [key, value] of Object.entries(input)) {
    if (Array.isArray(value)) request.input(key, value[0], value[1] ?? null)
    else request.input(key, value ?? null)
  }
  for (const [key, type] of Object.entries(output)) request.output(key, type)
  const result = await request.execute(`dbo.${name}`)
  return { output: result.output, rows: result.recordset ?? [], recordsets: result.recordsets ?? [] }
}

export async function closeSpPool() {
  if (poolPromise) await (await poolPromise).close()
  poolPromise = null
}

export { sql }
