// Quy tắc tính giá bán của toàn hệ thống (BR-48) — cùng công thức với dbo.fn_RoundPrice / dbo.fn_ListPrice / dbo.fn_DealPrice bên SQL.
export const PRICE_STEP = 500

export const roundTo = (value, step) => Math.round(Number(value) / step) * step
export const roundPrice = (value) => roundTo(value, PRICE_STEP)

/** Giá quy cách thịt cắt từ giá / 100g (dbo.fn_ListPrice), làm tròn tới đồng. */
export const optionPrice = (pricePer100g, grams) => Math.round((Number(pricePer100g) * Number(grams)) / 100)

/** Giá tốt của hàng đóng sẵn / combo (một giá) = giá bán × (100 − pct)%, làm tròn 500đ */
export const dealPrice = (price, pct) => roundPrice((Number(price) * (100 - Number(pct))) / 100)

/** Giá tốt thịt cắt (dbo.fn_DealPrice): chỉ làm tròn sau khi nhân gram và áp % giảm. */
export const dealOptionPrice = (pricePer100g, grams, pct) =>
  Math.round((Number(pricePer100g) * Number(grams) * (100 - Number(pct))) / 10000)
