// Tài khoản khách: đơn hàng, sổ địa chỉ, thông tin cá nhân (?tab=don-hang | dia-chi | thong-tin).
import { useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { LogOut, Package, MapPin, UserRound, ChevronRight, Plus, Pencil, Trash2, Star, Truck, Store } from 'lucide-react'
import { Badge, Button, Card, ChoiceCard, EmptyState, Field, Input, Modal, Select, useToast, clsx } from '@/components/ui'
import { MaterialIcon } from '@/components/MaterialIcon'
import { StatusBadge } from '@/components/shop'
import { useOrders, ordersOf, orderTotal, useSyncCustomerOrders } from '@/lib/orders'
import { useCustomer, logout, updateProfile, saveAddress, deleteAddress, setDefaultAddress } from '@/lib/session'
import { money, dateTime, dayMonth, normalizePhone, isPhone } from '@/lib/format'
import { productOf } from '@/lib/catalog'
import { ZONES } from '@/mocks/shop'

const TABS = [
  { id: 'don-hang', label: 'Đơn hàng', icon: Package },
  { id: 'dia-chi', label: 'Địa chỉ', icon: MapPin },
  { id: 'thong-tin', label: 'Thông tin', icon: UserRound },
]
const LABELS = ['Nhà', 'Công ty', 'Khác']
const fmtPhone = (p) => normalizePhone(p).replace(/^(\d{4})(\d{3})(\d+)$/, '$1 $2 $3')
const zoneName = (id) => ZONES.find((z) => z.id === id)?.name ?? '—'

// ===== Đơn hàng =====
function OrdersTab({ me }) {
  useSyncCustomerOrders(me.phone)
  const orders = ordersOf(useOrders(), me.phone)
  if (!orders.length) {
    return (
      <Card>
        <EmptyState icon={Package} title="Chưa có đơn hàng" description="Các đơn đặt bằng số điện thoại của bạn sẽ hiện ở đây." action={<Button to="/san-pham">Mua sắm ngay</Button>} />
      </Card>
    )
  }
  return (
    <ul className="space-y-3">
      {orders.map((o) => {
        const count = o.lines.reduce((s, l) => s + l.qty, 0)
        return (
          <li key={o.id}>
            <Link to={`/don-hang/${o.id}`} className="block rounded-xl border border-line bg-white p-4 shadow-card transition-shadow hover:shadow-pop">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="num font-bold">{o.id}</span>
                  <StatusBadge status={o.status} />
                </div>
                <span className="text-xs text-ink-subtle">{dateTime(o.createdAt)}</span>
              </div>
              <div className="mt-3 flex items-center gap-3">
                <div className="flex -space-x-2">
                  {o.lines.slice(0, 3).map((l, i) => (
                    <span key={i} className="grid size-9 place-items-center rounded-full border-2 border-white bg-cream text-ink-muted" aria-hidden>
                      <MaterialIcon name={productOf(l.productId)?.image ?? 'restaurant'} className="size-5" />
                    </span>
                  ))}
                </div>
                <div className="min-w-0 flex-1 text-sm text-ink-muted">
                  <p>{count} sản phẩm</p>
                  <p className="inline-flex items-center gap-1 text-xs">
                    {o.fulfillment === 'pickup' ? <Store className="size-3.5" /> : <Truck className="size-3.5" />}
                    {o.fulfillment === 'pickup' ? 'Nhận tại cửa hàng' : 'Giao tận nơi'} · <span className="num">{dayMonth(`${o.date}T12:00:00`)} {o.slot}</span>
                  </p>
                </div>
                <span className="num font-bold text-primary">{money(orderTotal(o))}</span>
                <ChevronRight className="size-4 shrink-0 text-ink-subtle" />
              </div>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}

// ===== Địa chỉ =====
function AddressModal({ initial, me, onClose }) {
  const toast = useToast()
  const editing = !!initial?.id
  const [form, setForm] = useState(() => ({
    label: initial?.label ?? 'Nhà',
    receiver: initial?.receiver ?? me.name ?? '',
    phone: initial?.phone ?? me.phone ?? '',
    street: initial?.street ?? '',
    zoneId: initial?.zoneId ?? '',
    isDefault: initial?.isDefault ?? me.addresses.length === 0,
  }))
  const [tried, setTried] = useState(false)
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }))

  const errors = {}
  if (!form.receiver.trim()) errors.receiver = 'Vui lòng nhập tên người nhận'
  if (!isPhone(form.phone)) errors.phone = 'Số điện thoại gồm 10 số, bắt đầu bằng 0'
  if (!form.street.trim()) errors.street = 'Vui lòng nhập số nhà, tên đường'
  if (!form.zoneId) errors.zoneId = 'Vui lòng chọn khu vực'
  const err = (k) => (tried ? errors[k] : undefined)
  const lockDefault = !!initial?.isDefault || me.addresses.length === 0

  const save = (e) => {
    e?.preventDefault()
    setTried(true)
    if (Object.keys(errors).length) return
    saveAddress({
      ...(editing && { id: initial.id }),
      label: form.label,
      receiver: form.receiver.trim(),
      phone: normalizePhone(form.phone),
      street: form.street.trim(),
      zoneId: form.zoneId,
      isDefault: lockDefault || form.isDefault,
    })
    toast(editing ? 'Đã cập nhật địa chỉ' : 'Đã thêm địa chỉ')
    onClose()
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={editing ? 'Sửa địa chỉ' : 'Thêm địa chỉ'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Hủy</Button>
          <Button onClick={save}>Lưu địa chỉ</Button>
        </>
      }
    >
      <form onSubmit={save} noValidate className="space-y-4">
        <div>
          <p className="mb-1.5 text-sm font-medium">Loại địa chỉ</p>
          <div className="flex gap-2">
            {LABELS.map((l) => <ChoiceCard key={l} checked={form.label === l} onClick={() => setForm((f) => ({ ...f, label: l }))} className="px-4 font-medium">{l}</ChoiceCard>)}
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Người nhận" required error={err('receiver')}>
            <Input value={form.receiver} onChange={set('receiver')} autoComplete="name" invalid={!!err('receiver')} />
          </Field>
          <Field label="Số điện thoại" required error={err('phone')}>
            <Input value={form.phone} onChange={set('phone')} inputMode="tel" autoComplete="tel" invalid={!!err('phone')} />
          </Field>
        </div>
        <Field label="Địa chỉ" required error={err('street')}>
          <Input value={form.street} onChange={set('street')} placeholder="Số nhà, tên đường, phường" autoComplete="street-address" invalid={!!err('street')} />
        </Field>
        <Field label="Khu vực" required error={err('zoneId')} hint="Cửa hàng giao trong bán kính ~5 km quanh Hoà Lạc">
          <Select value={form.zoneId} onChange={set('zoneId')} className={clsx(err('zoneId') && 'border-danger')}>
            <option value="">Chọn khu vực…</option>
            {ZONES.map((z) => <option key={z.id} value={z.id}>{z.name} — phí {money(z.fee)}</option>)}
          </Select>
        </Field>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={lockDefault || form.isDefault} disabled={lockDefault} onChange={set('isDefault')} className="size-4 accent-primary" />
          Đặt làm địa chỉ mặc định
        </label>
        <button type="submit" hidden aria-hidden />
      </form>
    </Modal>
  )
}

function AddressesTab({ me }) {
  const toast = useToast()
  const [editing, setEditing] = useState(null) // null | {} (thêm) | địa chỉ
  const [removing, setRemoving] = useState(null)
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-ink-muted">{me.addresses.length} địa chỉ đã lưu</p>
        <Button size="sm" onClick={() => setEditing({})}><Plus className="size-4" /> Thêm địa chỉ</Button>
      </div>
      {me.addresses.length === 0 ? (
        <Card>
          <EmptyState icon={MapPin} title="Chưa có địa chỉ" description="Lưu địa chỉ để đặt hàng nhanh hơn." action={<Button variant="soft" onClick={() => setEditing({})}><Plus className="size-4" /> Thêm địa chỉ</Button>} />
        </Card>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {me.addresses.map((a) => (
            <li key={a.id}>
              <Card className={clsx('flex h-full flex-col p-4', a.isDefault && 'border-primary/40')}>
                <div className="flex items-center gap-1.5">
                  <Badge tone="neutral">{a.label}</Badge>
                  {a.isDefault && <Badge tone="fresh">Mặc định</Badge>}
                </div>
                <p className="mt-2 font-semibold">{a.receiver} <span className="num font-normal text-ink-muted">· {fmtPhone(a.phone)}</span></p>
                <p className="text-sm text-ink-muted">{a.street}, {zoneName(a.zoneId)}</p>
                <div className="mt-auto flex flex-wrap gap-1 pt-3">
                  <Button size="sm" variant="ghost" onClick={() => setEditing(a)}><Pencil className="size-3.5" /> Sửa</Button>
                  <Button size="sm" variant="ghost" className="hover:text-danger" onClick={() => setRemoving(a)}><Trash2 className="size-3.5" /> Xóa</Button>
                  {!a.isDefault && (
                    <Button size="sm" variant="ghost" onClick={() => { setDefaultAddress(a.id); toast('Đã đặt làm địa chỉ mặc định') }}>
                      <Star className="size-3.5" /> Đặt mặc định
                    </Button>
                  )}
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}

      {editing && <AddressModal key={editing.id ?? 'new'} initial={editing} me={me} onClose={() => setEditing(null)} />}
      <Modal
        open={!!removing}
        onClose={() => setRemoving(null)}
        title="Xóa địa chỉ?"
        footer={
          <>
            <Button variant="secondary" onClick={() => setRemoving(null)}>Giữ lại</Button>
            <Button variant="danger" onClick={() => { deleteAddress(removing.id); setRemoving(null); toast('Đã xóa địa chỉ') }}>Xóa</Button>
          </>
        }
      >
        {removing && <p className="text-sm text-ink-muted">Địa chỉ <b className="text-ink">{removing.label}</b> — {removing.street}, {zoneName(removing.zoneId)} sẽ bị xóa khỏi sổ địa chỉ.</p>}
      </Modal>
    </div>
  )
}

// ===== Thông tin =====
function ProfileTab({ me }) {
  const toast = useToast()
  const [name, setName] = useState(me.name ?? '')
  const [email, setEmail] = useState(me.email ?? '')
  const [errors, setErrors] = useState({})
  const dirty = name !== (me.name ?? '') || email !== (me.email ?? '')
  const save = (e) => {
    e.preventDefault()
    const errs = {}
    if (!name.trim()) errs.name = 'Vui lòng nhập họ tên'
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) errs.email = 'Email chưa đúng định dạng'
    setErrors(errs)
    if (Object.keys(errs).length) return
    updateProfile({ name: name.trim(), email: email.trim() })
    setName(name.trim())
    setEmail(email.trim())
    toast('Đã lưu thông tin')
  }
  return (
    <Card className="max-w-xl p-5">
      <form onSubmit={save} noValidate className="space-y-4">
        <Field label="Họ tên" required error={errors.name}>
          <Input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" invalid={!!errors.name} />
        </Field>
        <Field label="Email" error={errors.email} hint="Không bắt buộc — dùng để gửi hóa đơn">
          <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="ban@email.com" autoComplete="email" invalid={!!errors.email} />
        </Field>
        <Field label="Số điện thoại" hint="Số điện thoại dùng để đăng nhập, không đổi được">
          <Input value={fmtPhone(me.phone)} disabled readOnly className="num" />
        </Field>
        <Button type="submit" disabled={!dirty}>Lưu thay đổi</Button>
      </form>
    </Card>
  )
}

export default function Account() {
  const me = useCustomer()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const [leaving, setLeaving] = useState(false)
  const orders = useOrders()

  if (!me) return leaving ? null : <Navigate to="/dang-nhap?next=/tai-khoan" replace />

  const tab = TABS.some((t) => t.id === params.get('tab')) ? params.get('tab') : 'don-hang'
  const orderCount = ordersOf(orders, me.phone).length
  const signOut = () => {
    setLeaving(true)
    logout()
    navigate('/')
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:py-10">
      <Card className="mb-5 flex flex-wrap items-center gap-4 p-4 sm:p-5">
        <div className="grid size-14 shrink-0 place-items-center rounded-full bg-primary text-xl font-bold text-white">
          {(me.name || 'K').trim().charAt(0).toUpperCase()}
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-xl font-bold">{me.name || 'Khách hàng'}</h1>
          <p className="num text-sm text-ink-muted">{fmtPhone(me.phone)}</p>
        </div>
        <Button variant="secondary" onClick={signOut}><LogOut className="size-4" /> Đăng xuất</Button>
      </Card>

      <div role="tablist" className="no-scrollbar mb-5 flex gap-1 overflow-x-auto border-b border-line">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setParams(id === 'don-hang' ? {} : { tab: id }, { replace: true })}
            className={clsx(
              '-mb-px inline-flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2.5 text-sm font-semibold transition-colors',
              tab === id ? 'border-primary text-primary' : 'border-transparent text-ink-muted hover:text-ink',
            )}
          >
            <Icon className="size-4" /> {label}
            {id === 'don-hang' && orderCount > 0 && <span className="num rounded-full bg-canvas px-1.5 text-xs text-ink-muted">{orderCount}</span>}
            {id === 'dia-chi' && me.addresses.length > 0 && <span className="num rounded-full bg-canvas px-1.5 text-xs text-ink-muted">{me.addresses.length}</span>}
          </button>
        ))}
      </div>

      {tab === 'don-hang' && <OrdersTab me={me} />}
      {tab === 'dia-chi' && <AddressesTab me={me} />}
      {tab === 'thong-tin' && <ProfileTab key={me.phone} me={me} />}
    </div>
  )
}
