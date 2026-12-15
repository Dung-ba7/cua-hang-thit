// Áp dụng migration nâng cấp Maker-Checker đầy đủ (in/adjust/expire + SupplierName).
import { readFile } from 'node:fs/promises'
import { knex } from '../src/db/knex.js'

try {
  const sql = await readFile(new URL('../database/migrations/20261215_stock_requests_full.sql', import.meta.url), 'utf8')
  const batches = sql
    .split(/^\s*GO\s*$/gim)
    .map((batch) => batch.trim())
    .filter(Boolean)

  for (const batch of batches) await knex.raw(batch)
  console.log(`Đã áp dụng migration stock requests full (${batches.length} batch).`)
} finally {
  await knex.destroy()
}
