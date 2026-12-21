// Gọi API backend. Mặc định gọi "/api/..." — lúc chạy `npm run dev`, Vite chuyển tiếp sang BE (xem vite.config.js).
// Khi build để BE và FE ở hai địa chỉ khác nhau: đặt VITE_API_URL (ví dụ http://192.168.1.10:4000/api) trong file .env của FE.
//
//   import { api } from '@/lib/api'
//   const me = await api.get('/auth/me')
//   const res = await api.post('/auth/login', { login, password })
//
// Lỗi được ném ra dạng ApiError { status, code, message, details } — code là mã lỗi nghiệp vụ (ví dụ 51100) nếu có.

const BASE = (import.meta.env.VITE_API_URL ?? '/api').replace(/\/+$/, '')
const TOKEN_KEY = 'fm.token'

export class ApiError extends Error {
  constructor(status, body) {
    super(body?.message ?? 'Lỗi không xác định')
    this.status = status
    this.code = body?.code ?? status
    this.details = body?.details
  }
}

// ---------- Token đăng nhập ----------
// "Ghi nhớ đăng nhập" → localStorage (giữ sau khi đóng trình duyệt); không ghi nhớ → sessionStorage.
export const tokenStore = {
  get() {
    try {
      return localStorage.getItem(TOKEN_KEY) ?? sessionStorage.getItem(TOKEN_KEY)
    } catch {
      return null
    }
  },
  set(token, remember) {
    try {
      localStorage.removeItem(TOKEN_KEY)
      sessionStorage.removeItem(TOKEN_KEY)
      if (token) (remember ? localStorage : sessionStorage).setItem(TOKEN_KEY, token)
    } catch {
      /* trình duyệt chặn lưu trữ */
    }
  },
}

// Phiên hết hạn / bị thu hồi khi đang dùng → báo cho SessionProvider đăng xuất
const unauthorizedListeners = new Set()
export const onUnauthorized = (fn) => {
  unauthorizedListeners.add(fn)
  return () => unauthorizedListeners.delete(fn)
}

const REQUEST_TIMEOUT_MS = 25000

async function request(method, path, body) {
  const token = tokenStore.get()
  const raw = body instanceof Blob
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
  let res
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      headers: {
        ...(body !== undefined && { 'Content-Type': raw ? body.type : 'application/json' }),
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: raw || body === undefined ? body : JSON.stringify(body),
      signal: controller.signal,
    })
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw new ApiError(0, { code: 0, message: 'Yêu cầu quá thời gian chờ. Kiểm tra BE hoặc kết nối SQL Server.' })
    }
    throw new ApiError(0, { code: 0, message: 'Không kết nối được máy chủ. Kiểm tra BE đã chạy chưa.' })
  } finally {
    clearTimeout(timer)
  }

  const text = await res.text()
  let data = null
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    data = { message: text }
  }

  if (!res.ok) {
    if (res.status === 401 && token) unauthorizedListeners.forEach((fn) => fn())
    const fallbackMsg = res.status >= 500 ? 'Không kết nối được máy chủ API hoặc máy chủ đang khởi động lại.' : undefined
    throw new ApiError(res.status, data?.message ? data : { ...data, message: fallbackMsg })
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
