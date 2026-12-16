// Áp dụng migration luồng xử lý đơn hàng đầu - cuối (Website -> Staff -> Manager -> Shipper).
import { readFile } from 'node:fs/promises'
import { knex } from '../src/db/knex.js'

try {
  const sql = await readFile(new URL('../database/migrations/20261215_order_delivery_flow.sql', import.meta.url), 'utf8')
  const batches = sql
    .split(/^\s*GO\s*$/gim)
    .map((batch) => batch.trim())
    .filter(Boolean)

  for (const batch of batches) await knex.raw(batch)
  console.log(`Đã áp dụng migration order-delivery flow (${batches.length} batch).`)
} finally {
  await knex.destroy()
}
