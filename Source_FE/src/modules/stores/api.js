// API cấu hình cửa hàng: GET/PUT /store-settings (trường vô hướng) và /store-settings/zones (vùng giao).
import { api } from '@/lib/api'

export const storeSettingsApi = {
  /** Toàn bộ cấu hình: các trường vô hướng + danh sách vùng giao (zones). */
  get: () => api.get('/store-settings'),
  /** Lưu trường vô hướng: name, address, phone, openTime, closeTime, sameDayCutoff, minLeadMinutes, maxAdvanceDays, slotCapacity, serviceRadiusKm, freeShipFrom, returnWindowHours, bankName, bankAccount, bankHolder. */
  update: (body) => api.put('/store-settings', body),
  /** Thêm vùng giao — server tự sinh mã; mã vùng bất biến sau khi tạo, không xóa vùng. */
  addZone: (body) => api.post('/store-settings/zones', body),
  /** Sửa vùng theo id: name, fee, etaText, isActive. */
  updateZone: (id, body) => api.put(`/store-settings/zones/${id}`, body),
}
