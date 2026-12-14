// Nghiệp vụ Đơn hàng: kết nối Storefront (sp_Order_Place, tra cứu, hủy đơn) & Back-office (danh sách, xác nhận, soạn, hủy)
import { knex } from '../../db/knex.js'
import { callSp, sql } from '../../db/sp.js'
import { HttpError } from '../../utils/httpError.js'

// Ánh xạ SKU -> mã mock 'p01'..'p19' của Source_FE để các component cũ (ProductThumb, pickItems, CreateOrderModal) tương thích 100%
const FE_PID_BY_SKU = {
  'HEO-BACHI': 'p01',
  'HEO-NAC': 'p02',
  'HEO-SUON': 'p03',
  'HEO-XAY': 'p04',
  'BO-THAN': 'p05',
  'BO-BAP': 'p06',
  'BO-GAU': 'p07',
  'BO-DONG': 'p08',
  'GA-DUI': 'p09',
  'GA-UC': 'p10',
  'GA-NGUYEN': 'p11',
  'NT-GAN': 'p12',
  'NT-LONG': 'p13',
  'SC-BOLAT': 'p14',
  'SC-SUONRAM': 'p15',
  'KH-MUOI': 'p16',
  'SET-LAUBO2': 'p17',
  'SET-LAUGA3': 'p18',
  'CB-NUONG4': 'p19',
}

// Ánh xạ mã vùng cũ ở Storefront ('hl','tx','cnc' -> Z1; 'by','hb','pc' -> Z2)
const LEGACY_ZONE_CODE = {
  hl: 'Z1',
  tx: 'Z1',
  cnc: 'Z1',
  by: 'Z2',
  hb: 'Z2',
  pc: 'Z2',
}

const pad = (n) => String(n).padStart(2, '0')
function toDateStr(d) {
  if (!d) return null
  if (typeof d === 'string') return d.slice(0, 10)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
function toIsoLocal(d) {
  if (!d) return null
  if (typeof d === 'string') return d.replace(' ', 'T').slice(0, 19)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}
function toTimeHHMM(t) {
  if (!t) return '00:00'
  if (typeof t === 'string') return t.slice(0, 5)
  return `${pad(t.getHours())}:${pad(t.getMinutes())}`
}

/** Cấu hình trang Đặt hàng (Checkout) cho Storefront: ngày/giờ server, vùng giao, khung giờ đã kín, mã khuyến mãi đang chạy */
export async function getCheckoutMeta() {
  const [[clockRow], store, zones, promos, slotLoads] = await Promise.all([
    knex.raw(
      `SELECT CONVERT(VARCHAR(10), CAST(SYSDATETIME() AS DATE), 23) AS today,
              CONVERT(VARCHAR(10), DATEADD(DAY, 1, CAST(SYSDATETIME() AS DATE)), 23) AS tomorrow,
              CONVERT(VARCHAR(5), SYSDATETIME(), 108) AS nowTime`,
    ),
    knex('Stores')
      .where('Status', 'active')
      .orderBy('StoreId')
      .first(
        'StoreId',
        'StoreName',
        'Address',
        'Phone',
        'MinLeadMinutes',
        'MaxAdvanceDays',
        'SlotCapacity',
        'FreeShipFrom',
        'BankName',
        'BankAccount',
        'BankHolder',
        knex.raw('CONVERT(VARCHAR(5), OpenTime, 108) AS OpenHHMM'),
        knex.raw('CONVERT(VARCHAR(5), CloseTime, 108) AS CloseHHMM'),
        knex.raw('CONVERT(VARCHAR(5), SameDayCutoff, 108) AS CutoffHHMM'),
      ),
    knex('DeliveryZones')
      .where('IsActive', 1)
      .orderBy('ZoneId')
      .select('ZoneId', 'ZoneCode', 'ZoneName', 'Fee', 'EtaText'),
    knex('Promotions as p')
      .leftJoin('Categories as c', 'c.CategoryId', 'p.ApplyCategoryId')
      .where('p.Status', 'running')
      .where('p.PromoType', 'coupon')
      .whereNotNull('p.CouponCode')
      .whereRaw("',' + p.Channels + ',' LIKE '%,web,%'")
      .whereRaw('SYSDATETIME() BETWEEN p.StartAt AND p.EndAt')
      .whereRaw('(p.UsageLimit IS NULL OR p.UsedCount < p.UsageLimit)')
      .orderBy('p.Priority', 'asc')
      .select(
        'p.CouponCode',
        'p.PromoName',
        'p.ValueType',
        'p.Value',
        'p.MaxDiscount',
        'p.MinOrder',
        'p.RequiresCombo',
        'p.CustomerGroup',
        'c.CategoryCode as ApplyCategoryCode',
        'c.CategoryName as ApplyCategoryName',
      ),
    knex('vw_SlotLoad')
      .whereRaw('SlotDate >= CAST(SYSDATETIME() AS DATE)')
      .select(
        knex.raw('CONVERT(VARCHAR(10), SlotDate, 23) AS day'),
        knex.raw('CONVERT(VARCHAR(5), SlotStart, 108) AS startHHMM'),
        'OrderCount',
        'Capacity',
      ),
  ])

  const fullSlots = slotLoads
    .filter((s) => Number(s.OrderCount) >= Number(s.Capacity))
    .map((s) => `${s.day}_${s.startHHMM.slice(0, 2)}`)

  return {
    today: clockRow.today,
    tomorrow: clockRow.tomorrow,
    nowTime: clockRow.nowTime,
    store: {
      name: store?.StoreName ?? 'FreshMeat Hòa Lạc',
      address: store?.Address ?? '',
      phone: store?.Phone ?? '',
      openTime: store?.OpenHHMM ?? '05:00',
      closeTime: store?.CloseHHMM ?? '20:00',
      sameDayCutoff: store?.CutoffHHMM ?? '15:00',
      minLeadMinutes: Number(store?.MinLeadMinutes ?? 90),
      maxAdvanceDays: Number(store?.MaxAdvanceDays ?? 3),
      slotCapacity: Number(store?.SlotCapacity ?? 8),
      freeShipFrom: Number(store?.FreeShipFrom ?? 500000),
      bank: {
        bank: store?.BankName ?? 'Vietcombank',
        account: store?.BankAccount ?? '0071001234567',
        holder: store?.BankHolder ?? 'CONG TY TNHH FRESHMEAT',
        bin: '970436',
      },
    },
    zones: zones.map((z) => ({
      id: z.ZoneCode,
      zoneId: z.ZoneId,
      name: z.ZoneName,
      fee: Number(z.Fee),
      eta: z.EtaText ?? '45 phút',
    })),
    fullSlots,
    promos: promos.map((p) => ({
      code: p.CouponCode,
      name: p.PromoName,
      type: p.ValueType, // 'percent' | 'fixed' | 'freeship'
      value: Number(p.Value),
      max: p.MaxDiscount != null ? Number(p.MaxDiscount) : null,
      min: Number(p.MinOrder ?? 0),
      combo: Boolean(p.RequiresCombo),
      customerGroup: p.CustomerGroup ?? null,
      categoryCode: p.ApplyCategoryCode ?? null,
      categoryName: p.ApplyCategoryName ?? null,
      desc: p.PromoName,
    })),
  }
}

async function resolveZoneId(rawZone) {
  if (rawZone == null || rawZone === '') return null
  if (typeof rawZone === 'number' || /^\d+$/.test(String(rawZone))) {
    const z = await knex('DeliveryZones').where({ ZoneId: Number(rawZone), IsActive: 1 }).first('ZoneId')
    return z?.ZoneId ?? null
  }
  const str = String(rawZone).trim()
  const mappedCode = LEGACY_ZONE_CODE[str.toLowerCase()] ?? str.toUpperCase()
  const z = await knex('DeliveryZones').where({ ZoneCode: mappedCode, IsActive: 1 }).first('ZoneId')
  return z?.ZoneId ?? null
}

async function buildItemsTvp(items) {
  const skus = [...new Set(items.map((i) => i.sku).filter(Boolean))]
  const pids = [...new Set(items.map((i) => i.productId).filter(Boolean))]

  const q = knex('Products').select('ProductId', 'Sku', 'ProductName', 'ProductType')
  if (skus.length && pids.length) q.whereIn('Sku', skus).orWhereIn('ProductId', pids)
  else if (skus.length) q.whereIn('Sku', skus)
  else q.whereIn('ProductId', pids)

  const products = await q
  const bySku = new Map(products.map((p) => [p.Sku, p]))
  const byId = new Map(products.map((p) => [p.ProductId, p]))
  const allPids = products.map((p) => p.ProductId)
  const options = allPids.length
    ? await knex('ProductOptions').whereIn('ProductId', allPids).where('IsActive', 1).select('OptionId', 'ProductId', 'Grams')
    : []

  const tvp = new sql.Table('dbo.OrderItemInput')
  tvp.columns.add('LineNum', sql.SmallInt, { nullable: false })
  tvp.columns.add('ProductId', sql.Int, { nullable: false })
  tvp.columns.add('OptionId', sql.Int, { nullable: true })
  tvp.columns.add('Quantity', sql.SmallInt, { nullable: false })
  tvp.columns.add('PrepNote', sql.NVarChar(60), { nullable: true })
  tvp.columns.add('DealPct', sql.TinyInt, { nullable: true })

  items.forEach((item, idx) => {
    const p = (item.productId ? byId.get(item.productId) : undefined) ?? (item.sku ? bySku.get(item.sku) : undefined)
    if (!p) throw new HttpError(400, `Không tìm thấy sản phẩm "${item.sku || item.productId}"`, 51206)

    let optId = null
    if (p.ProductType === 'cut') {
      const opt =
        (item.optionId ? options.find((o) => o.ProductId === p.ProductId && o.OptionId === item.optionId) : undefined) ??
        (item.grams ? options.find((o) => o.ProductId === p.ProductId && o.Grams === item.grams) : undefined)
      if (!opt) throw new HttpError(400, `Quy cách của "${p.ProductName}" không hợp lệ`, 51208)
      optId = opt.OptionId
    }

    tvp.rows.add(
      idx + 1,
      p.ProductId,
      optId,
      item.qty,
      item.prep ? item.prep.trim() : null,
      item.dealPct ?? null,
    )
  })

  return tvp
}

/** Đặt đơn hàng mới qua sp_Order_Place (dùng cho cả Storefront kênh 'web' và Back-office 'phone'/'social') */
export async function placeOrderInDb(payload, { channel = 'web', actorId = null } = {}) {
  const cleanPhone = payload.receiverPhone.replace(/\s+/g, '')
  const customer = await knex('Customers').where('Phone', cleanPhone).first('CustomerId')
  const zoneId = payload.fulfillment === 'delivery' ? await resolveZoneId(payload.zoneId) : null

  // Chuẩn hóa phương thức thanh toán theo quy tắc sp_Order_Place:
  // - Đơn web: chỉ 'cod' (khi giao) hoặc 'vietqr'; nếu khách chọn pickup + trả khi nhận -> chuyển sang 'vietqr' hoặc 'cash' tùy kênh
  let payMethod = payload.payMethod
  if (payload.fulfillment === 'pickup' && payMethod === 'cod') {
    payMethod = channel === 'web' ? 'vietqr' : 'cash'
  }

  const slotStart = payload.slotStart.length === 5 ? `${payload.slotStart}:00` : payload.slotStart
  const slotEnd = payload.slotEnd.length === 5 ? `${payload.slotEnd}:00` : payload.slotEnd
  const tvp = await buildItemsTvp(payload.items)

  const { output } = await callSp('sp_Order_Place', {
    input: {
      Channel: [sql.VarChar(10), channel],
      CustomerId: [sql.Int, customer?.CustomerId ?? null],
      ReceiverName: [sql.NVarChar(120), payload.receiverName.trim()],
      ReceiverPhone: [sql.VarChar(20), cleanPhone],
      Fulfillment: [sql.VarChar(10), payload.fulfillment],
      AddressText: [sql.NVarChar(250), payload.fulfillment === 'delivery' ? (payload.addressText ?? '').trim() : null],
      ZoneId: [sql.Int, zoneId],
      DistanceKm: [sql.Decimal(4, 1), payload.fulfillment === 'delivery' ? (payload.distanceKm ?? 1.5) : null],
      SlotDate: [sql.VarChar(10), payload.slotDate],
      SlotStart: [sql.VarChar(8), slotStart],
      SlotEnd: [sql.VarChar(8), slotEnd],
      PaymentMethod: [sql.VarChar(10), payMethod],
      CouponCode: [sql.VarChar(12), payload.couponCode ? payload.couponCode.trim().toUpperCase() : null],
      CustomerNote: [sql.NVarChar(300), payload.customerNote ? payload.customerNote.trim() : null],
      CreatedBy: [sql.Int, channel === 'web' ? null : actorId],
      Items: tvp,
      Quiet: [sql.Bit, 1],
    },
    output: {
      OrderId: sql.Int,
      OrderCode: sql.VarChar(20),
    },
  })

  return getOrderDetailByCode(output.OrderCode)
}

/** Đọc danh sách đơn hàng từ SQL Server định dạng tương thích đồng thời cho cả Source_FE và Storefront */
async function loadOrdersWhere(modifyQuery) {
  const q = knex('Orders as o')
    .leftJoin('Customers as c', 'c.CustomerId', 'o.CustomerId')
    .leftJoin('DeliveryZones as z', 'z.ZoneId', 'o.ZoneId')
    .leftJoin('Promotions as pr', 'pr.PromotionId', 'o.PromotionId')
    .leftJoin('StaffAccounts as sh', 'sh.StaffId', 'o.ShipperId')
    .leftJoin('StaffAccounts as cf', 'cf.StaffId', 'o.ConfirmedBy')
    .orderBy('o.CreatedAt', 'desc')
    .select(
      'o.OrderId',
      'o.OrderCode',
      'o.Channel',
      'o.CustomerId',
      'c.FullName as CustomerFullName',
      'c.CustomerGroup',
      'o.ReceiverName',
      'o.ReceiverPhone',
      'o.Fulfillment',
      'o.AddressText',
      'o.ZoneId',
      'z.ZoneCode',
      'z.ZoneName',
      'o.DistanceKm',
      knex.raw('CONVERT(VARCHAR(10), o.SlotDate, 23) AS SlotDateStr'),
      knex.raw('CONVERT(VARCHAR(5), o.SlotStart, 108) AS SlotStartHHMM'),
      knex.raw('CONVERT(VARCHAR(5), o.SlotEnd, 108) AS SlotEndHHMM'),
      'o.Status',
      'o.PaymentMethod',
      'o.PaymentStatus',
      'o.DeliveryStatus',
      'o.Subtotal',
      'o.ShippingFee',
      'o.Discount',
      'o.Total',
      'o.PaidAmount',
      'o.RefundedAmount',
      'pr.CouponCode',
      'pr.PromoCode',
      'o.CustomerNote',
      'o.PackingNote',
      'o.ShipperId',
      'sh.FullName as ShipperName',
      'cf.FullName as ConfirmedByName',
      'o.CreatedAt',
      'o.ConfirmedAt',
      'o.ReadyAt',
      'o.CompletedAt',
      'o.CancelledAt',
      'o.CancelReason',
      'o.CancelledBy',
    )

  if (modifyQuery) modifyQuery(q)
  const orderRows = await q
  if (!orderRows.length) return []

  const orderIds = orderRows.map((o) => o.OrderId)
  const [itemRows, moveRows] = await Promise.all([
    knex('OrderItems as oi')
      .join('Products as p', 'p.ProductId', 'oi.ProductId')
      .leftJoin('ProductOptions as po', 'po.OptionId', 'oi.OptionId')
      .whereIn('oi.OrderId', orderIds)
      .orderBy('oi.LineNum', 'asc')
      .select(
        'oi.OrderItemId',
        'oi.OrderId',
        'oi.LineNum',
        'oi.ProductId',
        'p.Sku',
        'p.ProductName',
        'p.ProductType',
        'p.Unit',
        'oi.OptionId',
        'po.Grams',
        'po.OptionLabel',
        'oi.PrepNote',
        'oi.Quantity',
        'oi.UnitPrice',
        'oi.DealPct',
        'oi.LineTotal',
        'oi.IsPicked',
        'oi.IsRemoved',
      ),
    knex('StockMovements as m')
      .join('OrderItems as oi', 'oi.OrderItemId', 'm.OrderItemId')
      .leftJoin('StockBatches as b', 'b.BatchId', 'm.BatchId')
      .leftJoin('Products as p', 'p.ProductId', 'm.ProductId')
      .whereIn('oi.OrderId', orderIds)
      .where('m.MoveType', 'order')
      .select(
        'm.OrderItemId',
        'b.BatchCode',
        knex.raw('CONVERT(VARCHAR(10), b.ExpiryDate, 23) AS ExpiryStr'),
        'p.Sku as MoveSku',
        'm.Quantity',
      ),
  ])

  const picksByItem = new Map()
  for (const m of moveRows) {
    if (!picksByItem.has(m.OrderItemId)) picksByItem.set(m.OrderItemId, [])
    picksByItem.get(m.OrderItemId).push({
      batchId: m.BatchCode,
      productId: FE_PID_BY_SKU[m.MoveSku] ?? m.MoveSku,
      amount: Math.abs(Number(m.Quantity)),
      expiry: m.ExpiryStr,
    })
  }

  const itemsByOrder = new Map()
  for (const i of itemRows) {
    if (!itemsByOrder.has(i.OrderId)) itemsByOrder.set(i.OrderId, [])
    itemsByOrder.get(i.OrderId).push({
      orderItemId: i.OrderItemId,
      lineNum: i.LineNum,
      dbProductId: i.ProductId,
      sku: i.Sku,
      productName: i.ProductName,
      // Tương thích Source_FE ('p01'..'p19') và Storefront ('1'..'19' hoặc 'p01')
      productId: FE_PID_BY_SKU[i.Sku] ?? String(i.ProductId),
      optionId: i.Grams != null ? String(i.Grams) : (i.OptionId != null ? String(i.OptionId) : undefined),
      dbOptionId: i.OptionId ?? null,
      optionLabel: i.OptionLabel ?? null,
      qty: Number(i.Quantity),
      unitPrice: Number(i.UnitPrice),
      lineTotal: Number(i.LineTotal),
      prep: i.PrepNote ?? undefined,
      deal: i.DealPct != null ? { pct: Number(i.DealPct) } : undefined,
      picked: Boolean(i.IsPicked),
      removed: Boolean(i.IsRemoved),
      picks: picksByItem.get(i.OrderItemId) ?? [],
    })
  }

  return orderRows.map((o) => {
    const createdAt = toIsoLocal(o.CreatedAt)
    const slot = `${toTimeHHMM(o.SlotStartHHMM)} – ${toTimeHHMM(o.SlotEndHHMM)}`
    const history = [
      {
        at: createdAt,
        title: 'Tạo đơn',
        description: { web: 'Khách đặt trên website', phone: 'Nhận đơn qua điện thoại', social: 'Nhận đơn qua Zalo / Facebook' }[o.Channel],
        by: o.Channel === 'web' ? 'Khách hàng' : 'Nhân viên',
        tone: 'neutral',
      },
    ]
    if (o.ConfirmedAt) {
      history.push({ at: toIsoLocal(o.ConfirmedAt), title: 'Xác nhận đơn', by: o.ConfirmedByName || 'Cửa hàng', tone: 'info' })
    }
    if (o.ReadyAt) {
      history.push({ at: toIsoLocal(o.ReadyAt), title: 'Soạn xong & sẵn sàng', description: o.PackingNote || undefined, by: 'Cửa hàng', tone: 'fresh' })
    }
    if (o.CompletedAt) {
      history.push({ at: toIsoLocal(o.CompletedAt), title: o.Fulfillment === 'pickup' ? 'Khách đã nhận hàng' : 'Giao thành công', by: o.ShipperName || 'Cửa hàng', tone: 'fresh' })
    }
    if (o.CancelledAt) {
      history.push({ at: toIsoLocal(o.CancelledAt), title: 'Đã hủy đơn', description: o.CancelReason || undefined, by: o.CancelledBy || 'Hệ thống', tone: 'danger' })
    }

    return {
      orderId: o.OrderId,
      id: o.OrderCode,
      channel: o.Channel,
      customer: { name: o.ReceiverName, phone: o.ReceiverPhone },
      guest: {
        name: o.CustomerFullName || o.ReceiverName,
        phone: o.ReceiverPhone,
        group: o.CustomerGroup || 'new',
      },
      createdAt,
      date: toDateStr(o.SlotDateStr),
      slot,
      fulfillment: o.Fulfillment,
      address: o.AddressText ?? null,
      zoneId: o.ZoneCode ?? null,
      zoneName: o.ZoneName ?? null,
      distanceKm: o.DistanceKm != null ? Number(o.DistanceKm) : null,
      status: o.Status,
      payment: o.PaymentStatus,
      payMethod: o.PaymentMethod,
      delivery: o.DeliveryStatus,
      subtotal: Number(o.Subtotal),
      fee: Number(o.ShippingFee),
      discount: Number(o.Discount),
      total: Number(o.Total),
      paid: Number(o.PaidAmount),
      refunded: Number(o.RefundedAmount),
      promo: o.CouponCode ?? o.PromoCode ?? null,
      note: o.CustomerNote ?? null,
      packingNote: o.PackingNote ?? null,
      shipperName: o.ShipperName ?? null,
      cancelReason: o.CancelReason ?? null,
      lines: itemsByOrder.get(o.OrderId) ?? [],
      history,
      notes: o.CustomerNote ? [{ at: createdAt, by: o.ReceiverName, text: `Ghi chú khách: ${o.CustomerNote}` }] : [],
    }
  })
}

export async function listAllOrders() {
  return loadOrdersWhere((q) => q.limit(100))
}

export async function getOrderDetailByCode(code, { verifyPhone } = {}) {
  const normCode = String(code ?? '').trim().toUpperCase()
  const rows = await loadOrdersWhere((q) => q.where('o.OrderCode', normCode))
  const order = rows[0]
  if (!order) throw new HttpError(404, `Không tìm thấy đơn hàng ${normCode}`)

  if (verifyPhone) {
    const clean = String(verifyPhone).replace(/\s+/g, '')
    if (order.customer.phone.replace(/\s+/g, '') !== clean) {
      throw new HttpError(403, 'Số điện thoại không khớp với đơn hàng', 51311)
    }
  }
  return order
}

export async function listCustomerOrdersByPhone(phone) {
  const clean = String(phone ?? '').replace(/\s+/g, '')
  if (!/^0\d{9}$/.test(clean)) return []
  return loadOrdersWhere((q) => q.where('o.ReceiverPhone', clean))
}

async function resolveOrderIdByCode(code) {
  const norm = String(code ?? '').trim().toUpperCase()
  const row = await knex('Orders').where('OrderCode', norm).first('OrderId', 'OrderCode')
  if (!row) throw new HttpError(404, `Không tìm thấy đơn hàng ${norm}`, 51300)
  return row
}

export async function confirmOrderByCode(code, actorId) {
  const row = await resolveOrderIdByCode(code)
  await callSp('sp_Order_Confirm', {
    input: { OrderId: [sql.Int, row.OrderId], ActorId: [sql.Int, actorId] },
  })
  return getOrderDetailByCode(row.OrderCode)
}

export async function startPickingByCode(code, actorId) {
  const row = await resolveOrderIdByCode(code)
  await callSp('sp_Order_StartPicking', {
    input: { OrderId: [sql.Int, row.OrderId], ActorId: [sql.Int, actorId] },
  })
  return getOrderDetailByCode(row.OrderCode)
}

export async function markItemPickedById(orderItemId, actorId, picked) {
  const item = await knex('OrderItems as oi')
    .join('Orders as o', 'o.OrderId', 'oi.OrderId')
    .where('oi.OrderItemId', orderItemId)
    .first('o.OrderId', 'o.OrderCode', 'o.Status')
  if (!item) throw new HttpError(404, 'Không tìm thấy dòng đơn', 51300)

  if (item.Status === 'confirmed') {
    await callSp('sp_Order_StartPicking', {
      input: { OrderId: [sql.Int, item.OrderId], ActorId: [sql.Int, actorId] },
    })
  }
  await callSp('sp_Order_MarkItemPicked', {
    input: {
      OrderItemId: [sql.Int, orderItemId],
      ActorId: [sql.Int, actorId],
      Picked: [sql.Bit, picked ? 1 : 0],
    },
  })
  return getOrderDetailByCode(item.OrderCode)
}

export async function markOrderReadyByCode(code, actorId, packingNote) {
  const row = await resolveOrderIdByCode(code)
  await callSp('sp_Order_MarkReady', {
    input: {
      OrderId: [sql.Int, row.OrderId],
      ActorId: [sql.Int, actorId],
      PackingNote: [sql.NVarChar(300), packingNote || null],
    },
  })
  return getOrderDetailByCode(row.OrderCode)
}

export async function cancelOrderByCode(code, { actorId = null, customerPhone = null, reason, note = null }) {
  const row = await resolveOrderIdByCode(code)
  await callSp('sp_Order_Cancel', {
    input: {
      OrderId: [sql.Int, row.OrderId],
      ActorId: [sql.Int, actorId],
      CustomerPhone: [sql.VarChar(20), customerPhone ? customerPhone.replace(/\s+/g, '') : null],
      Reason: [sql.NVarChar(100), reason],
      Note: [sql.NVarChar(100), note || null],
    },
  })
  return getOrderDetailByCode(row.OrderCode)
}
