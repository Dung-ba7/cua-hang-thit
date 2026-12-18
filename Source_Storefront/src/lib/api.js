// Gọi API backend cho Storefront. Mặc định gọi "/api/..." — lúc chạy `npm run dev`, Vite proxy sang Source_BE (cổng 4000).
// Khi triển khai BE và Storefront khác domain: đặt VITE_API_URL trong file .env của Source_Storefront.

const BASE = (import.meta.env?.VITE_API_URL ?? '/api').replace(/\/+$/, '')
const CUSTOMER_TOKEN_KEY = 'fm.shop.token'

export class ApiError extends Error {
  constructor(status, body) {
    super(body?.message ?? 'Lỗi không xác định')
    this.status = status
    this.code = body?.code ?? status
    this.details = body?.details
  }
}

let volatileToken
export const customerTokenStore = {
  get() {
    if (volatileToken !== undefined) return volatileToken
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
      volatileToken = undefined
    } catch {
      // Vẫn đăng nhập/đăng xuất được trong tab hiện tại khi trình duyệt chặn lưu trữ.
      volatileToken = token || null
    }
  },
  subscribe(listener) {
    const onStorage = (e) => {
      if (e.storageArea === localStorage && (e.key === CUSTOMER_TOKEN_KEY || e.key === null)) {
        volatileToken = undefined
        listener()
      }
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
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

const REQUEST_TIMEOUT_MS = 25000

async function request(method, path, { body, signal, auth = true } = {}) {
  const token = auth ? customerTokenStore.get() : null
  const controller = new AbortController()
  let timedOut = false
  const timer = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, REQUEST_TIMEOUT_MS)
  const onExternalAbort = () => controller.abort()
  if (signal) {
    if (signal.aborted) {
      clearTimeout(timer)
      controller.abort()
    } else {
      signal.addEventListener('abort', onExternalAbort, { once: true })
    }
  }

  let res, text
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      signal: controller.signal,
      headers: {
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
    text = await res.text()
  } catch (err) {
    if (err?.name === 'AbortError') {
      if (timedOut) {
        throw new ApiError(0, { code: 0, message: 'Yêu cầu quá thời gian chờ. Kiểm tra Source_BE (cổng 4000) hoặc kết nối SQL Server.' })
      }
      throw err
    }
    throw new ApiError(0, { code: 0, message: 'Không kết nối được máy chủ. Kiểm tra Source_BE (cổng 4000) đã chạy chưa.' })
  } finally {
    clearTimeout(timer)
    if (signal) signal.removeEventListener('abort', onExternalAbort)
  }

  let data = null
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    data = text?.trim() ? { message: text.trim() } : null
  }

  if (!res.ok) {
    const fallbackMsg =
      res.status >= 500
        ? 'Không kết nối được máy chủ API (Source_BE cổng 4000) hoặc máy chủ đang khởi động lại.'
        : undefined
    throw new ApiError(res.status, data?.message ? data : { ...data, message: fallbackMsg })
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
