// Nghiệp vụ quản lý Khuyến mãi — CRUD & chuyển trạng thái trên dbo.Promotions
import { knex } from '../../db/knex.js'
import { HttpError } from '../../utils/httpError.js'

const EXCLUDED_ORDER_STATUSES = ['cancelled', 'failed', 'returned']

function toIsoLocal(dt) {
  if (!dt) return null
  if (typeof dt === 'string') return dt.slice(0, 16)
  const pad = (n) => String(n).padStart(2, '0')
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(dt.getHours())}:${pad(dt.getMinutes())}`
}

function mapRow(r, statsMap) {
  const st = statsMap.get(r.PromotionId) ?? { usedToday: 0, discountTotal: 0 }
  return {
    promoId: r.PromotionId,
    id: r.PromoCode,
    name: r.PromoName,
    type: r.PromoType,
    code: r.CouponCode,
    valueType: r.ValueType,
    value: Number(r.Value),
    maxDiscount: r.MaxDiscount != null ? Number(r.MaxDiscount) : null,
    minOrder: Number(r.MinOrder),
    applyCategoryId: r.ApplyCategoryId ?? null,
    applyCategoryName: r.CategoryName ?? null,
    requiresCombo: Boolean(r.RequiresCombo),
    channels: r.Channels ? r.Channels.split(',').filter(Boolean) : [],
    customerGroup: r.CustomerGroup ?? null,
    start: toIsoLocal(r.StartAt),
    end: toIsoLocal(r.EndAt),
    usageLimit: r.UsageLimit != null ? Number(r.UsageLimit) : null,
    perCustomer: r.PerCustomerLimit != null ? Number(r.PerCustomerLimit) : null,
    used: Number(r.UsedCount),
    usedToday: st.usedToday,
    discountTotal: st.discountTotal,
    stack: r.StackRule,
    priority: Number(r.Priority),
    status: r.Status,
    endedReason: r.EndedReason ?? null,
    createdBy: r.CreatedByName ?? '',
    createdAt: toIsoLocal(r.CreatedAt),
  }
}

async function getStatsMap() {
  const rows = await knex('Orders')
    .whereNotNull('PromotionId')
    .whereNotIn('Status', EXCLUDED_ORDER_STATUSES)
    .groupBy('PromotionId')
    .select(
      'PromotionId',
      knex.raw('COUNT(CASE WHEN CAST(CreatedAt AS DATE) = CAST(SYSDATETIME() AS DATE) THEN 1 END) AS usedToday'),
      knex.raw('COALESCE(SUM(Discount), 0) AS discountTotal'),
      knex.raw(
        'COALESCE(SUM(CASE WHEN YEAR(CreatedAt) = YEAR(SYSDATETIME()) AND MONTH(CreatedAt) = MONTH(SYSDATETIME()) THEN Discount ELSE 0 END), 0) AS discountMonth',
      ),
    )

  const map = new Map()
  let usedTodaySum = 0
  let discountMonthSum = 0
  for (const r of rows) {
    const usedToday = Number(r.usedToday)
    const discountTotal = Number(r.discountTotal)
    const discountMonth = Number(r.discountMonth)
    usedTodaySum += usedToday
    discountMonthSum += discountMonth
    map.set(r.PromotionId, { usedToday, discountTotal })
  }
  return { map, usedTodaySum, discountMonthSum }
}

async function getPromotionById(promoId) {
  const row = await knex('Promotions as p')
    .leftJoin('StaffAccounts as s', 's.StaffId', 'p.CreatedBy')
    .leftJoin('Categories as c', 'c.CategoryId', 'p.ApplyCategoryId')
    .where('p.PromotionId', promoId)
    .first(
      'p.*',
      's.FullName as CreatedByName',
      'c.CategoryName',
    )
  if (!row) throw new HttpError(404, 'Không tìm thấy chương trình khuyến mãi')
  const { map } = await getStatsMap()
  return mapRow(row, map)
}

export async function listPromotions() {
  const [promoRows, stats, rateRow, categoryRows] = await Promise.all([
    knex('Promotions as p')
      .leftJoin('StaffAccounts as s', 's.StaffId', 'p.CreatedBy')
      .leftJoin('Categories as c', 'c.CategoryId', 'p.ApplyCategoryId')
      .orderBy('p.PromotionId', 'desc')
      .select('p.*', 's.FullName as CreatedByName', 'c.CategoryName'),
    getStatsMap(),
    knex('Orders')
      .whereNotIn('Status', EXCLUDED_ORDER_STATUSES)
      .select(
        knex.raw('COUNT(*) AS totalOrders'),
        knex.raw('COUNT(CASE WHEN PromotionId IS NOT NULL THEN 1 END) AS promoOrders'),
      )
      .first(),
    knex('Categories')
      .where('IsActive', 1)
      .whereNull('ParentId')
      .orderBy('SortOrder', 'asc')
      .select('CategoryId as id', 'CategoryCode as code', 'CategoryName as name'),
  ])

  const items = promoRows.map((r) => mapRow(r, stats.map))
  const totalOrders = Number(rateRow?.totalOrders ?? 0)
  const promoOrders = Number(rateRow?.promoOrders ?? 0)

  return {
    items,
    categories: categoryRows,
    summary: {
      running: items.filter((p) => p.status === 'running').length,
      scheduled: items.filter((p) => p.status === 'scheduled').length,
      usedToday: stats.usedTodaySum,
      discountMonth: stats.discountMonthSum,
      promoOrderRate: totalOrders ? Math.round((promoOrders / totalOrders) * 1000) / 10 : 0,
    },
  }
}

export async function createPromotion(staffId, data) {
  const now = new Date()
  const startDt = new Date(data.start)
  const endDt = new Date(data.end)
  const status = !data.activate ? 'draft' : startDt <= now ? 'running' : 'scheduled'
  if (data.activate && endDt <= now) {
    throw new HttpError(400, 'Thời gian kết thúc phải ở tương lai để kích hoạt')
  }

  const inserted = await knex('Promotions')
    .insert({
      PromoName: data.name,
      PromoType: data.type,
      CouponCode: data.type === 'coupon' ? data.code : data.code || null,
      ValueType: data.valueType,
      Value: data.valueType === 'freeship' ? 0 : data.value,
      MaxDiscount: data.maxDiscount ?? null,
      MinOrder: data.minOrder ?? 0,
      ApplyCategoryId: data.type === 'shipping' ? null : (data.applyCategoryId ?? null),
      RequiresCombo: data.type === 'shipping' ? 0 : data.requiresCombo ? 1 : 0,
      Channels: data.channels.join(','),
      CustomerGroup: data.customerGroup ?? null,
      StartAt: startDt,
      EndAt: endDt,
      UsageLimit: data.usageLimit ?? null,
      PerCustomerLimit: data.perCustomer ?? null,
      StackRule: data.stack,
      Priority: data.priority,
      Status: status,
      CreatedBy: staffId,
    })
    .returning('PromotionId')

  const newId = typeof inserted[0] === 'object' ? inserted[0].PromotionId : inserted[0]
  return getPromotionById(newId)
}

async function makeUniqueCoupon(baseCode) {
  if (!baseCode) return null
  const prefix = baseCode.slice(0, 10)
  let candidate = `${prefix}2`
  for (let i = 2; i <= 99; i++) {
    const exists = await knex('Promotions').where('CouponCode', candidate).first('PromotionId')
    if (!exists) return candidate
    candidate = `${baseCode.slice(0, 12 - String(i).length)}${i}`
  }
  return `${baseCode.slice(0, 8)}${Math.floor(1000 + Math.random() * 9000)}`
}

export async function duplicatePromotion(promoId, staffId) {
  const orig = await knex('Promotions').where('PromotionId', promoId).first()
  if (!orig) throw new HttpError(404, 'Không tìm thấy chương trình khuyến mãi')

  const coupon = await makeUniqueCoupon(orig.CouponCode)
  const inserted = await knex('Promotions')
    .insert({
      PromoName: `${orig.PromoName} (bản sao)`.slice(0, 120),
      PromoType: orig.PromoType,
      CouponCode: coupon,
      ValueType: orig.ValueType,
      Value: orig.Value,
      MaxDiscount: orig.MaxDiscount,
      MinOrder: orig.MinOrder,
      ApplyCategoryId: orig.ApplyCategoryId,
      RequiresCombo: orig.RequiresCombo,
      Channels: orig.Channels,
      CustomerGroup: orig.CustomerGroup,
      StartAt: orig.StartAt,
      EndAt: orig.EndAt,
      UsageLimit: orig.UsageLimit,
      PerCustomerLimit: orig.PerCustomerLimit,
      UsedCount: 0,
      StackRule: orig.StackRule,
      Priority: orig.Priority,
      Status: 'draft',
      EndedReason: null,
      CreatedBy: staffId,
    })
    .returning('PromotionId')

  const newId = typeof inserted[0] === 'object' ? inserted[0].PromotionId : inserted[0]
  return getPromotionById(newId)
}

export async function updatePromotionStatus(promoId, { action, reason }) {
  const orig = await knex('Promotions').where('PromotionId', promoId).first()
  if (!orig) throw new HttpError(404, 'Không tìm thấy chương trình khuyến mãi')

  const now = new Date()
  let nextStatus = orig.Status
  const patch = {}

  if (action === 'activate') {
    if (orig.Status !== 'draft') throw new HttpError(400, 'Chỉ kích hoạt được chương trình đang ở trạng thái Nháp')
    if (new Date(orig.EndAt) <= now) throw new HttpError(400, 'Chương trình đã quá thời gian kết thúc')
    nextStatus = new Date(orig.StartAt) <= now ? 'running' : 'scheduled'
  } else if (action === 'pause') {
    if (orig.Status !== 'running') throw new HttpError(400, 'Chỉ tạm dừng được chương trình đang chạy')
    nextStatus = 'paused'
  } else if (action === 'resume') {
    if (orig.Status !== 'paused') throw new HttpError(400, 'Chỉ chạy lại được chương trình đang tạm dừng')
    nextStatus = 'running'
  } else if (action === 'end') {
    if (!['running', 'scheduled', 'paused'].includes(orig.Status)) {
      throw new HttpError(400, 'Chương trình không ở trạng thái có thể kết thúc sớm')
    }
    nextStatus = 'ended'
    patch.EndedReason = reason
  }

  patch.Status = nextStatus
  await knex('Promotions').where('PromotionId', promoId).update(patch)
  return getPromotionById(promoId)
}
