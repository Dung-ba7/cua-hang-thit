import { LogOut, Mail, Store, User } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useSession } from '@/lib/session'

export default function ShipperAccount() {
  const { user, roleLabel, store, logout } = useSession()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <section className="p-4 space-y-4" aria-label="Tài khoản shipper">
      <h1 className="text-xl font-semibold text-ink">Tài khoản</h1>
      <div className="rounded-lg border border-line bg-surface p-4 space-y-4">
        <div className="flex items-start gap-3">
          <User className="size-5 text-ink-muted shrink-0" aria-hidden="true" />
          <div>
            <p className="font-medium text-ink">{user.name}</p>
            <p className="text-sm text-ink-muted">{roleLabel}</p>
          </div>
        </div>
        <div className="flex items-start gap-3 text-sm text-ink-muted">
          <Mail className="size-5 shrink-0" aria-hidden="true" />
          <span className="break-all">{user.email}</span>
        </div>
        <div className="flex items-start gap-3 text-sm text-ink-muted">
          <Store className="size-5 shrink-0" aria-hidden="true" />
          <span>{store.name}</span>
        </div>
      </div>
      <button
        type="button"
        onClick={handleLogout}
        className="w-full min-h-12 flex items-center justify-center gap-2 rounded-lg border border-danger text-danger font-medium bg-surface hover:bg-danger/5"
      >
        <LogOut className="size-5" aria-hidden="true" />
        Đăng xuất
      </button>
    </section>
  )
}
