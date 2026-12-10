// Lỗi chủ động trả về cho FE: throw new HttpError(404, 'Không tìm thấy đơn hàng')
export class HttpError extends Error {
  constructor(status, message, code) {
    super(message)
    this.status = status
    this.code = code ?? status
  }
}
