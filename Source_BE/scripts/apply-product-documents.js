// Thêm hai cột lưu link giấy tờ công khai cho sản phẩm.
import { readFile } from 'node:fs/promises'
import { knex } from '../src/db/knex.js'

try {
  const sql = await readFile(new URL('../database/migrations/20261218_product_documents.sql', import.meta.url), 'utf8')
  await knex.transaction((trx) => trx.raw(sql))
  console.log('Đã cập nhật cột giấy tờ sản phẩm.')
} finally {
  await knex.destroy()
}
