// Áp dụng chính sách cận hạn vào dữ liệu đang chạy; không thay đổi lô hàng hoặc đơn cũ.
import { readFile } from 'node:fs/promises'
import { knex } from '../src/db/knex.js'
import { DEFAULT_CLEARANCE_TIERS } from '../../shared/clearance.mjs'

try {
  const storageBefore = await knex('StorageTypes').select('TypeCode', 'Tier1Days', 'Tier1Pct', 'Tier2Days', 'Tier2Pct')
  const productBefore = await knex('Products').where('ClearanceMode', 'custom').select('Sku', 'ClrTier1Days', 'ClrTier1Pct', 'ClrTier2Days', 'ClrTier2Pct')
  console.log('Cấu hình trước thay đổi:', JSON.stringify({ storageBefore, productBefore }))
  const sql = await readFile(new URL('../database/migrations/20261213_clearance_policy.sql', import.meta.url), 'utf8')
  await knex.raw(sql)
  console.log('Đã áp dụng:', JSON.stringify(DEFAULT_CLEARANCE_TIERS))
} finally {
  await knex.destroy()
}
