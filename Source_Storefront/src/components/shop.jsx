// Khối dùng chung giữa các trang bán hàng: thẻ sản phẩm, thẻ giá tốt, nhãn bảo quản, trạng thái đơn.
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Snowflake, Thermometer, Package, ShoppingBag, Clock3, Flame } from 'lucide-react'
import { Badge, Button, Price, ProductImage, useToast, clsx } from '@/components/ui'
import { addToCart, useCart } from '@/lib/cart'
import { useAvailability } from '@/lib/availability'
import { useCustomer } from '@/lib/session'
import { expiryLabel, stockText } from '@/lib/format'
import { UNIT_NAMES, fromDealPrice, fromPrice, storageTypeOf, productOf, comboRetail, productInfoOf } from '@/lib/catalog'
import { ORDER_STATUS, PAYMENT_STATUS } from '@/mocks/customers'

const STORAGE_ICONS = { thermometer: Thermometer, snowflake: Snowflake, package: Package }

export function StorageTag({ storage, className }) {
  const t = storageTypeOf(storage)
  if (!t) return null
  const Icon = STORAGE_ICONS[t.icon] ?? Package
  return (
    <Badge tone={t.tone === 'neutral' ? 'neutral' : t.tone} className={className}>
      <Icon className="size-3" /> {t.name}
    </Badge>
  )
}

export const StatusBadge = ({ status }) => <Badge tone={ORDER_STATUS[status]?.tone}>{ORDER_STATUS[status]?.label ?? status}</Badge>
export const PaymentBadge = ({ payment }) => <Badge tone={PAYMENT_STATUS[payment]?.tone}>{PAYMENT_STATUS[payment]?.label ?? payment}</Badge>

const STATE = {
  low: { label: 'Sắp hết', tone: 'warning' },
  out: { label: 'Tạm hết', tone: 'neutral' },
}

const showStockLimitToast = (toast, product, maxWithoutCart, dealPct) => {
  const unavailable = maxWithoutCart <= 0
  toast({
    title: unavailable
      ? dealPct
        ? 'Suất giá tốt hiện đã hết'
        : 'Sản phẩm hiện không còn đủ số lượng'
      : 'Giỏ hàng đã có toàn bộ số lượng còn bán',
    description: `${product.name}${dealPct ? ` −${dealPct}%` : ''}`,
    tone: 'danger',
  })
}

/** Thẻ sản phẩm (giá thường). Hàng sơ chế sẵn / combo thêm nhanh; hàng cắt mở trang chi tiết để chọn quy cách. */
export function ProductCard({ product: p }) {
  const av = useAvailability()
  const cart = useCart()
  const me = useCustomer()
  const toast = useToast()
  const navigate = useNavigate()
  const location = useLocation()
  const paused = p.status === 'paused'
  const state = paused ? 'out' : av.stockState(p)
  const line = { productId: p.id, qty: 1 }
  const maxWithoutCart = av.maxQty(line, [])
  const canAdd = !paused && p.type !== 'cut' && av.maxQty(line, cart) > 0
  const deals = paused ? [] : (p.deals ?? av.dealsOf(p.id))
  const ProductLink = paused ? 'div' : Link
  const linkProps = paused ? {} : { to: `/san-pham/${p.id}` }
  const tag = p.tags?.[0] ?? productInfoOf(p).tags?.[0]
  const saving = p.type === 'combo' ? comboRetail(p) - p.price : 0
  const quickAdd = () => {
    if (!me) {
      toast({ title: 'Vui lòng đăng nhập để thêm vào giỏ hàng', description: p.name })
      navigate(`/dang-nhap?next=${encodeURIComponent(location.pathname + location.search)}`)
      return
    }
    if (!canAdd) return showStockLimitToast(toast, p, maxWithoutCart)
    addToCart(line)
    toast({ title: 'Đã thêm vào giỏ', description: p.name })
  }
  return (
    <div className="group flex flex-col overflow-hidden rounded-xl border border-line bg-white shadow-card transition-shadow hover:shadow-pop">
      <ProductLink {...linkProps} className="relative block">
        <ProductImage product={p} className={clsx('aspect-[4/3]', state === 'out' && 'opacity-60 grayscale')} />
        <div className="absolute left-2 top-2 flex flex-wrap gap-1">
          {tag && <Badge tone="primary" className="bg-white/90">{tag}</Badge>}
          {state !== 'ok' && state !== 'dealOnly' && <Badge tone={STATE[state].tone} className="bg-white/90">{paused ? 'Tạm ngừng bán' : STATE[state].label}</Badge>}
        </div>
        {deals.length > 0 && (
          <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-full bg-warning px-2 py-0.5 text-xs font-semibold text-white">
            <Flame className="size-3" /> Có giá tốt −{Math.max(...deals.map((d) => d.pct))}%
          </span>
        )}
      </ProductLink>
      <div className="flex flex-1 flex-col gap-1.5 p-3">
        <ProductLink {...linkProps} className="line-clamp-2 font-semibold leading-snug text-ink hover:text-primary">{p.name}</ProductLink>
        <p className="text-xs text-ink-subtle">
          {p.type === 'cut' && p.options.map((o) => o.label).join(' / ')}
          {p.type === 'pack' && `${UNIT_NAMES[p.unit]}${p.packWeight ? ` ${p.packWeight} g` : ''} · ${p.origin}`}
          {p.type === 'combo' && `${p.serves} người${saving > 0 ? ` · tiết kiệm ${Math.round(saving / 1000)}k` : ''}`}
        </p>
        <div className="mt-auto flex items-end justify-between gap-2 pt-1">
          <Price amount={fromPrice(p)} base={p.type === 'combo' ? comboRetail(p) : undefined} prefix={p.type === 'cut' ? 'từ' : undefined} />
          {!paused && (p.type === 'cut' ? (
            state === 'out' ? <Button size="sm" variant="soft" disabled>Tạm hết</Button> : <Button size="sm" variant="soft" to={`/san-pham/${p.id}`}>Chọn</Button>
          ) : (
            <Button size="sm" variant="soft" onClick={quickAdd} disabled={state === 'out'} aria-label={`Thêm ${p.name} vào giỏ`}>
              <ShoppingBag className="size-4" /> Thêm
            </Button>
          ))}
        </div>
      </div>
    </div>
  )
}

/** Thẻ hàng giá tốt (cận hạn) — một suất = sản phẩm × mức giảm */
export function DealCard({ deal: d }) {
  const p = productOf(d.productId)
  const toast = useToast()
  const av = useAvailability()
  const cart = useCart()
  const me = useCustomer()
  const navigate = useNavigate()
  const location = useLocation()
  if (!p) return null
  const line = { productId: p.id, qty: 1, deal: { pct: d.pct, expiry: d.expiry } }
  const maxWithoutCart = av.maxQty(line, [])
  const canAdd = av.maxQty(line, cart) > 0
  const base = fromPrice(p)
  const add = () => {
    if (!me) {
      toast({ title: 'Vui lòng đăng nhập để thêm vào giỏ hàng', description: `${p.name} −${d.pct}%` })
      navigate(`/dang-nhap?next=${encodeURIComponent(location.pathname + location.search)}`)
      return
    }
    if (!canAdd) return showStockLimitToast(toast, p, maxWithoutCart, d.pct)
    addToCart(line)
    toast({ title: 'Đã thêm hàng giá tốt vào giỏ', description: `${p.name} −${d.pct}%` })
  }
  return (
    <div className="flex flex-col overflow-hidden rounded-xl border border-warning/30 bg-white shadow-card">
      <Link to={`/san-pham/${p.id}?gia-tot=${d.pct}`} className="relative block">
        <ProductImage product={p} className="aspect-[4/3]" />
        <span className="absolute right-2 top-2 rounded-lg bg-warning px-2 py-1 text-sm font-extrabold text-white shadow-card">−{d.pct}%</span>
      </Link>
      <div className="flex flex-1 flex-col gap-1.5 p-3">
        <Link to={`/san-pham/${p.id}?gia-tot=${d.pct}`} className="line-clamp-2 font-semibold leading-snug text-ink hover:text-primary">{p.name}</Link>
        <p className={clsx('inline-flex items-center gap-1 text-xs font-medium', d.daysLeft <= 0 ? 'text-danger' : 'text-warning')}>
          <Clock3 className="size-3.5" /> {expiryLabel(d.expiry, d.daysLeft)}
        </p>
        <p className="text-xs text-ink-subtle">Còn {stockText(p, d.qty, UNIT_NAMES[p.unit])}</p>
        <div className="mt-auto flex items-end justify-between gap-2 pt-1">
          <Price amount={fromDealPrice(p, d.pct)} base={base} prefix={p.type === 'cut' ? 'từ' : undefined} />
          {p.type === 'cut' ? (
            <Button size="sm" variant="soft" to={`/san-pham/${p.id}?gia-tot=${d.pct}`}>Chọn</Button>
          ) : (
            <Button size="sm" variant="soft" onClick={add}><ShoppingBag className="size-4" /> Thêm</Button>
          )}
        </div>
      </div>
    </div>
  )
}
