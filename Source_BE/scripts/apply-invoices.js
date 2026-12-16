// Áp dụng migration hóa đơn bán hàng (bảng Invoices, sp_Invoice_Issue, sp_Invoice_LogPrint, bổ sung sp_Order_Cancel).
import { readFile } from 'node:fs/promises'
import { knex } from '../src/db/knex.js'

try {
  const sql = await readFile(new URL('../database/migrations/20261216_invoices.sql', import.meta.url), 'utf8')
  const batches = sql
    .split(/^\s*GO\s*$/gim)
    .map((batch) => batch.trim())
    .filter(Boolean)

  for (const batch of batches) await knex.raw(batch)
  console.log(`Đã áp dụng migration hóa đơn (${batches.length} batch).`)
} finally {
  await knex.destroy()
}
