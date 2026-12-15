import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell, ChevronRight, Clock, HelpCircle, LogOut, MapPin, Phone, ShieldCheck, Star } from 'lucide-react'
import { Avatar, Badge, Button, ConfirmDialog, Switch, useToast } from '@/components/ui'
import { time } from '@/lib/format'
import { useSession } from '@/lib/session'
import { useOrders } from '@/modules/orders/store'
import { setDutyApi, useDelivery } from '../store'
import { MobileTopBar } from '../components/MobileBits'

export default function ShipperAccountPage() {
  const orders = useOrders()
  const navigate = useNavigate()
  const { logout: signOut, user } = useSession()
  const { shippers } = useDelivery()
  const toast = useToast()
  const me = shippers.find((s) => Number(s.id) === Number(user.id)) ?? user
  const [notify, setNotify] = useState(true)
  const [available, setAvailable] = useState(me.onDuty ?? true)
  const [logout, setLogout] = useState(false)
  const mine = orders.filter((o) => Number(o.shipperId) === Number(user.id))
  const delivered = mine.filter((o) => o.delivery === 'delivered').length
  const failed = mine.filter((o) => o.delivery === 'failed').length
  const km = mine.filter((o) => ['delivered', 'failed', 'delivering'].includes(o.delivery)).reduce((s, o) => s + (o.distanceKm ?? 0) * 2, 0)
  const rate = delivered + failed ? Math.round((delivered / (delivered + failed)) * 100) : 100

  return (
    <>
      <MobileTopBar title="Tài khoản" />
      <div className="p-4 space-y-3">
        <section className="rounded-xl bg-surface border border-line p-4 flex items-center gap-3">
          <Avatar name={me.name} size="lg" />
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-lg leading-tight">{me.name}</p>
            <p className="text-xs text-ink-muted num inline-flex items-center gap-1 mt-0.5">
              <Phone className="size-3" /> {me.phone}
            </p>
            <div className="flex items-center gap-1.5 mt-1.5">
              <Badge tone="info">Shipper</Badge>
              <Badge tone="neutral" dot={false} icon={Star}>
                4,9
              </Badge>
            </div>
          </div>
        </section>

        <section className="rounded-xl bg-surface border border-line p-4">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold">Lịch làm hôm nay</p>
            <Badge tone="fresh">Đang làm</Badge>
          </div>
          <div className="mt-3 space-y-2 text-sm">
            <p className="flex items-center gap-2">
              <Clock className="size-4 text-ink-subtle" /> {me.workHours} · bắt đầu <span className="num">{time(me.checkIn)}</span>
            </p>
            <p className="flex items-center gap-2">
              <MapPin className="size-4 text-ink-subtle" /> FreshMeat Hòa Lạc
            </p>
          </div>
          <div className="mt-3 pt-3 border-t border-line">
            <Switch checked={available} onChange={async (v) => { try { await setDutyApi(v); setAvailable(v); toast(v ? 'Đã bật nhận đơn mới' : 'Tạm ngưng nhận đơn mới') } catch (err) { toast(err.message, 'danger') } }} label="Sẵn sàng nhận đơn mới" />
          </div>
        </section>

        <section className="grid grid-cols-2 gap-3">
          <Stat label="Đã giao hôm nay" value={delivered} />
          <Stat label="Thất bại" value={failed} />
          <Stat label="Tỉ lệ thành công" value={`${rate}%`} />
          <Stat label="Quãng đường ước tính" value={`${km.toFixed(1)} km`} />
        </section>

        <section className="rounded-xl bg-surface border border-line divide-y divide-line">
          <div className="flex items-center gap-3 px-4 h-14">
            <Bell className="size-5 text-ink-muted" />
            <span className="flex-1 text-sm">Thông báo đơn mới</span>
            <Switch checked={notify} onChange={setNotify} />
          </div>
          {[
            [ShieldCheck, 'Đổi mật khẩu / mã PIN'],
            [HelpCircle, 'Hướng dẫn giao hàng tươi sống'],
            [Phone, 'Gọi cửa hàng: 024 3930 1122'],
          ].map(([Icon, label]) => (
            <button key={label} className="w-full flex items-center gap-3 px-4 h-14 text-left" onClick={() => toast(label)}>
              <Icon className="size-5 text-ink-muted" />
              <span className="flex-1 text-sm">{label}</span>
              <ChevronRight className="size-4 text-ink-subtle" />
            </button>
          ))}
        </section>

        <Button size="touch" variant="danger" block icon={LogOut} onClick={() => setLogout(true)}>
          Đăng xuất
        </Button>
        <p className="text-center text-[11px] text-ink-subtle">FreshMeat Shipper · phiên bản 1.0.0</p>
      </div>
      <ConfirmDialog
        open={logout}
        onClose={() => setLogout(false)}
        onConfirm={() => {
          setLogout(false)
          signOut()
          navigate('/login', { replace: true })
        }}
        title="Đăng xuất?"
        description="Hãy nộp hết COD đang giữ trước khi kết thúc ngày làm."
        confirmLabel="Đăng xuất"
        danger
      />
    </>
  )
}

function Stat({ label, value }) {
  return (
    <div className="rounded-xl bg-surface border border-line p-3">
      <p className="text-xs text-ink-muted">{label}</p>
      <p className="num text-xl font-bold mt-0.5">{value}</p>
    </div>
  )
}
