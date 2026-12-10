import { z } from 'zod'

export const dealsQuerySchema = z.object({
  dm: z.string().trim().toLowerCase().max(20).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Mã danh mục không hợp lệ').optional(),
}).strict()

export const productParamsSchema = z.object({
  id: z.string().regex(/^[1-9]\d*$/, 'Mã sản phẩm không hợp lệ').transform(Number)
    .refine((id) => Number.isSafeInteger(id) && id <= 2147483647, 'Mã sản phẩm không hợp lệ'),
})
