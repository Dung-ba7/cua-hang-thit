// Áp dụng migration siết chuẩn Maker-Checker thuần túy (Staff tạo, Owner duyệt).
import { readFile } from 'node:fs/promises'
import { knex } from '../src/db/knex.js'

try {
  const sql = await readFile(new URL('../database/migrations/20261215_stock_requests_strict_mc.sql', import.meta.url), 'utf8')
  const batches = sql
    .split(/^\s*GO\s*$/gim)
    .map((batch) => batch.trim())
    .filter(Boolean)

  for (const batch of batches) await knex.raw(batch)
  console.log(`Đã áp dụng migration strict Maker-Checker (${batches.length} batch).`)
} finally {
  await knex.destroy()
}
