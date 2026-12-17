// Áp dụng migration "một giá/kg cho thịt cắt + làm tròn 500đ" (database/migrations/20261217_price_per_kg.sql)
// rồi in bảng giá quy cách sau khi chuyển để đối chiếu. Không xóa dữ liệu gốc (dòng giá cũ nằm trong bảng zz_PriceListItems_Bak_20261217).
import { readFile } from 'node:fs/promises'
import { knex } from '../src/db/knex.js'

try {
  const sql = await readFile(new URL('../database/migrations/20261217_price_per_kg.sql', import.meta.url), 'utf8')
  const batches = sql
    .split(/^\s*GO\s*$/gim)
    .map((batch) => batch.trim())
    .filter(Boolean)

  for (const batch of batches) await knex.raw(batch)
  console.log(`Đã áp dụng migration giá/kg (${batches.length} batch).`)

  const rows = await knex.raw(`
    SELECT p.Sku, o.Grams, dbo.fn_ListPrice(p.ProductId, o.OptionId, 'web') AS Price, dbo.fn_ListPrice(p.ProductId, NULL, 'web') AS PerKg
    FROM dbo.Products p JOIN dbo.ProductOptions o ON o.ProductId = p.ProductId
    WHERE p.ProductType = 'cut'
    ORDER BY p.ProductId, o.Grams`)
  console.table(rows.map((r) => ({ Sku: r.Sku, Grams: r.Grams, PerKg: Number(r.PerKg), Price: Number(r.Price) })))

  const [proc] = await knex.raw(`SELECT OBJECT_DEFINITION(OBJECT_ID(N'dbo.sp_Order_Place')) AS def`)
  console.log('sp_Order_Place làm tròn giá tốt 500đ:', /fn_RoundPrice\(lp\.Price \* \(100 - i\.DealPct\)/.test(proc?.def ?? ''))
} finally {
  await knex.destroy()
}
