// Nghiệp vụ hiển thị dữ liệu cửa hàng, danh mục, sản phẩm, tồn kho khả dụng & hàng giá tốt cho Storefront (/api/shop).
// Nguyên tắc bảo mật: chỉ lấy sản phẩm Status <> 'paused', dùng giá kênh 'web' (dbo.fn_ListPrice), tuyệt đối KHÔNG đọc CostPrice.
import { knex } from '../../db/knex.js'
import { HttpError } from '../../utils/httpError.js'

/** Ngưỡng cảnh báo "Sắp hết" trên Storefront: dưới 3 kg (hàng cắt) / 5 cái (đóng sẵn) / 3 set (combo) */
const LOW_STOCK = { kg: 3000, count: 5, set: 3 }

/** Emoji danh mục gốc (bảng dbo.Categories không lưu cột Icon) */
const CATEGORY_ICONS = {
  heo: '🐖',
  bo: '🐄',
  ga: '🐔',
  noitang: '🫀',
  soche: '🔪',
  khac: '🧂',
  combo: '🍲',
}

/** Cấu hình giao diện cho kiểu bảo quản */
const STORAGE_UI = {
  chilled: { icon: 'thermometer', tone: 'info' },
  frozen: { icon: 'snowflake', tone: 'cold' },
  ambient: { icon: 'package', tone: 'neutral' },
}

/**
 * Siêu dữ liệu trình bày bổ trợ theo SKU khi cột Description / ImageUrl trong seed SQL đang để NULL
 * (hoặc các nhãn nổi bật / đồ ăn kèm của set combo).
 */
const SKU_PRESENTATION = {
  'HEO-BACHI': { image: '🥓', tags: ['Bán chạy'], desc: 'Ba chỉ heo tươi trong ngày, nạc mỡ xen kẽ đều — hợp nướng, kho, luộc cuốn bánh tráng.' },
  'HEO-NAC': { image: '🍖', tags: [], desc: 'Nạc vai mềm, ít mỡ, thớ thịt mịn — làm thịt băm, xào, rim.' },
  'HEO-SUON': { image: '🍖', tags: ['Bán chạy'], desc: 'Sườn non nhiều sụn, chặt sẵn theo yêu cầu — rim, nướng, nấu canh.' },
  'HEO-XAY': { image: '🥩', tags: [], desc: 'Thịt heo xay sẵn từ nạc vai và ba chỉ (tỉ lệ 7:3), gói 300 g.' },
  'BO-THAN': { image: '🥩', tags: ['Cao cấp'], desc: 'Thăn bò Úc mềm, vân mỡ đẹp — cắt steak hoặc thái lát xào, nhúng lẩu.' },
  'BO-BAP': { image: '🥩', tags: [], desc: 'Bắp bò có gân giòn — luộc, ngâm mắm, nấu phở, lẩu.' },
  'BO-GAU': { image: '🥩', tags: [], desc: 'Gầu bò béo ngậy — nhúng lẩu, nấu phở.' },
  'BO-DONG': { image: '🧊', tags: [], desc: 'Ba chỉ bò Mỹ cuộn đông lạnh, khay 500 g — nướng, lẩu, cơm bò Mỹ.' },
  'GA-DUI': { image: '🍗', tags: [], desc: 'Đùi gà ta thả vườn, thịt chắc ngọt — chiên, kho gừng, nấu lẩu lá é.' },
  'GA-UC': { image: '🍗', tags: ['Ăn kiêng'], desc: 'Ức gà phi lê bỏ da — healthy, ít béo, hợp ăn kiêng.' },
  'GA-NGUYEN': { image: '🐓', tags: [], desc: 'Gà ta nguyên con làm sạch, 1,2–2 kg — luộc, hấp lá chanh, nấu cháo.' },
  'NT-GAN': { image: '🫀', tags: [], desc: 'Gan heo tươi, làm sạch — xào, nấu cháo, pate.' },
  'NT-LONG': { image: '🫀', tags: [], desc: 'Lòng non heo làm sạch kỹ.' },
  'SC-BOLAT': { image: '🍲', tags: ['Tiện lợi'], desc: 'Bò thái lát mỏng sẵn để nhúng lẩu, khay 250 g.' },
  'SC-SUONRAM': { image: '🍱', tags: ['Tiện lợi'], desc: 'Sườn ram ướp sẵn sốt mật ong, chỉ cần áp chảo 10 phút. Phần 350 g.' },
  'KH-MUOI': { image: '🧂', tags: [], desc: 'Muối tiêu chanh pha sẵn — chấm gà, bò, hải sản.' },
  'SET-LAUBO2': { image: '🍲', tags: ['Tiết kiệm'], extras: 'Rau, nấm, nước lẩu', desc: 'Đủ cho 2 người: bắp bò, bò lát lẩu, muối chấm + rau, nấm, nước lẩu.' },
  'SET-LAUGA3': { image: '🍗', tags: ['Tiết kiệm'], extras: 'Lá é, nấm, bún tươi', desc: 'Lẩu gà lá é cho 3 người: 1,5 kg đùi gà ta + lá é, nấm, bún tươi.' },
  'CB-NUONG4': { image: '🔥', tags: ['Tiết kiệm'], extras: 'Sốt ướp, rau sống', desc: 'Combo nướng 4 người: ba chỉ heo, thăn bò Úc, sườn ram + sốt ướp, rau sống.' },
}

/** Chuẩn hóa chữ thường, bỏ dấu tiếng Việt (kể cả đ → d) để tìm kiếm linh hoạt */
const fold = (s) =>
  String(s ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')

function formatPhoneDisplay(phone) {
  const digits = String(phone ?? '').replace(/\D/g, '')
  if (digits.length === 11 && digits.startsWith('02')) {
    return `${digits.slice(0, 3)} ${digits.slice(3, 7)} ${digits.slice(7)}`
  }
  if (digits.length === 10) {
    return `${digits.slice(0, 4)} ${digits.slice(4, 7)} ${digits.slice(7)}`
  }
  return phone ?? ''
}

function computeStockState(product, sellableQty) {
  if (product.status === 'out') return 'out'
  if (product.type === 'combo') {
    if (sellableQty <= 0) return 'out'
    return sellableQty <= LOW_STOCK.set ? 'low' : 'ok'
  }
  if (product.type === 'cut') {
    const minGrams = product.options.length > 0 ? Math.min(...product.options.map((o) => o.grams)) : Infinity
    if (sellableQty < minGrams) return 'out'
    return sellableQty < LOW_STOCK.kg ? 'low' : 'ok'
  }
  if (sellableQty < 1) return 'out'
  return sellableQty < LOW_STOCK.count ? 'low' : 'ok'
}

/**
 * Truy vấn tập dữ liệu gốc của Storefront từ SQL Server (dùng chung cho /catalog, /products và /products/:id).
 */
async function fetchCatalogSnapshot() {
  const [storeRow, zoneRows, categoryRows, storageRows, productRows, optionRows, comboRows, dealRows] = await Promise.all([
    knex('Stores as s')
      .leftJoin('StaffAccounts as mgr', function joinOwner() {
        this.on('mgr.StoreId', '=', 's.StoreId').andOnVal('mgr.RoleCode', '=', 'owner').andOnVal('mgr.Status', '=', 'active')
      })
      .where('s.Status', 'active')
      .orderBy('s.StoreId', 'asc')
      .first(
        's.StoreId',
        's.StoreCode',
        's.StoreName',
        's.Address',
        's.Phone',
        's.Status',
        's.MinLeadMinutes',
        's.MaxAdvanceDays',
        's.SlotCapacity',
        's.ServiceRadiusKm',
        's.FreeShipFrom',
        's.ReturnWindowHours',
        'mgr.Phone as HotlinePhone',
        knex.raw('CONVERT(VARCHAR(5), s.OpenTime, 108) AS OpenTimeStr'),
        knex.raw('CONVERT(VARCHAR(5), s.CloseTime, 108) AS CloseTimeStr'),
        knex.raw('CONVERT(VARCHAR(5), s.SameDayCutoff, 108) AS SameDayCutoffStr'),
      ),

    knex('DeliveryZones')
      .where({ IsActive: 1 })
      .orderBy([
        { column: 'Fee', order: 'asc' },
        { column: 'ZoneId', order: 'asc' },
      ])
      .select('ZoneId', 'ZoneCode', 'ZoneName', 'Fee', 'EtaText'),

    knex('Categories')
      .where({ IsActive: 1 })
      .orderBy([
        { column: 'SortOrder', order: 'asc' },
        { column: 'CategoryId', order: 'asc' },
      ])
      .select('CategoryId', 'ParentId', 'CategoryCode', 'CategoryName', 'SortOrder'),

    knex('StorageTypes')
      .where({ IsActive: 1 })
      .orderBy('StorageTypeId', 'asc')
      .select('StorageTypeId', 'TypeCode', 'TypeName', 'TempRange', 'ShelfLifeDays', 'Guide', 'Tier1Days', 'Tier1Pct', 'Tier2Days', 'Tier2Pct'),

    knex('Products as p')
      .join('Categories as c', 'c.CategoryId', 'p.CategoryId')
      .leftJoin('Categories as pc', 'pc.CategoryId', 'c.ParentId')
      .join('StorageTypes as st', 'st.StorageTypeId', 'p.StorageTypeId')
      .leftJoin('vw_ProductAvailability as av', 'av.ProductId', 'p.ProductId')
      .whereNot('p.Status', 'paused')
      .andWhere('c.IsActive', 1)
      .andWhere(function parentActive() {
        this.whereNull('pc.CategoryId').orWhere('pc.IsActive', 1)
      })
      .orderBy('p.ProductId', 'asc')
      .select(
        'p.ProductId',
        'p.Sku',
        'p.ProductName',
        'p.ProductType',
        'p.Unit',
        'p.BasePrice',
        'p.PackWeightGram',
        'p.Serves',
        'p.PrepOptions',
        'p.Origin',
        'p.Description',
        'p.ImageUrl',
        'p.Status',
        'c.CategoryId',
        'c.CategoryCode',
        'c.CategoryName',
        'c.ParentId',
        'st.TypeCode as StorageCode',
        knex.raw('ISNULL(pc.CategoryCode, c.CategoryCode) AS RootCategoryCode'),
        knex.raw('ISNULL(pc.CategoryName, c.CategoryName) AS RootCategoryName'),
        knex.raw("dbo.fn_ListPrice(p.ProductId, NULL, 'web') AS WebPrice"),
        knex.raw('ISNULL(av.SellableQty, 0) AS SellableQty'),
        knex.raw('ISNULL(av.DealQty, 0) AS DealQty'),
      ),

    knex('ProductOptions as o')
      .join('Products as p', 'p.ProductId', 'o.ProductId')
      .where('o.IsActive', 1)
      .whereNot('p.Status', 'paused')
      .orderBy([
        { column: 'o.ProductId', order: 'asc' },
        { column: 'o.Grams', order: 'asc' },
      ])
      .select(
        'o.OptionId',
        'o.ProductId',
        'o.Grams',
        'o.OptionLabel',
        knex.raw("dbo.fn_ListPrice(o.ProductId, o.OptionId, 'web') AS WebPrice"),
      ),

    knex('ComboComponents as cc')
      .join('Products as p', 'p.ProductId', 'cc.ComboId')
      .whereNot('p.Status', 'paused')
      .orderBy([
        { column: 'cc.ComboId', order: 'asc' },
        { column: 'cc.ComponentId', order: 'asc' },
      ])
      .select('cc.ComboId', 'cc.ComponentId', 'cc.Grams', 'cc.Qty'),

    knex('vw_DealOffers as d')
      .join('Products as p', 'p.ProductId', 'd.ProductId')
      .whereNot('p.Status', 'paused')
      .andWhere('d.DealQty', '>', 0)
      .select(
        'd.ProductId',
        'd.Sku',
        'd.DealPct',
        'd.DealQty',
        knex.raw('CONVERT(VARCHAR(10), d.NearestExpiry, 23) AS Expiry'),
        knex.raw('DATEDIFF(DAY, CAST(SYSDATETIME() AS DATE), d.NearestExpiry) AS DaysLeft'),
      )
      .orderBy([
        { column: 'DaysLeft', order: 'asc' },
        { column: 'd.DealPct', order: 'desc' },
        { column: 'd.ProductId', order: 'asc' },
      ]),
  ])

  // 1. Thông tin cửa hàng & khu vực giao
  const store = storeRow
    ? {
        id: storeRow.StoreId,
        code: storeRow.StoreCode,
        name: storeRow.StoreName,
        address: storeRow.Address,
        phone: formatPhoneDisplay(storeRow.Phone),
        rawPhone: storeRow.Phone,
        hotline: formatPhoneDisplay(storeRow.HotlinePhone || storeRow.Phone),
        hours: `${storeRow.OpenTimeStr} – ${storeRow.CloseTimeStr}`,
        openTime: storeRow.OpenTimeStr,
        closeTime: storeRow.CloseTimeStr,
        sameDayCutoff: storeRow.SameDayCutoffStr,
        minLeadMinutes: Number(storeRow.MinLeadMinutes),
        maxAdvanceDays: Number(storeRow.MaxAdvanceDays),
        slotCapacity: Number(storeRow.SlotCapacity),
        serviceRadiusKm: Number(storeRow.ServiceRadiusKm),
        freeShipFrom: Number(storeRow.FreeShipFrom),
        returnWindowHours: Number(storeRow.ReturnWindowHours),
        zalo: 'zalo.me/freshmeathoalac',
      }
    : null

  const zones = zoneRows.map((z) => ({
    id: z.ZoneCode,
    zoneId: z.ZoneId,
    code: z.ZoneCode,
    name: z.ZoneName,
    fee: Number(z.Fee),
    eta: z.EtaText ?? '',
  }))

  // 2. Danh mục: gom danh mục con cấp 2 vào danh mục cha cấp 1 để thanh lọc Storefront không sót hàng
  const childrenByParent = new Map()
  for (const c of categoryRows) {
    if (c.ParentId != null) {
      const list = childrenByParent.get(c.ParentId) ?? []
      list.push({ id: c.CategoryCode, categoryId: c.CategoryId, name: c.CategoryName, sortOrder: c.SortOrder })
      childrenByParent.set(c.ParentId, list)
    }
  }
  const categories = categoryRows
    .filter((c) => c.ParentId == null)
    .map((c) => ({
      id: c.CategoryCode,
      categoryId: c.CategoryId,
      name: c.CategoryName,
      icon: CATEGORY_ICONS[c.CategoryCode] ?? '🥩',
      sortOrder: c.SortOrder,
      children: childrenByParent.get(c.CategoryId) ?? [],
    }))

  // 3. Kiểu bảo quản
  const storageTypes = storageRows.map((s) => {
    const tiers = []
    if (s.Tier1Days != null && s.Tier1Pct != null) tiers.push({ days: Number(s.Tier1Days), pct: Number(s.Tier1Pct) })
    if (s.Tier2Days != null && s.Tier2Pct != null) tiers.push({ days: Number(s.Tier2Days), pct: Number(s.Tier2Pct) })
    const ui = STORAGE_UI[s.TypeCode] ?? { icon: 'package', tone: 'neutral' }
    return {
      id: s.TypeCode,
      storageTypeId: s.StorageTypeId,
      name: s.TypeName,
      temp: s.TempRange ?? '',
      shelfLifeDays: Number(s.ShelfLifeDays),
      guide: s.Guide ?? '',
      icon: ui.icon,
      tone: ui.tone,
      active: true,
      tiers,
    }
  })

  // 4. Gom quy cách cắt, thành phần combo và suất giá tốt theo ProductId
  const optionsByProduct = new Map()
  for (const o of optionRows) {
    const list = optionsByProduct.get(o.ProductId) ?? []
    list.push({
      id: String(o.OptionId),
      optionId: o.OptionId,
      grams: Number(o.Grams),
      label: o.OptionLabel,
      price: Number(o.WebPrice),
    })
    optionsByProduct.set(o.ProductId, list)
  }

  const componentsByCombo = new Map()
  for (const cc of comboRows) {
    const list = componentsByCombo.get(cc.ComboId) ?? []
    list.push({
      productId: String(cc.ComponentId),
      componentId: cc.ComponentId,
      ...(cc.Grams != null ? { grams: Number(cc.Grams) } : { qty: Number(cc.Qty) }),
    })
    componentsByCombo.set(cc.ComboId, list)
  }

  const deals = dealRows
    .filter((d) => Number(d.DaysLeft) >= 0)
    .map((d) => ({
      productId: String(d.ProductId),
      numericProductId: d.ProductId,
      sku: d.Sku,
      pct: Number(d.DealPct),
      qty: Number(d.DealQty),
      expiry: d.Expiry,
      daysLeft: Number(d.DaysLeft),
    }))

  const dealsByProduct = new Map()
  for (const d of deals) {
    const list = dealsByProduct.get(d.numericProductId) ?? []
    list.push(d)
    dealsByProduct.set(d.numericProductId, list)
  }

  // 5. Dựng danh sách sản phẩm + tồn giá thường
  const regular = {}
  const productById = new Map()

  const products = productRows.map((row) => {
    const meta = SKU_PRESENTATION[row.Sku] ?? {}
    const options = row.ProductType === 'cut' ? (optionsByProduct.get(row.ProductId) ?? []) : []
    const components = row.ProductType === 'combo' ? (componentsByCombo.get(row.ProductId) ?? []) : []
    const price = row.ProductType === 'cut' ? Number(row.BasePrice) : Number(row.WebPrice ?? row.BasePrice)
    const fromPrice = row.ProductType === 'cut' && options.length > 0 ? Math.min(...options.map((o) => o.price)) : price
    const sellableQty = Number(row.SellableQty ?? 0)
    const dealQty = Number(row.DealQty ?? 0)
    const prep = row.PrepOptions
      ? String(row.PrepOptions)
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      : []

    if (row.ProductType !== 'combo') {
      regular[String(row.ProductId)] = sellableQty
    }

    const item = {
      id: String(row.ProductId),
      productId: row.ProductId,
      sku: row.Sku,
      name: row.ProductName,
      category: row.RootCategoryCode,
      subCategory: row.ParentId != null ? { id: row.CategoryCode, name: row.CategoryName } : null,
      type: row.ProductType,
      unit: row.Unit,
      price,
      fromPrice,
      retailPrice: null, // tính ở bước tiếp theo sau khi đã có đủ map sản phẩm thành phần
      packWeight: row.PackWeightGram != null ? Number(row.PackWeightGram) : null,
      serves: row.Serves != null ? Number(row.Serves) : null,
      storage: row.StorageCode,
      status: row.Status,
      origin: row.Origin ?? '—',
      prep,
      desc: row.Description ?? meta.desc ?? '',
      image: row.ImageUrl ?? meta.image ?? '🥩',
      tags: meta.tags ?? [],
      extras: meta.extras ?? null,
      options,
      components,
      sellableQty,
      dealQty,
      stockState: 'ok',
      deals: dealsByProduct.get(row.ProductId) ?? [],
    }
    item.stockState = computeStockState(item, sellableQty)
    productById.set(item.id, item)
    return item
  })

  // Tính tổng giá mua lẻ và đính kèm tên/đơn vị của các thành phần combo (dùng cho thẻ combo & màn Chi tiết sản phẩm)
  for (const p of products) {
    if (p.type === 'combo') {
      let sum = 0
      p.components = p.components.map((c) => {
        const comp = productById.get(c.productId)
        if (!comp) return c
        sum += c.grams != null ? (comp.price * c.grams) / 1000 : comp.price * (c.qty ?? 1)
        return {
          ...c,
          sku: comp.sku,
          name: comp.name,
          unit: comp.unit,
          unitPrice: comp.price,
        }
      })
      p.retailPrice = Math.round(sum / 1000) * 1000
    }
  }

  return {
    store,
    zones,
    categories,
    storageTypes,
    products,
    availability: {
      regular,
      deals,
      low: LOW_STOCK,
    },
  }
}

/**
 * GET /api/shop/catalog
 * Trả toàn bộ dữ liệu danh mục, cửa hàng, sản phẩm đang hiển thị và ảnh chụp tồn kho thực tế cho Storefront.
 */
export async function getShopCatalog() {
  return fetchCatalogSnapshot()
}

/**
 * GET /api/shop/products
 * Lọc, đếm số lượng theo từng danh mục, lấy suất giá tốt của danh mục đang chọn và sắp xếp danh sách sản phẩm
 * phục vụ trực tiếp màn hình Danh sách sản phẩm `/san-pham` (Products.jsx).
 */
export async function listShopProducts({ dm = '', loai = '', q = '', sap = 'noi-bat', inStock = false } = {}) {
  const { categories, products, availability } = await fetchCatalogSnapshot()

  const validRootCodes = new Set(categories.map((c) => c.id))
  const validSubCodes = new Set(categories.flatMap((c) => c.children.map((sub) => sub.id)))
  const activeDm = validRootCodes.has(dm) || validSubCodes.has(dm) ? dm : ''

  const fq = fold(q)
  const matchQuery = (p) => {
    if (!fq) return true
    const haystack = fold(`${p.name} ${p.sku} ${p.desc} ${p.subCategory?.name ?? ''} ${p.origin ?? ''}`)
    return haystack.includes(fq)
  }

  // 1. Tập sản phẩm thỏa mãn tìm kiếm + loại hàng + trạng thái còn hàng (dùng để đếm số lượng trên từng danh mục Sidebar)
  const baseList = products.filter(
    (p) => matchQuery(p) && (!loai || p.type === loai) && (!inStock || p.stockState !== 'out'),
  )

  const categoryCounts = { all: baseList.length }
  for (const c of categories) {
    categoryCounts[c.id] = baseList.filter((p) => p.category === c.id).length
  }

  // 2. Lọc theo danh mục đang chọn (hỗ trợ cả mã danh mục cha như 'bo' lẫn mã danh mục con như 'bo-nhap')
  const matchCategory = (p) => {
    if (!activeDm) return true
    return p.category === activeDm || p.subCategory?.id === activeDm
  }

  // 3. Sắp xếp: luôn ưu tiên sản phẩm còn hàng đứng trước sản phẩm tạm hết, sau đó mới xét tiêu chí sắp xếp
  const items = baseList
    .filter(matchCategory)
    .map((p, idx) => ({ p, idx }))
    .sort((a, b) => {
      const outDiff = Number(a.p.stockState === 'out') - Number(b.p.stockState === 'out')
      if (outDiff !== 0) return outDiff
      if (sap === 'gia-tang') return a.p.fromPrice - b.p.fromPrice || a.idx - b.idx
      if (sap === 'gia-giam') return b.p.fromPrice - a.p.fromPrice || a.idx - b.idx
      return a.idx - b.idx
    })
    .map((entry) => entry.p)

  // 4. Suất giá tốt thuộc danh mục đang chọn (để hiện banner "<Danh mục> đang có X suất giá tốt")
  const productById = new Map(products.map((p) => [p.id, p]))
  const categoryDeals = activeDm
    ? availability.deals.filter((d) => {
        const prod = productById.get(d.productId)
        return prod && (prod.category === activeDm || prod.subCategory?.id === activeDm)
      })
    : []

  return {
    items,
    total: items.length,
    categoryCounts,
    categoryDeals,
    filters: {
      dm: activeDm,
      loai,
      q,
      sap,
      inStock,
    },
  }
}

/**
 * GET /api/shop/products/:id
 * Tra cứu chi tiết 1 sản phẩm theo ProductId (số), mã SKU (không phân biệt hoa thường) hoặc mã tương thích 'p01'..'p19'.
 * Trả kèm category, storageType, store (FreeShipFrom, ReturnWindowHours), related và availability mới nhất từ SQL Server.
 */
export async function getShopProductById(idOrSku) {
  const { store, products, categories, storageTypes, availability } = await fetchCatalogSnapshot()
  const key = String(idOrSku).trim()
  const upper = key.toUpperCase()
  const legacyMatch = /^P0*(\d+)$/.exec(upper)
  const normalizedId = legacyMatch ? legacyMatch[1] : key

  const product = products.find((p) => p.id === normalizedId || p.sku.toUpperCase() === upper)
  if (!product) throw new HttpError(404, 'Không tìm thấy sản phẩm hoặc sản phẩm đã ngừng bán')

  const category = categories.find((c) => c.id === product.category) ?? null
  const storageType = storageTypes.find((s) => s.id === product.storage) ?? null
  const related = products.filter((p) => p.category === product.category && p.id !== product.id).slice(0, 4)

  return {
    product,
    category,
    storageType,
    store,
    related,
    availability,
  }
}
