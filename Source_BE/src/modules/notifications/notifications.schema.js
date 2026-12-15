import { z } from 'zod'
export const notificationParamSchema = z.object({ id: z.coerce.number().int().positive() })
