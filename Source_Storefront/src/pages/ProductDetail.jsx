// Chi tiết sản phẩm: chọn giá thường / giá tốt, quy cách + sơ chế (hàng cắt), số lượng theo tồn còn lại (trừ phần đã có trong giỏ).
import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { PackageX, ChevronRight, Clock3, Truck, RotateCcw, Users, PiggyBank, ShoppingBag, Zap, Flame } from 'lucide-react'
import { Badge, Button, Card, ChoiceCard, EmptyState, Notice, Price, ProductImage, QtyStepper, SectionTitle, useToast, clsx } from '@/components/ui'
import { ProductCard, StorageTag } from '@/components/shop'
import { useAvailability, getAvailability } from '@/lib/availability'
import { addToCart, useCart, cartStore } from '@/lib/cart'
import { money, weight, number, dayMonth, expiryLabel, stockText } from '@/lib/format'
import {
  productOf, categoryOf, storageTypeOf, visibleProducts, PRODUCT_INFO, TYPE_LABEL, UNIT_NAMES,
  dealPrice, fromPrice, unitPrice, lineLabel, comboRetail, refreshCatalog,
} from '@/lib/catalog'
import { FREE_SHIP_FROM } from '@/mocks/shop'

export default function ProductDetail() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const p = productOf(id)
  if (!p || p.status === 'paused') {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10">
        <EmptyState
          icon={PackageX}
          title="Không tìm thấy sản phẩm"
          description="Sản phẩm không tồn tại hoặc đã ngừng bán."
          action={<Button to="/san-pham" variant="secondary">Xem các sản phẩm khác</Button>}
        />
      </div>
    )
  }
  const pct = Number(params.get('gia-tot')) || 0
  return <Detail key={`${p.id}|${pct}`} product={p} initialPct={pct} />
}

function OptionLabel({ title, children }) {
  return (
    <div>
      <p className="mb-2 text-sm font-semibold text-ink">{title}</p>
      {children}
    </div>
  )
}

function Detail({ product: p, initialPct }) {
  const av = useAvailability()
  const cart = useCart()
  const toast = useToast()
  const navigate = useNavigate()
  const info = PRODUCT_INFO[p.id] ?? {}
  const cat = categoryOf(p.category)
  const unitName = UNIT_NAMES[p.unit]

  const deals = [...av.dealsOf(p.id)].sort((a, b) => b.pct - a.pct)
  const regularOut = p.status === 'out' || av.stockState(p) === 'out'

  // 0 = giá thường, còn lại = mức giảm của suất giá tốt
  const [variant, setVariant] = useState(() => {
    if (initialPct > 0) return initialPct
    return regularOut && deals.length ? deals[0].pct : 0
  })
  const [optionId, setOptionId] = useState(null)
  const [prep, setPrep] = useState(p.prep[0] ?? null)
  const [qty, setQty] = useState(1)
  const [adding, setAdding] = useState(false)

  const deal = deals.find((d) => d.pct === variant) ?? null
  const selectionMissing = variant > 0 && !deal
  const dealArg = deal ? { pct: deal.pct, expiry: deal.expiry } : undefined

  // Quy cách hàng cắt: còn mua được bao nhiêu (theo giỏ) → tắt quy cách hết; tự chọn quy cách đầu tiên còn hàng
  const options = p.type === 'cut'
    ? p.options.map((o) => ({ ...o, max: av.maxQty({ productId: p.id, optionId: o.id, qty: 1, deal: dealArg }, cart) }))
    : []
  const opt = p.type === 'cut'
    ? (options.find((o) => o.id === optionId && o.max > 0) ?? options.find((o) => o.max > 0) ?? options.find((o) => o.id === optionId) ?? options[0])
    : null

  const line = { productId: p.id, qty: 1 }
  if (opt) line.optionId = opt.id
  if (p.prep.length && prep) line.prep = prep
  if (dealArg) line.deal = dealArg

  const max = selectionMissing ? 0 : av.maxQty(line, cart)
  const maxNoCart = selectionMissing ? 0 : av.maxQty(line, [])
  const q = Math.min(Math.max(1, qty), Math.max(1, max))
  const unit = unitPrice(line)
  const baseUnit = p.type === 'combo' ? comboRetail(p) : unitPrice({ ...line, deal: undefined })

  const put = async () => {
    if (max <= 0) return false
    setAdding(true)
    try {
      await refreshCatalog()
      if (getAvailability().maxQty(line, cartStore.get().lines) < q) {
        toast({ title: 'Lựa chọn không còn đủ hàng hoặc ưu đãi đã thay đổi', description: 'Vui lòng kiểm tra lại quy cách và loại giá.', tone: 'danger' })
        return false
      }
      if (unitPrice(line) !== unit) {
        toast({ title: 'Giá vừa thay đổi', description: 'Vui lòng kiểm tra giá mới trước khi mua.', tone: 'warning' })
        return false
      }
      addToCart({ ...line, qty: q })
      return true
    } catch (error) {
      toast({ title: 'Không thêm được sản phẩm', description: error.message, tone: 'danger' })
      return false
    } finally { setAdding(false) }
  }
  const onAdd = async () => {
    if (!await put()) return
    toast({ title: deal ? 'Đã thêm hàng giá tốt vào giỏ' : 'Đã thêm vào giỏ', description: `${lineLabel(line)} ×${q}` })
    setQty(1)
  }
  const onBuyNow = async () => {
    if (await put()) navigate('/gio-hang')
  }

  const regularStock = p.type === 'combo'
    ? `Còn ${number(Math.max(0, av.comboSets(p)))} set`
    : `Còn ${stockText(p, av.regular[p.id] ?? 0, unitName)}`
  const saving = p.type === 'combo' ? comboRetail(p) - p.price : 0
  const related = visibleProducts.filter((x) => x.category === p.category && x.id !== p.id).slice(0, 4)
  const storage = storageTypeOf(p.storage)

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:py-8">
      <nav className="mb-5 flex flex-wrap items-center gap-1 text-sm text-ink-subtle" aria-label="Đường dẫn">
        <Link to="/" className="hover:text-primary">Trang chủ</Link>
        <ChevronRight className="size-3.5" />
        {cat && (
          <>
            <Link to={`/san-pham?dm=${cat.id}`} className="hover:text-primary">{cat.name}</Link>
            <ChevronRight className="size-3.5" />
          </>
        )}
        <span className="text-ink-muted">{p.name}</span>
      </nav>

      <div className="grid gap-6 md:grid-cols-2 lg:gap-10">
        {/* Ảnh */}
        <div className="relative self-start md:sticky md:top-32">
          <ProductImage product={p} emojiClass="text-[120px]" className={clsx('aspect-square rounded-2xl', regularOut && !deal && 'grayscale-[60%]')} />
          {deal && (
            <span className="absolute right-3 top-3 rounded-lg bg-warning px-2.5 py-1 text-lg font-extrabold text-white shadow-card">−{deal.pct}%</span>
          )}
        </div>

        {/* Thông tin */}
        <div className="space-y-5">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {(info.tags ?? []).map((t) => <Badge key={t} tone="primary">{t}</Badge>)}
              <Badge>{TYPE_LABEL[p.type]}</Badge>
              <StorageTag storage={p.storage} />
            </div>
            <h1 className="text-2xl font-bold leading-tight text-ink sm:text-3xl">{p.name}</h1>
            {p.origin && p.origin !== '—' && <p className="text-sm text-ink-subtle">Xuất xứ: {p.origin}</p>}
            {info.desc && <p className="text-ink-muted">{info.desc}</p>}
          </div>

          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <Price amount={unit} base={baseUnit} size="lg" />
            {p.type === 'cut' && opt && <span className="text-sm text-ink-subtle">/ {opt.label} · {money(deal ? dealPrice(p.price, deal.pct) : p.price)}/kg</span>}
            {p.type !== 'cut' && <span className="text-sm text-ink-subtle">/ {unitName}</span>}
          </div>

          {/* Giá thường / giá tốt */}
          {selectionMissing && <Notice tone="warning" title="Ưu đãi bạn chọn không còn áp dụng">
            Vui lòng chọn lại loại giá trước khi thêm vào giỏ. Sản phẩm chưa được tự động chuyển sang giá thường.
          </Notice>}
          {(deals.length > 0 || selectionMissing) && (
            <OptionLabel title="Chọn loại giá">
              <div className="grid gap-2 sm:grid-cols-2">
                <ChoiceCard checked={variant === 0} disabled={regularOut} onClick={() => setVariant(0)}>
                  <span className="block font-semibold">Giá thường</span>
                  <span className="block text-xs text-ink-muted">
                    {regularOut ? 'Tạm hết' : `${p.type === 'cut' ? 'từ ' : ''}${money(fromPrice(p))} · hàng mới trong ngày`}
                  </span>
                </ChoiceCard>
                {deals.map((d) => (
                  <ChoiceCard key={d.pct} checked={deal?.pct === d.pct} onClick={() => setVariant(d.pct)}
                    className={clsx(deal?.pct !== d.pct && 'border-warning/40')}>
                    <span className="flex items-center gap-1 font-semibold text-warning"><Flame className="size-3.5" /> Giá tốt −{d.pct}% · HSD {dayMonth(d.expiry)}</span>
                    <span className="block text-xs text-ink-muted">{p.type === 'cut' ? 'từ ' : ''}{money(d.price.sale)} · còn {stockText(p, d.qty, unitName)}</span>
                  </ChoiceCard>
                ))}
              </div>
            </OptionLabel>
          )}

          {deal && (
            <Notice tone="warning" icon={Clock3} title={`Hàng giá tốt · ${expiryLabel(deal.expiry, deal.daysLeft)}`}>
              Hàng cận hạn, vẫn đảm bảo chất lượng — nên chế biến ngay trong ngày nhận hàng. Mã giảm giá không áp dụng cho hàng giá tốt.
              {' '}Còn <b className="text-ink">{stockText(p, deal.qty, unitName)}</b> giá tốt.
            </Notice>
          )}

          {/* Hàng cắt: quy cách + sơ chế */}
          {p.type === 'cut' && (
            <OptionLabel title="Quy cách">
              <div className="grid grid-cols-3 gap-2">
                {options.map((o) => (
                  <ChoiceCard key={o.id} checked={opt?.id === o.id && o.max > 0} disabled={o.max === 0} onClick={() => setOptionId(o.id)} className="text-center">
                    <span className="block font-semibold">{o.label}</span>
                    <span className="block text-xs text-ink-muted">{o.max === 0 ? 'Hết' : money(deal ? dealPrice(o.price, deal.pct) : o.price)}</span>
                  </ChoiceCard>
                ))}
              </div>
            </OptionLabel>
          )}
          {p.type === 'cut' && p.prep.length > 0 && (
            <OptionLabel title="Cách sơ chế (miễn phí)">
              <div className="flex flex-wrap gap-2">
                {p.prep.map((x) => (
                  <ChoiceCard key={x} checked={prep === x} onClick={() => setPrep(x)}>{x}</ChoiceCard>
                ))}
              </div>
            </OptionLabel>
          )}

          {/* Hàng đóng sẵn */}
          {p.type === 'pack' && (
            <div className="rounded-lg bg-surface-muted px-4 py-3 text-sm text-ink-muted">
              Quy cách: <b className="text-ink">1 {unitName}{p.packWeight ? ` ${weight(p.packWeight)}` : ''}</b> · đóng gói sẵn tại cửa hàng
            </div>
          )}

          {/* Set / combo */}
          {p.type === 'combo' && (
            <Card className="space-y-3 p-4">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                <span className="inline-flex items-center gap-1.5 font-semibold text-ink"><Users className="size-4 text-primary" /> Dành cho {p.serves} người</span>
                {saving > 0 && (
                  <span className="inline-flex items-center gap-1.5 font-semibold text-fresh"><PiggyBank className="size-4" /> Tiết kiệm {money(saving)} so với mua lẻ</span>
                )}
              </div>
              <div>
                <p className="mb-1 text-sm font-semibold text-ink">Trong set có</p>
                <ul className="divide-y divide-line text-sm">
                  {p.components.map((c) => {
                    const cp = productOf(c.productId)
                    return (
                      <li key={c.productId} className="flex justify-between gap-3 py-1.5">
                        <span className="text-ink">{cp?.name ?? c.productId}</span>
                        <span className="num text-ink-muted">{c.grams != null ? weight(c.grams) : `×${c.qty ?? 1} ${UNIT_NAMES[cp?.unit] ?? ''}`}</span>
                      </li>
                    )
                  })}
                </ul>
              </div>
              {p.extras && <p className="text-sm text-ink-muted">Kèm theo: {p.extras}</p>}
            </Card>
          )}

          {!deal && !regularOut && (
            <p className="text-sm text-fresh">{regularStock}</p>
          )}

          {/* Số lượng + mua */}
          <div className="space-y-3 border-t border-line pt-5">
            {max > 0 ? (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="text-sm font-semibold text-ink">Số lượng</span>
                  <QtyStepper value={q} onChange={setQty} max={max} />
                  {max <= 5 && <span className="text-xs text-ink-subtle">tối đa {max}</span>}
                </div>
                <div className="text-right">
                  <p className="text-xs text-ink-subtle">Thành tiền</p>
                  <p className="text-xl font-bold text-primary">{money(unit * q)}</p>
                </div>
              </div>
            ) : (
              <Notice tone="neutral" title={maxNoCart > 0 ? 'Giỏ đã có tối đa số lượng còn lại' : 'Đã hết hàng'}>
                {maxNoCart > 0
                  ? 'Bạn đã thêm hết phần còn bán của lựa chọn này vào giỏ. Có thể chọn quy cách hoặc loại giá khác.'
                  : deals.length > 0 && !deal
                    ? 'Giá thường tạm hết — bạn có thể chọn hàng giá tốt ở trên.'
                    : 'Lựa chọn này tạm hết hàng, vui lòng quay lại sau.'}
              </Notice>
            )}
            <div className="grid gap-2 sm:grid-cols-2">
              <Button size="lg" variant="secondary" onClick={onAdd} disabled={max <= 0 || adding} loading={adding}><ShoppingBag className="size-5" /> Thêm vào giỏ</Button>
              <Button size="lg" onClick={onBuyNow} disabled={max <= 0 || adding} loading={adding}><Zap className="size-5" /> Mua ngay</Button>
            </div>
          </div>
        </div>
      </div>

      {/* Bảo quản & giao hàng */}
      <div className="mt-10 grid gap-4 md:grid-cols-2">
        <Card className="space-y-2 p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="font-semibold text-ink">Hướng dẫn bảo quản</p>
            <StorageTag storage={p.storage} />
          </div>
          {storage && <p className="text-sm text-ink-muted">{storage.guide}</p>}
          {storage && <p className="text-xs text-ink-subtle">Nhiệt độ bảo quản: {storage.temp}</p>}
        </Card>
        <Card className="space-y-2 p-5 text-sm text-ink-muted">
          <p className="font-semibold text-ink">Giao hàng & đổi trả</p>
          <p className="flex gap-2"><Truck className="mt-0.5 size-4 shrink-0 text-primary" /> Giao trong ngày 45–90 phút quanh Hòa Lạc, đóng túi kín kèm đá gel. Miễn phí giao cho đơn từ {money(FREE_SHIP_FROM)}.</p>
          <p className="flex gap-2"><RotateCcw className="mt-0.5 size-4 shrink-0 text-primary" /> Đổi / hoàn tiền trong 24 giờ nếu thịt có mùi lạ, đổi màu hoặc sai quy cách.</p>
          <Link to="/chinh-sach" className="inline-block font-medium text-primary hover:underline">Xem chính sách</Link>
        </Card>
      </div>

      {related.length > 0 && (
        <section className="mt-12">
          <SectionTitle title="Sản phẩm cùng loại" subtitle={cat?.name} />
          <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
            {related.map((x) => <ProductCard key={x.id} product={x} />)}
          </div>
        </section>
      )}
    </div>
  )
}
