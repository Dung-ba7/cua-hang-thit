import { z } from 'zod'

// ============================================================================
// KIỂM DỮ LIỆU VÀO (Zod) — chạy ở middleware validate(), trước khi tới service.
// Mỗi khối "[Sửa nhanh]" ghi rõ Trước → Sau để copy đổi ngay khi giáo viên bắt sửa.
// ============================================================================

// [Sửa nhanh] Bắt mã đơn đúng định dạng DH + số.
//   Trước: code: z.string().trim().min(1).max(20)
//   Sau:   code: z.string().trim().regex(/^DH\d+$/, 'Mã đơn phải dạng DH...').max(20)
export const orderCodeParamSchema = z.object({ code: z.string().trim().min(1).max(20) })

export const handoverParamSchema = z.object({ id: z.coerce.number().int().positive() })

export const assignOrdersSchema = z.object({
  // [Sửa nhanh] Giới hạn số đơn tối đa mỗi lần phân công (vd 10).
  //   Trước: orderCodes: z.array(z.string().trim().min(1).max(20)).min(1),
  //   Sau:   orderCodes: z.array(z.string().trim().min(1).max(20)).min(1).max(10),
  orderCodes: z.array(z.string().trim().min(1).max(20)).min(1),
  shipperId: z.coerce.number().int().positive(),
})

export const completeDeliverySchema = z.object({
  // Ảnh bằng chứng: FE gửi data URL base64. Cỡ ảnh do body limit (app.js) + check buffer.length (service) lo.
  proofPhoto: z.string().trim().optional(),
  proofPhotoUrl: z.string().trim().max(300).optional(),
  // [Sửa nhanh] Thêm cách trả COD 'ewallet' (NHỚ sửa cả sp_Delivery_Complete, không là SP chặn lỗi 51415).
  //   Trước: codMethod: z.enum(['cash', 'transfer']).nullable().optional(),
  //   Sau:   codMethod: z.enum(['cash', 'transfer', 'ewallet']).nullable().optional(),
  codMethod: z.enum(['cash', 'transfer']).nullable().optional(),
  // [Sửa nhanh] Bắt buộc phải tick xác nhận đã thu đủ.
  //   Trước: codConfirmed: z.boolean().optional(),
  //   Sau:   codConfirmed: z.boolean(),
  codConfirmed: z.boolean().optional(),
})

export const failDeliverySchema = z.object({
  // [Sửa nhanh] Đổi độ dài lý do thất bại.
  //   Trước: reason: z.string().trim().min(3).max(200),
  //   Sau:   reason: z.string().trim().min(5).max(150),
  reason: z.string().trim().min(3).max(200),
  // retryable=true → 'failed' (giao lại được); false → 'refused' (khách từ chối, đơn hoàn về).
  retryable: z.boolean().default(true),
})

export const dutySchema = z.object({ onDuty: z.boolean() })

export const submitCodSchema = z.object({
  orderCodes: z.array(z.string().trim().min(1).max(20)).min(1),
})

export const confirmCodSchema = z.object({
  // [Sửa nhanh] Giới hạn số tiền nhận tối đa.
  //   Trước: receivedAmount: z.coerce.number().nonnegative(),
  //   Sau:   receivedAmount: z.coerce.number().nonnegative().max(100_000_000),
  receivedAmount: z.coerce.number().nonnegative(),
  // Lý do lệch bắt buộc khi số nhận khác số phải nộp — hiện chặn ở SP sp_Cod_Confirm (lỗi 51425).
  diffReason: z.string().trim().max(200).nullable().optional(),
})
