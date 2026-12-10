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

async function request(method, path, body) {
  const token = tokenStore.get()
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
    throw new ApiError(0, { code: 0, message: 'Không kết nối được máy chủ. Kiểm tra BE đã chạy chưa.' })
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
