// Áp dụng migration nâng cấp Phiếu nhập kho nhiều sản phẩm (StockRequestItems + TVP + 4 SP).
import { readFile } from 'node:fs/promises'
import { knex } from '../src/db/knex.js'

try {
  const sql = await readFile(new URL('../database/migrations/20261215_stock_requests_multi.sql', import.meta.url), 'utf8')
  const batches = sql
    .split(/^\s*GO\s*$/gim)
    .map((batch) => batch.trim())
    .filter(Boolean)

  for (const batch of batches) await knex.raw(batch)
  console.log(`Đã áp dụng migration stock requests multi-item (${batches.length} batch).`)
} finally {
  await knex.destroy()
}
