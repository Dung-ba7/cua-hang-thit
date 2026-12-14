// Nghiệp vụ tổng hợp số liệu màn hình Dashboard — GET /api/reports/dashboard
// Tách dữ liệu theo vai trò: Chủ tiệm (owner) nhận đủ KPI tài chính & vận hành; Staff/Shipper chỉ nhận số liệu vận hành.
import { knex } from '../../db/knex.js'

const PIPELINE_STATUSES = ['new', 'confirmed', 'preparing', 'ready', 'delivering', 'completed']
const EXCLUDED_REV_STATUSES = ['cancelled', 'failed', 'returned']
const CHANNEL_META = [
  { key: 'web', name: 'Website', color: '#B42318' },
  { key: 'social', name: 'Zalo / Facebook', color: '#1570EF' },
  { key: 'phone', name: 'Điện thoại', color: '#0BA5EC' },
]

function pctDelta(curr, prev) {
  if (!prev) return curr > 0 ? 100 : 0
  return Math.round(((curr - prev) / prev) * 1000) / 10
}

function calcClearancePct(row, daysLeft) {
  if (row.DiscountDisabled || row.ClearanceMode === 'none') return 0
  const t1Days = row.ClearanceMode === 'custom' ? row.ClrTier1Days : row.Tier1Days
  const t1Pct = row.ClearanceMode === 'custom' ? row.ClrTier1Pct : row.Tier1Pct
  const t2Days = row.ClearanceMode === 'custom' ? row.ClrTier2Days : row.Tier2Days
  const t2Pct = row.ClearanceMode === 'custom' ? row.ClrTier2Pct : row.Tier2Pct
  if (t2Days != null && daysLeft <= t2Days) return Number(t2Pct ?? 0)
  if (t1Days != null && daysLeft <= t1Days) return Number(t1Pct ?? 0)
  return 0
}

async function resolveDate(dateParam) {
  const [row] = await knex.raw(
    'SELECT CONVERT(VARCHAR(10), CAST(SYSDATETIME() AS DATE), 23) AS today, CONVERT(VARCHAR(5), SYSDATETIME(), 108) AS nowTime',
  )
  return {
    date: dateParam ?? row.today,
    updatedAt: row.nowTime,
  }
}

export async function getDashboard({ date: dateParam, role }) {
  const { date, updatedAt } = await resolveDate(dateParam)
  const isOwner = role === 'owner'

  // 1. Pipeline đơn hàng trong ngày
  const pipelinePromise = knex('Orders')
    .whereRaw('CAST(CreatedAt AS DATE) = ?', [date])
    .groupBy('Status')
    .select('Status')
    .count('* as cnt')

  // 2. Đơn gần đây (7 đơn mới nhất)
  const recentOrdersPromise = knex('Orders as o')
    .leftJoin('Customers as c', 'c.CustomerId', 'o.CustomerId')
    .orderBy('o.CreatedAt', 'desc')
    .limit(7)
    .select(
      'o.OrderCode',
      'o.CustomerId',
      'c.FullName as CustomerName',
      'o.ReceiverName',
      'o.Channel',
      'o.CreatedAt',
      knex.raw("CONVERT(VARCHAR(5), o.SlotStart, 108) + '–' + CONVERT(VARCHAR(5), o.SlotEnd, 108) AS SlotLabel"),
      'o.Total',
      'o.Status',
      'o.PaymentStatus',
      'o.DeliveryStatus',
    )

  // 3. Tồn kho & lô hàng (cận hạn, quá hạn, hết/sắp hết)
  const batchesPromise = knex('StockBatches as b')
    .join('Products as p', 'p.ProductId', 'b.ProductId')
    .join('StorageTypes as st', 'st.StorageTypeId', 'p.StorageTypeId')
    .where('b.Status', 'active')
    .where('b.RemainingQty', '>', 0)
    .select(
      'b.BatchId',
      'b.ProductId',
      'b.ExpiryDate',
      'b.RemainingQty',
      'b.DiscountDisabled',
      'p.ProductName',
      'p.ProductType',
      'p.Unit',
      'p.ClearanceMode',
      'p.ClrTier1Days',
      'p.ClrTier1Pct',
      'p.ClrTier2Days',
      'p.ClrTier2Pct',
      'st.Tier1Days',
      'st.Tier1Pct',
      'st.Tier2Days',
      'st.Tier2Pct',
      knex.raw('DATEDIFF(DAY, CAST(? AS DATE), b.ExpiryDate) AS DaysLeft', [date]),
    )

  const stockByProductPromise = knex('Products as p')
    .leftJoin('StockBatches as b', function () {
      this.on('b.ProductId', '=', 'p.ProductId')
        .andOnVal('b.Status', '=', 'active')
        .andOn('b.ExpiryDate', '>=', knex.raw('CAST(? AS DATE)', [date]))
    })
    .where('p.Status', 'selling')
    .whereNot('p.ProductType', 'combo')
    .groupBy('p.ProductId', 'p.ProductName', 'p.ProductType')
    .select(
      'p.ProductId',
      'p.ProductName',
      'p.ProductType',
      knex.raw('COALESCE(SUM(b.RemainingQty), 0) AS Stock'),
    )

  // 4. Biến động hàng cận hạn & hàng hủy hôm nay
  const dealMovementsPromise = knex('StockMovements as m')
    .join('OrderItems as oi', 'oi.OrderItemId', 'm.OrderItemId')
    .join('Products as p', 'p.ProductId', 'm.ProductId')
    .whereRaw('CAST(m.CreatedAt AS DATE) = ?', [date])
    .whereIn('m.MoveType', ['order', 'return'])
    .whereNotNull('oi.DealPct')
    .select('m.MoveType', 'm.Quantity', 'oi.UnitPrice', 'p.ProductType', 'p.Unit')

  const expireMovementsPromise = knex('StockMovements as m')
    .join('Products as p', 'p.ProductId', 'm.ProductId')
    .whereRaw('CAST(m.CreatedAt AS DATE) = ?', [date])
    .where('m.MoveType', 'expire')
    .select('m.Quantity', 'p.ProductType', 'p.CostPrice')

  // 5. Cảnh báo vận hành / chủ tiệm
  const codPendingPromise = isOwner
    ? knex('Orders as o')
        .join('StaffAccounts as s', 's.StaffId', 'o.ShipperId')
        .where('o.PaymentMethod', 'cod')
        .where('o.PaymentStatus', 'cod_pending')
        .where('o.DeliveryStatus', 'delivered')
        .whereNull('o.CodHandoverId')
        .groupBy('s.StaffId', 's.FullName')
        .select('s.FullName', knex.raw('SUM(o.Total - o.PaidAmount) AS PendingAmount'))
    : Promise.resolve([])

  const failedDeliveryPromise = isOwner
    ? knex('DeliveryAttempts as da')
        .join('Orders as o', 'o.OrderId', 'da.OrderId')
        .where('da.Result', 'failed')
        .where('o.DeliveryStatus', 'failed')
        .orderBy('da.FinishedAt', 'desc')
        .limit(3)
        .select('o.OrderCode', 'da.FailReason')
    : Promise.resolve([])

  // 6. Dữ liệu riêng theo vai trò
  const ownerStatsPromise = isOwner
    ? Promise.all([
        // KPI hôm nay vs cùng thứ tuần trước
        knex.raw(
          `SELECT
             SUM(CASE WHEN CAST(CreatedAt AS DATE) = ? AND Status NOT IN ('cancelled','failed','returned') THEN Total ELSE 0 END) AS revToday,
             SUM(CASE WHEN CAST(CreatedAt AS DATE) = DATEADD(DAY, -7, ?) AND Status NOT IN ('cancelled','failed','returned') THEN Total ELSE 0 END) AS revPrev,
             COUNT(CASE WHEN CAST(CreatedAt AS DATE) = ? AND Status NOT IN ('cancelled','failed','returned') THEN 1 END) AS ordersToday,
             COUNT(CASE WHEN CAST(CreatedAt AS DATE) = DATEADD(DAY, -7, ?) AND Status NOT IN ('cancelled','failed','returned') THEN 1 END) AS ordersPrev,
             COUNT(CASE WHEN CAST(CreatedAt AS DATE) = ? AND DeliveryStatus = 'delivered' THEN 1 END) AS delivDoneToday,
             COUNT(CASE WHEN CAST(CreatedAt AS DATE) = ? AND DeliveryStatus IN ('delivered','failed') THEN 1 END) AS delivTotalToday,
             COUNT(CASE WHEN CAST(CreatedAt AS DATE) = DATEADD(DAY, -7, ?) AND DeliveryStatus = 'delivered' THEN 1 END) AS delivDonePrev,
             COUNT(CASE WHEN CAST(CreatedAt AS DATE) = DATEADD(DAY, -7, ?) AND DeliveryStatus IN ('delivered','failed') THEN 1 END) AS delivTotalPrev
           FROM dbo.Orders`,
          [date, date, date, date, date, date, date, date],
        ),
        // Lãi gộp ước tính hôm nay
        knex('OrderItems as oi')
          .join('Orders as o', 'o.OrderId', 'oi.OrderId')
          .join('Products as p', 'p.ProductId', 'oi.ProductId')
          .leftJoin('ProductOptions as po', 'po.OptionId', 'oi.OptionId')
          .whereRaw('CAST(o.CreatedAt AS DATE) = ?', [date])
          .whereNotIn('o.Status', EXCLUDED_REV_STATUSES)
          .where('oi.IsRemoved', 0)
          .select(
            knex.raw(
              `COALESCE(SUM(oi.LineTotal), 0) AS revenueSum,
               COALESCE(SUM(
                 CASE WHEN p.CostPrice IS NULL THEN 0
                      WHEN p.ProductType = 'cut' THEN (COALESCE(po.Grams, 1000) / 1000.0) * p.CostPrice * oi.Quantity
                      ELSE p.CostPrice * oi.Quantity END
               ), 0) AS costSum`,
            ),
          )
          .first(),
        // Doanh thu theo giờ hôm nay & TB 7 ngày trước
        knex.raw(
          `SELECT
             DATEPART(HOUR, CreatedAt) AS hr,
             SUM(CASE WHEN CAST(CreatedAt AS DATE) = ? AND Channel = 'web' THEN Total ELSE 0 END) AS web,
             SUM(CASE WHEN CAST(CreatedAt AS DATE) = ? AND Channel = 'social' THEN Total ELSE 0 END) AS social,
             SUM(CASE WHEN CAST(CreatedAt AS DATE) = ? AND Channel = 'phone' THEN Total ELSE 0 END) AS phone,
             SUM(CASE WHEN CAST(CreatedAt AS DATE) BETWEEN DATEADD(DAY, -7, ?) AND DATEADD(DAY, -1, ?) THEN Total ELSE 0 END) / 7.0 AS avg7
           FROM dbo.Orders
           WHERE Status NOT IN ('cancelled','failed','returned')
             AND CAST(CreatedAt AS DATE) BETWEEN DATEADD(DAY, -7, ?) AND ?
             AND DATEPART(HOUR, CreatedAt) BETWEEN 6 AND 20
           GROUP BY DATEPART(HOUR, CreatedAt)`,
          [date, date, date, date, date, date, date],
        ),
        // Cơ cấu kênh bán hôm nay
        knex('Orders')
          .whereRaw('CAST(CreatedAt AS DATE) = ?', [date])
          .whereNotIn('Status', EXCLUDED_REV_STATUSES)
          .groupBy('Channel')
          .select('Channel', knex.raw('COALESCE(SUM(Total), 0) AS total')),
        // Top 7 sản phẩm bán chạy hôm nay
        knex('OrderItems as oi')
          .join('Orders as o', 'o.OrderId', 'oi.OrderId')
          .join('Products as p', 'p.ProductId', 'oi.ProductId')
          .leftJoin('ProductOptions as po', 'po.OptionId', 'oi.OptionId')
          .whereRaw('CAST(o.CreatedAt AS DATE) = ?', [date])
          .whereNotIn('o.Status', EXCLUDED_REV_STATUSES)
          .where('oi.IsRemoved', 0)
          .groupBy('p.ProductId', 'p.Sku', 'p.ProductName', 'p.ProductType', 'p.Unit', 'p.ImageUrl')
          .orderByRaw('SUM(oi.LineTotal) DESC')
          .limit(7)
          .select(
            'p.ProductId',
            'p.Sku',
            'p.ProductName',
            'p.ProductType',
            'p.Unit',
            'p.ImageUrl',
            knex.raw('SUM(oi.LineTotal) AS revenue'),
            knex.raw(
              "SUM(CASE WHEN p.ProductType = 'cut' THEN COALESCE(po.Grams, 1000) * oi.Quantity ELSE oi.Quantity END) AS sold",
            ),
          ),
      ])
    : Promise.resolve(null)

  const operationalStatsPromise = !isOwner
    ? Promise.all([
        knex('Orders')
          .whereRaw('CAST(CreatedAt AS DATE) = ?', [date])
          .select(
            knex.raw("COUNT(CASE WHEN Status = 'confirmed' THEN 1 END) AS confirmedCount"),
            knex.raw("COUNT(CASE WHEN Status = 'preparing' THEN 1 END) AS preparingCount"),
            knex.raw("COUNT(CASE WHEN Status IN ('ready','delivering') THEN 1 END) AS readyOrDelivering"),
            knex.raw("COUNT(CASE WHEN Status = 'ready' AND Fulfillment = 'pickup' THEN 1 END) AS pickupReadyCount"),
          )
          .first(),
        knex('OrderItems as oi')
          .join('Orders as o', 'o.OrderId', 'oi.OrderId')
          .whereRaw('CAST(o.CreatedAt AS DATE) = ?', [date])
          .whereIn('o.Status', ['confirmed', 'preparing'])
          .where('oi.IsPicked', 0)
          .where('oi.IsRemoved', 0)
          .whereNotNull('oi.PrepNote')
          .whereRaw("LTRIM(RTRIM(oi.PrepNote)) <> ''")
          .count('* as cnt')
          .first(),
      ])
    : Promise.resolve(null)

  const [
    pipelineRows,
    recentRows,
    batchRows,
    stockRows,
    dealMoveRows,
    expireMoveRows,
    codPendingRows,
    failedDeliveryRows,
    ownerStats,
    operationalStats,
  ] = await Promise.all([
    pipelinePromise,
    recentOrdersPromise,
    batchesPromise,
    stockByProductPromise,
    dealMovementsPromise,
    expireMovementsPromise,
    codPendingPromise,
    failedDeliveryPromise,
    ownerStatsPromise,
    operationalStatsPromise,
  ])

  // Map pipeline
  const countByStatus = Object.fromEntries(pipelineRows.map((r) => [r.Status, Number(r.cnt)]))
  const pipeline = PIPELINE_STATUSES.map((status) => ({ status, count: countByStatus[status] ?? 0 }))

  // Map recent orders
  const recentOrders = recentRows.map((o) => ({
    id: o.OrderCode,
    customerId: o.CustomerId,
    customerName: o.CustomerName ?? o.ReceiverName ?? 'Khách lẻ',
    channel: o.Channel,
    createdAt: o.CreatedAt,
    slot: o.SlotLabel,
    total: Number(o.Total),
    status: o.Status,
    payment: o.PaymentStatus,
    delivery: o.DeliveryStatus,
  }))

  // Phân tích lô hết hạn & cận hạn
  const expiredBatches = batchRows.filter((b) => b.DaysLeft < 0)
  const dealMap = new Map()
  for (const b of batchRows) {
    if (b.DaysLeft < 0) continue
    const pct = calcClearancePct(b, b.DaysLeft)
    if (pct > 0) {
      if (!dealMap.has(b.ProductId)) dealMap.set(b.ProductId, { name: b.ProductName, pcts: new Set() })
      dealMap.get(b.ProductId).pcts.add(pct)
    }
  }
  const deals = Array.from(dealMap.entries()).map(([productId, d]) => ({
    productId,
    name: d.name,
    pcts: Array.from(d.pcts).sort((a, b) => a - b),
  }))

  let dealSold = 0
  let dealSoldCount = 0
  for (const m of dealMoveRows) {
    const qtyUnits = m.ProductType === 'cut' ? Math.abs(m.Quantity) / 1000 : Math.abs(m.Quantity)
    const sign = m.MoveType === 'order' ? 1 : -1
    dealSold += sign * qtyUnits * Number(m.UnitPrice)
    dealSoldCount += sign
  }

  let discardedCost = 0
  for (const m of expireMoveRows) {
    const qtyUnits = m.ProductType === 'cut' ? Math.abs(m.Quantity) / 1000 : Math.abs(m.Quantity)
    discardedCost += qtyUnits * Number(m.CostPrice ?? 0)
  }

  const expiryToday = {
    dealsCount: deals.length,
    dealSold: Math.max(0, Math.round(dealSold)),
    dealSoldCount: Math.max(0, dealSoldCount),
    discardedCount: expireMoveRows.length,
    discardedCost: isOwner ? Math.round(discardedCost) : null,
    expiredCount: expiredBatches.length,
  }

  // Hết hàng / sắp hết hàng
  const outOfStock = stockRows.filter((p) => Number(p.Stock) === 0)
  const lowStock = stockRows.filter((p) => {
    const s = Number(p.Stock)
    return s > 0 && s < (p.ProductType === 'cut' ? 3000 : 20)
  })

  // Danh sách cảnh báo
  const alerts = []
  if (expiredBatches.length) {
    const names = [...new Set(expiredBatches.map((b) => b.ProductName))]
    alerts.push({
      id: 'live-expired',
      kind: 'Hàng hết hạn',
      tone: 'danger',
      title: `${expiredBatches.length} lần nhập đã quá hạn — cần hủy`,
      meta: names.join(' · '),
      to: '/app/inventory?tab=expiry',
      cta: 'Xử lý',
    })
  }
  if (deals.length) {
    alerts.push({
      id: 'live-deals',
      kind: 'Hàng cận hạn',
      tone: 'warning',
      title: `${deals.length} sản phẩm đang bán giá tốt`,
      meta: deals.map((d) => `${d.name} ${d.pcts.map((x) => `−${x}%`).join('/')}`).join(' · '),
      to: '/app/inventory?tab=expiry',
      cta: 'Xử lý',
    })
  }
  if (outOfStock.length) {
    alerts.push({
      id: 'live-out',
      kind: 'Hết hàng',
      tone: 'danger',
      title: `${outOfStock.length} sản phẩm đang bán đã hết hàng`,
      meta: outOfStock.map((p) => p.ProductName).join(' · '),
      to: '/app/inventory',
      cta: 'Xem tồn kho',
    })
  }
  if (lowStock.length) {
    alerts.push({
      id: 'live-low',
      kind: 'Sắp hết hàng',
      tone: 'warning',
      title: `${lowStock.length} sản phẩm sắp hết hàng`,
      meta: lowStock.map((p) => p.ProductName).join(' · '),
      to: '/app/inventory',
      cta: 'Xem tồn kho',
    })
  }
  if (isOwner) {
    for (const c of codPendingRows) {
      alerts.push({
        id: `cod-${c.FullName}`,
        kind: 'COD chưa nộp',
        tone: 'danger',
        title: `Shipper ${c.FullName} còn ${Number(c.PendingAmount).toLocaleString('vi-VN')} ₫ COD`,
        meta: 'Chờ đối soát nộp tiền mặt',
        to: '/app/cod',
        cta: 'Xem tiền COD',
      })
    }
    for (const f of failedDeliveryRows) {
      alerts.push({
        id: `fail-${f.OrderCode}`,
        kind: 'Giao thất bại',
        tone: 'warning',
        title: `${f.OrderCode} giao không thành công`,
        meta: f.FailReason || 'Cần xếp giao lại',
        to: '/app/dispatch',
        cta: 'Điều phối',
      })
    }
  }
  const newCount = countByStatus.new ?? 0
  if (newCount > 0) {
    alerts.push({
      id: 'live-new-orders',
      kind: 'Đơn mới',
      tone: 'info',
      title: `${newCount} đơn mới chờ xác nhận`,
      meta: 'Website · Zalo / Facebook · Điện thoại',
      to: '/app/orders?status=new',
      cta: 'Xem đơn',
    })
  }

  const base = {
    date,
    updatedAt,
    pipeline,
    recentOrders,
    expiryToday,
    alerts,
  }

  if (!isOwner) {
    const [opCounts, prepLines] = operationalStats
    return {
      ...base,
      operationalKpis: {
        toPrepare: Number(opCounts?.confirmedCount ?? 0) + Number(opCounts?.preparingCount ?? 0),
        preparingCount: Number(opCounts?.preparingCount ?? 0),
        confirmedCount: Number(opCounts?.confirmedCount ?? 0),
        prepLinesPending: Number(prepLines?.cnt ?? 0),
        readyOrDelivering: Number(opCounts?.readyOrDelivering ?? 0),
        pickupReadyCount: Number(opCounts?.pickupReadyCount ?? 0),
        outOfStockCount: outOfStock.length,
        lowStockCount: lowStock.length,
      },
    }
  }

  // Build owner-only metrics
  const [[kpiRow], marginRow, hourRows, channelRows, topRows] = ownerStats
  const revToday = Number(kpiRow?.revToday ?? 0)
  const revPrev = Number(kpiRow?.revPrev ?? 0)
  const ordersToday = Number(kpiRow?.ordersToday ?? 0)
  const ordersPrev = Number(kpiRow?.ordersPrev ?? 0)
  const aovToday = ordersToday ? Math.round(revToday / ordersToday) : 0
  const aovPrev = ordersPrev ? Math.round(revPrev / ordersPrev) : 0

  const delivTotalToday = Number(kpiRow?.delivTotalToday ?? 0)
  const delivDoneToday = Number(kpiRow?.delivDoneToday ?? 0)
  const delivRateToday = delivTotalToday ? Math.round((delivDoneToday / delivTotalToday) * 1000) / 10 : 100
  const delivTotalPrev = Number(kpiRow?.delivTotalPrev ?? 0)
  const delivDonePrev = Number(kpiRow?.delivDonePrev ?? 0)
  const delivRatePrev = delivTotalPrev ? Math.round((delivDonePrev / delivTotalPrev) * 1000) / 10 : 100

  const marginRev = Number(marginRow?.revenueSum ?? 0)
  const marginCost = Number(marginRow?.costSum ?? 0)
  const grossProfit = Math.max(0, Math.round(marginRev - marginCost))
  const grossMargin = marginRev ? Math.round((grossProfit / marginRev) * 1000) / 10 : 0

  const hourMap = new Map(hourRows.map((r) => [Number(r.hr), r]))
  const revenueByHour = Array.from({ length: 15 }, (_, i) => {
    const h = i + 6
    const r = hourMap.get(h)
    return {
      hour: `${h}h`,
      web: r ? Number(r.web) : 0,
      social: r ? Number(r.social) : 0,
      phone: r ? Number(r.phone) : 0,
      avg: r ? Math.round(Number(r.avg7)) : 0,
    }
  })

  const channelMap = Object.fromEntries(channelRows.map((c) => [c.Channel, Number(c.total)]))
  const channelSplit = CHANNEL_META.map((c) => ({
    ...c,
    value: channelMap[c.key] ?? 0,
  }))

const SKU_ICON = {
  'HEO-BACHI': 'kebab_dining',
  'HEO-NAC': 'outdoor_grill',
  'HEO-SUON': 'outdoor_grill',
  'HEO-XAY': 'restaurant',
  'BO-THAN': 'restaurant',
  'BO-BAP': 'restaurant',
  'BO-GAU': 'restaurant',
  'BO-DONG': 'ac_unit',
  'GA-DUI': 'rice_bowl',
  'GA-UC': 'rice_bowl',
  'GA-NGUYEN': 'dinner_dining',
  'NT-GAN': 'cardiology',
  'NT-LONG': 'cardiology',
  'SC-BOLAT': 'soup_kitchen',
  'SC-SUONRAM': 'bento',
  'KH-MUOI': 'grocery',
  'SET-LAUBO2': 'soup_kitchen',
  'SET-LAUGA3': 'rice_bowl',
  'CB-NUONG4': 'local_fire_department',
}

  const topProducts = topRows.map((t) => ({
    productId: t.ProductId,
    sku: t.Sku,
    name: t.ProductName,
    type: t.ProductType,
    unit: t.Unit,
    image: SKU_ICON[t.Sku] ?? 'restaurant',
    imageUrl: t.ImageUrl ?? null,
    units: t.ProductType !== 'cut',
    sold: Number(t.sold),
    revenue: Number(t.revenue),
  }))

  return {
    ...base,
    kpis: {
      revenue: revToday,
      revenueDelta: pctDelta(revToday, revPrev),
      orders: ordersToday,
      ordersDelta: pctDelta(ordersToday, ordersPrev),
      aov: aovToday,
      aovDelta: pctDelta(aovToday, aovPrev),
      grossProfit,
      grossMargin,
      deliveredRate: delivRateToday,
      deliveredDelta: Math.round((delivRateToday - delivRatePrev) * 10) / 10,
      delivered: delivDoneToday,
    },
    revenueByHour,
    channelSplit,
    topProducts,
  }
}
