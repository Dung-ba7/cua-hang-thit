// Kiểm tra dữ liệu vào của module cấu hình cửa hàng.
// Giới hạn khớp ràng buộc CHECK trong database (CK_Stores_Hours, CK_Stores_Numbers, CK_Stores_Phone, CK_Zones_Fee).
import { z } from 'zod'

const hhmm = z.string().trim().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Giờ phải có định dạng HH:MM')

const storeName = z.string().trim().min(1, 'Nhập tên cửa hàng').max(120, 'Tên cửa hàng tối đa 120 ký tự')

const address = z.string().trim().min(1, 'Nhập địa chỉ cửa hàng').max(250, 'Địa chỉ tối đa 250 ký tự')

// CK_Stores_Phone: 9–11 chữ số, bắt đầu bằng 0
const storePhone = z
  .string()
  .trim()
  .transform((v) => v.replace(/\s+/g, ''))
  .pipe(z.string().regex(/^0\d{8,10}$/, 'Số điện thoại 9–11 chữ số, bắt đầu bằng 0'))

export const updateSchema = z
  .object({
    name: storeName,
    address,
    phone: storePhone,
    status: z.enum(['active', 'paused', 'closed'], { error: 'Trạng thái là active, paused hoặc closed' }),
    openTime: hhmm,
    closeTime: hhmm,
    sameDayCutoff: hhmm,
    minLeadMinutes: z.coerce.number().int('Thời gian chuẩn bị là số nguyên phút').min(0, 'Thời gian chuẩn bị không được âm').max(32767, 'Thời gian chuẩn bị quá lớn'),
    maxAdvanceDays: z.coerce.number().int('Số ngày nhận trước là số nguyên').min(0, 'Số ngày nhận trước không được âm').max(14, 'Chỉ nhận đơn trước tối đa 14 ngày'),
    slotCapacity: z.coerce.number().int('Sức chứa khung giờ là số nguyên').min(1, 'Mỗi khung giờ nhận ít nhất 1 đơn'),
    serviceRadiusKm: z.coerce.number().positive('Bán kính phục vụ phải lớn hơn 0').max(999.9, 'Bán kính phục vụ tối đa 999,9 km'),
    freeShipFrom: z.coerce.number().int('Mức miễn phí giao là số nguyên đồng').min(0, 'Mức miễn phí giao không được âm'),
    returnWindowHours: z.coerce.number().int('Thời gian hoàn trả là số nguyên giờ').min(0, 'Thời gian hoàn trả không được âm').max(32767, 'Thời gian hoàn trả quá lớn'),
    bank: z
      .object({
        name: z.string().trim().max(60, 'Tên ngân hàng tối đa 60 ký tự').nullable(),
        account: z.string().trim().max(30, 'Số tài khoản tối đa 30 ký tự').nullable(),
        holder: z.string().trim().max(120, 'Chủ tài khoản tối đa 120 ký tự').nullable(),
      })
      .partial()
      .nullable(),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, { message: 'Không có thông tin nào để cập nhật' })
// open < close và sameDayCutoff nằm giữa mở / đóng được kiểm ở service (ghép với giá trị hiện tại trong database)

export const idParams = z.object({ id: z.coerce.number().int().positive() })

const zoneCode = z
  .string()
  .trim()
  .min(1, 'Nhập mã khu vực')
  .max(10, 'Mã khu vực tối đa 10 ký tự')
  .regex(/^[A-Za-z0-9-]+$/, 'Mã khu vực chỉ gồm chữ, số và dấu gạch ngang')

const zoneName = z.string().trim().min(1, 'Nhập tên khu vực').max(60, 'Tên khu vực tối đa 60 ký tự')

const zoneFee = z.coerce.number().int('Phí giao hàng là số nguyên đồng').min(0, 'Phí giao hàng không được âm')

const etaText = z
  .string()
  .trim()
  .max(30, 'Thời gian giao dự kiến tối đa 30 ký tự')
  .transform((value) => value || null)
  .nullish()

export const zoneCreateSchema = z.object({
  code: zoneCode,
  name: zoneName,
  fee: zoneFee,
  etaText,
  isActive: z.boolean().default(true),
})

// Mã khu vực không được thay đổi sau khi tạo (tránh phá gắn dữ liệu cũ)
export const zoneUpdateSchema = z
  .object({
    code: z.undefined({ error: 'Mã khu vực không được thay đổi' }),
    name: zoneName,
    fee: zoneFee,
    etaText,
    isActive: z.boolean(),
  })
  .partial()
  .refine((v) => Object.values(v).some((x) => x !== undefined), { message: 'Không có thông tin nào để cập nhật' })
