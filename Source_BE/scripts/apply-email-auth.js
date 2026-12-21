// Tạo bảng mã email và cột email đã xác minh — chạy lại an toàn.
import { readFile } from 'node:fs/promises'
import { knex } from '../src/db/knex.js'

try {
  const sql = await readFile(new URL('../database/migrations/20261218_email_auth.sql', import.meta.url), 'utf8')
  const batches = sql.split(/^\s*GO\s*$/gim).map((batch) => batch.trim()).filter(Boolean)
  await knex.transaction(async (trx) => {
    for (const batch of batches) await trx.raw(batch)
  })
  console.log(`Đã áp dụng migration email auth (${batches.length} batch).`)
} finally {
  await knex.destroy()
}
