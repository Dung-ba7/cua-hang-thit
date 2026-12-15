import clsx from 'clsx'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Banknote, Bell, BellOff, CheckCheck, Mail, MailOpen, PackageMinus, Printer, Save, ShoppingBag, Truck, UserCog } from 'lucide-react'
import { Badge, Button, Card, CardHeader, EmptyState, Field, IconButton, Input, PageHeader, Switch, Tabs, useToast } from '@/components/ui'
import { date, time } from '@/lib/format'
import { CHANNELS, CHANNEL_DEFAULTS, NOTIF_CATEGORIES, RECIPIENTS, SYS_NOTIF_CATEGORIES } from '../mocks'
import { useSession } from '@/lib/session'
import { markAllNotificationsRead, markNotificationRead, useNotifications } from '../store'

const CAT_ICON = { order_new: ShoppingBag, delivery: Truck, low_stock: PackageMinus, cod: Banknote, device: Printer, account: UserCog }
const TONE_BG = { info: 'bg-info-soft text-info', warning: 'bg-warning-soft text-warning', danger: 'bg-danger-soft text-danger' }
const catOf = (id) => [...NOTIF_CATEGORIES, ...SYS_NOTIF_CATEGORIES].find((c) => c.id === id)

function Inbox({ items, setItems, categories }) {
  const navigate = useNavigate()
  const [cat, setCat] = useState('all')
  const [unreadOnly, setUnreadOnly] = useState(false)
  const rows = useMemo(() => items.filter((n) => (cat === 'all' || n.cat === cat) && (!unreadOnly || !n.read)).sort((a, b) => b.at.localeCompare(a.at)), [items, cat, unreadOnly])
  const unread = (c) => items.filter((n) => !n.read && (c === 'all' || n.cat === c)).length
  const toggle = (id) => { markNotificationRead(id).catch(() => {}); setItems((l) => l.map((n) => (n.id === id ? { ...n, read: true } : n))) }
  const open = (n) => {
    markNotificationRead(n.id).catch(() => {})
    setItems((l) => l.map((x) => (x.id === n.id ? { ...x, read: true } : x)))
    navigate(n.to)
  }

  return (
    <div className="grid lg:grid-cols-[240px_minmax(0,1fr)] gap-6">
      <Card padded={false} className="h-fit">
        <nav className="p-2">
          {[{ id: 'all', label: 'Tất cả', tone: 'neutral' }, ...categories].map((c) => {
            const Icon = CAT_ICON[c.id] ?? Bell
            const u = unread(c.id)
            return (
              <button key={c.id} onClick={() => setCat(c.id)} className={clsx('w-full flex items-center gap-2.5 rounded-md px-3 h-9 text-sm text-left', cat === c.id ? 'bg-primary-soft text-primary font-medium' : 'text-ink-muted hover:bg-canvas hover:text-ink')}>
                <Icon className="size-4 shrink-0" />
                <span className="flex-1 truncate">{c.label}</span>
                {u > 0 && <span className={clsx('num text-[11px] rounded-full px-1.5 min-w-5 text-center', cat === c.id ? 'bg-primary text-white' : 'bg-canvas text-ink')}>{u}</span>}
              </button>
            )
          })}
        </nav>
      </Card>
      <Card padded={false}>
        <div className="flex items-center justify-between px-5 py-3 border-b border-line">
          <span className="text-sm font-medium">{cat === 'all' ? 'Tất cả thông báo' : catOf(cat).label} <span className="text-ink-subtle num">({rows.length})</span></span>
          <Switch checked={unreadOnly} onChange={setUnreadOnly} label="Chỉ chưa đọc" />
        </div>
        {rows.length === 0 ? (
          <EmptyState icon={BellOff} title={unreadOnly ? 'Đã đọc hết' : 'Chưa có thông báo'} description={unreadOnly ? 'Không còn thông báo chưa đọc trong mục này.' : 'Thông báo mới sẽ xuất hiện tại đây.'} />
        ) : (
          <ul>
            {rows.map((n, i) => {
              const c = catOf(n.cat)
              const Icon = CAT_ICON[n.cat]
              const day = n.at.slice(0, 10)
              const header = i === 0 || rows[i - 1].at.slice(0, 10) !== day
              return (
                <li key={n.id}>
                  {header && <div className="px-5 py-1.5 bg-surface-muted border-b border-line text-[11px] font-semibold uppercase tracking-wide text-ink-subtle">{day === '2026-12-03' ? 'Hôm nay' : day === '2026-12-02' ? 'Hôm qua' : date(day)}</div>}
                  <div className={clsx('group flex gap-3 px-5 py-3.5 border-b border-line last:border-0', !n.read && 'bg-info-soft/30')}>
                    <span className={clsx('size-9 rounded-full flex items-center justify-center shrink-0', TONE_BG[c.tone])}><Icon className="size-4" /></span>
                    <button onClick={() => open(n)} className="flex-1 min-w-0 text-left">
                      <span className="flex items-center gap-2">
                        {!n.read && <span className="size-2 rounded-full bg-primary shrink-0" aria-label="Chưa đọc" />}
                        <span className={clsx('text-sm', n.read ? 'text-ink-muted' : 'font-semibold text-ink')}>{n.title}</span>
                      </span>
                      <span className="block text-xs text-ink-muted mt-0.5">{n.body}</span>
                      <span className="flex items-center gap-2 mt-1.5">
                        <Badge tone={c.tone} dot={false} className="!text-[10px]">{c.label}</Badge>
                      </span>
                    </button>
                    <div className="flex flex-col items-end gap-1">
                      <span className="num text-xs text-ink-subtle">{time(n.at)}</span>
                      <IconButton size="sm" icon={n.read ? Mail : MailOpen} label={n.read ? 'Đánh dấu chưa đọc' : 'Đánh dấu đã đọc'} onClick={() => toggle(n.id)} className="opacity-60 group-hover:opacity-100" />
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </Card>
    </div>
  )
}

function ChannelSettings() {
  const toast = useToast()
  const [cfg, setCfg] = useState(CHANNEL_DEFAULTS)
  const [quiet, setQuiet] = useState({ on: true, from: '22:00', to: '05:00' })
  const [digest, setDigest] = useState(true)
  const set = (cat, ch, v) => setCfg((c) => ({ ...c, [cat]: { ...c[cat], [ch]: v } }))
  return (
    <div className="space-y-6">
      <Card padded={false}>
        <div className="px-5 py-4 border-b border-line">
          <h3 className="text-base font-semibold">Kênh nhận theo loại thông báo</h3>
          <p className="text-xs text-ink-muted">Áp dụng cho nhân viên nội bộ.</p>
        </div>
        <div className="overflow-x-auto scrollbar-thin">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-surface-muted border-b border-line text-xs text-ink-muted">
                <th className="text-left font-medium px-5 py-2.5">Loại thông báo</th>
                <th className="text-left font-medium px-3 py-2.5">Người nhận</th>
                {CHANNELS.map((c) => <th key={c.id} className="font-medium px-3 py-2.5 text-center">{c.label}</th>)}
              </tr>
            </thead>
            <tbody>
              {NOTIF_CATEGORIES.map((c) => {
                const Icon = CAT_ICON[c.id]
                return (
                  <tr key={c.id} className="border-b border-line last:border-0">
                    <td className="px-5 py-3"><span className="flex items-center gap-2"><span className={clsx('size-7 rounded-md flex items-center justify-center', TONE_BG[c.tone])}><Icon className="size-3.5" /></span>{c.label}</span></td>
                    <td className="px-3 py-3"><span className="flex flex-wrap gap-1">{RECIPIENTS[c.id].map((r) => <Badge key={r} dot={false}>{r}</Badge>)}</span></td>
                    {CHANNELS.map((ch) => (
                      <td key={ch.id} className="px-3 py-3 text-center">
                        <span className="inline-flex" title={ch.id === 'app' ? 'Luôn bật trong ứng dụng' : undefined}>
                          <Switch checked={cfg[c.id][ch.id]} disabled={ch.id === 'app'} onChange={(v) => set(c.id, ch.id, v)} />
                        </span>
                      </td>
                    ))}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Card>
      <div className="grid md:grid-cols-2 gap-6">
        <Card>
          <CardHeader title="Giờ không làm phiền" subtitle="Tắt đẩy/SMS/Zalo trong khung giờ này" actions={<Switch checked={quiet.on} onChange={(v) => setQuiet({ ...quiet, on: v })} />} />
          <div className="grid grid-cols-2 gap-3">
            <Field label="Từ"><Input type="time" value={quiet.from} disabled={!quiet.on} onChange={(e) => setQuiet({ ...quiet, from: e.target.value })} className="num" /></Field>
            <Field label="Đến"><Input type="time" value={quiet.to} disabled={!quiet.on} onChange={(e) => setQuiet({ ...quiet, to: e.target.value })} className="num" /></Field>
          </div>
          <p className="text-xs text-ink-muted mt-3">Cảnh báo <span className="font-medium text-danger">COD quá hạn nộp</span> luôn được gửi ngay, kể cả trong giờ không làm phiền.</p>
        </Card>
        <Card>
          <CardHeader title="Bản tin tổng hợp" subtitle="Email tóm tắt cuối ngày cho Chủ tiệm" actions={<Switch checked={digest} onChange={setDigest} />} />
          <p className="text-sm text-ink-muted">Gửi lúc <span className="num font-medium text-ink">21:00</span>: doanh thu, đơn hủy/thất bại, sản phẩm sắp hết hàng và COD chưa nộp.</p>
        </Card>
      </div>
      <div className="flex justify-end">
        <Button icon={Save} onClick={() => toast('Đã lưu cài đặt kênh thông báo')}>Lưu cài đặt</Button>
      </div>
    </div>
  )
}

export default function Notifications() {
  const toast = useToast()
  const [tab, setTab] = useState('inbox')
  const { can } = useSession()
  const notificationState = useNotifications()
  // Quản trị hệ thống nhận cảnh báo hệ thống (thiết bị, tài khoản nhân viên) và cấu hình kênh nhận.
  // Staff / Shipper chỉ nhận thông báo thuộc các trang mình được vào.
  const isOwner = can('store.config')
  const [readIds, setReadIds] = useState(() => new Set())
  const items = useMemo(() => notificationState.items.map((n) => ({ id: n.id, cat: n.category, title: n.title, body: n.body, to: n.link || '/app/notifications', read: n.read || readIds.has(n.id), at: n.createdAt, tone: ['low_stock', 'cod'].includes(n.category) ? 'warning' : 'info' })), [notificationState.items, readIds])
  const setItems = (updater) => {
    const updated = typeof updater === 'function' ? updater(items) : updater
    setReadIds((current) => new Set([...current, ...updated.filter((n) => n.read).map((n) => n.id)]))
  }
  const categories = [...NOTIF_CATEGORIES, ...SYS_NOTIF_CATEGORIES].filter((c) => items.some((n) => n.cat === c.id))
  const canConfig = isOwner
  const unread = items.filter((n) => !n.read).length
  return (
    <>
      <PageHeader
        title="Thông báo"
        breadcrumbs={[{ label: 'Quản lý cửa hàng' }, { label: 'Thông báo' }]}
        subtitle={isOwner ? 'Đơn mới, giao hàng, tồn kho, tiền COD; cảnh báo thiết bị và tài khoản nhân viên.' : 'Đơn mới, giao hàng và tồn kho.'}
        actions={tab === 'inbox' && <Button variant="secondary" icon={CheckCheck} disabled={!unread} onClick={async () => { try { await markAllNotificationsRead(); setItems((l) => l.map((n) => ({ ...n, read: true }))); toast(`Đã đánh dấu ${unread} thông báo là đã đọc`) } catch (err) { toast(err.message, 'danger') } }}>Đánh dấu tất cả đã đọc</Button>}
      />
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'inbox', label: 'Hộp thông báo', count: unread, content: <Inbox items={items} setItems={setItems} categories={categories} /> },
          canConfig && { id: 'settings', label: 'Cài đặt kênh', content: <ChannelSettings /> },
        ].filter(Boolean)}
      />
    </>
  )
}
