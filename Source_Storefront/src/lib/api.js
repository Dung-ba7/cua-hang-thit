// Gọi API backend cho Storefront. Mặc định gọi "/api/..." — lúc chạy `npm run dev`, Vite proxy sang Source_BE (cổng 4000).
// Khi triển khai BE và Storefront khác domain: đặt VITE_API_URL trong file .env của Source_Storefront.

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
      /* trình duyệt chặn localStorage */
    }
  },
}

/** Dựng chuỗi query từ object, bỏ qua các giá trị rỗng / undefined / false */
export function buildQuery(params = {}) {
  const sp = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === '' || v === false) continue
    sp.set(k, v === true ? '1' : String(v))
  }
  const qs = sp.toString()
  return qs ? `?${qs}` : ''
}

async function request(method, path, { body, signal } = {}) {
  const token = customerTokenStore.get()
  let res
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      signal,
      headers: {
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  } catch (err) {
    if (err?.name === 'AbortError') throw err
    throw new ApiError(0, { code: 0, message: 'Không kết nối được máy chủ. Kiểm tra Source_BE (cổng 4000) đã chạy chưa.' })
  }

  const text = await res.text()
  let data = null
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    data = { message: text }
  }

  if (!res.ok) {
    throw new ApiError(res.status, data)
  }
  return data
}

export const api = {
  get: (path, opts) => request('GET', path, opts),
  post: (path, body = {}, opts = {}) => request('POST', path, { ...opts, body }),
  put: (path, body = {}, opts = {}) => request('PUT', path, { ...opts, body }),
  patch: (path, body = {}, opts = {}) => request('PATCH', path, { ...opts, body }),
  delete: (path, opts) => request('DELETE', path, opts),
}
