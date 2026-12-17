// Ngừng sử dụng phản ánh khách hàng; chỉ xóa lịch sử khi truyền --drop-table.
import { readFile } from 'node:fs/promises'
import { knex } from '../src/db/knex.js'

try {
  const sql = await readFile(new URL('../database/migrations/20261218_retire_customer_feedback.sql', import.meta.url), 'utf8')
  const batches = sql.split(/^\s*GO\s*$/gim).map((batch) => batch.trim()).filter(Boolean)
  const dropTable = process.argv.includes('--drop-table')
  if (dropTable) {
    batches.push(await readFile(new URL('../database/migrations/20261218_drop_customer_feedback.sql', import.meta.url), 'utf8'))
  }
  await knex.transaction(async (trx) => {
    for (const batch of batches) await trx.raw(batch)
  })
  console.log(dropTable
    ? 'Đã xóa bảng phản ánh khách hàng và liên kết cũ, giữ nguyên các bản ghi hoàn tiền.'
    : 'Đã ngừng sử dụng phản ánh khách hàng, giữ nguyên dữ liệu lịch sử.')
} finally {
  await knex.destroy()
}
