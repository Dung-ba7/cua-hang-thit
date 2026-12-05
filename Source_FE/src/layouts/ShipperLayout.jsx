import clsx from 'clsx'
import { NavLink, Outlet } from 'react-router-dom'
import { Banknote, ListChecks, Map, User } from 'lucide-react'
import { useSession } from '@/lib/session'
import { canUseSurface } from '@/app/navigation'
import Forbidden from '@/components/Forbidden'

const TABS = [
  { to: '/shipper', label: 'Đơn', icon: ListChecks, end: true },
  { to: '/shipper/map', label: 'Bản đồ', icon: Map },
  { to: '/shipper/cod', label: 'COD', icon: Banknote },
  { to: '/shipper/account', label: 'Tài khoản', icon: User },
]

/** Khung mobile cho app shipper (hiển thị như điện thoại trên desktop) */
export default function ShipperLayout() {
  const { role } = useSession()
  if (!canUseSurface(role, 'shipper'))
    return (
      <div className="min-h-full bg-canvas flex flex-col">
        <Forbidden standalone />
      </div>
    )
  return (
    <div className="min-h-full bg-stone-200 flex justify-center">
      <div className="relative w-full max-w-[420px] min-h-full bg-canvas flex flex-col shadow-modal">
        <main className="flex-1 pb-20">
          <Outlet />
        </main>
        <nav className="fixed bottom-0 w-full max-w-[420px] bg-surface border-t border-line grid grid-cols-4 h-16 z-20">
          {TABS.map((t) => (
            <NavLink key={t.to} to={t.to} end={t.end} className={({ isActive }) => clsx('flex flex-col items-center justify-center gap-1 text-[11px] font-medium', isActive ? 'text-primary' : 'text-ink-muted')}>
              <t.icon className="size-5" />
              {t.label}
            </NavLink>
          ))}
        </nav>
      </div>
    </div>
  )
}
