// Chuyển mọi lỗi thành JSON thống nhất: { code, message, details? }
import { ZodError } from 'zod'
import { HttpError } from '../utils/httpError.js'

// Mã lỗi 51xxx của database cần mã HTTP khác 400
const STATUS_BY_CODE = {
  51001: 403, // không có quyền
  51100: 401, // sai số điện thoại / mật khẩu
  51101: 403, // tài khoản đã ngừng hoạt động
  51102: 423, // tài khoản tạm khóa
}

const sqlNumber = (err) => err?.number ?? err?.originalError?.info?.number ?? err?.precedingErrors?.[0]?.number

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (err instanceof HttpError) {
    console.warn(`[${err.status}] ${req.method} ${req.originalUrl} -> (${err.code}) ${err.message}`)
    return res.status(err.status).json({ code: err.code, message: err.message })
  }

  if (err instanceof ZodError) {
    const details = err.issues.map((i) => ({ field: i.path.join('.'), message: i.message }))
    console.warn(`[400 Zod] ${req.method} ${req.originalUrl} ->`, details)
    return res.status(400).json({
      code: 400,
      message: err.issues[0]?.message ?? 'Dữ liệu không hợp lệ',
      details,
    })
  }

  if (err?.type === 'entity.parse.failed') return res.status(400).json({ code: 400, message: 'Dữ liệu gửi lên không phải JSON hợp lệ' })
  if (err?.type === 'entity.too.large') return res.status(413).json({ code: 413, message: 'Dữ liệu gửi lên quá lớn (ảnh vượt giới hạn cho phép)' })

  const n = sqlNumber(err)
  // Lỗi nghiệp vụ do stored procedure THROW: câu thông báo đã viết sẵn bằng tiếng Việt
  if (n >= 51000 && n < 52000) {
    const st = STATUS_BY_CODE[n] ?? 400
    const rawMsg = typeof err.message === 'string' ? err.message.trim() : ''
    const fallbackMsg =
      n === 51231
        ? 'Một số sản phẩm trong giỏ hàng không đủ tồn kho (hoặc suất giá tốt đã hết).'
        : `Yêu cầu không hợp lệ (mã lỗi ${n}).`
    const msg = rawMsg || fallbackMsg
    console.warn(`[${st} SQL ${n}] ${req.method} ${req.originalUrl} -> ${msg}`)
    return res.status(st).json({ code: n, message: msg })
  }
  // Vi phạm ràng buộc CHECK / khóa ngoại (547) hoặc trùng giá trị duy nhất (2601, 2627)
  if (n === 547) return res.status(409).json({ code: n, message: 'Dữ liệu vi phạm ràng buộc của hệ thống', details: err.message })
  if (n === 2601 || n === 2627) return res.status(409).json({ code: n, message: 'Dữ liệu bị trùng với bản ghi đã có', details: err.message })
  // Trigger báo lỗi bằng RAISERROR / THROW với mã riêng
  if (n >= 50000) return res.status(400).json({ code: n, message: err.message })

  console.error(err)
  return res.status(500).json({ code: 500, message: 'Lỗi hệ thống, vui lòng thử lại sau' })
}

export function notFound(req, res) {
  res.status(404).json({ code: 404, message: `Không có API ${req.method} ${req.originalUrl}` })
}
