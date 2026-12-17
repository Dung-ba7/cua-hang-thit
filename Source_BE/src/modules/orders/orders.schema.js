// Kiểm tra dữ liệu đầu vào cho API đơn hàng (Storefront đặt đơn + Back-office quản lý đơn)
import { z } from 'zod'

const orderItemSchema = z
  .object({
    productId: z.coerce.number().int().positive().nullable().optional(),
    sku: z.string().trim().toUpperCase().max(30).nullable().optional(),
    optionId: z.coerce.number().int().positive().nullable().optional(),
    grams: z.coerce.number().int().min(50).max(10000).nullable().optional(),
    qty: z.coerce.number().int().min(1).max(99),
    prep: z.string().trim().max(60).nullable().optional(), // cách sơ chế (Nguyên tảng | Thái miếng) — chuẩn hóa ở service, không ảnh hưởng giá / tồn
    dealPct: z.coerce.number().int().min(1).max(90).nullable().optional(),
  })
  .refine((v) => Boolean(v.productId || (v.sku && v.sku.length > 0)), {
    message: 'Thiếu mã sản phẩm (productId hoặc sku)',
  })

export const placeStorefrontOrderSchema = z.object({
  receiverName: z.string().trim().min(1, 'Vui lòng nhập họ tên người nhận').max(120),
  receiverPhone: z.string().trim().min(9, 'Số điện thoại không hợp lệ').max(20),
  fulfillment: z.enum(['delivery', 'pickup']),
  addressText: z.string().trim().max(250).nullable().optional(),
  zoneId: z.union([z.string().trim(), z.number().int()]).nullable().optional(),
  distanceKm: z.coerce.number().min(0).max(50).nullable().optional(),
  slotDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Ngày giao không hợp lệ'),
  slotStart: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, 'Giờ bắt đầu không hợp lệ'),
  slotEnd: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, 'Giờ kết thúc không hợp lệ'),
  payMethod: z.enum(['cod', 'vietqr', 'cash', 'bank']),
  couponCode: z.string().trim().max(12).nullable().optional(),
  customerNote: z.string().trim().max(300).nullable().optional(),
  items: z.array(orderItemSchema).min(1, 'Giỏ hàng đang trống').max(50),
})

export const orderCodeParamSchema = z.object({
  code: z.string().trim().min(3).max(20),
})

export const cancelOrderSchema = z.object({
  reason: z.string().trim().min(1, 'Vui lòng chọn lý do hủy').max(100),
  note: z.string().trim().max(100).nullable().optional(),
  phone: z.string().trim().max(20).nullable().optional(),
})

export const markPickedSchema = z.object({
  picked: z.boolean().default(true),
})

export const markReadySchema = z.object({
  packingNote: z.string().trim().max(300).nullable().optional(),
})

export const completePickupSchema = z.object({
  cashReceived: z.coerce.number().nonnegative().nullable().optional(),
})
