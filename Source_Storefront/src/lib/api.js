// Gọi API backend từ Website khách hàng (Source_Storefront).
// Mặc định gọi "/api/..." — khi chạy `npm run dev` (cổng 5174), Vite proxy chuyển tiếp sang Source_BE (cổng 4000).

const BASE = (import.meta.env.VITE_API_URL ?? '/api').replace(/\/+$/, '')
const CUSTOMER_TOKEN_KEY = 'fm.shop.token'

export class ApiError extends Error {
  constructor(status, body) {
    super(body?.message ?? 'Lỗi không xác định')
    this.status = status
    this.code = body?.code ?? status
    this.details = body?.details
  }
}

export const customerTokenStore = {
  get() {
    try {
      return localStorage.getItem(CUSTOMER_TOKEN_KEY)
    } catch {
      return null
    }
  },
  set(token) {
    try {
      if (token) localStorage.setItem(CUSTOMER_TOKEN_KEY, token)
      else localStorage.removeItem(CUSTOMER_TOKEN_KEY)
    } catch {
      /* trình duyệt chặn lưu trữ */
    }
  },
}

async function request(method, path, body) {
  const token = customerTokenStore.get()
  let res
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      headers: {
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new ApiError(0, { code: 0, message: 'Không kết nối được máy chủ. Vui lòng kiểm tra Source_BE (cổng 4000) đã chạy chưa.' })
  }

  const text = await res.text()
  let data = null
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    data = { message: text }
  }

  if (!res.ok) {
    console.warn(`[API ${res.status}] ${method} ${path}:`, data)
    throw new ApiError(res.status, data)
  }
  return data
}

export const api = {
  get: (path) => request('GET', path),
  post: (path, body = {}) => request('POST', path, body),
  put: (path, body = {}) => request('PUT', path, body),
  patch: (path, body = {}) => request('PATCH', path, body),
  delete: (path) => request('DELETE', path),
}
