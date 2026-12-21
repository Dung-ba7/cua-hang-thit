// Kiểm tra dữ liệu vào cho luồng Đặt hàng & Thanh toán phía khách hàng (Checkout.jsx & OrderSuccess.jsx)
import { z } from 'zod'

// Dòng hàng trong giỏ: chấp nhận cả ID số từ DB (productId: 1, optionId: 2) lẫn mã mock hiện tại của Storefront ('p01', optionId: '500')
export const checkoutItemSchema = z.object({
  productId: z.union([z.number().int().positive(), z.string().trim().min(1)]).optional(),
  sku: z.string().trim().min(1).max(30).optional(),
  optionId: z.union([z.number().int().positive(), z.string().trim()]).nullable().optional(),
  grams: z.number().int().positive().nullable().optional(),
  qty: z.coerce.number().int().min(1, 'Số lượng mỗi sản phẩm phải từ 1 đến 99').max(99, 'Số lượng mỗi sản phẩm tối đa 99'),
  prep: z.string().trim().max(60).nullable().optional(), // cách sơ chế (Nguyên tảng | Thái miếng) — chuẩn hóa ở service, không ảnh hưởng giá / tồn
  dealPct: z.number().int().min(1).max(90).nullable().optional(),
  deal: z
    .object({
      pct: z.number().int().min(1).max(90),
      expiry: z.string().optional(),
    })
    .nullable()
    .optional(),
})

export const checkPromoSchema = z.object({
  couponCode: z.string({ error: 'Vui lòng nhập mã giảm giá' }).trim().min(1, 'Vui lòng nhập mã giảm giá').max(12),
  fulfillment: z.enum(['delivery', 'pickup']).default('delivery'),
  zoneId: z.union([z.number().int().positive(), z.string().trim()]).nullable().optional(),
  receiverPhone: z.string().trim().max(20).nullable().optional(),
  items: z.array(checkoutItemSchema).min(1, 'Giỏ hàng đang trống'),
})

export const placeOrderSchema = z
  .object({
    receiverName: z.string({ error: 'Vui lòng nhập họ tên người nhận' }).trim().min(1, 'Vui lòng nhập họ tên người nhận').max(120),
    receiverPhone: z.string({ error: 'Vui lòng nhập số điện thoại người nhận' }).trim().min(9, 'Số điện thoại không hợp lệ').max(20),
    fulfillment: z.enum(['delivery', 'pickup']),
    // Cho phép gửi sẵn addressText hoặc tách street (để vừa ghép địa chỉ vừa lưu sổ địa chỉ khi saveAddress = true)
    addressText: z.string().trim().max(250).nullable().optional(),
    street: z.string().trim().max(200).nullable().optional(),
    zoneId: z.union([z.number().int().positive(), z.string().trim()]).nullable().optional(),
    distanceKm: z.number().min(0).max(50).nullable().optional(),
    // Khung giờ: nhận slotDate ('YYYY-MM-DD') + slotStart ('HH:mm') + slotEnd ('HH:mm'), hoặc date + slot ('08:00 – 09:00')
    slotDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Ngày nhận không hợp lệ').optional(),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Ngày nhận không hợp lệ').optional(),
    slotStart: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, 'Giờ bắt đầu không hợp lệ').optional(),
    slotEnd: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, 'Giờ kết thúc không hợp lệ').optional(),
    slot: z.string().trim().max(30).optional(),
    paymentMethod: z.enum(['cod', 'vietqr']),
    couponCode: z.string().trim().max(12).nullable().optional(),
    customerNote: z.string().trim().max(300).nullable().optional(),
    saveAddress: z.boolean().optional().default(false),
    addressLabel: z.enum(['Nhà', 'Công ty', 'Khác']).optional().default('Khác'),
    items: z.array(checkoutItemSchema).min(1, 'Giỏ hàng đang trống'),
  })
  .superRefine((data, ctx) => {
    if (data.fulfillment === 'delivery' && (data.zoneId === null || data.zoneId === undefined || data.zoneId === '')) {
      ctx.addIssue({
        code: 'custom',
        path: ['zoneId'],
        message: 'Vui lòng chọn khu vực giao hàng.',
      })
    }
  })

export const orderCodeParamSchema = z.object({
  orderCode: z
    .string()
    .trim()
    .regex(/^(DH)?\d{9}$/i, 'Mã đơn hàng không hợp lệ'),
})

export const confirmQrPaymentSchema = z
  .object({
    sessionId: z.string().trim().min(1).max(40).optional(),
    qrPayload: z.string().trim().min(1).max(4000).optional(),
  })
  .optional()
  .default({})

export const failQrPaymentSchema = z
  .object({
    sessionId: z.string().trim().min(1).max(40).optional(),
    reason: z.string().trim().max(200).optional(),
  })
  .optional()
  .default({})
