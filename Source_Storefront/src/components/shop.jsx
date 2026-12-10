// Khối dùng chung giữa các trang bán hàng: thẻ sản phẩm, thẻ giá tốt, nhãn bảo quản, trạng thái đơn.
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Snowflake, Thermometer, Package, ShoppingBag, Clock3, Flame } from 'lucide-react'
import { Badge, Button, Price, ProductImage, useToast, clsx } from '@/components/ui'
import { addToCart, useCart, cartStore } from '@/lib/cart'
import { useAvailability, getAvailability } from '@/lib/availability'
import { expiryLabel, stockText } from '@/lib/format'
import { PRODUCT_INFO, UNIT_NAMES, dealPrice, fromPrice, storageTypeOf, productOf, comboRetail, refreshCatalog } from '@/lib/catalog'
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

const STATE = { low: { label: 'Sắp hết', tone: 'warning' }, out: { label: 'Tạm hết', tone: 'neutral' } }

/** Thẻ sản phẩm (giá thường). Hàng đóng sẵn / combo thêm nhanh; hàng cắt mở trang chi tiết để chọn quy cách. */
export function ProductCard({ product: p }) {
  const [adding, setAdding] = useState(false)
  const av = useAvailability()
  const cart = useCart()
  const toast = useToast()
  const id = String(p.id)
  const state = p.stockState ?? av.stockState(p)
  const canAdd = p.type !== 'cut' && (av.maxQty({ productId: id, qty: 1 }, cart) > 0 || (p.sellableQty != null && state !== 'out' && cart.filter((l) => l.productId === id && !l.deal).reduce((s, l) => s + l.qty, 0) < p.sellableQty))
  const deals = p.deals ?? av.dealsOf(id)
  const tag = p.tag ?? PRODUCT_INFO[id]?.tags?.[0]
  const basePrice = p.fromPrice ?? fromPrice(p)
  const retail = p.comboRetail ?? (p.type === 'combo' ? comboRetail(p) : undefined)
  const saving = p.type === 'combo' && retail ? retail - p.price : 0
  const quickAdd = async () => {
    setAdding(true)
    try {
      await refreshCatalog()
      if (getAvailability().maxQty({ productId: id }, cartStore.get().lines) <= 0) return toast({ title: 'Sản phẩm không còn đủ hàng', tone: 'danger' })
      if (productOf(id)?.price !== p.price) return toast({ title: 'Giá vừa thay đổi', description: 'Vui lòng kiểm tra giá mới trước khi thêm.', tone: 'warning' })
      addToCart({ productId: id, qty: 1 })
      toast({ title: 'Đã thêm vào giỏ', description: p.name })
    } catch (error) { toast({ title: 'Không thêm được sản phẩm', description: error.message, tone: 'danger' }) }
    finally { setAdding(false) }
  }
  return (
    <div className="group flex flex-col overflow-hidden rounded-xl border border-line bg-white shadow-card transition-shadow hover:shadow-pop">
      <Link to={`/san-pham/${id}`} className="relative block">
        <ProductImage product={p} className={clsx('aspect-[4/3]', state === 'out' && 'opacity-60 grayscale')} />
        <div className="absolute left-2 top-2 flex flex-wrap gap-1">
          {tag && <Badge tone="primary" className="bg-white/90">{tag}</Badge>}
          {state !== 'ok' && <Badge tone={STATE[state].tone} className="bg-white/90">{STATE[state].label}</Badge>}
        </div>
        {deals.length > 0 && (
          <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-full bg-warning px-2 py-0.5 text-xs font-semibold text-white">
            <Flame className="size-3" /> Có giá tốt −{Math.max(...deals.map((d) => d.pct))}%
          </span>
        )}
      </Link>
      <div className="flex flex-1 flex-col gap-1.5 p-3">
        <Link to={`/san-pham/${id}`} className="line-clamp-2 font-semibold leading-snug text-ink hover:text-primary">{p.name}</Link>
        <p className="text-xs text-ink-subtle">
          {p.type === 'cut' && p.options.map((o) => o.label).join(' / ')}
          {p.type === 'pack' && `${UNIT_NAMES[p.unit]}${p.packWeight ? ` ${p.packWeight} g` : ''} · ${p.origin}`}
          {p.type === 'combo' && `${p.serves} người${saving > 0 ? ` · tiết kiệm ${Math.round(saving / 1000)}k` : ''}`}
        </p>
        <div className="mt-auto flex items-end justify-between gap-2 pt-1">
          <Price amount={basePrice} base={p.type === 'combo' ? retail : undefined} prefix={p.type === 'cut' ? 'từ' : undefined} />
          {p.type === 'cut' ? (
            state === 'out' ? <Button size="sm" variant="soft" disabled>Tạm hết</Button> : <Button size="sm" variant="soft" to={`/san-pham/${id}`}>Chọn</Button>
          ) : (
            <Button size="sm" variant="soft" onClick={quickAdd} disabled={!canAdd || adding} loading={adding} aria-label={`Thêm ${p.name} vào giỏ`}>
              <ShoppingBag className="size-4" /> Thêm
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}

/** Thẻ hàng giá tốt (cận hạn) — một suất = sản phẩm × mức giảm */
export function DealCard({ deal: d }) {
  const [adding, setAdding] = useState(false)
  const id = String(d.product?.id ?? d.productId)
  const p = d.product ?? productOf(id)
  const toast = useToast()
  const av = useAvailability()
  const cart = useCart()
  if (!p) return null
  const canAdd = av.maxQty({ productId: id, qty: 1, deal: { pct: d.pct, expiry: d.expiry } }, cart) > 0
  const base = d.price?.base ?? d.basePrice ?? fromPrice(p)
  const discounted = d.price?.sale ?? d.dealPrice ?? dealPrice(base, d.pct)
  const add = async () => {
    setAdding(true)
    try {
      await refreshCatalog()
      const line = { productId: id, qty: 1, deal: { pct: d.pct, expiry: d.expiry } }
      const current = getAvailability().dealOf(id, d.pct)
      if (getAvailability().maxQty(line, cartStore.get().lines) <= 0) return toast({ title: 'Ưu đãi đã thay đổi hoặc không còn đủ hàng', description: 'Vui lòng chọn lại sản phẩm.', tone: 'danger' })
      if (current.price.sale !== discounted) return toast({ title: 'Giá vừa thay đổi', description: 'Vui lòng kiểm tra giá mới trước khi thêm.', tone: 'warning' })
      addToCart(line)
      toast({ title: 'Đã thêm hàng giá tốt vào giỏ', description: `${p.name} −${d.pct}%` })
    } catch (error) { toast({ title: 'Không thêm được sản phẩm', description: error.message, tone: 'danger' }) }
    finally { setAdding(false) }
  }
  return (
    <div className="flex flex-col overflow-hidden rounded-xl border border-warning/30 bg-white shadow-card">
      <Link to={`/san-pham/${id}?gia-tot=${d.pct}`} className="relative block">
        <ProductImage product={p} className="aspect-[4/3]" />
        <span className="absolute right-2 top-2 rounded-lg bg-warning px-2 py-1 text-sm font-extrabold text-white shadow-card">−{d.pct}%</span>
      </Link>
      <div className="flex flex-1 flex-col gap-1.5 p-3">
        <Link to={`/san-pham/${id}?gia-tot=${d.pct}`} className="line-clamp-2 font-semibold leading-snug text-ink hover:text-primary">{p.name}</Link>
        <p className={clsx('inline-flex items-center gap-1 text-xs font-medium', d.daysLeft <= 0 ? 'text-danger' : 'text-warning')}>
          <Clock3 className="size-3.5" /> {expiryLabel(d.expiry, d.daysLeft)}
        </p>
        <p className="text-xs text-ink-subtle">Còn {stockText(p, d.qty, UNIT_NAMES[p.unit])}</p>
        {p.type === 'cut' && d.price?.label && <p className="text-xs text-ink-subtle">Giá từ quy cách {d.price.label}</p>}
        <div className="mt-auto flex items-end justify-between gap-2 pt-1">
          <Price amount={discounted} base={base} prefix={p.type === 'cut' ? 'từ' : undefined} />
          {p.type === 'cut' ? (
            <Button size="sm" variant="soft" to={`/san-pham/${id}?gia-tot=${d.pct}`}>Chọn</Button>
          ) : (
            <Button size="sm" variant="soft" onClick={add} disabled={!canAdd || adding} loading={adding}><ShoppingBag className="size-4" /> Thêm</Button>
          )}
        </div>
      </div>
    </div>
  )
}
