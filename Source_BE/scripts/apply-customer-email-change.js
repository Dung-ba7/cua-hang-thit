// Thêm purpose đổi email và cột theo dõi cập nhật thông tin bảo mật — chạy lại an toàn.
import { readFile } from 'node:fs/promises'
import { knex } from '../src/db/knex.js'

try {
  const sql = await readFile(new URL('../database/migrations/20261218_customer_email_change.sql', import.meta.url), 'utf8')
  const batches = sql.split(/^\s*GO\s*$/gim).map((batch) => batch.trim()).filter(Boolean)
  await knex.transaction(async (trx) => {
    for (const batch of batches) await trx.raw(batch)
  })
  console.log(`Đã áp dụng migration customer email change (${batches.length} batch).`)
} finally {
  await knex.destroy()
}
