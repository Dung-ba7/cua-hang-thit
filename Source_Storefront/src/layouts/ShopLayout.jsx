import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { Search, ShoppingBag, User, Phone, Clock3, Truck, Flame, MapPin, PackageSearch } from 'lucide-react'
import Logo from '@/components/Logo'
import ZaloButton from '@/components/ZaloButton'
import { MaterialIcon } from '@/components/MaterialIcon'
import { Button, Notice, clsx } from '@/components/ui'
import { useCart, cartCount } from '@/lib/cart'
import { useShopCatalog } from '@/lib/catalog'
import { logout, restoreCustomer, useCustomerSession, watchCustomerSession } from '@/lib/session'
import { moneyShort } from '@/lib/format'
import { POLICIES } from '@/mocks/shop'

function SearchBox({ className }) {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const urlQ = params.get('q') ?? ''
  const [q, setQ] = useState(urlQ)
  const [seen, setSeen] = useState(urlQ)
  if (seen !== urlQ) {
    setSeen(urlQ)
    setQ(urlQ)
  }
  return (
    <form
      role="search"
      className={clsx('relative', className)}
      onSubmit={(e) => {
        e.preventDefault()
        navigate(q.trim() ? `/san-pham?q=${encodeURIComponent(q.trim())}` : '/san-pham')
      }}
    >
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-subtle" />
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm ba chỉ, sườn, set lẩu…" aria-label="Tìm sản phẩm"
        className="h-11 w-full rounded-full border border-line bg-surface-muted pl-9 pr-4 text-sm focus:border-primary focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary/15" />
    </form>
  )
}

export default function ShopLayout() {
  const { store, categories } = useShopCatalog()
  const lines = useCart()
  const { customer: me, status, error } = useCustomerSession()
  const { pathname } = useLocation()
  const count = cartCount(lines)
  const freeFromText = moneyShort(store.freeShipFrom ?? 500000)
  useEffect(watchCustomerSession, [])
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  return (
    <div className="flex min-h-screen flex-col bg-surface">
      {/* Dải thông tin */}
      <div className="bg-ink text-xs text-white/85">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-1.5">
          <span className="inline-flex items-center gap-1.5"><Truck className="size-3.5" /> Giao trong ngày · miễn phí đơn từ {freeFromText}</span>
          <span className="hidden items-center gap-4 sm:flex">
            <span className="inline-flex items-center gap-1.5"><Clock3 className="size-3.5" /> {store.hours}</span>
            <a href={`tel:${store.hotline.replace(/\s/g, '')}`} className="inline-flex items-center gap-1.5 hover:text-white"><Phone className="size-3.5" /> {store.hotline}</a>
          </span>
        </div>
      </div>

      <header className="sticky top-0 z-40 border-b border-line bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3 sm:gap-6">
          <Logo />
          <SearchBox className="hidden flex-1 md:block" />
          <nav className="ml-auto flex items-center gap-1 sm:gap-2">
            <Link to="/tra-cuu-don" className="hidden items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-ink-muted hover:bg-canvas hover:text-ink lg:inline-flex">
              <PackageSearch className="size-5" /> Tra cứu đơn
            </Link>
            <Link to={me ? '/tai-khoan' : '/dang-nhap'} className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-sm font-medium text-ink-muted hover:bg-canvas hover:text-ink">
              <User className="size-5" /> <span className="hidden max-w-32 truncate sm:inline">{me ? (me.name || 'Tài khoản') : 'Đăng nhập'}</span>
            </Link>
            <Link to="/gio-hang" className="relative inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-white hover:bg-primary-hover" aria-label={`Giỏ hàng, ${count} sản phẩm`}>
              <ShoppingBag className="size-5" /> <span className="hidden sm:inline">Giỏ hàng</span>
              {count > 0 && <span className="num grid min-w-5 place-items-center rounded-full bg-white px-1 text-xs font-bold text-primary">{count}</span>}
            </Link>
          </nav>
        </div>
        <SearchBox className="px-4 pb-3 md:hidden" />
        <div className="border-t border-line">
          <div className="no-scrollbar mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 py-1.5 text-sm">
            <NavLink to="/gia-tot" className={({ isActive }) => clsx('inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 font-semibold', isActive ? 'bg-warning text-white' : 'text-warning hover:bg-warning-soft')}>
              <Flame className="size-4" /> Giá tốt hôm nay
            </NavLink>
            {categories.map((c) => (
              <Link key={c.id} to={`/san-pham?dm=${c.id}`} className="shrink-0 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-medium text-ink-muted hover:bg-canvas hover:text-ink">
                <MaterialIcon name={c.icon} className="size-4" />{c.name}
              </Link>
            ))}
          </div>
        </div>
      </header>

      <main className="flex-1">
        {status === 'loading' ? (
          <p role="status" className="px-4 py-10 text-center text-sm text-ink-muted">Đang kiểm tra phiên đăng nhập…</p>
        ) : status === 'error' ? (
          <div className="mx-auto max-w-lg space-y-3 px-4 py-10">
            <Notice tone="danger" title="Không thể khôi phục phiên đăng nhập">{error}</Notice>
            <div className="flex flex-wrap gap-2">
              <Button onClick={restoreCustomer}>Thử lại</Button>
              <Button variant="secondary" onClick={logout}>Tiếp tục chưa đăng nhập</Button>
            </div>
          </div>
        ) : <Outlet />}
      </main>

      <footer className="mt-16 border-t border-line bg-cream">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-3">
            <Logo />
            <p className="text-sm text-ink-muted">Thịt tươi nhập mỗi sáng, cắt theo yêu cầu và giao trong ngày quanh Hòa Lạc.</p>
          </div>
          <div className="space-y-2 text-sm">
            <p className="font-semibold">Cửa hàng</p>
            <p className="flex gap-2 text-ink-muted"><MapPin className="mt-0.5 size-4 shrink-0" /> {store.address}</p>
            <p className="flex gap-2 text-ink-muted"><Clock3 className="mt-0.5 size-4 shrink-0" /> Mở cửa {store.hours} hằng ngày</p>
            <p className="flex gap-2 text-ink-muted"><Phone className="mt-0.5 size-4 shrink-0" /> {store.hotline} · {store.phone}</p>
          </div>
          <div className="space-y-2 text-sm">
            <p className="font-semibold">Chính sách</p>
            {POLICIES.map((p) => <Link key={p.id} to={`/chinh-sach#${p.id}`} className="block text-ink-muted hover:text-primary">{p.title}</Link>)}
          </div>
          <div className="space-y-2 text-sm">
            <p className="font-semibold">Hỗ trợ</p>
            <Link to="/tra-cuu-don" className="block text-ink-muted hover:text-primary">Tra cứu đơn hàng</Link>
            <Link to={me ? '/tai-khoan' : '/dang-nhap'} className="block text-ink-muted hover:text-primary">Tài khoản của tôi</Link>
            <a href={`https://${store.zalo}`} target="_blank" rel="noopener noreferrer" className="block text-ink-muted hover:text-primary">Zalo: {store.zalo}</a>
          </div>
        </div>
        <p className="border-t border-line py-4 text-center text-xs text-ink-subtle">© 2026 {store.name} · Thịt tươi cắt theo yêu cầu mỗi ngày</p>
      </footer>

      <ZaloButton />
    </div>
  )
}
