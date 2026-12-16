// Gọi API kiểu bảo quản (/api/storage-types) và API quản lý kho (/api/inventory).
import { api } from '@/lib/api'
import { storageLook } from '@/lib/look'
import { setStorageTypes } from './store'

/** Thêm icon / tone để dùng với <StorageTag type={…} /> */
export const withLook = (t) => ({ ...t, ...storageLook(t.code) })

export const storageTypesApi = {
  /** Danh sách đã kèm icon / tone; đồng bộ luôn vào store tồn kho (store dùng mã kiểu làm id) */
  list: async () => {
    const list = (await api.get('/storage-types')).map(withLook)
    setStorageTypes(list.map((t) => ({ ...t, id: t.code, dbId: t.id })))
    return list
  },
  create: (body) => api.post('/storage-types', body),
  update: (id, body) => api.put(`/storage-types/${id}`, body),
  remove: (id) => api.delete(`/storage-types/${id}`),
}

export const inventoryApi = {
  summary: () => api.get('/inventory/summary'),
  batches: (params = {}) => {
    const qs = new URLSearchParams()
    if (params.productId) qs.set('productId', params.productId)
    if (params.state) qs.set('state', params.state)
    const suffix = qs.toString() ? `?${qs}` : ''
    return api.get(`/inventory/batches${suffix}`)
  },
  toggleDiscount: (id, disabled) => api.patch(`/inventory/batches/${id}/discount`, { disabled }),
  movements: (params = {}) => {
    const qs = new URLSearchParams()
    if (params.type) qs.set('type', params.type)
    if (params.productId) qs.set('productId', params.productId)
    if (params.limit) qs.set('limit', params.limit)
    const suffix = qs.toString() ? `?${qs}` : ''
    return api.get(`/inventory/movements${suffix}`)
  },
  requests: (params = {}) => {
    const qs = new URLSearchParams()
    if (params.status && params.status !== 'all') qs.set('status', params.status)
    if (params.type && params.type !== 'all') qs.set('type', params.type)
    if (params.from) qs.set('from', params.from)
    if (params.to) qs.set('to', params.to)
    if (params.search) qs.set('search', params.search)
    const suffix = qs.toString() ? `?${qs}` : ''
    return api.get(`/inventory/requests${suffix}`)
  },
  createRequest: (body) => api.post('/inventory/requests', body),
  createBatchActionRequest: (body) => api.post('/inventory/requests/batch-action', body),
  approveRequest: (id) => api.post(`/inventory/requests/${id}/approve`),
  rejectRequest: (id, reason) => api.post(`/inventory/requests/${id}/reject`, { reason }),
  cancelRequest: (id) => api.post(`/inventory/requests/${id}/cancel`),
}
