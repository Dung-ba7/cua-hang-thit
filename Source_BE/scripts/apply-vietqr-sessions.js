// Áp dụng migration phiên mã QR giả lập (TTL 5 phút) & tự hủy đơn quá hạn thanh toán.
import { readFile } from 'node:fs/promises'
import { knex } from '../src/db/knex.js'

try {
  const sql = await readFile(new URL('../database/migrations/20261216_vietqr_sessions.sql', import.meta.url), 'utf8')
  const batches = sql
    .split(/^\s*GO\s*$/gim)
    .map((batch) => batch.trim())
    .filter(Boolean)

  for (const batch of batches) await knex.raw(batch)
  console.log(`Đã áp dụng migration vietqr-sessions (${batches.length} batch).`)
} finally {
  await knex.destroy()
}
