// Nghiệp vụ cấu hình cửa hàng & khu vực giao hàng (BR-31…BR-34, BR-76).
// Truy vấn trực tiếp bằng knex, không dùng SP và không cache — thay đổi của Quản trị có hiệu lực ngay
// (các nơi khác đọc Stores / DeliveryZones luôn thấy dữ liệu mới nhất).
import { knex } from '../../db/knex.js'
import { HttpError } from '../../utils/httpError.js'

/** Hệ thống một cửa hàng: dòng Stores đầu tiên theo StoreId. */
async function findStoreRow(trx = knex) {
  const row = await trx('Stores as s')
    .orderBy('s.StoreId')
    .first(
      's.StoreId', 's.StoreCode', 's.StoreName', 's.Address', 's.Phone', 's.Status',
      's.MinLeadMinutes', 's.MaxAdvanceDays', 's.SlotCapacity', 's.ServiceRadiusKm',
      's.FreeShipFrom', 's.ReturnWindowHours', 's.BankName', 's.BankAccount', 's.BankHolder',
      knex.raw('CONVERT(VARCHAR(5), s.OpenTime, 108) AS OpenTimeStr'),
      knex.raw('CONVERT(VARCHAR(5), s.CloseTime, 108) AS CloseTimeStr'),
      knex.raw('CONVERT(VARCHAR(5), s.SameDayCutoff, 108) AS SameDayCutoffStr'),
    )
  if (!row) throw new HttpError(404, 'Không tìm thấy cửa hàng')
  return row
}

const toZoneDto = (r) => ({
  id: r.ZoneId,
  code: r.ZoneCode,
  name: r.ZoneName,
  fee: Number(r.Fee),
  etaText: r.EtaText ?? null,
  isActive: Boolean(r.IsActive),
})

/** Cấu hình cửa hàng đang hoạt động + danh sách khu vực giao (gồm cả khu vực đang tắt để quản lý). */
export async function getStoreSettings() {
  const store = await findStoreRow()
  const zones = await knex('DeliveryZones')
    .where({ StoreId: store.StoreId })
    .orderBy('ZoneId')
    .select('ZoneId', 'ZoneCode', 'ZoneName', 'Fee', 'EtaText', 'IsActive')
  return {
    id: store.StoreId,
    code: store.StoreCode,
    name: store.StoreName,
    address: store.Address,
    phone: store.Phone,
    status: store.Status,
    openTime: store.OpenTimeStr,
    closeTime: store.CloseTimeStr,
    sameDayCutoff: store.SameDayCutoffStr,
    minLeadMinutes: Number(store.MinLeadMinutes),
    maxAdvanceDays: Number(store.MaxAdvanceDays),
    slotCapacity: Number(store.SlotCapacity),
    serviceRadiusKm: Number(store.ServiceRadiusKm),
    freeShipFrom: Number(store.FreeShipFrom),
    returnWindowHours: Number(store.ReturnWindowHours),
    bank: { name: store.BankName ?? null, account: store.BankAccount ?? null, holder: store.BankHolder ?? null },
    zones: zones.map(toZoneDto),
  }
}

/**
 * Sửa thông tin cửa hàng. Giờ mới phải hợp lệ khi ghép với giá trị còn lại trong database:
 * mở trước đóng, giờ chốt đơn trong ngày nằm giữa giờ mở và giờ đóng (khớp CK_Stores_Hours).
 */
export async function updateStoreSettings(body) {
  const row = await findStoreRow()

  const patch = {}
  if (body.name !== undefined) patch.StoreName = body.name
  if (body.address !== undefined) patch.Address = body.address
  if (body.phone !== undefined) patch.Phone = body.phone
  if (body.status !== undefined) patch.Status = body.status
  if (body.openTime !== undefined) patch.OpenTime = body.openTime
  if (body.closeTime !== undefined) patch.CloseTime = body.closeTime
  if (body.sameDayCutoff !== undefined) patch.SameDayCutoff = body.sameDayCutoff
  if (body.minLeadMinutes !== undefined) patch.MinLeadMinutes = body.minLeadMinutes
  if (body.maxAdvanceDays !== undefined) patch.MaxAdvanceDays = body.maxAdvanceDays
  if (body.slotCapacity !== undefined) patch.SlotCapacity = body.slotCapacity
  if (body.serviceRadiusKm !== undefined) patch.ServiceRadiusKm = body.serviceRadiusKm
  if (body.freeShipFrom !== undefined) patch.FreeShipFrom = body.freeShipFrom
  if (body.returnWindowHours !== undefined) patch.ReturnWindowHours = body.returnWindowHours
  if (body.bank) {
    if (body.bank.name !== undefined) patch.BankName = body.bank.name
    if (body.bank.account !== undefined) patch.BankAccount = body.bank.account
    if (body.bank.holder !== undefined) patch.BankHolder = body.bank.holder
  }
  if (Object.keys(patch).length === 0) throw new HttpError(400, 'Không có thông tin nào để cập nhật')

  const open = body.openTime ?? row.OpenTimeStr
  const close = body.closeTime ?? row.CloseTimeStr
  const cutoff = body.sameDayCutoff ?? row.SameDayCutoffStr
  if (open >= close) throw new HttpError(400, 'Giờ mở cửa phải trước giờ đóng cửa')
  if (cutoff < open || cutoff > close) throw new HttpError(400, 'Giờ chốt đơn trong ngày phải nằm giữa giờ mở cửa và giờ đóng cửa')

  await knex('Stores').where({ StoreId: row.StoreId }).update(patch)
  return getStoreSettings()
}

/** Thêm khu vực giao cho cửa hàng hiện có. Mã khu vực tạo xong không đổi nữa. */
export async function createZone(body) {
  const { StoreId: storeId } = await findStoreRow()
  const dup = await knex('DeliveryZones').where({ StoreId: storeId, ZoneCode: body.code }).first('ZoneId')
  if (dup) throw new HttpError(409, `Đã có khu vực giao dùng mã “${body.code}”`)
  const [zone] = await knex('DeliveryZones')
    .insert({ StoreId: storeId, ZoneCode: body.code, ZoneName: body.name, Fee: body.fee, EtaText: body.etaText ?? null, IsActive: body.isActive ?? true })
    .returning('ZoneId')
  return { id: zone.ZoneId, code: body.code, name: body.name, fee: body.fee, etaText: body.etaText ?? null, isActive: body.isActive ?? true }
}

/** Sửa khu vực giao: chỉ đổi tên / phí / thời gian giao / bật tắt; mã và cửa hàng giữ nguyên. */
export async function updateZone(id, body) {
  const zone = await knex('DeliveryZones').where({ ZoneId: id }).first()
  if (!zone) throw new HttpError(404, 'Không tìm thấy khu vực giao hàng')

  const patch = {}
  if (body.name !== undefined) patch.ZoneName = body.name
  if (body.fee !== undefined) patch.Fee = body.fee
  if (body.etaText !== undefined) patch.EtaText = body.etaText
  if (body.isActive !== undefined) patch.IsActive = body.isActive
  if (Object.keys(patch).length === 0) throw new HttpError(400, 'Không có thông tin nào để cập nhật')

  await knex('DeliveryZones').where({ ZoneId: id }).update(patch)
  return {
    id,
    code: zone.ZoneCode,
    name: body.name ?? zone.ZoneName,
    fee: body.fee ?? Number(zone.Fee),
    etaText: body.etaText !== undefined ? body.etaText : zone.EtaText ?? null,
    isActive: body.isActive !== undefined ? body.isActive : Boolean(zone.IsActive),
  }
}
