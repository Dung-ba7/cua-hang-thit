import clsx from 'clsx'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CircleAlert, CircleCheck, Lock, Plus, Save, Shuffle, Trash2, Zap } from 'lucide-react'
import {
  PageHeader, Card, CardHeader, Button, IconButton, Field, Input, Select, Badge, Alert, Divider, Money,
  LotChip, LotStatusBadge, ExpiryTag, useToast,
} from '@/components/ui'
import { useSession } from '@/lib/session'
import { daysLeft, money, number } from '@/lib/format'
import { productOf } from '@/mocks/data'
import {
  PROMO_TYPES, PROMO_CHANNELS, CUSTOMER_GROUPS, STACK_RULES, nearExpiryCandidates, sampleCart, SAMPLE_SHIP_FEE,
  products, categories,
} from '../mocks'
import { promoStore, nextPromoId } from '../components/store'
import PromoTicket from '../components/PromoTicket'

const NOW = '2026-12-03T09:00'

const VALUE_TYPES = {
  default: [
    { value: 'percent', label: 'Giảm theo %' },
    { value: 'amount', label: 'Giảm số tiền (₫)' },
  ],
  shipping: [
    { value: 'shipping_free', label: 'Miễn phí ship' },
    { value: 'shipping_percent', label: 'Giảm % phí ship' },
    { value: 'shipping_amount', label: 'Giảm số tiền phí ship' },
  ],
}

const initial = {
  type: 'coupon',
  name: '',
  code: '',
  valueType: 'percent',
  value: 10,
  maxDiscount: 50000,
  minOrder: 200000,
  products: [],
  categories: [],
  channels: ['pos', 'phone', 'social'],
  groups: [],
  start: '2026-12-04T00:00',
  end: '2026-12-31T23:59',
  usageLimit: 300,
  perCustomer: 1,
  stack: 'shipping',
  priority: 2,
  comboItems: [
    { productId: 'p14', qty: 2, weight: null },
    { productId: 'p06', qty: 1, weight: 300 },
  ],
  comboPrice: 239000,
  lotIds: [],
  tiers: [
    { hoursLeft: 24, pct: 20 },
    { hoursLeft: 12, pct: 30 },
  ],
  wholesalePrices: [
    { productId: 'p05', price: 385000 },
    { productId: 'p02', price: 132000 },
  ],
}

const genCode = () => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  return 'FM' + Array.from({ length: 6 }, () => chars[Math.floor(Math.random() * chars.length)]).join('')
}

const comboRegular = (items) =>
  items.reduce((s, it) => {
    const p = productOf(it.productId)
    if (!p) return s
    return s + (p.unit === 'kg' ? Math.round(((it.weight ?? 0) / 1000) * p.price) : (it.qty || 0) * p.price)
  }, 0)

function validate(f) {
  const e = {}
  if (!f.name.trim()) e.name = 'Nhập tên chương trình'
  if (f.type === 'coupon') {
    if (!f.code.trim()) e.code = 'Nhập hoặc tạo mã giảm giá'
    else if (!/^[A-Z0-9]{4,12}$/.test(f.code)) e.code = 'Mã gồm 4–12 ký tự chữ in hoa hoặc số'
  }
  if (!['combo', 'wholesale'].includes(f.type) && f.valueType !== 'shipping_free') {
    if (!(f.value > 0)) e.value = 'Giá trị phải lớn hơn 0'
    else if ((f.valueType === 'percent' || f.valueType === 'shipping_percent') && f.value > 100) e.value = 'Phần trăm không vượt quá 100%'
  }
  if (f.type === 'near_expiry' && f.value > 50) e.value = 'Giảm hàng gần hạn tối đa 50% — cần duyệt riêng nếu cao hơn'
  if (!f.start || !f.end) e.period = 'Chọn thời gian bắt đầu và kết thúc'
  else if (f.end <= f.start) e.period = 'Thời gian kết thúc phải sau thời gian bắt đầu'
  if (!f.channels.length) e.channels = 'Chọn ít nhất một kênh bán'
  if (f.usageLimit && f.perCustomer && Number(f.perCustomer) > Number(f.usageLimit)) e.perCustomer = 'Giới hạn mỗi khách không vượt giới hạn tổng'
  if (f.type === 'combo') {
    if (f.comboItems.filter((i) => i.productId).length < 2) e.combo = 'Combo cần ít nhất 2 sản phẩm'
    else if (!(f.comboPrice > 0)) e.combo = 'Nhập giá combo'
    else if (f.comboPrice >= comboRegular(f.comboItems)) e.combo = 'Giá combo phải thấp hơn tổng giá lẻ'
  }
  if (f.type === 'near_expiry') {
    if (!f.lotIds.length) e.lots = 'Chọn ít nhất một lô gần hết hạn'
    const bad = f.lotIds.map((id) => nearExpiryCandidates.find((l) => l.id === id)).filter((l) => l && !l.sellable)
    if (bad.length) e.lots = `Lô ${bad.map((l) => l.id).join(', ')} không còn được phép bán`
  }
  if (f.type === 'wholesale') {
    if (!f.groups.includes('wholesale')) e.groups = 'Giá sỉ cần áp dụng cho nhóm Khách sỉ'
    if (!f.wholesalePrices.filter((w) => w.productId && w.price > 0).length) e.wholesale = 'Nhập ít nhất một dòng giá sỉ'
    const over = f.wholesalePrices.find((w) => w.productId && w.price >= (productOf(w.productId)?.price ?? 0))
    if (over) e.wholesale = `Giá sỉ ${productOf(over.productId)?.name} phải thấp hơn giá lẻ`
  }
  return e
}

/** Tính thử trên đơn mẫu */
function simulate(f) {
  const lines = sampleCart.map((l) => ({ ...l, product: productOf(l.productId) }))
  const subtotal = lines.reduce((s, l) => s + l.amount, 0)
  let ship = SAMPLE_SHIP_FEE
  let discount = 0
  let note = ''
  let lineList = lines
  const eligibleLine = (l) =>
    (!f.products.length && !f.categories.length) || f.products.includes(l.productId) || f.categories.includes(l.product?.category)
  const eligible = lines.filter(eligibleLine).reduce((s, l) => s + l.amount, 0)
  const meetsMin = subtotal >= (Number(f.minOrder) || 0)

  if (f.type === 'combo') {
    const regular = comboRegular(f.comboItems)
    lineList = [{ productId: 'combo', product: { name: 'Combo: ' + (f.name || 'chưa đặt tên'), image: '🍱' }, amount: regular }]
    discount = Math.max(0, regular - (Number(f.comboPrice) || 0))
    note = 'Đơn mẫu = 1 combo'
    return { lines: lineList, subtotal: regular, discount, ship, total: regular - discount + ship, note }
  }
  if (f.type === 'wholesale') {
    discount = lines.reduce((s, l) => {
      const w = f.wholesalePrices.find((x) => x.productId === l.productId)
      if (!w || !l.weight || l.product.unit !== 'kg') return s
      return s + Math.round((l.weight / 1000) * (l.product.price - w.price))
    }, 0)
    note = discount ? 'Áp giá sỉ cho dòng có trong bảng giá' : 'Đơn mẫu không có sản phẩm trong bảng giá sỉ'
  } else if (!meetsMin) {
    note = `Đơn mẫu chưa đạt tối thiểu ${money(f.minOrder)} — không áp dụng`
  } else if (f.type === 'shipping') {
    const sd = f.valueType === 'shipping_free' ? ship : f.valueType === 'shipping_percent' ? Math.round((ship * f.value) / 100) : Math.min(ship, f.value || 0)
    discount = f.maxDiscount ? Math.min(sd, f.maxDiscount) : sd
    ship = ship - discount
    return { lines, subtotal, discount: 0, shipDiscount: discount, ship, total: subtotal + ship, note }
  } else if (f.type === 'near_expiry') {
    const lotProducts = f.lotIds.map((id) => nearExpiryCandidates.find((l) => l.id === id)).filter((l) => l?.sellable).map((l) => l.productId)
    const base = lines.filter((l) => lotProducts.includes(l.productId)).reduce((s, l) => s + l.amount, 0)
    discount = Math.round((base * (f.value || 0)) / 100)
    note = base ? 'Chỉ giảm dòng lấy từ lô gần hạn đã chọn' : 'Đơn mẫu không có sản phẩm thuộc lô đã chọn'
  } else {
    discount = f.valueType === 'percent' ? Math.round((eligible * (f.value || 0)) / 100) : Math.min(eligible, f.value || 0)
    if (f.maxDiscount && f.valueType === 'percent') discount = Math.min(discount, f.maxDiscount)
    if (eligible < subtotal) note = 'Chỉ tính trên sản phẩm/danh mục thỏa điều kiện'
  }
  return { lines, subtotal, discount, ship, total: subtotal - discount + ship, note }
}

function Chip({ active, disabled, onClick, children }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={clsx(
        'inline-flex items-center gap-1.5 rounded-full border px-3 h-8 text-xs font-medium transition-colors disabled:opacity-40',
        active ? 'border-primary bg-primary-soft text-primary' : 'border-line bg-surface text-ink-muted hover:border-ink-subtle',
      )}
    >
      {children}
    </button>
  )
}

const toggleIn = (arr, v) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v])

export default function PromotionBuilder() {
  const navigate = useNavigate()
  const toast = useToast()
  const { can, user } = useSession()
  const canEdit = can('discount.override') || can('store.config')
  const [f, setF] = useState(initial)
  const [submitted, setSubmitted] = useState(false)
  const set = (patch) => setF((s) => ({ ...s, ...patch }))
  const errors = useMemo(() => validate(f), [f])
  const err = (k) => (submitted ? errors[k] : undefined)
  const sim = useMemo(() => simulate(f), [f])
  const errorCount = Object.keys(errors).length

  const setType = (type) => {
    const patch = { type }
    if (type === 'shipping') Object.assign(patch, { valueType: 'shipping_free', value: 100, maxDiscount: 20000, stack: 'all' })
    else if (['coupon', 'order_value'].includes(type)) Object.assign(patch, { valueType: f.valueType.startsWith('shipping') ? 'percent' : f.valueType })
    if (type === 'near_expiry') Object.assign(patch, { valueType: 'percent', value: 20, minOrder: 0, maxDiscount: null, stack: 'none', usageLimit: null, perCustomer: null })
    if (type === 'wholesale') Object.assign(patch, { groups: ['wholesale'], valueType: 'percent', stack: 'none', channels: ['phone', 'pos'] })
    if (type === 'order_value') Object.assign(patch, { minOrder: f.minOrder || 500000 })
    if (type !== 'coupon') patch.code = f.type === 'coupon' ? '' : f.code
    setF((s) => ({ ...s, ...patch }))
  }

  const save = (activate) => {
    setSubmitted(true)
    if (activate && errorCount) {
      toast(`Còn ${errorCount} lỗi cần sửa trước khi kích hoạt`, 'danger')
      return
    }
    if (!activate && !f.name.trim()) {
      toast('Cần ít nhất tên chương trình để lưu nháp', 'danger')
      return
    }
    const id = nextPromoId()
    const status = !activate ? 'draft' : f.start <= NOW ? 'running' : 'scheduled'
    promoStore.set((l) => [
      {
        ...f,
        id,
        code: f.type === 'coupon' ? f.code : null,
        value: Number(f.value) || 0,
        maxDiscount: f.maxDiscount ? Number(f.maxDiscount) : null,
        minOrder: Number(f.minOrder) || 0,
        usageLimit: f.usageLimit ? Number(f.usageLimit) : null,
        perCustomer: f.perCustomer ? Number(f.perCustomer) : null,
        comboItems: f.type === 'combo' ? f.comboItems : undefined,
        comboPrice: f.type === 'combo' ? Number(f.comboPrice) : undefined,
        wholesalePrices: f.type === 'wholesale' ? f.wholesalePrices : undefined,
        lotIds: f.type === 'near_expiry' ? f.lotIds : undefined,
        products: f.type === 'near_expiry' ? [...new Set(f.lotIds.map((x) => nearExpiryCandidates.find((l) => l.id === x)?.productId))] : f.products,
        tiers: f.type === 'near_expiry' ? f.tiers : undefined,
        used: 0,
        usedToday: 0,
        discountTotal: 0,
        status,
        createdBy: user.name,
      },
      ...l,
    ])
    toast(activate ? `Đã kích hoạt ${id} — ${status === 'running' ? 'đang chạy' : 'lên lịch'}` : `Đã lưu nháp ${id}`)
    navigate('/app/promotions')
  }

  const valueOpts = f.type === 'shipping' ? VALUE_TYPES.shipping : VALUE_TYPES.default
  const isPct = f.valueType === 'percent' || f.valueType === 'shipping_percent'
  const showValue = !['combo', 'wholesale'].includes(f.type)
  const lotCandidates = nearExpiryCandidates.filter((l) => daysLeft(l.expiry) <= 2 || !l.sellable)

  return (
    <>
      <PageHeader
        title="Tạo khuyến mãi"
        breadcrumbs={[{ label: 'Khách hàng' }, { label: 'Khuyến mãi', to: '/app/promotions' }, { label: 'Tạo mới' }]}
        actions={
          <>
            <Button variant="ghost" onClick={() => navigate('/app/promotions')}>Hủy</Button>
            <Button variant="secondary" icon={Save} onClick={() => save(false)} disabled={!canEdit}>Lưu nháp</Button>
            <Button icon={Zap} onClick={() => save(true)} disabled={!canEdit} title={canEdit ? undefined : 'Cần quyền giảm giá / cấu hình cửa hàng'}>
              Kích hoạt
            </Button>
          </>
        }
      />

      {!canEdit && (
        <Alert tone="warning" title="Chỉ xem" className="mb-4">
          Vai trò hiện tại không có quyền tạo khuyến mãi. Liên hệ Chủ tiệm.
        </Alert>
      )}

      <div className="grid lg:grid-cols-3 gap-6 items-start">
        <div className="lg:col-span-2 space-y-6">
          {/* Loại */}
          <Card>
            <CardHeader title="1. Loại khuyến mãi" />
            <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
              {Object.entries(PROMO_TYPES).map(([id, t]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setType(id)}
                  className={clsx(
                    'text-left rounded-lg border p-3 transition-colors',
                    f.type === id ? 'border-primary bg-primary-soft/50 ring-2 ring-primary/15' : 'border-line hover:border-ink-subtle',
                  )}
                >
                  <div className="flex items-center gap-2">
                    <span className="text-xl">{t.icon}</span>
                    <span className={clsx('font-medium text-sm', f.type === id ? 'text-primary' : 'text-ink')}>{t.label}</span>
                  </div>
                  <p className="text-xs text-ink-muted mt-1">{t.desc}</p>
                </button>
              ))}
            </div>
          </Card>

          {/* Thông tin & giá trị */}
          <Card>
            <CardHeader title="2. Thông tin & giá trị ưu đãi" />
            <div className="grid sm:grid-cols-2 gap-4">
              <Field label="Tên chương trình" required error={err('name')} className="sm:col-span-2">
                <Input value={f.name} onChange={(e) => set({ name: e.target.value })} placeholder="VD: Giảm 10% cho khách mới" />
              </Field>
              {f.type === 'coupon' && (
                <Field label="Mã giảm giá" required error={err('code')} hint="Khách đọc mã tại quầy hoặc nhắn khi đặt qua điện thoại / Zalo / Facebook">
                  <div className="flex gap-2">
                    <Input className="flex-1 num uppercase" value={f.code} onChange={(e) => set({ code: e.target.value.toUpperCase().replace(/\s/g, '') })} placeholder="VD: CHAO10" />
                    <Button variant="secondary" icon={Shuffle} onClick={() => set({ code: genCode() })}>Tạo mã</Button>
                  </div>
                </Field>
              )}
              {showValue && (
                <>
                  <Field label="Hình thức giảm">
                    <Select value={f.valueType} onChange={(e) => set({ valueType: e.target.value })} options={f.type === 'near_expiry' ? VALUE_TYPES.default.slice(0, 1) : valueOpts} />
                  </Field>
                  {f.valueType !== 'shipping_free' && (
                    <Field label="Giá trị" required error={err('value')}>
                      <Input type="number" min={0} className="num" value={f.value ?? ''} onChange={(e) => set({ value: e.target.value === '' ? '' : Number(e.target.value) })} suffix={isPct ? '%' : '₫'} />
                    </Field>
                  )}
                  {(isPct || f.valueType === 'shipping_free') && f.type !== 'near_expiry' && (
                    <Field label="Giảm tối đa" hint="Để trống nếu không giới hạn">
                      <Input type="number" min={0} className="num" value={f.maxDiscount ?? ''} onChange={(e) => set({ maxDiscount: e.target.value === '' ? null : Number(e.target.value) })} suffix="₫" />
                    </Field>
                  )}
                </>
              )}
            </div>

            {f.type === 'combo' && (
              <div className="mt-5">
                <p className="text-xs font-medium text-ink-muted mb-2">Thành phần combo</p>
                <div className="space-y-2">
                  {f.comboItems.map((it, i) => {
                    const p = productOf(it.productId)
                    const byWeight = p?.unit === 'kg'
                    return (
                      <div key={i} className="flex items-center gap-2">
                        <Select
                          className="flex-1"
                          value={it.productId}
                          onChange={(e) => set({ comboItems: f.comboItems.map((x, j) => (j === i ? { ...x, productId: e.target.value, weight: productOf(e.target.value)?.unit === 'kg' ? 500 : null } : x)) })}
                          placeholder="Chọn sản phẩm"
                          options={products.filter((x) => x.status === 'selling').map((x) => ({ value: x.id, label: `${x.image} ${x.name}` }))}
                        />
                        <Input
                          type="number"
                          min={1}
                          className="w-32 num"
                          value={byWeight ? (it.weight ?? '') : it.qty}
                          onChange={(e) => set({ comboItems: f.comboItems.map((x, j) => (j === i ? (byWeight ? { ...x, weight: Number(e.target.value) } : { ...x, qty: Number(e.target.value) }) : x)) })}
                          suffix={byWeight ? 'g' : 'SL'}
                        />
                        <span className="w-28 text-right text-xs text-ink-muted num">{p ? money(byWeight ? Math.round(((it.weight ?? 0) / 1000) * p.price) : it.qty * p.price) : '—'}</span>
                        <IconButton size="sm" icon={Trash2} label="Xóa dòng" onClick={() => set({ comboItems: f.comboItems.filter((_, j) => j !== i) })} />
                      </div>
                    )
                  })}
                </div>
                <Button variant="ghost" size="sm" icon={Plus} className="mt-2" onClick={() => set({ comboItems: [...f.comboItems, { productId: '', qty: 1, weight: null }] })}>
                  Thêm sản phẩm
                </Button>
                <div className="grid sm:grid-cols-2 gap-4 mt-3">
                  <Field label="Giá combo" required error={err('combo')}>
                    <Input type="number" className="num" value={f.comboPrice} onChange={(e) => set({ comboPrice: Number(e.target.value) })} suffix="₫" />
                  </Field>
                  <div className="rounded-lg bg-surface-muted border border-line p-3 text-sm self-end">
                    <div className="flex justify-between"><span className="text-ink-muted">Tổng giá lẻ</span><Money value={comboRegular(f.comboItems)} /></div>
                    <div className="flex justify-between mt-1"><span className="text-ink-muted">Khách tiết kiệm</span><Money value={Math.max(0, comboRegular(f.comboItems) - f.comboPrice)} strong className="text-fresh" /></div>
                  </div>
                </div>
                <p className="text-xs text-ink-subtle mt-2">Thành phần theo cân: cân thực tế lệch ±5% vẫn giữ giá combo.</p>
              </div>
            )}

            {f.type === 'wholesale' && (
              <div className="mt-5">
                <p className="text-xs font-medium text-ink-muted mb-2">Bảng giá sỉ theo sản phẩm</p>
                <div className="border border-line rounded-lg overflow-hidden">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-surface-muted text-xs text-ink-muted text-left">
                        <th className="px-3 py-2">Sản phẩm</th>
                        <th className="px-3 py-2 text-right">Giá lẻ</th>
                        <th className="px-3 py-2 text-right">Giá sỉ</th>
                        <th className="px-3 py-2 text-right">Chênh</th>
                        <th className="w-10" />
                      </tr>
                    </thead>
                    <tbody>
                      {f.wholesalePrices.map((w, i) => {
                        const p = productOf(w.productId)
                        const d = p && w.price ? ((w.price - p.price) / p.price) * 100 : null
                        return (
                          <tr key={i} className="border-t border-line">
                            <td className="px-3 py-2">
                              <Select size="sm" value={w.productId} placeholder="Chọn sản phẩm" onChange={(e) => set({ wholesalePrices: f.wholesalePrices.map((x, j) => (j === i ? { ...x, productId: e.target.value } : x)) })} options={products.filter((x) => x.unit === 'kg').map((x) => ({ value: x.id, label: x.name }))} />
                            </td>
                            <td className="px-3 py-2 text-right">{p ? <Money value={p.price} muted /> : '—'}</td>
                            <td className="px-3 py-2">
                              <Input size="sm" type="number" className="num w-32 ml-auto" value={w.price || ''} onChange={(e) => set({ wholesalePrices: f.wholesalePrices.map((x, j) => (j === i ? { ...x, price: Number(e.target.value) } : x)) })} suffix="₫" />
                            </td>
                            <td className={clsx('px-3 py-2 text-right num text-xs', d != null && d >= 0 ? 'text-danger' : 'text-fresh')}>{d == null ? '—' : `${d > 0 ? '+' : ''}${number(d, 1)}%`}</td>
                            <td className="pr-2">
                              <IconButton size="sm" icon={Trash2} label="Xóa dòng" onClick={() => set({ wholesalePrices: f.wholesalePrices.filter((_, j) => j !== i) })} />
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
                {err('wholesale') && <p className="text-xs text-danger mt-1">{err('wholesale')}</p>}
                <Button variant="ghost" size="sm" icon={Plus} className="mt-2" onClick={() => set({ wholesalePrices: [...f.wholesalePrices, { productId: '', price: 0 }] })}>
                  Thêm dòng giá
                </Button>
              </div>
            )}
          </Card>

          {/* Gần hết hạn */}
          {f.type === 'near_expiry' && (
            <Card>
              <CardHeader title="Quy tắc hàng gần hết hạn" subtitle="Chọn lô gần HSD; giảm theo số giờ còn lại" />
              <Alert tone="warning" title="Chỉ áp dụng khi còn được phép bán" className="mb-4">
                <span className="inline-flex items-center gap-1"><Lock className="size-3.5" /> Tự tắt khi lô hết hạn / bị khóa / thu hồi. Quy tắc này không thể tắt.</span>
              </Alert>
              <div className="space-y-2">
                {lotCandidates.map((l) => {
                  const checked = f.lotIds.includes(l.id)
                  return (
                    <label
                      key={l.id}
                      className={clsx(
                        'flex items-center gap-3 rounded-lg border px-3 py-2.5',
                        !l.sellable ? 'opacity-55 bg-canvas cursor-not-allowed border-line' : checked ? 'border-primary bg-primary-soft/40 cursor-pointer' : 'border-line cursor-pointer hover:border-ink-subtle',
                      )}
                      title={!l.sellable ? 'Lô không còn được phép bán' : undefined}
                    >
                      <input type="checkbox" className="size-4 accent-primary" disabled={!l.sellable} checked={checked} onChange={() => set({ lotIds: toggleIn(f.lotIds, l.id) })} />
                      <span className="text-lg">{l.product?.image}</span>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{l.product?.name}</p>
                        <p className="text-xs text-ink-muted">
                          Tồn <span className="num">{l.unitCount ? `${l.qty - l.reserved} gói` : `${number((l.qty - l.reserved) / 1000, 1)} kg`}</span> · {l.location}
                          {l.lockReason && ` · ${l.lockReason}`}
                        </p>
                      </div>
                      <LotChip lot={l} />
                      {l.sellable ? <ExpiryTag expiry={l.expiry} /> : <LotStatusBadge status={l.status} />}
                    </label>
                  )
                })}
              </div>
              {err('lots') && <p className="text-xs text-danger mt-2">{err('lots')}</p>}
              <Divider className="my-4" />
              <p className="text-xs font-medium text-ink-muted mb-2">Bậc giảm theo thời gian còn lại</p>
              <div className="space-y-2">
                {f.tiers.map((t, i) => (
                  <div key={i} className="flex items-center gap-2 text-sm">
                    <span className="text-ink-muted w-24">Còn ≤</span>
                    <Input type="number" className="w-28 num" value={t.hoursLeft} onChange={(e) => set({ tiers: f.tiers.map((x, j) => (j === i ? { ...x, hoursLeft: Number(e.target.value) } : x)) })} suffix="giờ" />
                    <span className="text-ink-muted">giảm</span>
                    <Input type="number" className="w-24 num" value={t.pct} onChange={(e) => set({ tiers: f.tiers.map((x, j) => (j === i ? { ...x, pct: Number(e.target.value) } : x)), ...(i === 0 ? { value: Number(e.target.value) } : {}) })} suffix="%" />
                    <IconButton size="sm" icon={Trash2} label="Xóa bậc" disabled={f.tiers.length <= 1} onClick={() => set({ tiers: f.tiers.filter((_, j) => j !== i) })} />
                  </div>
                ))}
              </div>
              <Button variant="ghost" size="sm" icon={Plus} className="mt-2" onClick={() => set({ tiers: [...f.tiers, { hoursLeft: 6, pct: 40 }] })}>Thêm bậc</Button>
            </Card>
          )}

          {/* Điều kiện */}
          <Card>
            <CardHeader title="3. Điều kiện áp dụng" />
            <div className="space-y-5">
              {f.type !== 'combo' && f.type !== 'near_expiry' && (
                <Field label="Giá trị đơn tối thiểu" hint={f.type === 'order_value' ? 'Bắt buộc với ưu đãi theo giá trị đơn' : 'Để 0 nếu không yêu cầu'} className="max-w-xs">
                  <Input type="number" min={0} className="num" value={f.minOrder ?? 0} onChange={(e) => set({ minOrder: Number(e.target.value) })} suffix="₫" />
                </Field>
              )}
              {!['combo', 'near_expiry', 'shipping'].includes(f.type) && (
                <>
                  <div>
                    <p className="text-xs font-medium text-ink-muted mb-2">Danh mục <span className="font-normal text-ink-subtle">(bỏ trống = tất cả)</span></p>
                    <div className="flex flex-wrap gap-2">
                      {categories.map((c) => (
                        <Chip key={c.id} active={f.categories.includes(c.id)} onClick={() => set({ categories: toggleIn(f.categories, c.id) })}>
                          {c.icon} {c.name}
                        </Chip>
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-ink-muted mb-2">Sản phẩm cụ thể</p>
                    <div className="flex flex-wrap gap-2">
                      {products.filter((p) => p.status === 'selling').map((p) => (
                        <Chip key={p.id} active={f.products.includes(p.id)} onClick={() => set({ products: toggleIn(f.products, p.id) })}>
                          {p.image} {p.name}
                        </Chip>
                      ))}
                    </div>
                  </div>
                </>
              )}
              <div>
                <p className="text-xs font-medium text-ink-muted mb-2">Kênh bán <span className="text-danger">*</span></p>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(PROMO_CHANNELS).map(([id, label]) => (
                    <Chip key={id} active={f.channels.includes(id)} onClick={() => set({ channels: toggleIn(f.channels, id) })}>{label}</Chip>
                  ))}
                </div>
                {err('channels') && <p className="text-xs text-danger mt-1">{err('channels')}</p>}
              </div>
              <div>
                <p className="text-xs font-medium text-ink-muted mb-2">Nhóm khách <span className="font-normal text-ink-subtle">(bỏ trống = tất cả khách)</span></p>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(CUSTOMER_GROUPS).map(([id, label]) => (
                    <Chip key={id} active={f.groups.includes(id)} onClick={() => set({ groups: toggleIn(f.groups, id) })}>{label}</Chip>
                  ))}
                </div>
                {err('groups') && <p className="text-xs text-danger mt-1">{err('groups')}</p>}
              </div>
            </div>
          </Card>

          {/* Thời gian & giới hạn */}
          <Card>
            <CardHeader title="4. Thời gian & giới hạn sử dụng" />
            <div className="grid sm:grid-cols-2 gap-4">
              <Field label="Bắt đầu" required error={err('period')}>
                <Input type="datetime-local" className="num" value={f.start} onChange={(e) => set({ start: e.target.value })} />
              </Field>
              <Field label="Kết thúc" required>
                <Input type="datetime-local" className="num" value={f.end} onChange={(e) => set({ end: e.target.value })} />
              </Field>
              <Field label="Giới hạn tổng lượt dùng" hint="Để trống = không giới hạn">
                <Input type="number" min={0} className="num" value={f.usageLimit ?? ''} onChange={(e) => set({ usageLimit: e.target.value === '' ? null : Number(e.target.value) })} suffix="lượt" />
              </Field>
              <Field label="Giới hạn mỗi khách" error={err('perCustomer')} hint="Theo SĐT khách">
                <Input type="number" min={0} className="num" value={f.perCustomer ?? ''} onChange={(e) => set({ perCustomer: e.target.value === '' ? null : Number(e.target.value) })} suffix="lượt" />
              </Field>
            </div>
          </Card>

          {/* Kết hợp */}
          <Card>
            <CardHeader title="5. Quy tắc kết hợp ưu đãi" subtitle="Khi đơn thỏa nhiều chương trình, hệ thống áp theo độ ưu tiên (1 = cao nhất)" />
            <div className="grid sm:grid-cols-3 gap-3">
              {Object.entries(STACK_RULES).map(([id, label]) => (
                <label key={id} className={clsx('flex items-start gap-2.5 rounded-lg border p-3 cursor-pointer', f.stack === id ? 'border-primary bg-primary-soft/40' : 'border-line hover:border-ink-subtle')}>
                  <input type="radio" name="stack" className="mt-0.5 accent-primary" checked={f.stack === id} onChange={() => set({ stack: id })} />
                  <span>
                    <span className="block text-sm font-medium">{label}</span>
                    <span className="block text-xs text-ink-muted mt-0.5">
                      {id === 'none' && 'Chỉ áp một ưu đãi tốt nhất cho đơn'}
                      {id === 'shipping' && 'Cho phép cộng thêm ưu đãi phí giao hàng'}
                      {id === 'all' && 'Cộng dồn với mọi chương trình khác'}
                    </span>
                  </span>
                </label>
              ))}
            </div>
            <div className="flex items-end gap-4 mt-4">
              <Field label="Độ ưu tiên" className="w-40">
                <Select value={String(f.priority)} onChange={(e) => set({ priority: Number(e.target.value) })} options={[1, 2, 3, 4, 5].map((n) => ({ value: String(n), label: `Mức ${n}` }))} />
              </Field>
              {f.type === 'near_expiry' && <p className="text-xs text-ink-muted pb-2.5">Khuyến nghị: hàng gần hạn không kết hợp mã giảm giá khác.</p>}
            </div>
          </Card>
        </div>

        {/* Cột phải: xem trước */}
        <div className="space-y-4 lg:sticky lg:top-4">
          <Card>
            <CardHeader title="Khách sẽ thấy" subtitle="Xem trước phiếu gửi khách qua Zalo / in kèm hóa đơn" />
            <div className="bg-canvas -mx-5 -mb-5 p-5 rounded-b-lg">
              <PromoTicket promo={{ ...f, code: f.type === 'coupon' ? f.code : null, minOrder: f.type === 'near_expiry' || f.type === 'combo' ? 0 : f.minOrder }} />
            </div>
          </Card>

          <Card>
            <CardHeader title="Tính thử trên đơn mẫu" />
            <ul className="space-y-1.5 text-sm">
              {sim.lines.map((l, i) => (
                <li key={i} className="flex justify-between gap-2">
                  <span className="truncate text-ink-muted">
                    {l.product?.image} {l.product?.name}
                    {l.weight ? <span className="num text-xs"> · {l.weight} g</span> : l.qty ? <span className="num text-xs"> · x{l.qty}</span> : null}
                  </span>
                  <Money value={l.amount} />
                </li>
              ))}
            </ul>
            <Divider className="my-3" />
            <dl className="space-y-1.5 text-sm">
              <div className="flex justify-between"><dt className="text-ink-muted">Tạm tính</dt><dd><Money value={sim.subtotal} /></dd></div>
              <div className="flex justify-between"><dt className="text-ink-muted">Giảm giá</dt><dd className={clsx(sim.discount > 0 && 'text-fresh')}><span className="num">{sim.discount > 0 ? `−${money(sim.discount)}` : money(0)}</span></dd></div>
              <div className="flex justify-between">
                <dt className="text-ink-muted">Phí giao hàng</dt>
                <dd>
                  {sim.shipDiscount ? <span className="num text-xs text-ink-subtle line-through mr-1.5">{money(SAMPLE_SHIP_FEE)}</span> : null}
                  <Money value={sim.ship} />
                </dd>
              </div>
              <div className="flex justify-between pt-2 border-t border-line text-base font-bold"><dt>Tổng</dt><dd><Money value={sim.total} /></dd></div>
            </dl>
            {sim.note && <p className="text-xs text-ink-muted mt-2 italic">{sim.note}</p>}
            <p className="text-[11px] text-ink-subtle mt-2">Hàng theo cân: tổng cuối tính lại sau khi cân thực tế.</p>
          </Card>

          <Card>
            <CardHeader title="Kiểm tra cấu hình" actions={errorCount ? <Badge tone="danger">{errorCount} lỗi</Badge> : <Badge tone="fresh">Hợp lệ</Badge>} />
            {errorCount ? (
              <ul className="space-y-1.5">
                {Object.values(errors).map((m) => (
                  <li key={m} className="flex items-start gap-2 text-xs text-danger">
                    <CircleAlert className="size-3.5 shrink-0 mt-px" /> {m}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="flex items-center gap-2 text-xs text-fresh"><CircleCheck className="size-4" /> Sẵn sàng kích hoạt</p>
            )}
            <Button block className="mt-4" icon={Zap} onClick={() => save(true)} disabled={!canEdit}>Kích hoạt</Button>
          </Card>
        </div>
      </div>
    </>
  )
}
