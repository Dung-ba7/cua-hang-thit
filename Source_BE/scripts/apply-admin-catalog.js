// Áp dụng phần schema bổ sung cho API quản trị catalog; không xóa hay tạo lại dữ liệu hiện có.
import { readFile } from 'node:fs/promises'
import { knex } from '../src/db/knex.js'

try {
  const sql = await readFile(new URL('../database/migrations/20261215_admin_catalog.sql', import.meta.url), 'utf8')
  const batches = sql
    .split(/^\s*GO\s*$/gim)
    .map((batch) => batch.trim())
    .filter(Boolean)

  for (const batch of batches) await knex.raw(batch)
  console.log(`Đã áp dụng migration admin catalog (${batches.length} batch).`)
} finally {
  await knex.destroy()
}
