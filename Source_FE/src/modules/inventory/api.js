// Gọi API kiểu bảo quản (/api/storage-types). BE trả:
// { id, code, name, temp, shelfLifeDays, guide, tiers: [{ days, pct }], active, productCount, products: [tên] }
// Biểu tượng + màu nhãn chưa có trong database → lấy từ @/lib/look (lưu trên trình duyệt).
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
