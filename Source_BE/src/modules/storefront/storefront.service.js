// Nghiệp vụ Đặt hàng & Thanh toán phía khách hàng (Checkout.jsx & OrderSuccess.jsx).
// Mọi kiểm tra tồn kho FEFO, sức chứa khung giờ, tính giá và mã giảm giá khi tạo đơn đều đi qua dbo.sp_Order_Place.
import { config } from '../../config.js'
import { knex } from '../../db/knex.js'
import { callSp, sql } from '../../db/sp.js'
import { HttpError } from '../../utils/httpError.js'
import { dealOptionPrice, dealPrice } from '../../utils/price.js'
import { PREP_OPTIONS, prepNoteOf } from '../../utils/prep.js'
import {
  createPayosPaymentLink,
  getPayosPaymentLinkInfo,
  isPayosConfigured,
  normalizeOrderCode,
} from '../../utils/payos.js'
import { buildMockQrPayload, createQrSessionId, verifyMockQrPayload } from '../../utils/mockQr.js'
import { recordGatewayCallback } from '../payments/payments.service.js'

// Khung giờ giao / nhận tiêu chuẩn trên Storefront (nằm trong giờ mở cửa 05:00 – 20:00 của cửa hàng)
const DEFAULT_SLOTS = [
  { id: '05', label: '05:00 – 06:00', start: '05:00', end: '06:00' },
  { id: '06', label: '06:00 – 07:00', start: '06:00', end: '07:00' },
  { id: '07', label: '07:00 – 08:00', start: '07:00', end: '08:00' },
  { id: '08', label: '08:00 – 09:00', start: '08:00', end: '09:00' },
  { id: '10', label: '10:00 – 11:00', start: '10:00', end: '11:00' },
  { id: '11', label: '11:00 – 12:00', start: '11:00', end: '12:00' },
  { id: '14', label: '14:00 – 15:00', start: '14:00', end: '15:00' },
  { id: '16', label: '16:00 – 17:00', start: '16:00', end: '17:00' },
  { id: '17', label: '17:00 – 18:00', start: '17:00', end: '18:00' },
  { id: '18', label: '18:00 – 19:00', start: '18:00', end: '19:00' },
]

// Bảng tương thích ngược cho giỏ hàng localStorage cũ của Storefront ('p01'..'p19' -> Sku trong dbo.Products)
const LEGACY_SKU_BY_ID = {
  p01: 'HEO-BACHI',
  p02: 'HEO-NAC',
  p03: 'HEO-SUON',
  p04: 'HEO-XAY',
  p05: 'BO-THAN',
  p06: 'BO-BAP',
  p07: 'BO-GAU',
  p08: 'BO-DONG',
  p09: 'GA-DUI',
  p10: 'GA-UC',
  p11: 'GA-NGUYEN',
  p12: 'NT-GAN',
  p13: 'NT-LONG',
  p14: 'SC-BOLAT',
  p15: 'SC-SUONRAM',
  p16: 'KH-MUOI',
  p17: 'SET-LAUBO2',
  p18: 'SET-LAUGA3',
  p19: 'CB-NUONG4',
}

// Bảng tương thích mã khu vực mock của Storefront ('hl', 'tx', ...) sang ZoneCode trong dbo.DeliveryZones
const LEGACY_ZONE_BY_ID = {
  hl: 'Z1',
  tx: 'Z1',
  cnc: 'Z1',
  by: 'Z2',
  hb: 'Z2',
  pc: 'Z3',
}

const VIETCOMBANK_BIN = '970436'

async function getActiveStore() {
  const rows = await knex.raw(`
    SELECT TOP (1)
      StoreId, StoreCode, StoreName, Address, Phone, Status,
      CONVERT(VARCHAR(5), OpenTime, 108) AS OpenTime,
      CONVERT(VARCHAR(5), CloseTime, 108) AS CloseTime,
      CONVERT(VARCHAR(5), SameDayCutoff, 108) AS SameDayCutoff,
      MinLeadMinutes, MaxAdvanceDays, SlotCapacity, ServiceRadiusKm, FreeShipFrom, ReturnWindowHours,
      BankName, BankAccount, BankHolder,
      CONVERT(VARCHAR(10), CAST(SYSDATETIME() AS DATE), 23) AS Today,
      CONVERT(VARCHAR(19), SYSDATETIME(), 126) AS NowIso,
      CONVERT(VARCHAR(5), CAST(SYSDATETIME() AS TIME(0)), 108) AS NowTime
    FROM dbo.Stores
    WHERE Status = 'active'
    ORDER BY StoreId
  `)
  const store = rows?.[0]
  if (!store) throw new HttpError(400, 'Cửa hàng đang tạm ngưng nhận đơn.', 51200)
  return store
}

/** Ánh xạ zoneId (số ZoneId, mã 'Z1'/'Z2', hoặc mã cũ 'hl'/'tx'...) sang dòng thật trong dbo.DeliveryZones */
async function resolveZone(storeId, zoneInput) {
  if (zoneInput === null || zoneInput === undefined || zoneInput === '') return null
  const zones = await knex('DeliveryZones').where({ StoreId: storeId })

  if (typeof zoneInput === 'number' || /^\d+$/.test(String(zoneInput))) {
    const z = zones.find((x) => x.ZoneId === Number(zoneInput))
    if (z && z.IsActive) return z
    throw new HttpError(400, 'Khu vực này cửa hàng chưa giao tới.', 51211)
  }

  const raw = String(zoneInput).trim()
  const mappedCode = LEGACY_ZONE_BY_ID[raw.toLowerCase()] ?? raw.toUpperCase()
  const z = zones.find((x) => x.ZoneCode.toUpperCase() === mappedCode)
  if (z && z.IsActive) return z
  throw new HttpError(400, 'Khu vực này cửa hàng chưa giao tới.', 51211)
}

/** Tách ngày & khung giờ từ payload linh hoạt ({ slotDate, slotStart, slotEnd } hoặc { date, slot: '17:00 – 18:00' }) */
function parseSchedule(payload) {
  const slotDate = payload.slotDate || payload.date
  if (!slotDate) throw new HttpError(400, 'Vui lòng chọn ngày giao / nhận hàng')

  let slotStart = payload.slotStart?.slice(0, 5)
  let slotEnd = payload.slotEnd?.slice(0, 5)
  if ((!slotStart || !slotEnd) && payload.slot) {
    const m = /^(\d{2}:\d{2})\s*[–-]\s*(\d{2}:\d{2})$/.exec(payload.slot.trim())
    if (m) {
      slotStart = m[1]
      slotEnd = m[2]
    }
  }
  if (!slotStart || !slotEnd) throw new HttpError(400, 'Vui lòng chọn khung giờ giao / nhận hàng')
  return { slotDate, slotStart, slotEnd }
}

/**
 * Chuẩn hóa danh sách dòng hàng từ client sang đúng (ProductId, OptionId, Quantity, PrepNote, DealPct) trong SQL Server,
 * đồng thời lấy luôn giá niêm yết kênh 'web' qua dbo.fn_ListPrice để phục vụ kiểm tra mã giảm giá.
 */
async function resolveCartItems(rawItems) {
  const dbProducts = await knex('Products as p')
    .join('Categories as c', 'c.CategoryId', 'p.CategoryId')
    .select(
      'p.ProductId',
      'p.Sku',
      'p.ProductName',
      'p.ProductType',
      'p.Status',
      'p.CategoryId',
      'c.ParentId as ParentCat',
      knex.raw("dbo.fn_ListPrice(p.ProductId, NULL, 'web') AS ListPrice"),
    )

  const dbOptions = await knex('ProductOptions as o')
    .where('o.IsActive', 1)
    .select('o.OptionId', 'o.ProductId', 'o.Grams', 'o.OptionLabel',
      knex.raw("dbo.fn_ListPrice(o.ProductId, o.OptionId, 'web') AS ListPrice"))

  return rawItems.map((item, idx) => {
    let prod = null
    if (item.sku) {
      const skuUpper = item.sku.trim().toUpperCase()
      prod = dbProducts.find((p) => p.Sku === skuUpper)
    } else if (typeof item.productId === 'number' || /^\d+$/.test(String(item.productId ?? ''))) {
      const pid = Number(item.productId)
      prod = dbProducts.find((p) => p.ProductId === pid)
    } else if (typeof item.productId === 'string') {
      const key = item.productId.trim()
      const sku = LEGACY_SKU_BY_ID[key.toLowerCase()] ?? key.toUpperCase()
      prod = dbProducts.find((p) => p.Sku === sku)
    }

    if (!prod || prod.Status !== 'selling') {
      throw new HttpError(400, `Sản phẩm "${prod?.ProductName ?? item.sku ?? item.productId ?? `#${idx + 1}`}" hiện không bán.`, 51206)
    }

    let opt = null
    if (prod.ProductType === 'cut') {
      const opts = dbOptions.filter((o) => o.ProductId === prod.ProductId)
      if (item.grams != null) {
        opt = opts.find((o) => o.Grams === Number(item.grams))
      } else if (item.optionId != null && item.optionId !== '') {
        const num = Number(item.optionId)
        // OptionId trong DB là số nhỏ (1..40), còn Grams >= 50 (300, 500, 1000...) nên không bao giờ trùng nhau
        opt =
          typeof item.optionId === 'string'
            ? (opts.find((o) => o.Grams === num) ?? opts.find((o) => o.OptionId === num))
            : (opts.find((o) => o.OptionId === num) ?? opts.find((o) => o.Grams === num))
      }
      if (!opt) throw new HttpError(400, `Quy cách của "${prod.ProductName}" không hợp lệ.`, 51208)
    } else if (item.optionId != null && item.optionId !== '') {
      throw new HttpError(400, `Quy cách của "${prod.ProductName}" không hợp lệ.`, 51208)
    }

    const dealPct = item.dealPct ?? item.deal?.pct ?? null
    if (dealPct != null && prod.ProductType === 'combo') {
      throw new HttpError(400, 'Set / combo không bán theo giá tốt cận hạn.', 51209)
    }

    const productPrice = Number(prod.ListPrice ?? 0)
    const basePrice = opt ? Number(opt.ListPrice ?? 0) : productPrice
    // dbo.fn_DealPrice: hàng cắt dùng giá / 100g chưa giảm và chỉ làm tròn sau cùng.
    const unitPrice =
      dealPct == null
        ? basePrice
        : opt
          ? dealOptionPrice(productPrice, opt.Grams, dealPct)
          : dealPrice(basePrice, dealPct)
    const prepNote = prod.ProductType === 'cut' ? prepNoteOf(item.prep) : null

    return {
      lineNum: idx + 1,
      productId: prod.ProductId,
      sku: prod.Sku,
      productName: prod.ProductName,
      productType: prod.ProductType,
      categoryId: prod.CategoryId,
      parentCat: prod.ParentCat,
      optionId: opt ? opt.OptionId : null,
      grams: opt ? opt.Grams : null,
      optionLabel: opt ? opt.OptionLabel : null,
      quantity: Number(item.qty),
      prepNote,
      dealPct: dealPct == null ? null : Number(dealPct),
      baseUnitPrice: basePrice,
      unitPrice,
    }
  })
}

function buildFallbackBankInfo(store, order) {
  const bankAccount = (store.BankAccount ?? '').replace(/\s/g, '')
  const amount = Number(order.total)
  return {
    mode: 'vietqr_fallback',
    payosConfigured: false,
    bankName: store.BankName ?? 'Vietcombank',
    bankAccount: store.BankAccount ?? '',
    bankHolder: store.BankHolder ?? 'CONG TY TNHH FRESHMEAT',
    bin: VIETCOMBANK_BIN,
    amount,
    description: order.orderCode,
    qrValue: `VIETQR|${VIETCOMBANK_BIN}|${bankAccount}|${amount}|${order.orderCode}`,
  }
}

function formatPromoDesc(p) {
  const minText = Number(p.MinOrder) > 0 ? ` cho đơn từ ${Number(p.MinOrder).toLocaleString('vi-VN')} ₫` : ''
  const comboText = p.RequiresCombo ? ' khi có set lẩu / combo' : ''
  if (p.ValueType === 'freeship') {
    const maxText = p.MaxDiscount ? ` (tối đa ${Number(p.MaxDiscount).toLocaleString('vi-VN')} ₫)` : ''
    return `Miễn phí giao${maxText}${minText}${comboText}`
  }
  if (p.ValueType === 'percent') {
    const maxText = p.MaxDiscount ? ` (tối đa ${Number(p.MaxDiscount).toLocaleString('vi-VN')} ₫)` : ''
    return `Giảm ${Number(p.Value)}%${maxText}${minText}${comboText}`
  }
  return `Giảm ${Number(p.Value).toLocaleString('vi-VN')} ₫${minText}${comboText}`
}

/** 1. GET /api/storefront/checkout-meta — dữ liệu khởi tạo màn Checkout.jsx */
export async function getCheckoutMeta(customer = null) {
  const store = await getActiveStore()

  const [zones, slotLoads, promos, addresses] = await Promise.all([
    knex('DeliveryZones')
      .where({ StoreId: store.StoreId, IsActive: 1 })
      .orderBy('Fee')
      .select('ZoneId', 'ZoneCode', 'ZoneName', 'Fee', 'EtaText'),
    knex.raw(
      `SELECT CONVERT(VARCHAR(10), SlotDate, 23) AS SlotDate,
              CONVERT(VARCHAR(5), SlotStart, 108) AS SlotStart,
              CONVERT(VARCHAR(5), SlotEnd, 108) AS SlotEnd,
              OrderCount, Capacity
       FROM dbo.vw_SlotLoad
       WHERE StoreId = ? AND SlotDate >= CAST(SYSDATETIME() AS DATE)
             AND SlotDate <= DATEADD(DAY, ?, CAST(SYSDATETIME() AS DATE))`,
      [store.StoreId, store.MaxAdvanceDays],
    ),
    knex.raw(
      `SELECT PromotionId, PromoCode, PromoName, CouponCode, ValueType, Value, MaxDiscount, MinOrder,
              ApplyCategoryId, RequiresCombo, CustomerGroup, UsageLimit, PerCustomerLimit, UsedCount
       FROM dbo.Promotions
       WHERE Status = 'running'
         AND CouponCode IS NOT NULL
         AND SYSDATETIME() >= StartAt AND SYSDATETIME() < EndAt
         AND ',' + Channels + ',' LIKE '%,web,%'
         AND (UsageLimit IS NULL OR UsedCount < UsageLimit)
       ORDER BY Priority ASC, PromotionId ASC`,
    ),
    customer?.id
      ? knex('CustomerAddresses as a')
          .join('DeliveryZones as z', 'z.ZoneId', 'a.ZoneId')
          .where('a.CustomerId', customer.id)
          .orderBy([{ column: 'a.IsDefault', order: 'desc' }, { column: 'a.AddressId', order: 'asc' }])
          .select(
            'a.AddressId',
            'a.Label',
            'a.Receiver',
            'a.Phone',
            'a.Street',
            'a.ZoneId',
            'z.ZoneCode',
            'z.ZoneName',
            'z.Fee as ZoneFee',
            'a.DistanceKm',
            'a.IsDefault',
          )
      : Promise.resolve([]),
  ])

  const loadMap = new Map(slotLoads.map((r) => [`${r.SlotDate}_${r.SlotStart}`, Number(r.OrderCount)]))

  // Tính danh sách ngày đặt được (hôm nay -> +MaxAdvanceDays) kèm trạng thái từng khung giờ ('ok' | 'past' | 'full')
  const days = []
  const [nowH, nowM] = store.NowTime.split(':').map(Number)
  const nowMinutes = nowH * 60 + nowM
  const [cutH, cutM] = store.SameDayCutoff.split(':').map(Number)
  const cutoffPassed = nowMinutes > cutH * 60 + cutM

  for (let offset = 0; offset <= Number(store.MaxAdvanceDays); offset++) {
    const dRows = await knex.raw(`SELECT CONVERT(VARCHAR(10), DATEADD(DAY, ?, CAST(? AS DATE)), 23) AS D`, [offset, store.Today])
    const dayIso = dRows[0].D
    const slots = DEFAULT_SLOTS.filter((s) => s.start >= store.OpenTime && s.end <= store.CloseTime).map((s) => {
      const booked = loadMap.get(`${dayIso}_${s.start}`) ?? 0
      const [sh, sm] = s.start.split(':').map(Number)
      const startMinutes = sh * 60 + sm
      let state = 'ok'
      if (booked >= Number(store.SlotCapacity)) state = 'full'
      else if (offset === 0 && (cutoffPassed || nowMinutes + Number(store.MinLeadMinutes) > startMinutes)) state = 'past'
      return { ...s, booked, capacity: Number(store.SlotCapacity), state }
    })
    days.push({ date: dayIso, isToday: offset === 0, slots })
  }

  return {
    payosConfigured: isPayosConfigured(),
    serverClock: { today: store.Today, nowTime: store.NowTime, nowIso: store.NowIso },
    store: {
      id: store.StoreId,
      code: store.StoreCode,
      name: store.StoreName,
      address: store.Address,
      phone: store.Phone,
      openTime: store.OpenTime,
      closeTime: store.CloseTime,
      sameDayCutoff: store.SameDayCutoff,
      minLeadMinutes: Number(store.MinLeadMinutes),
      maxAdvanceDays: Number(store.MaxAdvanceDays),
      slotCapacity: Number(store.SlotCapacity),
      serviceRadiusKm: Number(store.ServiceRadiusKm),
      freeShipFrom: Number(store.FreeShipFrom),
      returnWindowHours: Number(store.ReturnWindowHours),
      bank: {
        bankName: store.BankName,
        bankAccount: store.BankAccount,
        bankHolder: store.BankHolder,
        bin: VIETCOMBANK_BIN,
      },
    },
    zones: zones.map((z) => ({
      id: z.ZoneId,
      code: z.ZoneCode,
      name: z.ZoneName,
      fee: Number(z.Fee),
      eta: z.EtaText,
    })),
    slots: DEFAULT_SLOTS,
    scheduleDays: days,
    promotions: promos.map((p) => ({
      id: p.PromotionId,
      promoCode: p.PromoCode,
      name: p.PromoName,
      code: p.CouponCode,
      desc: formatPromoDesc(p),
      valueType: p.ValueType,
      value: Number(p.Value),
      maxDiscount: p.MaxDiscount == null ? null : Number(p.MaxDiscount),
      minOrder: Number(p.MinOrder),
      applyCategoryId: p.ApplyCategoryId,
      requiresCombo: Boolean(p.RequiresCombo),
      customerGroup: p.CustomerGroup,
    })),
    customerAddresses: addresses.map((a) => ({
      id: a.AddressId,
      label: a.Label,
      receiver: a.Receiver,
      phone: a.Phone,
      street: a.Street,
      zoneId: a.ZoneId,
      zoneCode: a.ZoneCode,
      zoneName: a.ZoneName,
      zoneFee: Number(a.ZoneFee),
      distanceKm: a.DistanceKm == null ? null : Number(a.DistanceKm),
      isDefault: Boolean(a.IsDefault),
    })),
  }
}

/** 2. POST /api/storefront/promos/check — kiểm tra mã giảm giá khớp đúng quy tắc của sp_Order_Place */
export async function checkPromo(payload, customer = null) {
  const store = await getActiveStore()
  const lines = await resolveCartItems(payload.items)
  const zone = payload.fulfillment === 'delivery' && payload.zoneId ? await resolveZone(store.StoreId, payload.zoneId) : null

  const subtotal = lines.reduce((s, l) => s + l.unitPrice * l.quantity, 0)
  const baseFee = payload.fulfillment === 'pickup' ? 0 : Number(zone?.Fee ?? 0)
  const fee = payload.fulfillment === 'pickup' || subtotal >= Number(store.FreeShipFrom) ? 0 : baseFee

  const code = payload.couponCode.trim().toUpperCase()
  const pRows = await knex.raw(
    `SELECT TOP (1) *,
            CASE WHEN SYSDATETIME() >= StartAt AND SYSDATETIME() < EndAt THEN 1 ELSE 0 END AS InPeriod
     FROM dbo.Promotions WHERE CouponCode = ?`,
    [code],
  )
  const promo = pRows?.[0]
  if (!promo) throw new HttpError(400, 'Mã khuyến mãi không tồn tại.', 51220)
  if (promo.Status !== 'running' || !promo.InPeriod) {
    throw new HttpError(400, 'Mã khuyến mãi chưa bắt đầu, đã hết hạn hoặc đang tạm dừng.', 51221)
  }
  if (!`,${promo.Channels},`.includes(',web,')) {
    throw new HttpError(400, 'Mã khuyến mãi không áp dụng cho kênh đặt hàng này.', 51222)
  }
  if (promo.UsageLimit != null && Number(promo.UsedCount) >= Number(promo.UsageLimit)) {
    throw new HttpError(400, 'Mã khuyến mãi đã hết lượt sử dụng.', 51228)
  }

  const group = customer?.group ?? 'new'
  if (promo.CustomerGroup && promo.CustomerGroup !== group) {
    throw new HttpError(400, 'Mã khuyến mãi không áp dụng cho nhóm khách hàng của bạn.', 51223)
  }

  const cleanPhone = (payload.receiverPhone || customer?.phone || '').replace(/\s/g, '')
  if (promo.PerCustomerLimit != null && cleanPhone) {
    const [{ used }] = await knex('Orders')
      .where({ PromotionId: promo.PromotionId, ReceiverPhone: cleanPhone })
      .whereNot('Status', 'cancelled')
      .count('* as used')
    if (Number(used) >= Number(promo.PerCustomerLimit)) {
      throw new HttpError(400, 'Bạn đã dùng hết số lần cho phép của mã này.', 51224)
    }
  }

  if (promo.RequiresCombo && !lines.some((l) => l.productType === 'combo')) {
    throw new HttpError(400, 'Mã chỉ áp dụng cho đơn có set / combo.', 51225)
  }

  const regularBase = lines
    .filter((l) => l.dealPct == null && (promo.ApplyCategoryId == null || l.categoryId === promo.ApplyCategoryId || l.parentCat === promo.ApplyCategoryId))
    .reduce((s, l) => s + l.unitPrice * l.quantity, 0)

  if (promo.ValueType !== 'freeship' && regularBase === 0) {
    throw new HttpError(400, 'Giỏ hàng không có sản phẩm nào được áp dụng mã này.', 51229)
  }
  if (regularBase < Number(promo.MinOrder)) {
    throw new HttpError(
      400,
      `Đơn cần tối thiểu ${Number(promo.MinOrder).toLocaleString('vi-VN')} đ hàng giá thường để dùng mã (hiện ${regularBase.toLocaleString('vi-VN')} đ).`,
      51226,
    )
  }
  if (promo.ValueType === 'freeship' && payload.fulfillment === 'pickup') {
    throw new HttpError(400, 'Đơn nhận tại cửa hàng không cần mã miễn phí giao.', 51227)
  }
  if (promo.ValueType === 'freeship' && subtotal >= Number(store.FreeShipFrom)) {
    throw new HttpError(400, 'Đơn đã được miễn phí giao hàng — không cần mã miễn phí giao.', 51227)
  }

  // Nếu khách bấm kiểm tra mã FREESHIP trước khi chọn khu vực giao (zone == null), tạm hiển thị mức giảm tối đa để UI báo hợp lệ
  const effectiveFeeForFreeship = zone ? fee : Number(promo.MaxDiscount ?? 15000)
  let discount = 0
  if (promo.ValueType === 'percent') discount = Math.floor((regularBase * Number(promo.Value)) / 100 / 1000) * 1000
  else if (promo.ValueType === 'fixed') discount = Math.min(Number(promo.Value), regularBase)
  else if (promo.ValueType === 'freeship') discount = effectiveFeeForFreeship

  if (promo.MaxDiscount != null && discount > Number(promo.MaxDiscount)) {
    discount = Number(promo.MaxDiscount)
  }

  const appliedDiscount = promo.ValueType === 'freeship' && !zone ? 0 : discount
  return {
    valid: true,
    promo: {
      code: promo.CouponCode,
      name: promo.PromoName,
      desc: formatPromoDesc(promo),
      valueType: promo.ValueType,
      value: Number(promo.Value),
      maxDiscount: promo.MaxDiscount == null ? null : Number(promo.MaxDiscount),
      minOrder: Number(promo.MinOrder),
    },
    subtotal,
    regularBase,
    shippingFee: fee,
    shipWaived: baseFee > 0 && fee === 0 ? baseFee : 0,
    discount,
    total: Math.max(0, subtotal + fee - appliedDiscount),
  }
}

/** Hủy các đơn VietQR 'pay_pending' quá hạn thanh toán (mặc định 20 phút) và hoàn kho FEFO */
export async function expireUnpaidOrders({ orderId = null } = {}) {
  const { rows } = await callSp('sp_Order_ExpireUnpaid', {
    input: {
      OrderId: [sql.Int, orderId],
      TimeoutMinutes: [sql.Int, config.vietqr.orderTimeoutMinutes],
    },
  })
  return rows ?? []
}

function formatMockQrPayment({ order, sessionId, attemptNo, qrCode, qrData, issuedAt, expiresAt, orderExpiresAt, serverNow, remainingSeconds, orderRemainingSeconds }) {
  return {
    mode: 'mock_qr',
    payosConfigured: false,
    sessionId,
    attemptNo,
    qrCode,
    qrData,
    issuedAt,
    expiresAt,
    orderExpiresAt,
    serverNow,
    remainingSeconds: Math.max(0, Number(remainingSeconds ?? 0)),
    orderRemainingSeconds: Math.max(0, Number(orderRemainingSeconds ?? 0)),
    ttlSeconds: config.vietqr.qrTtlSeconds,
    orderTimeoutMinutes: config.vietqr.orderTimeoutMinutes,
    bankName: order.store?.bankName ?? 'Vietcombank',
    bankAccount: order.store?.bankAccount ?? '',
    bankHolder: order.store?.bankHolder ?? 'CONG TY TNHH FRESHMEAT',
    bin: order.store?.bin ?? VIETCOMBANK_BIN,
    amount: Number(order.total),
    description: `${order.orderCode} ${sessionId}`,
  }
}

function formatFailedMockQrPayment({ order, sessionId, attemptNo, lastError, orderExpiresAt, serverNow, orderRemainingSeconds }) {
  return {
    mode: 'mock_qr_failed',
    payosConfigured: false,
    sessionId,
    attemptNo,
    lastError,
    orderExpiresAt,
    serverNow,
    remainingSeconds: 0,
    orderRemainingSeconds: Math.max(0, Number(orderRemainingSeconds ?? 0)),
    ttlSeconds: config.vietqr.qrTtlSeconds,
    orderTimeoutMinutes: config.vietqr.orderTimeoutMinutes,
    bankName: order.store?.bankName ?? 'Vietcombank',
    bankAccount: order.store?.bankAccount ?? '',
    bankHolder: order.store?.bankHolder ?? 'CONG TY TNHH FRESHMEAT',
    bin: order.store?.bin ?? VIETCOMBANK_BIN,
    amount: Number(order.total),
    description: order.orderCode,
  }
}

async function createNewMockQrSession(order) {
  const timeoutMin = config.vietqr.orderTimeoutMinutes
  const ttlSec = config.vietqr.qrTtlSeconds

  const clockRows = await knex.raw(
    `SELECT CONVERT(VARCHAR(19), SYSDATETIME(), 126) AS IssuedAt,
            CONVERT(VARCHAR(19), DATEADD(MINUTE, ?, CreatedAt), 126) AS OrderExpiresAt,
            DATEDIFF(SECOND, SYSDATETIME(), DATEADD(MINUTE, ?, CreatedAt)) AS OrderRemainingSeconds,
            CONVERT(VARCHAR(19),
              CASE WHEN DATEADD(SECOND, ?, SYSDATETIME()) < DATEADD(MINUTE, ?, CreatedAt)
                   THEN DATEADD(SECOND, ?, SYSDATETIME())
                   ELSE DATEADD(MINUTE, ?, CreatedAt)
              END, 126) AS ExpiresAt,
            DATEDIFF(SECOND, SYSDATETIME(),
              CASE WHEN DATEADD(SECOND, ?, SYSDATETIME()) < DATEADD(MINUTE, ?, CreatedAt)
                   THEN DATEADD(SECOND, ?, SYSDATETIME())
                   ELSE DATEADD(MINUTE, ?, CreatedAt)
              END) AS RemainingSeconds
     FROM dbo.Orders
     WHERE OrderId = ?`,
    [timeoutMin, timeoutMin, ttlSec, timeoutMin, ttlSec, timeoutMin, ttlSec, timeoutMin, ttlSec, timeoutMin, order.id],
  )
  const clk = clockRows?.[0]
  if (!clk || Number(clk.OrderRemainingSeconds) <= 0 || Number(clk.RemainingSeconds) <= 0) {
    await expireUnpaidOrders({ orderId: order.id })
    return { orderExpired: true, payment: null }
  }

  await knex('Payments')
    .where({ OrderId: order.id, Kind: 'charge', Method: 'vietqr', Status: 'pending' })
    .update({ Status: 'failed', ErrorMessage: 'Mã QR hết hạn hoặc đã được thay thế' })

  const [{ cnt }] = await knex('Payments')
    .where({ OrderId: order.id, Kind: 'charge', Method: 'vietqr' })
    .count('* as cnt')
  const attemptNo = Number(cnt ?? 0) + 1
  const sessionId = createQrSessionId(order.orderCode, attemptNo)
  const { data: qrData, qrCode } = buildMockQrPayload({
    order,
    sessionId,
    attemptNo,
    issuedAt: clk.IssuedAt,
    expiresAt: clk.ExpiresAt,
  })

  await knex.raw(
    `INSERT INTO dbo.Payments (Kind, OrderId, Method, Amount, Status, GatewayRef, ExpiresAt, QrPayload)
     VALUES ('charge', ?, 'vietqr', ?, 'pending', ?, CAST(? AS DATETIME2(0)), ?)`,
    [order.id, Math.round(Number(order.total)), sessionId, clk.ExpiresAt, qrCode],
  )

  return {
    orderExpired: false,
    created: true,
    payment: formatMockQrPayment({
      order,
      sessionId,
      attemptNo,
      qrCode,
      qrData,
      issuedAt: clk.IssuedAt,
      expiresAt: clk.ExpiresAt,
      orderExpiresAt: clk.OrderExpiresAt,
      serverNow: clk.IssuedAt,
      remainingSeconds: clk.RemainingSeconds,
      orderRemainingSeconds: clk.OrderRemainingSeconds,
    }),
  }
}

async function ensureActiveMockQrSession(order) {
  const timeoutMin = config.vietqr.orderTimeoutMinutes
  const [orderClkRows, payRows] = await Promise.all([
    knex.raw(
      `SELECT CONVERT(VARCHAR(19), SYSDATETIME(), 126) AS ServerNow,
              CONVERT(VARCHAR(19), DATEADD(MINUTE, ?, CreatedAt), 126) AS OrderExpiresAt,
              DATEDIFF(SECOND, SYSDATETIME(), DATEADD(MINUTE, ?, CreatedAt)) AS OrderRemainingSeconds
       FROM dbo.Orders
       WHERE OrderId = ?`,
      [timeoutMin, timeoutMin, order.id],
    ),
    knex.raw(
      `SELECT PaymentId, GatewayRef, Status, ErrorMessage, QrPayload,
              CONVERT(VARCHAR(19), CreatedAt, 126) AS IssuedAt,
              CONVERT(VARCHAR(19), ExpiresAt, 126) AS ExpiresAt,
              DATEDIFF(SECOND, SYSDATETIME(), ExpiresAt) AS RemainingSeconds
       FROM dbo.Payments
       WHERE OrderId = ? AND Kind = 'charge' AND Method = 'vietqr'
       ORDER BY PaymentId DESC`,
      [order.id],
    ),
  ])

  const oClk = orderClkRows?.[0]
  if (!oClk || Number(oClk.OrderRemainingSeconds) <= 0) {
    await expireUnpaidOrders({ orderId: order.id })
    return { orderExpired: true, created: false, payment: null }
  }

  const latest = payRows?.[0]
  if (latest?.Status === 'pending') {
    if (Number(latest.RemainingSeconds) > 0 && latest.QrPayload) {
      let qrData = null
      try {
        qrData = JSON.parse(latest.QrPayload)
      } catch {
        qrData = null
      }
      if (qrData) {
        return {
          orderExpired: false,
          created: false,
          payment: formatMockQrPayment({
            order,
            sessionId: latest.GatewayRef,
            attemptNo: qrData.attempt ?? payRows.length,
            qrCode: latest.QrPayload,
            qrData,
            issuedAt: latest.IssuedAt,
            expiresAt: latest.ExpiresAt,
            orderExpiresAt: oClk.OrderExpiresAt,
            serverNow: oClk.ServerNow,
            remainingSeconds: latest.RemainingSeconds,
            orderRemainingSeconds: oClk.OrderRemainingSeconds,
          }),
        }
      }
    }
    await knex('Payments')
      .where({ PaymentId: latest.PaymentId, Status: 'pending' })
      .update({ Status: 'failed', ErrorMessage: 'Mã QR đã hết hạn sau 5 phút' })
    return createNewMockQrSession(order)
  }

  const isExpiredOrReplaced =
    latest?.Status === 'failed' &&
    ['Mã QR đã hết hạn sau 5 phút', 'Mã QR hết hạn hoặc đã được thay thế'].includes(latest.ErrorMessage)

  if (latest?.Status === 'failed' && !isExpiredOrReplaced) {
    return {
      orderExpired: false,
      created: false,
      payment: formatFailedMockQrPayment({
        order,
        sessionId: latest.GatewayRef,
        attemptNo: payRows.length,
        lastError: latest.ErrorMessage,
        orderExpiresAt: oClk.OrderExpiresAt,
        serverNow: oClk.ServerNow,
        orderRemainingSeconds: oClk.OrderRemainingSeconds,
      }),
    }
  }

  return createNewMockQrSession(order)
}

async function readOrderByCodeRaw(orderCode) {
  const rows = await knex.raw(
    `SELECT o.OrderId, o.OrderCode, o.Channel, o.CustomerId, o.ReceiverName, o.ReceiverPhone,
            o.Fulfillment, o.AddressText, o.ZoneId, z.ZoneCode, z.ZoneName, o.DistanceKm,
            CONVERT(VARCHAR(10), o.SlotDate, 23) AS SlotDate,
            CONVERT(VARCHAR(5), o.SlotStart, 108) AS SlotStart,
            CONVERT(VARCHAR(5), o.SlotEnd, 108) AS SlotEnd,
            o.Status, o.PaymentMethod, o.PaymentStatus, o.DeliveryStatus,
            o.Subtotal, o.ShippingFee, o.Discount, o.Total, o.PaidAmount, o.RefundedAmount,
            o.CustomerNote, o.CancelReason,
            CONVERT(VARCHAR(19), o.CreatedAt, 126) AS CreatedAt,
            CONVERT(VARCHAR(19), o.ConfirmedAt, 126) AS ConfirmedAt,
            CONVERT(VARCHAR(19), o.CompletedAt, 126) AS CompletedAt,
            CONVERT(VARCHAR(19), o.CancelledAt, 126) AS CancelledAt,
            pr.CouponCode, pr.PromoName,
            st.StoreName, st.Address AS StoreAddress, st.Phone AS StorePhone,
            st.BankName, st.BankAccount, st.BankHolder
     FROM dbo.Orders o
     JOIN dbo.Stores st ON st.StoreId = o.StoreId
     LEFT JOIN dbo.DeliveryZones z ON z.ZoneId = o.ZoneId
     LEFT JOIN dbo.Promotions pr ON pr.PromotionId = o.PromotionId
     WHERE o.OrderCode = ?`,
    [orderCode],
  )
  const o = rows?.[0]
  if (!o) throw new HttpError(404, `Không tìm thấy đơn hàng ${orderCode}`)

  const [items, payments] = await Promise.all([
    knex('OrderItems as oi')
      .join('Products as p', 'p.ProductId', 'oi.ProductId')
      .leftJoin('ProductOptions as po', function joinOpt() {
        this.on('po.OptionId', '=', 'oi.OptionId').andOn('po.ProductId', '=', 'oi.ProductId')
      })
      .where('oi.OrderId', o.OrderId)
      .andWhere('oi.IsRemoved', 0)
      .orderBy('oi.LineNum')
      .select(
        'oi.OrderItemId',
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
      ),
    knex.raw(
      `SELECT PaymentId, TxnCode, Method, Amount, Status, GatewayRef, ErrorMessage,
              CONVERT(VARCHAR(19), ExpiresAt, 126) AS ExpiresAt,
              CONVERT(VARCHAR(19), CreatedAt, 126) AS CreatedAt
       FROM dbo.Payments
       WHERE OrderId = ? AND Kind = 'charge'
       ORDER BY PaymentId DESC`,
      [o.OrderId],
    ),
  ])

  const order = {
    id: o.OrderId,
    orderCode: o.OrderCode,
    channel: o.Channel,
    customerId: o.CustomerId,
    receiverName: o.ReceiverName,
    receiverPhone: o.ReceiverPhone,
    fulfillment: o.Fulfillment,
    addressText: o.AddressText,
    zoneId: o.ZoneId,
    zoneCode: o.ZoneCode,
    zoneName: o.ZoneName,
    slotDate: o.SlotDate,
    slotStart: o.SlotStart,
    slotEnd: o.SlotEnd,
    slotLabel: `${o.SlotStart} – ${o.SlotEnd}`,
    status: o.Status,
    paymentMethod: o.PaymentMethod,
    paymentStatus: o.PaymentStatus,
    deliveryStatus: o.DeliveryStatus,
    subtotal: Number(o.Subtotal),
    shippingFee: Number(o.ShippingFee),
    discount: Number(o.Discount),
    total: Number(o.Total),
    paidAmount: Number(o.PaidAmount),
    refundedAmount: Number(o.RefundedAmount),
    couponCode: o.CouponCode,
    promoName: o.PromoName,
    customerNote: o.CustomerNote,
    cancelReason: o.CancelReason,
    createdAt: o.CreatedAt,
    confirmedAt: o.ConfirmedAt,
    completedAt: o.CompletedAt,
    cancelledAt: o.CancelledAt,
    store: {
      name: o.StoreName,
      address: o.StoreAddress,
      phone: o.StorePhone,
      bankName: o.BankName,
      bankAccount: o.BankAccount,
      bankHolder: o.BankHolder,
      bin: VIETCOMBANK_BIN,
    },
    lines: items.map((it) => ({
      id: it.OrderItemId,
      lineNum: it.LineNum,
      productId: it.ProductId,
      sku: it.Sku,
      productName: it.ProductName,
      productType: it.ProductType,
      unit: it.Unit,
      optionId: it.OptionId,
      grams: it.Grams,
      optionLabel: it.OptionLabel,
      prepNote: it.PrepNote,
      qty: Number(it.Quantity),
      unitPrice: Number(it.UnitPrice),
      dealPct: it.DealPct == null ? null : Number(it.DealPct),
      lineTotal: Number(it.LineTotal),
      label: [it.ProductName, it.OptionLabel, it.PrepNote].filter(Boolean).join(' · '),
    })),
    payments: payments.map((pm) => ({
      id: pm.PaymentId,
      txnCode: pm.TxnCode,
      method: pm.Method,
      amount: Number(pm.Amount),
      status: pm.Status,
      gatewayRef: pm.GatewayRef,
      errorMessage: pm.ErrorMessage,
      expiresAt: pm.ExpiresAt,
      createdAt: pm.CreatedAt,
    })),
  }

  return { rawRow: o, order }
}

/** 3. GET /api/storefront/orders/:orderCode — lấy chi tiết đơn hàng & trạng thái thanh toán cho OrderSuccess.jsx */
export async function getOrderByCode(orderCodeOrNum) {
  const orderCode = normalizeOrderCode(orderCodeOrNum)
  const initial = await readOrderByCodeRaw(orderCode)

  if (initial.order.status === 'pay_pending') {
    const expired = await expireUnpaidOrders({ orderId: initial.order.id })
    if (expired.length > 0) {
      const updated = await readOrderByCodeRaw(orderCode)
      return {
        order: updated.order,
        payment: null,
        fallbackBank: buildFallbackBankInfo(updated.rawRow, updated.order),
        payosConfigured: isPayosConfigured(),
      }
    }
  }

  const payosConfigured = isPayosConfigured()
  if (
    !payosConfigured &&
    initial.order.paymentMethod === 'vietqr' &&
    initial.order.status === 'pay_pending' &&
    initial.order.paymentStatus === 'unpaid'
  ) {
    const sessionRes = await ensureActiveMockQrSession(initial.order)
    const latest = sessionRes.orderExpired || sessionRes.created ? await readOrderByCodeRaw(orderCode) : initial
    return {
      order: latest.order,
      payment: sessionRes.payment,
      fallbackBank: buildFallbackBankInfo(latest.rawRow, latest.order),
      payosConfigured: false,
    }
  }

  return {
    order: initial.order,
    payment: null,
    fallbackBank: buildFallbackBankInfo(initial.rawRow, initial.order),
    payosConfigured,
  }
}

/** Kiểm tra tồn kho khả dụng trước khi gọi sp_Order_Place để luôn trả câu lỗi rõ ràng (tránh lỗi 51231 rỗng từ SQL Server) */
async function assertStockAvailable(lines) {
  const comboIds = [...new Set(lines.filter((l) => l.productType === 'combo').map((l) => l.productId))]
  const comboParts = comboIds.length
    ? await knex('ComboComponents as cc')
        .join('Products as p', 'p.ProductId', 'cc.ComponentId')
        .whereIn('cc.ComboId', comboIds)
        .select('cc.ComboId', 'cc.ComponentId', 'cc.Grams', 'cc.Qty', 'p.ProductName', 'p.ProductType')
    : []

  // Gom tổng nhu cầu theo (ProductId, DealPct)
  const needs = new Map()
  const addNeed = (productId, dealPct, qty, productName, productType) => {
    const k = `${productId}:${dealPct}`
    const cur = needs.get(k) ?? { productId, dealPct, qty: 0, productName, productType }
    cur.qty += qty
    needs.set(k, cur)
  }

  for (const l of lines) {
    if (l.productType === 'combo') {
      for (const c of comboParts.filter((x) => x.ComboId === l.productId)) {
        addNeed(c.ComponentId, 0, Number(c.Grams ?? c.Qty ?? 1) * l.quantity, c.ProductName, c.ProductType)
      }
    } else {
      const needQty = l.productType === 'cut' ? Number(l.grams ?? 0) * l.quantity : l.quantity
      addNeed(l.productId, Number(l.dealPct ?? 0), needQty, l.productName, l.productType)
    }
  }

  const productIds = [...new Set([...needs.values()].map((n) => n.productId))]
  if (!productIds.length) return

  const stockRows = await knex('StockBatches as b')
    .join('vw_BatchStatus as v', 'v.BatchId', 'b.BatchId')
    .whereIn('b.ProductId', productIds)
    .whereIn('v.BatchState', ['regular', 'deal'])
    .andWhere('b.RemainingQty', '>', 0)
    .groupBy('b.ProductId', 'v.DealPct')
    .select('b.ProductId', 'v.DealPct')
    .sum('b.RemainingQty as Available')

  const availMap = new Map(stockRows.map((r) => [`${r.ProductId}:${Number(r.DealPct ?? 0)}`, Number(r.Available ?? 0)]))

  for (const n of needs.values()) {
    const have = availMap.get(`${n.productId}:${n.dealPct}`) ?? 0
    if (have < n.qty) {
      const unit = n.productType === 'cut' ? ' g' : ''
      const dealLabel = n.dealPct > 0 ? ` giá tốt -${n.dealPct}%` : ''
      throw new HttpError(
        400,
        `Không đủ hàng "${n.productName}"${dealLabel}: cần ${n.qty.toLocaleString('vi-VN')}${unit}, hiện kho chỉ còn ${have.toLocaleString('vi-VN')}${unit}.`,
        51231,
      )
    }
  }
}

/** 4. POST /api/storefront/orders — đặt đơn qua dbo.sp_Order_Place & khởi tạo thanh toán PayOS nếu chọn VietQR */
export async function placeStorefrontOrder(payload, customer = null) {
  const store = await getActiveStore()
  const { slotDate, slotStart, slotEnd } = parseSchedule(payload)
  const lines = await resolveCartItems(payload.items)
  await assertStockAvailable(lines)

  let zone = null
  let addressText = null
  if (payload.fulfillment === 'delivery') {
    zone = await resolveZone(store.StoreId, payload.zoneId)
    if (!zone) throw new HttpError(400, 'Vui lòng chọn khu vực giao hàng.', 51211)
    const street = payload.street?.trim()
    addressText = payload.addressText?.trim() || (street ? `${street}, ${zone.ZoneName}` : '')
    if (!addressText) throw new HttpError(400, 'Vui lòng nhập địa chỉ giao hàng.', 51210)
  }

  // Dựng Table-Valued Parameter dbo.OrderItemInput (6 cột đúng thứ tự trong FreshMeat_full.sql L686)
  const tvp = new sql.Table('dbo.OrderItemInput')
  tvp.columns.add('LineNum', sql.SmallInt, { nullable: false })
  tvp.columns.add('ProductId', sql.Int, { nullable: false })
  tvp.columns.add('OptionId', sql.Int, { nullable: true })
  tvp.columns.add('Quantity', sql.SmallInt, { nullable: false })
  tvp.columns.add('PrepNote', sql.NVarChar(60), { nullable: true })
  tvp.columns.add('DealPct', sql.TinyInt, { nullable: true })

  for (const l of lines) {
    tvp.rows.add(l.lineNum, l.productId, l.optionId, l.quantity, l.prepNote, l.dealPct)
  }

  const cleanPhone = payload.receiverPhone.replace(/\s/g, '')
  const couponCode = payload.couponCode?.trim() ? payload.couponCode.trim().toUpperCase() : null

  const { output } = await callSp('sp_Order_Place', {
    input: {
      Channel: [sql.VarChar(10), 'web'],
      CustomerId: [sql.Int, customer?.id ?? null],
      ReceiverName: [sql.NVarChar(120), payload.receiverName.trim()],
      ReceiverPhone: [sql.VarChar(20), cleanPhone],
      Fulfillment: [sql.VarChar(10), payload.fulfillment],
      AddressText: [sql.NVarChar(250), addressText],
      ZoneId: [sql.Int, zone?.ZoneId ?? null],
      DistanceKm: [sql.Decimal(4, 1), payload.distanceKm ?? null],
      SlotDate: [sql.VarChar(10), slotDate],
      SlotStart: [sql.VarChar(8), slotStart],
      SlotEnd: [sql.VarChar(8), slotEnd],
      PaymentMethod: [sql.VarChar(10), payload.paymentMethod],
      CouponCode: [sql.VarChar(12), couponCode],
      CustomerNote: [sql.NVarChar(300), payload.customerNote?.trim() || null],
      CreatedBy: [sql.Int, null],
      Items: tvp,
      Quiet: [sql.Bit, 0],
    },
    output: {
      OrderId: sql.Int,
      OrderCode: sql.VarChar(20),
    },
  })

  // Nếu khách đã đăng nhập và tick "Lưu địa chỉ này", lưu vào sổ địa chỉ qua sp_Address_Save (lỗi lưu địa chỉ phụ không làm hỏng đơn đã đặt)
  if (customer?.id && payload.fulfillment === 'delivery' && payload.saveAddress && payload.street?.trim() && zone) {
    try {
      await callSp('sp_Address_Save', {
        input: {
          CustomerId: [sql.Int, customer.id],
          AddressId: [sql.Int, null],
          Label: [sql.NVarChar(20), payload.addressLabel || 'Khác'],
          Receiver: [sql.NVarChar(120), payload.receiverName.trim()],
          Phone: [sql.VarChar(20), cleanPhone],
          Street: [sql.NVarChar(200), payload.street.trim()],
          ZoneId: [sql.Int, zone.ZoneId],
          DistanceKm: [sql.Decimal(4, 1), payload.distanceKm ?? null],
          IsDefault: [sql.Bit, 0],
        },
        output: { NewId: sql.Int },
      })
    } catch {
      // Bỏ qua lỗi phụ khi sổ địa chỉ trùng/vượt giới hạn để trả đơn hàng về cho khách
    }
  }

  const { order, payment: activeMockPayment, fallbackBank } = await getOrderByCode(output.OrderCode)

  let payment = activeMockPayment
  let payosError = null
  if (order.paymentMethod === 'vietqr') {
    if (isPayosConfigured()) {
      try {
        payment = await createPayosPaymentLink({
          orderCode: order.orderCode,
          amount: order.total,
          buyerName: order.receiverName,
          buyerPhone: order.receiverPhone,
        })
      } catch (err) {
        payosError = err.message || 'Không khởi tạo được mã PayOS, vui lòng thử tạo lại mã trên trang đơn hàng'
        payment = fallbackBank
      }
    } else if (!payment) {
      payment = fallbackBank
    }
  }

  return { order, payment, payosError }
}

/** 5. POST /api/storefront/orders/:orderCode/payos-link — lấy hoặc tạo lại mã QR PayOS cho đơn VietQR chưa thanh toán */
export async function createOrRefreshPayosLink(orderCodeOrNum) {
  const { order, payment: activeMockPayment, fallbackBank } = await getOrderByCode(orderCodeOrNum)
  if (order.status === 'cancelled') throw new HttpError(400, 'Đơn hàng đã bị hủy, không thể tạo mã thanh toán')
  if (order.paymentMethod !== 'vietqr') throw new HttpError(400, 'Đơn hàng này không dùng phương thức chuyển khoản VietQR')
  if (order.paymentStatus === 'paid') return { order, payment: null, alreadyPaid: true }

  if (!isPayosConfigured()) {
    return { order, payment: activeMockPayment ?? fallbackBank, payosConfigured: false }
  }

  // Nếu link PayOS cho orderCode này đã được tạo trước đó và vẫn đang PENDING, tái sử dụng qrCode & checkoutUrl
  try {
    const existing = await getPayosPaymentLinkInfo(order.orderCode)
    if (existing && existing.status === 'PENDING' && existing.qrCode) {
      return {
        order,
        payment: {
          mode: 'payos',
          paymentLinkId: existing.id,
          payosOrderCode: existing.orderCode,
          checkoutUrl: `https://pay.payos.vn/web/${existing.id}`,
          qrCode: existing.qrCode,
          bin: existing.bin ?? VIETCOMBANK_BIN,
          accountNumber: existing.accountNumber ?? order.store.bankAccount,
          accountName: existing.accountName ?? order.store.bankHolder,
          amount: existing.amount,
          description: order.orderCode,
          status: existing.status,
        },
      }
    }
  } catch {
    // Link chưa tồn tại trên PayOS -> tạo mới bên dưới
  }

  const payment = await createPayosPaymentLink({
    orderCode: order.orderCode,
    amount: order.total,
    buyerName: order.receiverName,
    buyerPhone: order.receiverPhone,
  })
  return { order, payment }
}

/**
 * 6. POST /api/storefront/orders/:orderCode/payos-sync
 * Đối soát thanh toán PayOS thật hoặc xác nhận phiên mã QR giả lập (kiểm tra chữ ký HMAC + hạn 5 phút).
 */
export async function syncPayosOrderPayment(orderCodeOrNum, body = {}) {
  const { order, payment: currentPayment } = await getOrderByCode(orderCodeOrNum)
  if (order.status === 'cancelled') {
    return {
      synced: false,
      orderExpired: order.cancelReason === 'Quá hạn thanh toán VietQR',
      message: order.cancelReason || 'Đơn hàng đã bị hủy, không thể xác nhận thanh toán',
      order,
      payment: null,
    }
  }
  if (order.paymentStatus === 'paid') {
    return { synced: false, alreadyPaid: true, payosStatus: 'PAID', simulated: false, order, payment: null }
  }
  if (order.paymentMethod !== 'vietqr') {
    throw new HttpError(400, 'Đơn hàng này không thanh toán qua VietQR')
  }

  // Chế độ QR giả lập có phiên 5 phút + HMAC-SHA256 khi chưa cấu hình PayOS thật
  if (!isPayosConfigured()) {
    if (!config.payos.simulateWhenUnconfigured) {
      throw new HttpError(503, 'Máy chủ chưa cấu hình PayOS để đối soát tự động')
    }

    if (body.qrPayload) {
      const verified = verifyMockQrPayload(body.qrPayload)
      if (!verified.valid) {
        throw new HttpError(400, verified.reason)
      }
      if (verified.data.orderCode !== order.orderCode) {
        throw new HttpError(400, 'Mã QR không khớp với đơn hàng hiện tại')
      }
      if (body.sessionId && verified.data.sid !== body.sessionId) {
        throw new HttpError(400, 'Mã phiên QR không khớp với dữ liệu QR')
      }
    }

    const gatewayRef = body.sessionId || (currentPayment?.mode === 'mock_qr' ? currentPayment.sessionId : null)
    if (!gatewayRef) {
      throw new HttpError(400, 'Hiện không có mã QR đang hoạt động. Vui lòng tạo mã QR mới để xác nhận.')
    }

    if (body.sessionId && currentPayment?.mode === 'mock_qr' && currentPayment.sessionId !== body.sessionId) {
      const prevRow = await knex('Payments')
        .where({ OrderId: order.id, GatewayRef: body.sessionId })
        .first('Status', 'ErrorMessage')
      if (
        prevRow?.Status === 'failed' &&
        ['Mã QR đã hết hạn sau 5 phút', 'Mã QR hết hạn hoặc đã được thay thế'].includes(prevRow.ErrorMessage)
      ) {
        return {
          synced: false,
          qrExpired: true,
          message: 'Mã QR đã hết hạn sau 5 phút. Hệ thống vừa tạo mã QR mới, vui lòng xác nhận lại.',
          order,
          payment: currentPayment,
        }
      }
    }

    const { rows } = await callSp('sp_Payment_ConfirmMockSession', {
      input: {
        OrderCode: [sql.VarChar(20), order.orderCode],
        GatewayRef: [sql.VarChar(40), gatewayRef],
      },
    })
    const result = rows?.[0]?.Result ?? 'recorded'

    if (result === 'qr_expired') {
      const refreshed = await getOrderByCode(order.orderCode)
      if (refreshed.order.status === 'cancelled') {
        return {
          synced: false,
          orderExpired: true,
          message: 'Đơn hàng đã tự hủy do quá thời hạn thanh toán.',
          order: refreshed.order,
          payment: null,
        }
      }
      return {
        synced: false,
        qrExpired: true,
        message: 'Mã QR đã hết hạn sau 5 phút. Hệ thống vừa tạo mã QR mới, vui lòng xác nhận lại.',
        order: refreshed.order,
        payment: refreshed.payment,
      }
    }

    const refreshed = await getOrderByCode(order.orderCode)
    return {
      synced: result === 'recorded',
      alreadyPaid: result === 'already_paid',
      simulated: true,
      payosStatus: 'PAID',
      order: refreshed.order,
      payment: null,
    }
  }

  const info = await getPayosPaymentLinkInfo(order.orderCode)
  if (info.status === 'PAID' || Number(info.amountPaid) >= order.total) {
    const tx = info.transactions?.[0]
    const gatewayRef = String(tx?.reference || info.id || `PAYOS-${info.orderCode}`).trim()
    const amount = Number(tx?.amount || info.amountPaid || order.total)

    await recordGatewayCallback({
      gatewayRef,
      orderCode: order.orderCode,
      amount,
      success: true,
    })

    const refreshed = await getOrderByCode(order.orderCode)
    return { synced: true, simulated: false, payosStatus: info.status, order: refreshed.order }
  }

  return { synced: false, simulated: false, payosStatus: info.status, order }
}

/** 7. POST /api/storefront/orders/:orderCode/qr/refresh — tạo mã QR giả lập mới (chu kỳ 5 phút) */
export async function refreshMockQrSession(orderCodeOrNum) {
  const { order } = await getOrderByCode(orderCodeOrNum)
  if (order.status === 'cancelled') {
    return {
      rotated: false,
      orderExpired: order.cancelReason === 'Quá hạn thanh toán VietQR',
      order,
      payment: null,
    }
  }
  if (order.paymentStatus === 'paid') {
    return { rotated: false, alreadyPaid: true, order, payment: null }
  }
  if (order.paymentMethod !== 'vietqr') {
    throw new HttpError(400, 'Đơn hàng này không dùng phương thức chuyển khoản VietQR')
  }
  if (isPayosConfigured()) {
    return createOrRefreshPayosLink(order.orderCode)
  }

  const res = await createNewMockQrSession(order)
  const refreshed = await getOrderByCode(order.orderCode)
  return {
    rotated: !res.orderExpired,
    orderExpired: Boolean(res.orderExpired),
    order: refreshed.order,
    payment: res.orderExpired ? null : res.payment,
  }
}

/** 8. POST /api/storefront/orders/:orderCode/qr/fail — giả lập giao dịch thanh toán thất bại */
export async function simulateMockQrFailure(orderCodeOrNum, { sessionId = null, reason = null } = {}) {
  const { order } = await getOrderByCode(orderCodeOrNum)
  if (order.status === 'cancelled') {
    return {
      failed: false,
      orderExpired: order.cancelReason === 'Quá hạn thanh toán VietQR',
      order,
      payment: null,
    }
  }
  if (order.paymentStatus === 'paid') {
    throw new HttpError(400, 'Đơn hàng đã thanh toán thành công')
  }
  if (order.paymentMethod !== 'vietqr') {
    throw new HttpError(400, 'Đơn hàng này không dùng phương thức chuyển khoản VietQR')
  }

  const query = knex('Payments')
    .where({ OrderId: order.id, Kind: 'charge', Method: 'vietqr', Status: 'pending' })
    .orderBy('PaymentId', 'desc')
  if (sessionId) query.andWhere({ GatewayRef: sessionId })
  const pendingRow = await query.first('PaymentId', 'GatewayRef')
  if (!pendingRow) {
    throw new HttpError(400, 'Hiện không có mã QR đang chờ để giả lập thất bại.')
  }

  const errMsg = reason?.trim() || 'Giao dịch thanh toán thất bại (mô phỏng ngân hàng từ chối)'
  await knex('Payments')
    .where({ PaymentId: pendingRow.PaymentId, Status: 'pending' })
    .update({ Status: 'failed', ErrorMessage: errMsg })

  const refreshed = await getOrderByCode(order.orderCode)
  return {
    failed: true,
    order: refreshed.order,
    payment: refreshed.payment,
  }
}

const LOW = { kg: 3000, count: 5, set: 3 }

/** Làm tròn nghìn cho các con số chỉ để hiển thị (vd. tổng giá mua lẻ của combo) */
const roundThousand = (v) => Math.round(Number(v) / 1000) * 1000

function formatPhonePretty(phone = '') {
  const digits = String(phone).replace(/\D/g, '')
  if (digits.length === 11 && /^02[48]/.test(digits)) return `${digits.slice(0, 3)} ${digits.slice(3, 7)} ${digits.slice(7)}`
  if (digits.length === 10) return `${digits.slice(0, 4)} ${digits.slice(4, 7)} ${digits.slice(7)}`
  if (digits.length === 11) return `${digits.slice(0, 4)} ${digits.slice(4, 7)} ${digits.slice(7)}`
  return phone
}

function computeStockState(product, options, sellableQty) {
  if (product.status === 'paused' || product.status === 'out') return 'out'
  if (product.type === 'combo') {
    if (sellableQty <= 0) return 'out'
    return sellableQty <= LOW.set ? 'low' : 'ok'
  }
  if (product.type === 'cut') {
    const minGrams = options.length ? Math.min(...options.map((o) => o.grams)) : 1
    if (sellableQty < minGrams) return product.deals.some((deal) => deal.qty >= minGrams) ? 'dealOnly' : 'out'
    return sellableQty < LOW.kg ? 'low' : 'ok'
  }
  if (sellableQty < 1) return product.deals.some((deal) => deal.qty >= 1) ? 'dealOnly' : 'out'
  return sellableQty < LOW.count ? 'low' : 'ok'
}

let pendingHome = null

/** Lấy toàn bộ dữ liệu trang chủ Storefront (/): cửa hàng, danh mục, giá tốt, bán chạy, combo, vùng giao */
export function getHomeData() {
  if (!pendingHome) {
    pendingHome = readHomeData().finally(() => {
      pendingHome = null
    })
  }
  return pendingHome
}

async function readHomeData() {
  const storeRow = await knex('Stores')
    .orderBy('StoreId')
    .first(
      'StoreId',
      'StoreCode',
      'StoreName',
      'Address',
      'Phone',
      knex.raw('CONVERT(VARCHAR(5), OpenTime, 108) AS OpenTime'),
      knex.raw('CONVERT(VARCHAR(5), CloseTime, 108) AS CloseTime'),
      'FreeShipFrom',
      'ServiceRadiusKm',
    )
  const zoneRows = await knex('DeliveryZones')
    .where('IsActive', 1)
    .orderBy('ZoneId')
    .select('ZoneId', 'ZoneCode', 'ZoneName', 'Fee', 'EtaText')
  const categoryRows = await knex('Categories')
    .where('IsActive', 1)
    .orderBy('SortOrder')
    .orderBy('CategoryId')
    .select('CategoryId', 'ParentId', 'CategoryCode', 'CategoryName', 'ImageUrl', 'SortOrder')
  const productRows = await knex('Products as p')
    .join('Categories as c', 'c.CategoryId', 'p.CategoryId')
    .leftJoin('Categories as parent', 'parent.CategoryId', 'c.ParentId')
    .join('StorageTypes as s', 's.StorageTypeId', 'p.StorageTypeId')
    .leftJoin('vw_ProductAvailability as va', 'va.ProductId', 'p.ProductId')
    .whereNot('p.Status', 'paused')
    .orderBy('p.ProductId')
    .select(
      'p.ProductId',
      'p.Sku',
      'p.ProductName',
      'p.ProductType',
      'p.Unit',
      knex.raw("dbo.fn_ListPrice(p.ProductId, NULL, 'web') AS WebPrice"),
      'p.PackWeightGram',
      'p.Serves',
      'p.Origin',
      'p.Description',
      'p.ImageUrl',
      'p.Status',
      knex.raw('COALESCE(parent.CategoryCode, c.CategoryCode) AS RootCategoryCode'),
      's.TypeCode AS StorageCode',
      knex.raw('ISNULL(va.SellableQty, 0) AS SellableQty'),
      knex.raw('ISNULL(va.DealQty, 0) AS DealQty'),
    )
  const optionRows = await knex('ProductOptions as o')
    .where('o.IsActive', 1)
    .orderBy('o.ProductId')
    .orderBy('o.Grams')
    .select(
      'o.OptionId',
      'o.ProductId',
      'o.Grams',
      'o.OptionLabel',
      knex.raw("dbo.fn_ListPrice(o.ProductId, o.OptionId, 'web') AS WebPrice"),
    )
  const comboRows = await knex('ComboComponents as cc')
    .join('Products as comp', 'comp.ProductId', 'cc.ComponentId')
    .select(
      'cc.ComboId',
      'cc.ComponentId',
      'comp.Sku AS ComponentSku',
      'comp.ProductName AS ComponentName',
      'cc.Grams',
      'cc.Qty',
      knex.raw("dbo.fn_ListPrice(comp.ProductId, NULL, 'web') AS ComponentWebPrice"),
    )
  const soldRows = await knex('OrderItems as oi')
    .join('Orders as o', 'o.OrderId', 'oi.OrderId')
    .whereNot('o.Status', 'cancelled')
    .where('oi.IsRemoved', 0)
    .groupBy('oi.ProductId')
    .select('oi.ProductId', knex.raw('SUM(oi.Quantity) AS SoldQty'))
  const dealRows = await knex('vw_DealOffers as d')
    .join('Products as p', 'p.ProductId', 'd.ProductId')
    .whereNot('p.Status', 'paused')
    .select(
      'd.ProductId',
      'd.Sku',
      'd.DealPct',
      'd.DealQty',
      knex.raw('CONVERT(VARCHAR(10), d.NearestExpiry, 23) AS ExpiryDate'),
      knex.raw('DATEDIFF(DAY, CAST(SYSDATETIME() AS DATE), d.NearestExpiry) AS DaysLeft'),
    )

  // Gom options & components & deals theo ProductId
  const optionsByProduct = new Map()
  for (const o of optionRows) {
    const list = optionsByProduct.get(o.ProductId) ?? []
    list.push({
      id: String(o.Grams),
      optionId: o.OptionId,
      label: o.OptionLabel,
      grams: Number(o.Grams),
      price: Number(o.WebPrice),
    })
    optionsByProduct.set(o.ProductId, list)
  }

  const componentsByCombo = new Map()
  for (const c of comboRows) {
    const list = componentsByCombo.get(c.ComboId) ?? []
    list.push({
      productId: c.ComponentId,
      sku: c.ComponentSku,
      name: c.ComponentName,
      grams: c.Grams != null ? Number(c.Grams) : undefined,
      qty: c.Qty != null ? Number(c.Qty) : undefined,
      unitPrice: Number(c.ComponentWebPrice),
    })
    componentsByCombo.set(c.ComboId, list)
  }

  const dealsByProduct = new Map()
  for (const d of dealRows) {
    const list = dealsByProduct.get(d.ProductId) ?? []
    list.push({
      pct: Number(d.DealPct),
      qty: Number(d.DealQty),
      expiry: d.ExpiryDate,
      daysLeft: Number(d.DaysLeft),
    })
    dealsByProduct.set(d.ProductId, list)
  }

  const soldByProduct = new Map(soldRows.map((r) => [r.ProductId, Number(r.SoldQty)]))

  const products = productRows.map((p) => {
    const options = optionsByProduct.get(p.ProductId) ?? []
    const components = componentsByCombo.get(p.ProductId) ?? []
    const sellableQty = Number(p.SellableQty)
    const price = Number(p.WebPrice)
    const fromPrice = p.ProductType === 'cut' && options.length ? Math.min(...options.map((o) => o.price)) : price
    const comboRetail =
      p.ProductType === 'combo' && components.length
        ? roundThousand(
            components.reduce(
              (sum, c) => sum + (c.grams != null ? (c.unitPrice * c.grams) / 100 : c.unitPrice * (c.qty ?? 1)),
              0,
            ),
          )
        : undefined
    const prodDeals = dealsByProduct.get(p.ProductId) ?? []
    const product = {
      dbId: p.ProductId,
      sku: p.Sku,
      name: p.ProductName,
      category: p.RootCategoryCode,
      type: p.ProductType,
      unit: p.Unit,
      price,
      fromPrice,
      comboRetail,
      packWeight: p.PackWeightGram != null ? Number(p.PackWeightGram) : undefined,
      serves: p.Serves != null ? Number(p.Serves) : undefined,
      storage: p.StorageCode,
      origin: p.Origin ?? '—',
      desc: p.Description ?? undefined,
      imageUrl: p.ImageUrl ?? undefined,
      prep: p.ProductType === 'cut' ? PREP_OPTIONS : [],
      options,
      components: components.map(({ sku: cSku, name: cName, grams, qty }) => ({
        sku: cSku,
        name: cName,
        ...(grams != null ? { grams } : { qty }),
      })),
      status: p.Status,
      sellableQty,
      dealQty: Number(p.DealQty),
      deals: prodDeals,
      soldQty: soldByProduct.get(p.ProductId) ?? 0,
    }
    product.stockState = computeStockState(product, options, sellableQty)
    return product
  })

  const productById = new Map(products.map((p) => [p.dbId, p]))

  // Đếm sản phẩm hiển thị cho 7 danh mục cha
  const countByRootCat = new Map()
  for (const p of products) {
    countByRootCat.set(p.category, (countByRootCat.get(p.category) ?? 0) + 1)
  }

  const categories = categoryRows
    .filter((c) => c.ParentId == null)
    .map((c) => ({
      id: c.CategoryCode,
      name: c.CategoryName,
      imageUrl: c.ImageUrl,
      productCount: countByRootCat.get(c.CategoryCode) ?? 0,
    }))

  // Giá tốt hôm nay: sắp xếp theo hạn gần nhất → % giảm cao nhất
  const deals = dealRows
    .map((d) => {
      const p = productById.get(d.ProductId)
      if (!p) return null
      const pct = Number(d.DealPct)
      // Hàng cắt dùng giá / 100g và trọng lượng của quy cách rẻ nhất.
      const lowest =
        p.type === 'cut' ? p.options.reduce((min, o) => (!min || o.price < min.price ? o : min), null) : null
      if (p.type === 'cut' && !lowest) return null
      return {
        productId: p.dbId,
        sku: p.sku,
        pct,
        qty: Number(d.DealQty),
        expiry: d.ExpiryDate,
        daysLeft: Number(d.DaysLeft),
        basePrice: p.fromPrice,
        dealPrice: lowest ? dealOptionPrice(p.price, lowest.grams, pct) : dealPrice(p.price, pct),
        product: p,
      }
    })
    .filter(Boolean)
    .sort((a, b) => a.daysLeft - b.daysLeft || b.pct - a.pct)

  // Bán chạy (top 8 không phải combo): ưu tiên còn hàng (selling, stockState !== 'out') + lượng đã bán cao nhất
  const best = products
    .filter((p) => p.type !== 'combo')
    .sort(
      (a, b) =>
        (a.stockState === 'out' ? 1 : 0) - (b.stockState === 'out' ? 1 : 0) ||
        b.soldQty - a.soldQty ||
        a.dbId - b.dbId,
    )
    .slice(0, 8)

  const combos = products.filter((p) => p.type === 'combo')

  const phoneFormatted = formatPhonePretty(storeRow?.Phone ?? '')
  const store = {
    code: storeRow?.StoreCode ?? 'HL',
    name: storeRow?.StoreName ?? 'FreshMeat Hòa Lạc',
    address: storeRow?.Address ?? '',
    phone: phoneFormatted,
    hotline: phoneFormatted || '0903 000 111',
    hours: storeRow ? `${storeRow.OpenTime} – ${storeRow.CloseTime}` : '06:00 – 20:00',
    zalo: 'zalo.me/freshmeathoalac',
    serviceRadiusKm: Number(storeRow?.ServiceRadiusKm ?? 5),
  }

  const zones = zoneRows.map((z) => ({
    id: z.ZoneCode.toLowerCase(),
    zoneId: z.ZoneId,
    code: z.ZoneCode,
    name: z.ZoneName,
    fee: Number(z.Fee),
    eta: z.EtaText ?? '45–60 phút',
  }))

  return {
    store,
    freeShipFrom: Number(storeRow?.FreeShipFrom ?? 500000),
    categories,
    deals,
    best,
    combos,
    zones,
  }
}
