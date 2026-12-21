import { DEFAULT_CLEARANCE_TIERS } from '@freshmeat/clearance'
// Dữ liệu mẫu của cửa hàng (chưa nối backend). Bản sao rút gọn từ back-office (web/src/mocks/data.js):
// bỏ giá vốn và tồn chi tiết — khách chỉ thấy giá bán, quy cách và lượng còn bán được (xem ./stock.js).
// Trọng lượng tính bằng gram, tiền bằng VND. "Hôm nay" của demo = 03/12/2026 (xem @/lib/clock).

export const store = {
  name: 'FreshMeat Hòa Lạc',
  address: 'Km29 Đại lộ Thăng Long, Khu CNC Hòa Lạc, Thạch Thất, Hà Nội',
  phone: '024 3930 1122',
  hotline: '0903 000 111',
  hours: '05:00 – 20:00',
  zalo: 'zalo.me/freshmeathoalac',
}

export const categories = [
  { id: 'heo', name: 'Thịt heo', icon: 'kebab_dining' },
  { id: 'bo', name: 'Thịt bò', icon: 'outdoor_grill' },
  { id: 'ga', name: 'Thịt gà', icon: 'rice_bowl' },
  { id: 'noitang', name: 'Nội tạng', icon: 'cardiology' },
  { id: 'soche', name: 'Sơ chế sẵn', icon: 'content_cut' },
  { id: 'khac', name: 'Sản phẩm khác', icon: 'grocery' },
  { id: 'combo', name: 'Set lẩu & combo', icon: 'soup_kitchen' },
]

// Ảnh minh họa theo danh mục (chưa có ảnh thật): nền + emoji
export const CATEGORY_STYLE = {
  heo: 'from-rose-100 to-orange-50',
  bo: 'from-red-100 to-rose-50',
  ga: 'from-amber-100 to-yellow-50',
  noitang: 'from-pink-100 to-rose-50',
  soche: 'from-orange-100 to-amber-50',
  khac: 'from-stone-100 to-stone-50',
  combo: 'from-red-100 to-amber-50',
}

// Kiểu bảo quản (cùng dữ liệu với back-office). tiers = quy tắc giảm giá cận hạn (back-office dùng).
export const STORAGE_TYPES = [
  { id: 'chilled', name: 'Hàng mát', temp: '0–4°C', shelfLifeDays: 3, icon: 'thermometer', tone: 'info', active: true,
    guide: 'Bảo quản 0–4°C, dùng trong 2–3 ngày kể từ ngày mua.', tiers: DEFAULT_CLEARANCE_TIERS.map((tier) => ({ ...tier })) },
  { id: 'frozen', name: 'Đông lạnh', temp: '≤ -18°C', shelfLifeDays: 180, icon: 'snowflake', tone: 'cold', active: true,
    guide: 'Bảo quản ≤ -18°C. Rã đông trong ngăn mát 8–12 giờ trước khi chế biến.', tiers: DEFAULT_CLEARANCE_TIERS.map((tier) => ({ ...tier })) },
  { id: 'ambient', name: 'Hàng thường', temp: 'Nhiệt độ phòng', shelfLifeDays: 365, icon: 'package', tone: 'neutral', active: true,
    guide: 'Nơi khô ráo, thoáng mát.', tiers: [] },
]

// 3 loại sản phẩm (type):
// - 'cut'   thịt tươi cắt theo đơn: khách chọn quy cách (options) + cách sơ chế (prep — cố định PREP_OPTIONS). Giá quy cách tự tính từ giá/100 g.
// - 'pack'  hàng sơ chế sẵn (unit 'tray' khay | 'pack' gói | 'portion' phần): một giá.
// - 'combo' set lẩu / combo: gồm các thành phần (components), extras = đồ kèm.
/** Cách sơ chế cố định của hàng cắt trên toàn storefront (Backend trả về cùng danh sách này qua /api/shop/catalog). */
export const PREP_NONE = 'Nguyên tảng'
export const PREP_OPTIONS = [PREP_NONE, 'Thái miếng']

// Chỉ giá tốt của hàng đóng sẵn / combo làm tròn theo bội số 500₫.
export const PRICE_STEP = 500
const roundPrice = (v) => Math.round(v / PRICE_STEP) * PRICE_STEP

/** Giá quy cách = giá/100 g × gram ÷ 100, làm tròn đến đồng. */
export const optionPrice = (pricePer100g, grams) => Math.round((pricePer100g * grams) / 100)
const opts = (pricePer100g, grams = [300, 500, 1000]) =>
  grams.map((g) => ({ id: String(g), label: g >= 1000 ? `${String(g / 1000).replace('.', ',')}kg` : `${g}g`, grams: g, price: optionPrice(pricePer100g, g) }))
const CUT_PREP = { prep: PREP_OPTIONS }

export const products = [
  { id: 'p01', sku: 'HEO-BACHI', name: 'Ba chỉ heo', category: 'heo', type: 'cut', unit: 'kg', price: 16500, storage: 'chilled', options: opts(16500), status: 'selling', origin: 'Trang trại Đồng Nai', ...CUT_PREP, image: 'kebab_dining' },
  { id: 'p02', sku: 'HEO-NAC', name: 'Nạc vai heo', category: 'heo', type: 'cut', unit: 'kg', price: 14500, storage: 'chilled', options: opts(14500), status: 'selling', origin: 'Trang trại Đồng Nai', ...CUT_PREP, image: 'outdoor_grill' },
  { id: 'p03', sku: 'HEO-SUON', name: 'Sườn non heo', category: 'heo', type: 'cut', unit: 'kg', price: 21000, storage: 'chilled', options: opts(21000), status: 'paused', origin: 'Trang trại Bình Dương', ...CUT_PREP, image: 'outdoor_grill' },
  { id: 'p04', sku: 'HEO-XAY', name: 'Thịt heo xay', category: 'soche', type: 'pack', unit: 'pack', price: 48000, packWeight: 300, storage: 'chilled', status: 'selling', origin: 'Sơ chế tại cửa hàng', prep: [], image: 'restaurant' },
  { id: 'p05', sku: 'BO-THAN', name: 'Thăn bò Úc', category: 'bo', type: 'cut', unit: 'kg', price: 42000, storage: 'chilled', options: opts(42000), status: 'selling', origin: 'Nhập khẩu Úc', ...CUT_PREP, image: 'restaurant' },
  { id: 'p06', sku: 'BO-BAP', name: 'Bắp bò', category: 'bo', type: 'cut', unit: 'kg', price: 28500, storage: 'chilled', options: opts(28500), status: 'selling', origin: 'Trang trại Củ Chi', ...CUT_PREP, image: 'restaurant' },
  { id: 'p07', sku: 'BO-GAU', name: 'Gầu bò', category: 'bo', type: 'cut', unit: 'kg', price: 26000, storage: 'chilled', options: opts(26000), status: 'out', origin: 'Trang trại Củ Chi', ...CUT_PREP, image: 'restaurant' },
  { id: 'p08', sku: 'BO-DONG', name: 'Ba chỉ bò Mỹ (đông lạnh)', category: 'bo', type: 'pack', unit: 'tray', price: 129000, packWeight: 500, storage: 'frozen', status: 'selling', origin: 'Nhập khẩu Mỹ', prep: [], image: 'ac_unit' },
  { id: 'p09', sku: 'GA-DUI', name: 'Đùi gà ta', category: 'ga', type: 'cut', unit: 'kg', price: 13500, storage: 'chilled', options: opts(13500), status: 'selling', origin: 'Trại gà Long An', ...CUT_PREP, image: 'rice_bowl' },
  { id: 'p10', sku: 'GA-UC', name: 'Ức gà phi lê', category: 'ga', type: 'cut', unit: 'kg', price: 9800, storage: 'chilled', options: opts(9800), status: 'paused', origin: 'Trại gà Long An', ...CUT_PREP, image: 'rice_bowl' },
  { id: 'p11', sku: 'GA-NGUYEN', name: 'Gà ta nguyên con', category: 'ga', type: 'cut', unit: 'kg', price: 15500, storage: 'chilled', options: opts(15500, [1200, 1500, 2000]), status: 'selling', origin: 'Trại gà Long An', ...CUT_PREP, image: 'dinner_dining' },
  { id: 'p12', sku: 'NT-GAN', name: 'Gan heo', category: 'noitang', type: 'cut', unit: 'kg', price: 7500, storage: 'chilled', options: opts(7500, [300, 500]), status: 'selling', origin: 'Trang trại Đồng Nai', ...CUT_PREP, image: 'cardiology' },
  { id: 'p13', sku: 'NT-LONG', name: 'Lòng non heo', category: 'noitang', type: 'cut', unit: 'kg', price: 12000, storage: 'chilled', options: opts(12000, [300, 500]), status: 'paused', origin: 'Trang trại Đồng Nai', ...CUT_PREP, image: 'cardiology' },
  { id: 'p14', sku: 'SC-BOLAT', name: 'Bò thái lát lẩu (khay)', category: 'soche', type: 'pack', unit: 'tray', price: 89000, packWeight: 250, storage: 'chilled', status: 'selling', origin: 'Sơ chế tại cửa hàng', prep: [], image: 'soup_kitchen' },
  { id: 'p15', sku: 'SC-SUONRAM', name: 'Sườn ram ướp sẵn (phần)', category: 'soche', type: 'pack', unit: 'portion', price: 65000, packWeight: 350, storage: 'chilled', status: 'selling', origin: 'Sơ chế tại cửa hàng', prep: [], image: 'bento' },
  { id: 'p16', sku: 'KH-MUOI', name: 'Muối tiêu chanh', category: 'khac', type: 'pack', unit: 'pack', price: 15000, storage: 'ambient', status: 'selling', origin: '—', prep: [], image: 'grocery' },
  // Set / combo: components { productId, grams } (hàng cắt, trừ gram) hoặc { productId, qty } (hàng sơ chế sẵn)
  { id: 'p17', sku: 'SET-LAUBO2', name: 'Set lẩu bò 2 người', category: 'combo', type: 'combo', unit: 'set', price: 299000, serves: 2, prep: [], storage: 'chilled', status: 'selling', origin: 'Đóng set tại cửa hàng', image: 'soup_kitchen',
    components: [{ productId: 'p06', grams: 500 }, { productId: 'p14', qty: 2 }, { productId: 'p16', qty: 1 }], extras: 'Rau, nấm, nước lẩu' },
  { id: 'p18', sku: 'SET-LAUGA3', name: 'Set lẩu gà lá é 3 người', category: 'combo', type: 'combo', unit: 'set', price: 199000, serves: 3, prep: [], storage: 'chilled', status: 'selling', origin: 'Đóng set tại cửa hàng', image: 'rice_bowl',
    components: [{ productId: 'p09', grams: 1500 }, { productId: 'p16', qty: 1 }], extras: 'Lá é, nấm, bún tươi' },
  { id: 'p19', sku: 'CB-NUONG4', name: 'Combo nướng BBQ 4 người', category: 'combo', type: 'combo', unit: 'set', price: 449000, serves: 4, prep: [], storage: 'chilled', status: 'selling', origin: 'Đóng set tại cửa hàng', image: 'local_fire_department',
    components: [{ productId: 'p01', grams: 800 }, { productId: 'p05', grams: 500 }, { productId: 'p15', qty: 2 }], extras: 'Sốt ướp, rau sống' },
]

/** Mô tả hiển thị cho khách + nhãn nổi bật */
export const PRODUCT_INFO = {
  p01: { desc: 'Ba chỉ heo tươi trong ngày, nạc mỡ xen kẽ đều — hợp nướng, kho, luộc cuốn bánh tráng.', tags: ['Bán chạy'] },
  p02: { desc: 'Nạc vai mềm, ít mỡ, thớ thịt mịn — làm thịt băm, xào, rim.', tags: [] },
  p03: { desc: 'Sườn non nhiều sụn, chặt sẵn theo yêu cầu — rim, nướng, nấu canh.', tags: ['Bán chạy'] },
  p04: { desc: 'Thịt heo xay sẵn từ nạc vai và ba chỉ (tỉ lệ 7:3), gói 300 g.', tags: [] },
  p05: { desc: 'Thăn bò Úc mềm, vân mỡ đẹp — cắt steak hoặc thái lát xào, nhúng lẩu.', tags: ['Cao cấp'] },
  p06: { desc: 'Bắp bò có gân giòn — luộc, ngâm mắm, nấu phở, lẩu.', tags: [] },
  p07: { desc: 'Gầu bò béo ngậy — nhúng lẩu, nấu phở.', tags: [] },
  p08: { desc: 'Ba chỉ bò Mỹ cuộn đông lạnh, khay 500 g — nướng, lẩu, cơm bò Mỹ.', tags: [] },
  p09: { desc: 'Đùi gà ta thả vườn, thịt chắc ngọt — chiên, kho gừng, nấu lẩu lá é.', tags: [] },
  p10: { desc: 'Ức gà phi lê bỏ da — healthy, ít béo, hợp ăn kiêng.', tags: ['Ăn kiêng'] },
  p11: { desc: 'Gà ta nguyên con làm sạch, 1,2–2 kg — luộc, hấp lá chanh, nấu cháo.', tags: [] },
  p12: { desc: 'Gan heo tươi, làm sạch — xào, nấu cháo, pate.', tags: [] },
  p13: { desc: 'Lòng non heo làm sạch kỹ.', tags: [] },
  p14: { desc: 'Bò thái lát mỏng sẵn để nhúng lẩu, khay 250 g.', tags: ['Tiện lợi'] },
  p15: { desc: 'Sườn ram ướp sẵn sốt mật ong, chỉ cần áp chảo 10 phút. Phần 350 g.', tags: ['Tiện lợi'] },
  p16: { desc: 'Muối tiêu chanh pha sẵn — chấm gà, bò, hải sản.', tags: [] },
  p17: { desc: 'Đủ cho 2 người: bắp bò, bò lát lẩu, muối chấm + rau, nấm, nước lẩu.', tags: ['Tiết kiệm'] },
  p18: { desc: 'Lẩu gà lá é cho 3 người: 1,5 kg đùi gà ta + lá é, nấm, bún tươi.', tags: ['Tiết kiệm'] },
  p19: { desc: 'Combo nướng 4 người: ba chỉ heo, thăn bò Úc, sườn ram + sốt ướp, rau sống.', tags: ['Tiết kiệm'] },
}

export const TYPE_LABEL = { cut: 'Cắt theo đơn', pack: 'Hàng sơ chế sẵn', combo: 'Set / combo' }
export const UNIT_NAMES = { kg: 'kg', tray: 'khay', pack: 'gói', portion: 'phần', set: 'set' }

// ===== Tra cứu & tính giá =====
export const productOf = (id) => products.find((p) => p.id === id)
export const categoryOf = (id) => categories.find((c) => c.id === id)
export const storageTypeOf = (id) => STORAGE_TYPES.find((t) => t.id === id)
export const optionOf = (product, optionId) => product?.options?.find((o) => o.id === optionId)
/** Sản phẩm khách được thấy (đang bán hoặc tạm hết; ẩn sản phẩm ngừng bán) */
export const visibleProducts = products.filter((p) => p.status !== 'paused')

/** Giá sau giảm `pct`% (giá tốt cận hạn) của hàng đóng sẵn / combo — một giá, làm tròn 500₫. Cùng công thức Backend (dbo.fn_DealPrice). */
export const dealPrice = (price, pct) => roundPrice((price * (100 - pct)) / 100)
/** Giá tốt của hàng cắt: áp dụng khối lượng và mức giảm trước khi làm tròn đến đồng. */
export const dealOptionPrice = (pricePer100g, grams, pct) => Math.round((pricePer100g * grams * (100 - pct)) / 10000)

/** Giá thấp nhất để hiện "từ X" (hàng cắt) hoặc giá bán */
export const fromPrice = (p) => (p.type === 'cut' ? Math.min(...p.options.map((o) => o.price)) : p.price)

/**
 * Dòng giỏ / dòng đơn: { productId, qty, optionId?, prep?, deal?: { pct, expiry } } — cùng dạng với back-office.
 * Đơn giá: giá quy cách (hàng cắt) hoặc giá sản phẩm; dòng "giá tốt" giảm theo deal.pct
 * (hàng cắt tính từ giá/100 g, chỉ làm tròn ở cuối).
 */
export const unitPrice = (line) => {
  const p = productOf(line.productId)
  if (!p) return 0
  const opt = optionOf(p, line.optionId)
  if (!line.deal) return p.type === 'cut' ? (opt?.price ?? 0) : p.price
  return p.type === 'cut' ? (opt ? dealOptionPrice(p.price, opt.grams, line.deal.pct) : 0) : dealPrice(p.price, line.deal.pct)
}
export const lineAmount = (line) => unitPrice(line) * (line.qty ?? 1)
/** Giá gốc của dòng (trước giảm giá tốt) */
export const lineBaseAmount = (line) => (line.deal ? unitPrice({ ...line, deal: undefined }) * (line.qty ?? 1) : lineAmount(line))
/** "Ba chỉ heo · 500g · Thái lát" */
export const lineLabel = (line) => {
  const p = productOf(line.productId)
  if (!p) return line.productId
  return [p.name, optionOf(p, line.optionId)?.label, line.prep].filter(Boolean).join(' · ')
}

/** Lượng tồn một dòng dùng: [{ productId, amount }] — gram (hàng cắt) / số cái; combo tách thành phần */
export const stockUsage = (line) => {
  const p = productOf(line.productId)
  const n = line.qty ?? 1
  if (!p) return []
  if (p.type === 'cut') return [{ productId: p.id, amount: (optionOf(p, line.optionId)?.grams ?? 0) * n }]
  if (p.type === 'combo') return p.components.map((c) => ({ productId: c.productId, amount: (c.grams ?? c.qty ?? 1) * n }))
  return [{ productId: p.id, amount: n }]
}

/** "Bắp bò 500 g · Bò thái lát lẩu (khay) ×2" */
export const comboParts = (product) =>
  product.components
    .map((c) => {
      const name = productOf(c.productId)?.name ?? c.productId
      return c.grams != null ? `${name} ${c.grams >= 1000 ? `${String(c.grams / 1000).replace('.', ',')} kg` : `${c.grams} g`}` : `${name} ×${c.qty ?? 1}`
    })
    .join(' · ')

/** Tổng giá mua lẻ các thành phần của combo (để hiện "tiết kiệm") — hàng cắt tính theo giá/100 g */
export const comboRetail = (product) =>
  Math.round(
    product.components.reduce((s, c) => {
      const cp = productOf(c.productId)
      if (!cp) return s
      return s + (c.grams != null ? (cp.price * c.grams) / 100 : cp.price * (c.qty ?? 1))
    }, 0) / 1000,
  ) * 1000
