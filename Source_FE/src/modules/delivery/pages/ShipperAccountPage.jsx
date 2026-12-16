import clsx from 'clsx'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Bell, CheckCheck, ChevronRight, Clock, HelpCircle, LogOut, MapPin, Phone, ShieldCheck, Truck } from 'lucide-react'
import { Avatar, Badge, Button, ConfirmDialog, Switch, useToast } from '@/components/ui'
import { dateTime, time } from '@/lib/format'
import { useSession } from '@/lib/session'
import { useOrders } from '@/modules/orders/store'
import {
  markAllDeliveryNotificationsReadApi,
  markDeliveryNotificationReadApi,
  setDutyApi,
  useDelivery,
} from '../store'
import { BottomSheet, MobileTopBar } from '../components/MobileBits'

export default function ShipperAccountPage() {
  const orders = useOrders()
  const navigate = useNavigate()
  const { logout: signOut, user, store } = useSession()
  const { profile, storeInfo, stats, notifications } = useDelivery()
  const toast = useToast()
  const me = profile ?? user
  const activeStore = storeInfo ?? store
  const [dutyBusy, setDutyBusy] = useState(false)
  const [logout, setLogout] = useState(false)
  const [guideOpen, setGuideOpen] = useState(false)

  const mine = orders.filter((o) => Number(o.shipperId) === Number(me.id))
  const deliveredCount = stats?.deliveredTotal ?? mine.filter((o) => o.delivery === 'delivered').length
  const failedCount = stats?.failedTotal ?? mine.filter((o) => o.delivery === 'failed').length
  const rate = stats?.successRate ?? (deliveredCount + failedCount ? Math.round((deliveredCount / (deliveredCount + failedCount)) * 100) : 100)
  const available = me.onDuty ?? true
  const unreadCount = notifications.filter((n) => !n.isRead).length

  const toggleDuty = async (v) => {
    setDutyBusy(true)
    try {
      await setDutyApi(v)
      toast(v ? 'Đã bật nhận đơn mới' : 'Tạm ngưng nhận đơn mới')
    } catch (err) {
      toast(err.message, 'danger')
    } finally {
      setDutyBusy(false)
    }
  }

  const openNotif = async (n) => {
    try {
      if (!n.isRead) await markDeliveryNotificationReadApi(n.id)
    } catch { /* ignore mark read failure */ }
    if (n.linkUrl?.startsWith('/shipper')) navigate(n.linkUrl)
  }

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
            <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
              <Badge tone="info">Shipper</Badge>
              {me.vehicle && (
                <Badge tone="neutral" dot={false} icon={Truck}>
                  {me.vehicle}
                </Badge>
              )}
            </div>
          </div>
        </section>

        <section className="rounded-xl bg-surface border border-line p-4">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold">Lịch làm hôm nay</p>
            <Badge tone={available ? 'fresh' : 'neutral'}>{available ? 'Đang làm' : 'Tạm nghỉ'}</Badge>
          </div>
          <div className="mt-3 space-y-2 text-sm">
            <p className="flex items-center gap-2">
              <Clock className="size-4 text-ink-subtle shrink-0" />
              <span>
                {activeStore.hours ?? '05:00 – 20:00'}
                {me.lastLoginAt ? (
                  <> · đăng nhập <span className="num">{time(me.lastLoginAt)}</span></>
                ) : null}
              </span>
            </p>
            <p className="flex items-start gap-2">
              <MapPin className="size-4 text-ink-subtle shrink-0 mt-0.5" />
              <span>
                <span className="font-medium">{activeStore.name}</span>
                {activeStore.address && <span className="block text-xs text-ink-muted">{activeStore.address}</span>}
              </span>
            </p>
          </div>
          <div className="mt-3 pt-3 border-t border-line">
            <Switch checked={available} disabled={dutyBusy} onChange={toggleDuty} label="Sẵn sàng nhận đơn mới" />
          </div>
        </section>

        <section className="grid grid-cols-3 gap-3">
          <Stat label="Đã giao" value={deliveredCount} hint={stats ? `${stats.deliveredToday} hôm nay` : undefined} />
          <Stat label="Thất bại" value={failedCount} hint={stats ? `${stats.failedToday} hôm nay` : undefined} />
          <Stat label="Thành công" value={`${rate}%`} hint={stats?.avgDeliveryMin > 0 ? `TB ${stats.avgDeliveryMin} phút` : undefined} />
        </section>

        <section className="rounded-xl bg-surface border border-line">
          <div className="px-4 py-3 border-b border-line flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Bell className="size-4 text-ink-muted" />
              <p className="text-sm font-semibold">Thông báo từ cửa hàng</p>
              {unreadCount > 0 && <Badge tone="info" dot={false}>{unreadCount}</Badge>}
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => markAllDeliveryNotificationsReadApi().catch(() => {})}
                className="text-xs text-primary inline-flex items-center gap-1"
              >
                <CheckCheck className="size-3.5" /> Đã đọc hết
              </button>
            )}
          </div>
          {notifications.length === 0 ? (
            <p className="px-4 py-4 text-xs text-ink-muted text-center">Chưa có thông báo mới.</p>
          ) : (
            <ul className="divide-y divide-line max-h-60 overflow-y-auto">
              {notifications.map((n) => (
                <li key={n.id}>
                  <button
                    type="button"
                    onClick={() => openNotif(n)}
                    className={clsx('w-full text-left px-4 py-3 flex items-start gap-2.5', !n.isRead && 'bg-info-soft/40')}
                  >
                    <span className={clsx('mt-1.5 size-2 rounded-full shrink-0', n.isRead ? 'bg-line' : 'bg-info')} />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium leading-snug">{n.title}</p>
                      {n.body && <p className="text-xs text-ink-muted truncate mt-0.5">{n.body}</p>}
                      <p className="text-[11px] text-ink-subtle num mt-0.5">{dateTime(n.createdAt)}</p>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-xl bg-surface border border-line divide-y divide-line">
          <Link to="/change-password" className="w-full flex items-center gap-3 px-4 h-14 text-left">
            <ShieldCheck className="size-5 text-ink-muted" />
            <span className="flex-1 text-sm">Đổi mật khẩu / mã PIN</span>
            <ChevronRight className="size-4 text-ink-subtle" />
          </Link>
          <button type="button" className="w-full flex items-center gap-3 px-4 h-14 text-left" onClick={() => setGuideOpen(true)}>
            <HelpCircle className="size-5 text-ink-muted" />
            <span className="flex-1 text-sm">Hướng dẫn giao hàng tươi sống</span>
            <ChevronRight className="size-4 text-ink-subtle" />
          </button>
          <a href={`tel:${String(activeStore.phone ?? '').replace(/\s/g, '')}`} className="w-full flex items-center gap-3 px-4 h-14 text-left">
            <Phone className="size-5 text-ink-muted" />
            <span className="flex-1 text-sm">Gọi cửa hàng: <span className="num font-medium">{activeStore.phone}</span></span>
            <ChevronRight className="size-4 text-ink-subtle" />
          </a>
        </section>

        <Button size="touch" variant="danger" block icon={LogOut} onClick={() => setLogout(true)}>
          Đăng xuất
        </Button>
        <p className="text-center text-[11px] text-ink-subtle">FreshMeat Shipper · {activeStore.name}</p>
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
      <BottomSheet open={guideOpen} onClose={() => setGuideOpen(false)} title="Quy chuẩn giao hàng tươi sống">
        <ul className="space-y-2.5 text-sm text-ink-muted list-disc pl-5">
          <li>Kiểm tra đúng tem đơn hàng, số kiện và túi giữ lạnh trước khi rời cửa hàng.</li>
          <li>Giữ thời gian giao hàng tươi dưới 60 phút kể từ lúc nhận hàng.</li>
          <li>Luôn chụp ảnh bằng chứng khi hoàn tất giao và xác nhận đúng số tiền COD thu được.</li>
          <li>Nếu khách từ chối nhận hoặc giao thất bại, giữ lạnh và mang hàng về cửa hàng trong ngày.</li>
        </ul>
      </BottomSheet>
    </>
  )
}

function Stat({ label, value, hint }) {
  return (
    <div className="rounded-xl bg-surface border border-line p-3">
      <p className="text-xs text-ink-muted">{label}</p>
      <p className="num text-xl font-bold mt-0.5">{value}</p>
      {hint && <p className="text-[11px] text-ink-subtle mt-0.5 num">{hint}</p>}
    </div>
  )
}
