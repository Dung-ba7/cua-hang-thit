// Đổi đơn vị giá và hàm SQL cùng một giao dịch. --dry-run kiểm tra rồi hoàn tác.
import { readFile } from 'node:fs/promises'
import { knex } from '../src/db/knex.js'

const dryRun = process.argv.includes('--dry-run')
const rollbackDryRun = new Error('dry run complete')

try {
  const sql = await readFile(new URL('../database/migrations/20261218_price_per_100g.sql', import.meta.url), 'utf8')
  const batches = sql.split(/^\s*GO\s*$/gim).map((batch) => batch.trim()).filter(Boolean)

  const applied = await knex.transaction(async (trx) => {
    const [{ result }] = await trx.raw(`
      DECLARE @result INT;
      EXEC @result = sys.sp_getapplock @Resource = N'FreshMeatCutPricePer100g',
          @LockMode = 'Exclusive', @LockOwner = 'Transaction', @LockTimeout = 10000;
      SELECT @result AS result;
    `)
    if (result < 0) throw new Error('Không lấy được khóa migration giá / 100 g.')

    const marker = await trx.raw(`
      SELECT name FROM sys.extended_properties
      WHERE class = 0 AND name = N'FreshMeatCutPricePer100g'
    `)
    if (marker.length) return false

    for (const batch of batches) await trx.raw(batch)
    if (dryRun) throw rollbackDryRun
    return true
  }).catch((error) => {
    if (error !== rollbackDryRun) throw error
    return true
  })

  if (!applied) console.log('Cơ sở dữ liệu đã dùng giá / 100 g, không quy đổi lại.')
  else if (dryRun) console.log('Kiểm tra migration giá / 100 g thành công, đã hoàn tác giao dịch.')
  else console.log('Đã áp dụng migration giá / 100 g.')
} finally {
  await knex.destroy()
}
