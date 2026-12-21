// Áp dụng migration "giá tốt của thịt cắt giữ đúng tỉ lệ quy cách" (database/migrations/20261217_price_per_kg_deal.sql)
// rồi in bảng đối chiếu giá tốt 500g / 1kg theo dbo.fn_DealPrice (hàm mà sp_Order_Place dùng khi đặt đơn).
import { readFile } from 'node:fs/promises'
import { knex } from '../src/db/knex.js'

try {
  const sql = await readFile(new URL('../database/migrations/20261217_price_per_kg_deal.sql', import.meta.url), 'utf8')
  const batches = sql
    .split(/^\s*GO\s*$/gim)
    .map((batch) => batch.trim())
    .filter(Boolean)

  for (const batch of batches) await knex.raw(batch)
  console.log(`Đã áp dụng migration giá tốt theo giá/kg (${batches.length} batch).`)

  const rows = await knex.raw(`
    SELECT p.Sku, o.Grams, d.Pct,
           dbo.fn_DealPrice(p.ProductId, o.OptionId, d.Pct, 'web') AS DealPrice
    FROM dbo.Products p
    JOIN dbo.ProductOptions o ON o.ProductId = p.ProductId
    CROSS JOIN (VALUES (25), (40)) d (Pct)
    WHERE p.ProductType = 'cut' AND o.Grams IN (300, 500, 1000)
    ORDER BY p.ProductId, d.Pct, o.Grams`)
  const byKey = new Map(rows.map((r) => [`${r.Sku}|${r.Pct}|${r.Grams}`, Number(r.DealPrice)]))
  const table = [...byKey.keys()]
    .filter((k) => k.endsWith('|500'))
    .map((k) => {
      const [sku, pct] = k.split('|')
      const half = byKey.get(k)
      const kg = byKey.get(`${sku}|${pct}|1000`)
      return { Sku: sku, Giam: `${pct}%`, '500g': half, '2 × 500g': half * 2, '1kg': kg, BangNhau: kg != null && kg === half * 2 ? 'Đúng' : kg == null ? '—' : 'LỆCH' }
    })
  console.table(table)

  const [proc] = await knex.raw(`SELECT OBJECT_DEFINITION(OBJECT_ID(N'dbo.sp_Order_Place')) AS def`)
  console.log('sp_Order_Place tính giá tốt qua fn_DealPrice:', /dbo\.fn_DealPrice\(i\.ProductId, i\.OptionId, i\.DealPct, @plChannel\)/.test(proc?.def ?? ''))
} finally {
  await knex.destroy()
}
