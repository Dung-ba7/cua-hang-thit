// Quy tắc giá tốt cận hạn: tối đa 2 mức { days, pct } — mức 1 xa hạn hơn, mức 2 gần hạn hơn (BR-36, BR-37).
import { z } from 'zod'

export const tierSchema = z.object({
  days: z.coerce.number({ error: 'Số ngày phải ≥ 0' }).int().min(0, 'Số ngày phải ≥ 0').max(255),
  pct: z.coerce.number({ error: 'Mức giảm từ 1 đến 90%' }).int().min(1, 'Mức giảm từ 1 đến 90%').max(90, 'Mức giảm từ 1 đến 90%'),
})

export const tiersSchema = z
  .array(tierSchema)
  .max(2, 'Tối đa 2 mức giảm')
  .transform((t) => [...t].sort((a, b) => b.days - a.days))
  .refine((t) => t.length < 2 || t[0].days !== t[1].days, { message: 'Hai mức giảm không được trùng số ngày' })

/** [{days,pct}] → cột Tier1Days… (prefix 'Tier' hoặc 'ClrTier') */
export const tiersToColumns = (tiers, prefix) => ({
  [`${prefix}1Days`]: tiers[0]?.days ?? null,
  [`${prefix}1Pct`]: tiers[0]?.pct ?? null,
  [`${prefix}2Days`]: tiers[1]?.days ?? null,
  [`${prefix}2Pct`]: tiers[1]?.pct ?? null,
})

export const tiersFromRow = (r, prefix) =>
  [
    { days: r[`${prefix}1Days`], pct: r[`${prefix}1Pct`] },
    { days: r[`${prefix}2Days`], pct: r[`${prefix}2Pct`] },
  ].filter((t) => t.days != null)
