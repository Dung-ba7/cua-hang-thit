// Chỉ cập nhật snapshot lô mẫu trên SQL Server cục bộ.
import { readFile } from 'node:fs/promises'
import { hostname } from 'node:os'
import { knex } from '../src/db/knex.js'

try {
  const sql = await readFile(new URL('../database/migrations/20261218_extend_demo_expiry_3_days.sql', import.meta.url), 'utf8')
  const [{ UpdatedBatches }] = await knex.transaction(async (trx) => {
    const [{ DatabaseName, MachineName }] = await trx.raw(`
      SELECT DB_NAME() AS DatabaseName, CONVERT(nvarchar(128), SERVERPROPERTY('MachineName')) AS MachineName
    `)
    if (DatabaseName !== 'FreshMeat' || MachineName?.toLowerCase() !== hostname().toLowerCase()) {
      throw new Error('Migration lô mẫu chỉ chạy trên cơ sở dữ liệu FreshMeat của SQL Server cục bộ.')
    }
    return trx.raw(sql)
  })
  console.log(UpdatedBatches
    ? `Đã cộng 3 ngày hạn sử dụng cho ${UpdatedBatches} lô mẫu.`
    : 'Hạn của các lô mẫu đã được cộng 3 ngày; không cập nhật lại.')
} finally {
  await knex.destroy()
}
