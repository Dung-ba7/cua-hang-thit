// Chi tiết sản phẩm (/san-pham/:id) — nối trực tiếp Backend GET /api/shop/products/:id.
// Chọn giá thường / giá tốt cận hạn, khối lượng (300g / 500g / 1kg) + cách sơ chế cố định (Nguyên tảng | Thái miếng) cho hàng cắt,
// số lượng theo tồn kho SQL Server còn lại (trừ phần đã có trong giỏ). Giá quy cách & giá tốt do Backend tính (làm tròn 500₫).
import { useState } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
  PackageX, ChevronRight, Clock3, Truck, RotateCcw, Users, PiggyBank,
  ShoppingBag, Zap, Flame, AlertTriangle, RotateCw,
} from 'lucide-react'
import {
  Badge, Button, Card, ChoiceCard, EmptyState, Notice, Price,
  ProductImage, QtyStepper, SectionTitle, useToast, clsx,
} from '@/components/ui'
import { ProductCard, StorageTag } from '@/components/shop'
import { useAvailability } from '@/lib/availability'
import { useCustomer } from '@/lib/session'
import { addToCart, useCart } from '@/lib/cart'
import { money, weight, number, date, dayMonth, expiryLabel, stockText } from '@/lib/format'
import {
  useShopCatalog, useShopProductDetail, productOf, productInfoOf,
  TYPE_LABEL, UNIT_NAMES, dealOptionPrice, fromDealPrice, fromPrice, unitPrice, lineLabel, comboRetail, PREP_OPTIONS, normalizePrep,
} from '@/lib/catalog'

function ProductDocuments({ product }) {
  const documents = [
    ['Nguồn gốc và kiểm soát thú y', product.originVeterinaryDocumentUrl],
    ['Giấy chứng nhận an toàn thực phẩm', product.foodSafetyCertificateUrl],
  ]

  return (
    <section aria-labelledby="product-documents-title" className="rounded-lg border border-line px-3 py-2.5 text-sm">
      <h2 id="product-documents-title" className="font-semibold text-ink">Giấy tờ sản phẩm</h2>
      <ul className="mt-1.5 space-y-1">
        {documents.map(([label, url]) => {
          const canOpen = typeof url === 'string' && /^https?:\/\//i.test(url) && URL.canParse(url)
          return (
            <li key={label} className="flex flex-wrap items-baseline justify-between gap-x-3">
              <span className="text-ink-muted">{label}</span>
              {canOpen ? (
                <a className="font-medium text-primary underline underline-offset-2" href={url} target="_blank" rel="noopener noreferrer" aria-label={`Xem: ${label}`}>
                  Xem giấy tờ
                </a>
              ) : (
                <span className="text-ink-subtle">Chưa công bố</span>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function ProductDetailSkeleton() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:py-8" aria-busy="true" aria-label="Đang tải chi tiết sản phẩm">
      <div className="mb-5 h-4 w-48 animate-pulse rounded bg-canvas" />
      <div className="grid gap-6 md:grid-cols-2 lg:gap-10">
        <div className="aspect-square animate-pulse rounded-2xl bg-canvas" />
        <div className="space-y-5">
          <div className="space-y-2.5">
            <div className="flex gap-2">
              <div className="h-6 w-24 animate-pulse rounded-full bg-canvas" />
              <div className="h-6 w-24 animate-pulse rounded-full bg-canvas" />
            </div>
            <div className="h-8 w-2/3 animate-pulse rounded bg-canvas" />
            <div className="h-4 w-1/3 animate-pulse rounded bg-canvas" />
            <div className="h-12 w-full animate-pulse rounded bg-canvas" />
          </div>
          <div className="h-9 w-40 animate-pulse rounded bg-canvas" />
          <div className="grid grid-cols-3 gap-2">
            <div className="h-14 animate-pulse rounded-lg bg-canvas" />
            <div className="h-14 animate-pulse rounded-lg bg-canvas" />
            <div className="h-14 animate-pulse rounded-lg bg-canvas" />
          </div>
          <div className="grid gap-2 pt-4 sm:grid-cols-2">
            <div className="h-12 animate-pulse rounded-lg bg-canvas" />
            <div className="h-12 animate-pulse rounded-lg bg-canvas" />
          </div>
        </div>
      </div>
    </div>
  )
}

export default function ProductDetail() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const { loading, notFound, error, product, category, storageType, store, related, reload } = useShopProductDetail(id)

  if (loading) return <ProductDetailSkeleton />

  if (error) {
    return (
      <div className="mx-auto max-w-6xl space-y-4 px-4 py-10">
        <Notice tone="danger" icon={AlertTriangle} title="Không tải được thông tin sản phẩm">
          {error}
        </Notice>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={reload}>
            <RotateCw className="size-4" /> Thử lại
          </Button>
          <Button to="/san-pham" variant="ghost" size="sm">Quay lại danh sách sản phẩm</Button>
        </div>
      </div>
    )
  }

  if (notFound || !product || product.status === 'paused') {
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
  return (
    <Detail
      key={`${product.id}|${pct}`}
      product={product}
      category={category}
      storage={storageType}
      storeInfo={store}
      related={related}
      initialPct={pct}
    />
  )
}

function OptionLabel({ title, children }) {
  return (
    <div>
      <p className="mb-2 text-sm font-semibold text-ink">{title}</p>
      {children}
    </div>
  )
}

function Detail({ product: p, category: cat, storage, storeInfo, related, initialPct }) {
  const catalog = useShopCatalog()
  const av = useAvailability()
  const cart = useCart()
  const me = useCustomer()
  const toast = useToast()
  const navigate = useNavigate()
  const location = useLocation()

  const activeStore = storeInfo ?? catalog.store
  const freeShipFrom = activeStore?.freeShipFrom ?? 500000
  const returnWindowHours = activeStore?.returnWindowHours ?? 24

  const info = productInfoOf(p)
  const unitName = UNIT_NAMES[p.unit]

  const deals = [...av.dealsOf(p.id)].sort((a, b) => b.pct - a.pct)
  const stockState = av.stockState(p)
  const regularOut = p.status === 'out' || stockState === 'out' || stockState === 'dealOnly'

  // 0 = giá thường, còn lại = mức giảm của suất giá tốt
  const [variant, setVariant] = useState(() => {
    if (deals.some((d) => d.pct === initialPct)) return initialPct
    return regularOut && deals.length ? deals[0].pct : 0
  })
  const [optionId, setOptionId] = useState(null)
  // mặc định để nguyên tảng (không sơ chế)
  const [prep, setPrep] = useState(PREP_OPTIONS[0] ?? null)
  const [qty, setQty] = useState(1)

  const deal = deals.find((d) => d.pct === variant) ?? null
  const receivedDate = p.receivedDates?.[deal?.pct ?? 0]
  const dealArg = deal ? { pct: deal.pct, expiry: deal.expiry, daysLeft: deal.daysLeft } : undefined

  // Khối lượng hàng cắt: còn mua được bao nhiêu (theo giỏ) → tắt khối lượng hết; tự chọn khối lượng đầu tiên còn hàng
  const options = p.type === 'cut'
    ? p.options.map((o) => ({ ...o, max: av.maxQty({ productId: p.id, optionId: o.id, qty: 1, deal: dealArg }, cart) }))
    : []
  const opt = p.type === 'cut'
    ? (options.find((o) => o.id === optionId && o.max > 0) ?? options.find((o) => o.max > 0) ?? options.find((o) => o.id === optionId) ?? options[0])
    : null

  const line = { productId: p.id, qty: 1 }
  if (opt) line.optionId = opt.id
  // "Nguyên tảng" = không sơ chế → dòng giỏ không mang prep; chỉ "Thái miếng" mới được ghi vào đơn
  const prepNote = normalizePrep(prep)
  if (p.type === 'cut' && prepNote) line.prep = prepNote
  if (dealArg) line.deal = dealArg

  const max = av.maxQty(line, cart)
  const maxNoCart = av.maxQty(line, [])
  const q = Math.min(Math.max(1, qty), Math.max(1, max))
  const unit = unitPrice(line)
  const baseUnit = p.type === 'combo' ? comboRetail(p) : unitPrice({ ...line, deal: undefined })

  const requireLogin = (title) => {
    if (me) return true
    toast({ title, description: p.name })
    navigate(`/dang-nhap?next=${encodeURIComponent(location.pathname + location.search)}`)
    return false
  }
  const put = () => {
    if (max <= 0) return false
    addToCart({ ...line, qty: q })
    return true
  }
  const onAdd = () => {
    if (!requireLogin('Vui lòng đăng nhập để thêm vào giỏ hàng')) return
    if (!put()) return
    toast({ title: deal ? 'Đã thêm hàng giá tốt vào giỏ' : 'Đã thêm vào giỏ', description: `${lineLabel(line)} ×${q}` })
    setQty(1)
  }
  const onBuyNow = () => {
    if (!requireLogin('Vui lòng đăng nhập để đặt hàng')) return
    if (put()) navigate('/gio-hang')
  }

  const regularStock = p.type === 'combo'
    ? `Còn ${number(Math.max(0, av.comboSets(p)))} set`
    : `Còn ${stockText(p, av.regular[p.id] ?? p.sellableQty ?? 0, unitName)}`
  const saving = p.type === 'combo' ? comboRetail(p) - p.price : 0

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:py-8">
      <nav className="mb-5 flex flex-wrap items-center gap-1 text-sm text-ink-subtle" aria-label="Đường dẫn">
        <Link to="/" className="hover:text-primary">Trang chủ</Link>
        <ChevronRight className="size-3.5" />
        {cat ? (
          <>
            <Link to={`/san-pham?dm=${cat.id}`} className="hover:text-primary">{cat.name}</Link>
            <ChevronRight className="size-3.5" />
          </>
        ) : (
          <>
            <Link to="/san-pham" className="hover:text-primary">Sản phẩm</Link>
            <ChevronRight className="size-3.5" />
          </>
        )}
        <span className="text-ink-muted">{p.name}</span>
      </nav>

      <div className="grid gap-6 md:grid-cols-2 lg:gap-10">
        {/* Ảnh */}
        <div className="relative self-start md:sticky md:top-32">
          <ProductImage product={p} iconClass="size-[120px]" className={clsx('aspect-square rounded-2xl', regularOut && !deal && 'grayscale-[60%]')} />
          {/^https?:\/\//.test(p.imageUrl ?? '') && p.imageUrl.includes('/products/') && (
            <p className="mt-2 text-xs text-ink-subtle">
              Ảnh minh họa · <a href={new URL('attribution.html', p.imageUrl).href} target="_blank" rel="noreferrer" className="underline hover:text-primary">{p.imageUrl.includes('/retail-v2/') ? 'Về bộ ảnh sản phẩm' : 'Nguồn ảnh và giấy phép'}</a>
            </p>
          )}
          {deal && (
            <span className="absolute right-3 top-3 rounded-lg bg-warning px-2.5 py-1 text-lg font-extrabold text-white shadow-card">−{deal.pct}%</span>
          )}
        </div>

        {/* Thông tin */}
        <div className="space-y-5">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {(info.tags ?? []).map((t) => <Badge key={t} tone="primary">{t}</Badge>)}
              {p.subCategory && <Badge tone="info">{p.subCategory.name}</Badge>}
              <Badge>{TYPE_LABEL[p.type]}</Badge>
              <StorageTag storage={p.storage} />
            </div>
            <h1 className="text-2xl font-bold leading-tight text-ink sm:text-3xl">{p.name}</h1>
            {info.desc && <p className="text-ink-muted">{info.desc}</p>}
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <Price amount={unit} base={baseUnit} size="lg" />
              {p.type === 'cut' && opt && <span className="text-sm text-ink-subtle">/ {opt.label} · {money(deal ? dealOptionPrice(p.price, 100, deal.pct) : p.price)}/100 g</span>}
              {p.type !== 'cut' && <span className="text-sm text-ink-subtle">/ {unitName}</span>}
            </div>
            {p.origin && p.origin !== '—' && <p className="text-sm text-ink-subtle">Xuất xứ: {p.origin}</p>}
            {receivedDate && (
              <p className="text-sm text-ink-subtle">
                Ngày nhập: <time dateTime={receivedDate}>{date(receivedDate)}</time>
              </p>
            )}
            <ProductDocuments product={p} />
          </div>

          {/* Giá thường / giá tốt */}
          {deals.length > 0 && (
            <OptionLabel title="Chọn loại giá">
              <div className="grid gap-2 sm:grid-cols-2">
                <ChoiceCard checked={!deal} disabled={regularOut} onClick={() => setVariant(0)}>
                  <span className="block font-semibold">Giá thường</span>
                  <span className="block text-xs text-ink-muted">
                    {regularOut ? 'Tạm hết' : `${p.type === 'cut' ? 'từ ' : ''}${money(fromPrice(p))} · hàng mới trong ngày`}
                  </span>
                </ChoiceCard>
                {deals.map((d) => (
                  <ChoiceCard
                    key={d.pct}
                    checked={deal?.pct === d.pct}
                    onClick={() => setVariant(d.pct)}
                    className={clsx(deal?.pct !== d.pct && 'border-warning/40')}
                  >
                    <span className="flex items-center gap-1 font-semibold text-warning"><Flame className="size-3.5" /> Giá tốt −{d.pct}% · HSD {dayMonth(d.expiry)}</span>
                    <span className="block text-xs text-ink-muted">{p.type === 'cut' ? 'từ ' : ''}{money(fromDealPrice(p, d.pct))} · còn {stockText(p, d.qty, unitName)}</span>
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

          {/* Hàng cắt: khối lượng + sơ chế */}
          {p.type === 'cut' && (
            <OptionLabel title="Khối lượng">
              <div className="grid grid-cols-3 gap-2">
                {options.map((o) => (
                  <ChoiceCard key={o.id} checked={opt?.id === o.id && o.max > 0} disabled={o.max === 0} onClick={() => setOptionId(o.id)} className="text-center">
                    <span className="block font-semibold">{o.label ?? weight(o.grams)}</span>
                    <span className="block text-xs text-ink-muted">{o.max === 0 ? 'Hết' : money(deal ? dealOptionPrice(p.price, o.grams, deal.pct) : o.price)}</span>
                  </ChoiceCard>
                ))}
              </div>
            </OptionLabel>
          )}
          {p.type === 'cut' && (
            <OptionLabel title="Cách sơ chế (miễn phí)">
              <div className="flex flex-wrap gap-2">
                {PREP_OPTIONS.map((x) => (
                  <ChoiceCard key={x} checked={prep === x} onClick={() => setPrep(x)}>{x}</ChoiceCard>
                ))}
              </div>
            </OptionLabel>
          )}

          {/* Hàng sơ chế sẵn */}
          {p.type === 'pack' && (
            <div className="rounded-lg bg-surface-muted px-4 py-3 text-sm text-ink-muted">
              Khối lượng: <b className="text-ink">1 {unitName}{p.packWeight ? ` ${weight(p.packWeight)}` : ''}</b> · đóng gói sẵn tại cửa hàng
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
                    const compName = c.name ?? cp?.name ?? c.productId
                    const compUnit = UNIT_NAMES[c.unit ?? cp?.unit] ?? ''
                    return (
                      <li key={c.productId} className="flex justify-between gap-3 py-1.5">
                        <span className="text-ink">{compName}</span>
                        <span className="num text-ink-muted">{c.grams != null ? weight(c.grams) : `×${c.qty ?? 1} ${compUnit}`}</span>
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
                  ? 'Bạn đã thêm hết phần còn bán của lựa chọn này vào giỏ. Có thể chọn khối lượng hoặc loại giá khác.'
                  : deals.length > 0 && !deal
                    ? 'Giá thường tạm hết — bạn có thể chọn hàng giá tốt ở trên.'
                    : 'Lựa chọn này tạm hết hàng, vui lòng quay lại sau.'}
              </Notice>
            )}
            <div className="grid gap-2 sm:grid-cols-2">
              <Button size="lg" variant="secondary" onClick={onAdd} disabled={max <= 0}><ShoppingBag className="size-5" /> Thêm vào giỏ</Button>
              <Button size="lg" onClick={onBuyNow} disabled={max <= 0}><Zap className="size-5" /> Mua ngay</Button>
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
          <p className="flex gap-2">
            <Truck className="mt-0.5 size-4 shrink-0 text-primary" />
            <span>Giao trong ngày 45–90 phút quanh Hòa Lạc, đóng túi kín kèm đá gel. Miễn phí giao cho đơn từ {money(freeShipFrom)}.</span>
          </p>
          <p className="flex gap-2">
            <RotateCcw className="mt-0.5 size-4 shrink-0 text-primary" />
            <span>Đổi / hoàn tiền trong {returnWindowHours} giờ nếu thịt có mùi lạ, đổi màu hoặc sai quy cách.</span>
          </p>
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
