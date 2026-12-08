import clsx from 'clsx'
import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { ArrowLeft, Clock, LogOut, PauseCircle, Receipt, RotateCcw, ShoppingCart, Wallet } from 'lucide-react'
import { usePos } from '@/lib/pos'
import { useSession } from '@/lib/session'
import Logo from '@/components/Logo'
import Forbidden from '@/components/Forbidden'
import { canUseSurface } from '@/app/navigation'

const TABS = [
  { to: '/pos', label: 'Bán hàng', icon: ShoppingCart, end: true },
  { to: '/pos/held', label: 'Hóa đơn treo', icon: PauseCircle },
  { to: '/pos/returns', label: 'Đổi trả', icon: RotateCcw },
  { to: '/pos/shift/current', label: 'Thu / chi ca', icon: Wallet },
  { to: '/pos/shift/close', label: 'Đóng ca', icon: Receipt },
]

export default function PosLayout() {
  const { shift, heldBills } = usePos()
  const { store, role, user, logout } = useSession()
  const navigate = useNavigate()
  const [now, setNow] = useState(new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30000)
    return () => clearInterval(t)
  }, [])
  if (!canUseSurface(role, 'pos'))
    return (
      <div className="h-full flex flex-col bg-canvas">
        <Forbidden standalone />
      </div>
    )
  return (
    <div className="h-full flex flex-col bg-canvas">
      <header className="h-14 shrink-0 bg-sidebar text-sidebar-ink flex items-center gap-4 px-4">
        <Link to="/app" className="inline-flex items-center gap-1.5 text-xs text-stone-400 hover:text-white" title="Về back-office">
          <ArrowLeft className="size-4" />
        </Link>
        <Logo dark compact />
        <div className="leading-tight">
          <p className="text-sm font-semibold text-white">{store.name}</p>
          <p className="text-[11px] text-stone-400">{shift ? `${shift.counter} · Ca #${shift.number} · ${shift.staff}` : 'Chưa mở ca'}</p>
        </div>
        <nav className="flex items-center gap-1 ml-4">
          {TABS.map((t) => (
            <NavLink key={t.to} to={t.to} end={t.end} className={({ isActive }) => clsx('relative inline-flex items-center gap-2 h-10 px-3 rounded-md text-sm', isActive ? 'bg-white/10 text-white' : 'text-stone-400 hover:text-white')}>
              <t.icon className="size-4" />
              <span className="hidden xl:inline">{t.label}</span>
              {t.to === '/pos/held' && heldBills.length > 0 && <span className="num text-[10px] bg-warning text-white rounded-full px-1.5">{heldBills.length}</span>}
            </NavLink>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-4">
          <span className={clsx('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium', shift ? 'bg-fresh/20 text-emerald-300' : 'bg-danger/20 text-red-300')}>
            <span className={clsx('size-1.5 rounded-full', shift ? 'bg-emerald-400' : 'bg-red-400')} />
            {shift ? 'Ca đang mở' : 'Chưa mở ca'}
          </span>
          <span className="num inline-flex items-center gap-1.5 text-sm text-stone-300">
            <Clock className="size-4" />
            {now.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
          </span>
          <span className="hidden lg:inline text-sm text-stone-300">{user.name}</span>
          <button onClick={() => { logout(); navigate('/login', { replace: true }) }} className="inline-flex items-center gap-1.5 h-9 px-2 rounded-md text-stone-400 hover:text-white hover:bg-white/10" title="Đăng xuất" aria-label="Đăng xuất">
            <LogOut className="size-4" />
          </button>
        </div>
      </header>
      <main className="flex-1 min-h-0">
        <Outlet />
      </main>
    </div>
  )
}
