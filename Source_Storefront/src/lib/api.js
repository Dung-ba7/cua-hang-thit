const BASE = (import.meta.env?.VITE_API_URL ?? '/api').replace(/\/+$/, '')

export class ApiError extends Error {
  constructor(status, body) {
    super(body?.message ?? 'Không tải được dữ liệu, vui lòng thử lại')
    this.status = status
    this.code = body?.code ?? status
  }
}

export async function get(path, { signal } = {}) {
  let response
  try {
    response = await fetch(`${BASE}${path}`, { signal, cache: 'no-store' })
  } catch (error) {
    if (error.name === 'AbortError') throw error
    throw new ApiError(0, { message: 'Không kết nối được cửa hàng. Vui lòng thử lại.' })
  }
  let body
  try { body = await response.json() } catch { throw new ApiError(response.status) }
  if (!response.ok) throw new ApiError(response.status, body)
  return body
}

export const api = { get }
