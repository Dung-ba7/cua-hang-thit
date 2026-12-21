import { z } from 'zod'

// ============================================================================
// KIỂM DỮ LIỆU VÀO (Zod) — chạy ở middleware validate(), trước khi tới service.
// Mấy dòng "[Sửa nhanh]" là chỗ giáo viên hay bắt đổi lúc bảo vệ.
// ============================================================================

// [Sửa nhanh] Bắt mã đơn đúng định dạng DH+số: thêm .regex(/^DH\d+$/, 'Mã đơn phải dạng DH...').
//            Đổi độ dài tối đa: sửa số trong .max(20).
export const orderCodeParamSchema = z.object({ code: z.string().trim().min(1).max(20) })

export const handoverParamSchema = z.object({ id: z.coerce.number().int().positive() })

export const assignOrdersSchema = z.object({
  // [Sửa nhanh] Bắt chọn tối thiểu N đơn mỗi lần phân công: đổi .min(1). Giới hạn tối đa: thêm .max(n).
  orderCodes: z.array(z.string().trim().min(1).max(20)).min(1),
  // [Sửa nhanh] shipperId phải là số nguyên dương; muốn bỏ ép kiểu chuỗi thì bỏ z.coerce.
  shipperId: z.coerce.number().int().positive(),
})

export const completeDeliverySchema = z.object({
  // Ảnh bằng chứng giao hàng: FE gửi data URL base64 (ảnh vừa chụp) để BE upload lên MinIO.
  // Cỡ ảnh do body limit của Express (trần cứng) và check buffer.length ở service (báo lỗi rõ) lo, không giới hạn độ dài ở đây.
  proofPhoto: z.string().trim().optional(),
  // Giữ lại để tương thích: cho phép truyền sẵn URL ảnh đã có.
  proofPhotoUrl: z.string().trim().max(300).optional(),
  // [Sửa nhanh] Thêm cách trả COD mới (vd ví điện tử): thêm 'ewallet' vào enum.
  //            !! NHỚ sửa cả sp_Delivery_Complete cho khớp, không là SP chặn giá trị mới (lỗi 51415).
  codMethod: z.enum(['cash', 'transfer']).nullable().optional(),
  // [Sửa nhanh] Bắt buộc phải tick xác nhận đã thu đủ: bỏ .optional() → chỉ còn z.boolean().
  codConfirmed: z.boolean().optional(),
})

export const failDeliverySchema = z.object({
  // [Sửa nhanh] Đổi độ dài lý do thất bại: sửa .min(3) / .max(200).
  reason: z.string().trim().min(3).max(200),
  // retryable=true → 'failed' (giao lại được); false → 'refused' (khách từ chối, đơn hoàn về).
  retryable: z.boolean().default(true),
})

export const dutySchema = z.object({ onDuty: z.boolean() })

export const submitCodSchema = z.object({
  orderCodes: z.array(z.string().trim().min(1).max(20)).min(1),
})

export const confirmCodSchema = z.object({
  // [Sửa nhanh] Không âm = .nonnegative(). Giới hạn số tiền nhận tối đa: thêm .max(100_000_000).
  receivedAmount: z.coerce.number().nonnegative(),
  // Lý do lệch bắt buộc khi số nhận khác số phải nộp — hiện chặn ở SP sp_Cod_Confirm (lỗi 51425).
  // [Sửa nhanh] Muốn chặn ngay ở đây thì dùng .refine() so receivedAmount với expected.
  diffReason: z.string().trim().max(200).nullable().optional(),
})
