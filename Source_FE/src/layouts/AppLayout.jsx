import clsx from 'clsx'
import { Fragment, useState } from 'react'
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Bell, Building2, ChevronDown, ExternalLink, KeyRound, LogOut, Menu, PanelLeftClose, PanelLeftOpen, Search, X } from 'lucide-react'
import { canAccess, visibleNav } from '@/app/navigation'
import { useSession } from '@/lib/session'
import { Avatar } from '@/components/ui'
import Logo from '@/components/Logo'
import Forbidden from '@/components/Forbidden'

const BUSINESS_NOTIFS = [
  { tone: 'danger', title: 'Nạc vai heo đã hết hàng', time: '07:55', to: '/app/inventory' },
  { tone: 'info', title: 'Đơn website mới DH-24120315', time: '07:42', to: '/app/orders/DH-24120315' },
  { tone: 'warning', title: '3 sản phẩm sắp hết hàng', time: '07:00', to: '/app/inventory' },
  { tone: 'danger', title: 'Ức gà phi lê: 1 lần nhập đã quá hạn, cần hủy', time: '06:00', to: '/app/inventory?tab=expiry' },
  { tone: 'warning', title: '7 sản phẩm chuyển sang bán giá tốt (cận hạn)', time: '06:00', to: '/app/inventory?tab=expiry' },
  { tone: 'danger', title: 'Shipper Võ Minh Tuấn còn 1.245.000 ₫ COD chưa nộp', time: 'Hôm qua', to: '/app/cod' },
]

function RoleStrip({ collapsed }) {
  const { roleInfo, store } = useSession()
  if (collapsed) return null
  return (
    <div className="mx-3 mt-3 rounded-md bg-white/5 px-3 py-2 flex items-center gap-2">
      <Building2 className="size-4 text-stone-400 shrink-0" />
      <div className="min-w-0 leading-tight">
        <p className="text-xs font-semibold text-white truncate">{store.name}</p>
        <p className="text-[11px] text-stone-400 truncate">{roleInfo?.label}</p>
      </div>
    </div>
  )
}

function Sidebar({ collapsed, onNavigate }) {
  const { role } = useSession()
  return (
    <nav className="flex-1 overflow-y-auto scrollbar-thin px-3 py-3 space-y-4" aria-label="Chức năng theo vai trò">
      {visibleNav(role).map((g) => (
        <div key={g.group}>
          {!collapsed && <p className="px-3 mb-1 text-[11px] font-semibold uppercase tracking-wider text-stone-500">{g.group}</p>}
          <ul className="space-y-0.5">
            {g.items.map((it) => (
              <li key={it.to + it.label}>
                <NavLink
                  to={it.to}
                  end={it.end}
                  target={it.external ? '_self' : undefined}
                  onClick={onNavigate}
                  title={collapsed ? it.label : undefined}
                  className={({ isActive }) =>
                    clsx(
                      'flex items-center gap-3 rounded-md px-3 h-9 text-sm transition-colors',
                      collapsed && 'justify-center px-0',
                      isActive && !it.external ? 'bg-primary text-white' : 'text-sidebar-ink/80 hover:bg-white/5 hover:text-white',
                    )
                  }
                >
                  <it.icon className="size-[18px] shrink-0" />
                  {!collapsed && <span className="flex-1 truncate">{it.label}</span>}
                  {!collapsed && it.external && <ExternalLink className="size-3.5 opacity-60" />}
                  {!collapsed && it.badge && (
                    <span className={clsx('num text-[11px] rounded-full px-1.5 min-w-5 text-center', it.badgeTone === 'danger' ? 'bg-danger text-white' : 'bg-white/10 text-white')}>{it.badge}</span>
                  )}
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  )
}

export default function AppLayout() {
  const { role, user, roleLabel, roleInfo, logout } = useSession()
  const { pathname } = useLocation()
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const [userOpen, setUserOpen] = useState(false)
  const [q, setQ] = useState('')
  const navigate = useNavigate()

  const submitSearch = (e) => {
    e.preventDefault()
    if (!q.trim()) return
    const v = q.trim().toUpperCase()
    if (v.startsWith('DH-') || /^DH\d/.test(v)) navigate(`/app/orders/${v}`)
    else navigate(`/app/orders?q=${encodeURIComponent(q.trim())}`)
  }

  // Chặn bề mặt/route không thuộc vai trò
  if (role === 'shipper') return <Navigate to="/shipper" replace />
  if (pathname.replace(/\/+$/, '') === '/app' && roleInfo && roleInfo.home !== '/app') return <Navigate to={roleInfo.home} replace />
  const allowed = canAccess(role, pathname)
  const showNotifs = canAccess(role, '/app/notifications')
  const notifs = showNotifs ? BUSINESS_NOTIFS.filter((n) => canAccess(role, n.to.split('?')[0])) : []

  return (
    <div className="flex h-full">
      {/* Sidebar desktop */}
      <aside className={clsx('hidden lg:flex flex-col bg-sidebar text-sidebar-ink transition-[width] duration-200', collapsed ? 'w-[72px]' : 'w-[248px]')}>
        <div className={clsx('h-14 flex items-center border-b border-white/10', collapsed ? 'justify-center' : 'px-5')}>
          <Logo dark compact={collapsed} />
        </div>
        <RoleStrip collapsed={collapsed} />
        <Sidebar collapsed={collapsed} />
        <button onClick={() => setCollapsed((c) => !c)} className="h-11 flex items-center gap-2 px-5 text-xs text-stone-400 hover:text-white border-t border-white/10">
          {collapsed ? <PanelLeftOpen className="size-4 mx-auto" /> : <><PanelLeftClose className="size-4" /> Thu gọn</>}
        </button>
      </aside>

      {/* Sidebar mobile */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-40">
          <div className="absolute inset-0 bg-ink/50" onClick={() => setMobileOpen(false)} />
          <aside className="absolute left-0 top-0 h-full w-[260px] bg-sidebar text-sidebar-ink flex flex-col">
            <div className="h-14 flex items-center justify-between px-5 border-b border-white/10">
              <Logo dark />
              <button onClick={() => setMobileOpen(false)} aria-label="Đóng menu"><X className="size-5" /></button>
            </div>
            <RoleStrip />
            <Sidebar onNavigate={() => setMobileOpen(false)} />
          </aside>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        {/* Topbar */}
        <header className="h-14 shrink-0 bg-surface border-b border-line flex items-center gap-3 px-4 lg:px-6">
          <button className="lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Mở menu"><Menu className="size-5" /></button>
          <form onSubmit={submitSearch} className="relative hidden md:block flex-1 max-w-md">
              <Search className="size-4 text-ink-subtle absolute left-3 top-1/2 -translate-y-1/2" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm mã đơn, SĐT khách…" className="w-full h-9 rounded-md border border-line bg-surface-muted pl-9 pr-3 text-sm outline-none focus:border-primary focus:bg-surface" />
            </form>
          <div className="ml-auto flex items-center gap-2">
            {showNotifs && (
              <div className="relative">
                <button onClick={() => setNotifOpen((o) => !o)} className="relative size-9 inline-flex items-center justify-center rounded-md hover:bg-canvas" aria-label="Thông báo">
                  <Bell className="size-[18px]" />
                  <span className="absolute top-1.5 right-1.5 size-2 rounded-full bg-danger ring-2 ring-surface" />
                </button>
                {notifOpen && (
                  <>
                    <div className="fixed inset-0 z-30" onClick={() => setNotifOpen(false)} />
                    <div className="absolute right-0 mt-2 w-96 z-40 bg-surface border border-line rounded-lg shadow-pop">
                      <div className="flex items-center justify-between px-4 py-3 border-b border-line">
                        <span className="font-semibold">Thông báo</span>
                        <Link to="/app/notifications" onClick={() => setNotifOpen(false)} className="text-xs text-info">Xem tất cả</Link>
                      </div>
                      <ul className="max-h-96 overflow-y-auto">
                        {notifs.map((n, i) => (
                          <li key={i}>
                            <Link to={n.to} onClick={() => setNotifOpen(false)} className="flex gap-3 px-4 py-3 hover:bg-surface-muted border-b border-line last:border-0">
                              <span className={clsx('mt-1.5 size-2 rounded-full shrink-0', { danger: 'bg-danger', warning: 'bg-warning', info: 'bg-info' }[n.tone])} />
                              <span className="flex-1 text-sm">{n.title}</span>
                              <span className="text-xs text-ink-subtle whitespace-nowrap">{n.time}</span>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </>
                )}
              </div>
            )}
            <div className="relative">
              <button onClick={() => setUserOpen((o) => !o)} className="flex items-center gap-2 rounded-md pl-1 pr-2 h-9 hover:bg-canvas">
                <Avatar name={user.name} size="sm" />
                <span className="hidden md:block text-left leading-tight">
                  <span className="block text-sm font-medium">{user.name}</span>
                  <span className="block text-[11px] text-ink-muted">{roleLabel}</span>
                </span>
                <ChevronDown className="size-4 text-ink-subtle" />
              </button>
              {userOpen && (
                <>
                  <div className="fixed inset-0 z-30" onClick={() => setUserOpen(false)} />
                  <div className="absolute right-0 mt-2 w-56 z-40 bg-surface border border-line rounded-lg shadow-pop py-1 text-sm">
                    <div className="px-4 py-2 border-b border-line">
                      <p className="font-medium truncate">{user.name}</p>
                      <p className="text-xs text-ink-muted truncate">{user.email || user.phone}</p>
                    </div>
                    <Link to="/change-password" onClick={() => setUserOpen(false)} className="w-full flex items-center gap-2 px-4 py-2 hover:bg-surface-muted"><KeyRound className="size-4" /> Đổi mật khẩu</Link>
                    <button onClick={() => { logout(); navigate('/login', { replace: true }) }} className="w-full flex items-center gap-2 px-4 py-2 hover:bg-surface-muted text-danger"><LogOut className="size-4" /> Đăng xuất</button>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto">
          <div className="max-w-[1440px] mx-auto p-4 lg:p-6">
            {/* key theo vai trò: đổi vai trò thì trang khởi tạo lại dữ liệu theo phạm vi mới */}
            <Fragment key={role}>{allowed ? <Outlet /> : <Forbidden />}</Fragment>
          </div>
        </main>
      </div>
    </div>
  )
}
