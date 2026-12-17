// Trang chủ cửa hàng: giới thiệu, danh mục, giá tốt hôm nay, bán chạy, set lẩu, cách đặt hàng, khu vực giao.
// Lấy dữ liệu thật từ GET /api/storefront/home; tự fallback dữ liệu mẫu khi API chưa sẵn sàng.
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Sunrise, Scissors, Truck, RotateCcw, ArrowRight, Flame, ShoppingBag, CalendarClock, PackageCheck, MapPin, Clock3, Store } from 'lucide-react'
import { Button, Card, SectionTitle } from '@/components/ui'
import { MaterialIcon } from '@/components/MaterialIcon'
import { ProductCard, DealCard } from '@/components/shop'
import { api } from '@/lib/api'
import { useAvailability } from '@/lib/availability'
import { money } from '@/lib/format'
import { categories as liveCategories, visibleProducts, PRODUCT_INFO, store as liveStore, normalizeCategory, normalizeProduct } from '@/lib/catalog'
import { categories as mockCategories, products as mockProducts } from '@/mocks/catalog'
import { ZONES as MOCK_ZONES, FREE_SHIP_FROM as MOCK_FREE_SHIP } from '@/mocks/shop'

const TRUST = [
  { icon: Sunrise, title: 'Nhập mỗi sáng', text: 'Thịt về lúc 5 giờ sáng từ trang trại đối tác, không bán hàng tồn qua đêm.' },
  { icon: Scissors, title: 'Cắt / sơ chế theo yêu cầu', text: 'Để nguyên tảng hoặc thái miếng — chọn ngay khi đặt, miễn phí.' },
  { icon: Truck, title: 'Giao 45–90 phút', text: 'Đóng túi kín kèm đá gel, giao trong ngày quanh Hòa Lạc.' },
  { icon: RotateCcw, title: 'Đổi trả trong 24 giờ', text: 'Không ưng ý về chất lượng — đổi mới hoặc hoàn tiền.' },
]

const STEPS = [
  { icon: ShoppingBag, title: 'Chọn thịt & khối lượng', text: 'Chọn khối lượng, để nguyên tảng hoặc thái miếng, hoặc lấy set lẩu làm sẵn.' },
  { icon: CalendarClock, title: 'Chọn giờ giao hoặc tự đến lấy', text: 'Đặt khung giờ trong ngày, thanh toán COD hoặc VietQR.' },
  { icon: PackageCheck, title: 'Nhận thịt tươi tận nhà', text: 'Cửa hàng cắt, đóng gói giữ lạnh và giao đúng khung giờ đã hẹn.' },
]

const MOCK_BY_SKU = Object.fromEntries(mockProducts.map((p) => [p.sku, p]))

function enrichProduct(p) {
  const mock = MOCK_BY_SKU[p.sku]
  const id = p.dbId != null ? String(p.dbId) : mock?.id
  return {
    ...normalizeProduct(p),
    id,
    tag: PRODUCT_INFO[id]?.tags?.[0] ?? PRODUCT_INFO[mock?.id]?.tags?.[0],
  }
}

function CategoryImage({ category }) {
  const [failed, setFailed] = useState(false)

  if (!category.imageUrl || failed) {
    return (
      <div className="grid aspect-[4/3] w-full place-items-center rounded-lg bg-primary-soft">
        <MaterialIcon name={category.icon} className="size-10 text-primary" />
      </div>
    )
  }

  return (
    <img
      src={category.imageUrl}
      alt=""
      loading="lazy"
      className="aspect-[4/3] w-full rounded-lg object-cover"
      onError={() => setFailed(true)}
    />
  )
}

export default function Home() {
  const av = useAvailability()
  const [remote, setRemote] = useState(null)

  useEffect(() => {
    let active = true
    api
      .get('/storefront/home')
      .then((data) => {
        if (active) setRemote(data)
      })
      .catch(() => {
        /* Giữ fallback dữ liệu mẫu nếu BE chưa chạy */
      })
    return () => {
      active = false
    }
  }, [])

  const fallback = useMemo(() => {
    const deals = [...av.deals].sort((a, b) => a.daysLeft - b.daysLeft || b.pct - a.pct)
    const isBest = (p) => PRODUCT_INFO[p.id]?.tags?.includes('Bán chạy')
    const nonCombo = visibleProducts.filter((p) => p.type !== 'combo')
    const best = [
      ...nonCombo.filter(isBest),
      ...nonCombo
        .filter((p) => !isBest(p) && p.status === 'selling')
        .sort((a, b) => (av.stockState(a) === 'out') - (av.stockState(b) === 'out')),
    ].slice(0, 8)
    const combos = visibleProducts.filter((p) => p.type === 'combo')
    const categories = (liveCategories.length ? liveCategories : mockCategories).map((c) => ({
      ...c,
      productCount: visibleProducts.filter((p) => p.category === c.id).length,
    }))
    return {
      store: liveStore,
      freeShipFrom: MOCK_FREE_SHIP,
      categories,
      deals,
      best,
      combos,
      zones: MOCK_ZONES,
    }
  }, [av])

  const data = useMemo(() => {
    if (!remote) return fallback
    return {
      store: remote.store ?? liveStore,
      freeShipFrom: remote.freeShipFrom ?? MOCK_FREE_SHIP,
      categories: (remote.categories ?? []).map((c) => ({
        ...normalizeCategory(c),
        productCount: c.productCount ?? 0,
      })),
      deals: (remote.deals ?? []).map((d) => {
        const product = d.product ? enrichProduct(d.product) : undefined
        return {
          ...d,
          productId: product?.id ?? String(d.productId),
          product,
        }
      }),
      best: (remote.best ?? []).map(enrichProduct),
      combos: (remote.combos ?? []).map(enrichProduct),
      zones: remote.zones ?? MOCK_ZONES,
    }
  }, [remote, fallback])

  const { store, freeShipFrom, categories, deals, best, combos, zones } = data

  return (
    <div>
      {/* Hero */}
      <section className="bg-cream">
        <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 py-10 md:grid-cols-[1.2fr_1fr] md:py-16">
          <div>
            <p className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-semibold text-fresh shadow-card">
              <Sunrise className="size-3.5" /> Hàng mới về sáng nay
            </p>
            <h1 className="mt-4 text-3xl font-extrabold leading-tight tracking-tight text-ink sm:text-4xl lg:text-5xl">
              Thịt tươi mỗi sáng — <span className="text-primary">cắt theo ý bạn</span>, giao trong ngày
            </h1>
            <p className="mt-4 max-w-xl text-ink-muted sm:text-lg">
              Heo, bò, gà nhập từ trang trại mỗi sáng. Chọn trọng lượng, cách cắt, giờ giao — cửa hàng chuẩn bị và giao tận nhà quanh Hòa Lạc.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button to="/san-pham" size="lg">Mua thịt ngay <ArrowRight className="size-4" /></Button>
              <Button to="/gia-tot" size="lg" variant="secondary" className="text-warning">
                <Flame className="size-4" /> Giá tốt hôm nay
              </Button>
            </div>
            <p className="mt-4 text-sm text-ink-subtle">Miễn phí giao cho đơn từ {money(freeShipFrom)} · Mở cửa {store.hours}</p>
          </div>
          <div className="relative mx-auto aspect-square w-full max-w-sm" aria-hidden>
            <div className="absolute inset-4 rounded-full bg-gradient-to-br from-rose-100 via-orange-50 to-amber-100" />
            <div className="absolute inset-0 grid place-items-center">
              <MaterialIcon name="restaurant" className="size-[140px] text-primary drop-shadow-md sm:size-[170px]" />
            </div>
            <span className="absolute left-2 top-8 rotate-[-8deg] rounded-2xl bg-white p-3 shadow-pop"><MaterialIcon name="kebab_dining" className="size-9 text-primary/70" /></span>
            <span className="absolute bottom-10 left-0 rotate-[6deg] rounded-2xl bg-white p-3 shadow-pop"><MaterialIcon name="rice_bowl" className="size-9 text-primary/70" /></span>
            <span className="absolute right-0 top-16 rotate-[8deg] rounded-2xl bg-white p-3 shadow-pop"><MaterialIcon name="soup_kitchen" className="size-9 text-primary/70" /></span>
            <span className="absolute bottom-4 right-6 rounded-full bg-fresh px-3 py-1.5 text-sm font-bold text-white shadow-pop">Tươi trong ngày</span>
          </div>
        </div>
      </section>

      {/* Cam kết */}
      <section className="border-b border-line bg-white">
        <div className="mx-auto grid max-w-6xl gap-4 px-4 py-6 sm:grid-cols-2 lg:grid-cols-4">
          {TRUST.map(({ icon: Icon, title, text }) => (
            <div key={title} className="flex gap-3">
              <div className="grid size-10 shrink-0 place-items-center rounded-full bg-primary-soft text-primary"><Icon className="size-5" /></div>
              <div>
                <p className="font-semibold text-ink">{title}</p>
                <p className="text-sm text-ink-muted">{text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <div className="mx-auto max-w-6xl space-y-12 px-4 py-10">
        {/* Danh mục */}
        <section>
          <SectionTitle title="Danh mục" subtitle="Chọn nhanh theo loại thịt" />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
            {categories.map((c) => (
              <Link key={c.id} to={`/san-pham?dm=${c.id}`}
                className="flex flex-col items-center gap-1.5 rounded-xl border border-line bg-white p-2 text-center shadow-card transition hover:border-primary/40 hover:shadow-pop">
                <CategoryImage category={c} />
                <span className="text-sm font-semibold text-ink">{c.name}</span>
                <span className="pb-1 text-xs text-ink-subtle">{c.productCount} sản phẩm</span>
              </Link>
            ))}
          </div>
        </section>

        {/* Giá tốt hôm nay */}
        {deals.length > 0 && (
          <section className="rounded-2xl bg-warning-soft p-4 sm:p-6">
            <SectionTitle
              title={<span className="inline-flex items-center gap-2"><Flame className="size-6 text-warning" /> Giá tốt hôm nay</span>}
              subtitle="Còn 1–2 ngày giảm 25%, hết hạn cuối hôm nay giảm 40% — nên chế biến trong ngày"
              action={<Link to="/gia-tot" className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-warning hover:underline">Xem tất cả <ArrowRight className="size-4" /></Link>}
            />
            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
              {deals.slice(0, 4).map((d) => <DealCard key={`${d.productId}@${d.pct}`} deal={d} />)}
            </div>
          </section>
        )}

        {/* Bán chạy */}
        <section>
          <SectionTitle
            title="Bán chạy"
            subtitle="Khách quen hay chọn nhất"
            action={<Link to="/san-pham" className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-primary hover:underline">Tất cả sản phẩm <ArrowRight className="size-4" /></Link>}
          />
          <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
            {best.map((p) => <ProductCard key={p.id} product={p} />)}
          </div>
        </section>

        {/* Set lẩu & combo */}
        {combos.length > 0 && (
          <section>
            <SectionTitle
              title="Set lẩu & combo"
              subtitle="Sơ chế sẵn đủ thịt, rau, nước chấm — rẻ hơn mua lẻ"
              action={<Link to="/san-pham?loai=combo" className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-primary hover:underline">Xem thêm <ArrowRight className="size-4" /></Link>}
            />
            <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
              {combos.map((p) => <ProductCard key={p.id} product={p} />)}
            </div>
          </section>
        )}

        {/* Đặt hàng thế nào */}
        <section>
          <SectionTitle title="Đặt hàng thế nào?" subtitle="Ba bước, không cần tạo tài khoản" />
          <ol className="grid gap-4 md:grid-cols-3">
            {STEPS.map(({ icon: Icon, title, text }, i) => (
              <li key={title}>
                <Card className="flex h-full gap-4 p-5">
                  <div className="relative">
                    <div className="grid size-12 place-items-center rounded-full bg-cream text-primary"><Icon className="size-6" /></div>
                    <span className="num absolute -right-1 -top-1 grid size-5 place-items-center rounded-full bg-primary text-xs font-bold text-white">{i + 1}</span>
                  </div>
                  <div>
                    <p className="font-semibold text-ink">{title}</p>
                    <p className="mt-1 text-sm text-ink-muted">{text}</p>
                  </div>
                </Card>
              </li>
            ))}
          </ol>
        </section>

        {/* Khu vực giao */}
        <section>
          <SectionTitle title="Khu vực giao hàng" subtitle="Giao trong ngày tại các khu vực quanh cửa hàng" />
          <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
            <Card className="overflow-hidden">
              <ul className="divide-y divide-line">
                {zones.map((z) => (
                  <li key={z.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                    <span className="inline-flex items-center gap-2 font-medium text-ink"><MapPin className="size-4 text-primary" /> {z.name}</span>
                    <span className="flex items-center gap-4 text-ink-muted">
                      <span className="hidden items-center gap-1 sm:inline-flex"><Clock3 className="size-3.5" /> {z.eta}</span>
                      <span className="num font-semibold text-ink">{money(z.fee)}</span>
                    </span>
                  </li>
                ))}
              </ul>
              <p className="border-t border-line bg-fresh-soft px-4 py-3 text-sm font-medium text-fresh">
                Miễn phí giao cho đơn từ {money(freeShipFrom)}.
              </p>
            </Card>
            <Card className="space-y-3 p-5 text-sm">
              <p className="inline-flex items-center gap-2 font-semibold text-ink"><Store className="size-5 text-primary" /> Tự đến lấy tại cửa hàng</p>
              <p className="flex gap-2 text-ink-muted"><MapPin className="mt-0.5 size-4 shrink-0" /> {store.address}</p>
              <p className="flex gap-2 text-ink-muted"><Clock3 className="mt-0.5 size-4 shrink-0" /> Mở cửa {store.hours} hằng ngày</p>
              <p className="text-ink-muted">Đặt trước, đến lấy đúng giờ — không mất phí giao.</p>
              <Button to="/san-pham" variant="soft" block>Bắt đầu chọn thịt</Button>
            </Card>
          </div>
        </section>
      </div>
    </div>
  )
}
