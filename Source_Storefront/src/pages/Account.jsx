// Tài khoản khách: đơn hàng, sổ địa chỉ, thông tin cá nhân (?tab=don-hang | dia-chi | thong-tin).
import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { LogOut, Package, MapPin, UserRound, ChevronRight, Plus, Pencil, Trash2, Star, Truck, Store } from 'lucide-react'
import { Badge, Button, Card, ChoiceCard, EmptyState, Field, Input, Modal, Notice, Select, useToast, clsx } from '@/components/ui'
import { MaterialIcon } from '@/components/MaterialIcon'
import { StatusBadge } from '@/components/shop'
import { api } from '@/lib/api'
import { useOrders, ordersOf, orderTotal, useSyncCustomerOrders } from '@/lib/orders'
import { useCustomer, logout, updateProfile, requestEmailChangeOtp, verifyEmailChangeOtp, saveAddress, deleteAddress, setDefaultAddress } from '@/lib/session'
import { isGmail, normalizeGmail } from '@/lib/session'
import { money, dateTime, dayMonth, normalizePhone, isPhone } from '@/lib/format'
import { productOf } from '@/lib/catalog'


const TABS = [
  { id: 'don-hang', label: 'Đơn hàng', icon: Package },
  { id: 'dia-chi', label: 'Địa chỉ', icon: MapPin },
  { id: 'thong-tin', label: 'Thông tin', icon: UserRound },
]
const LABELS = ['Nhà', 'Công ty', 'Khác']
const fmtPhone = (p) => normalizePhone(p).replace(/^(\d{4})(\d{3})(\d+)$/, '$1 $2 $3')
const zoneOf = (zones, id) => zones.find((z) => String(z.id) === String(id))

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
function AddressModal({ initial, me, zones, onClose }) {
  const toast = useToast()
  const editing = initial?.id != null
  const [form, setForm] = useState(() => ({
    label: initial?.label ?? 'Nhà',
    receiver: initial?.receiver ?? me.name ?? '',
    phone: initial?.phone ?? me.phone ?? '',
    street: initial?.street ?? '',
    zoneId: initial?.zoneId ?? '',
    isDefault: initial?.isDefault ?? me.addresses.length === 0,
  }))
  const [tried, setTried] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const selectedZone = zoneOf(zones, form.zoneId)
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }))

  const errors = {}
  if (!form.receiver.trim()) errors.receiver = 'Vui lòng nhập tên người nhận'
  if (!isPhone(form.phone)) errors.phone = 'Số điện thoại gồm 10 số, bắt đầu bằng 0'
  if (!form.street.trim()) errors.street = 'Vui lòng nhập số nhà, tên đường'
  if (!selectedZone) errors.zoneId = 'Vui lòng chọn khu vực'
  const err = (k) => (tried ? errors[k] : undefined)
  const lockDefault = !!initial?.isDefault || me.addresses.length === 0

  const save = async (e) => {
    e.preventDefault()
    if (saving) return
    setTried(true)
    if (Object.keys(errors).length) return
    setSaveError('')
    setSaving(true)
    try {
      await saveAddress({
        ...(editing && { id: initial.id }),
        label: form.label,
        receiver: form.receiver.trim(),
        phone: normalizePhone(form.phone),
        street: form.street.trim(),
        zoneId: selectedZone.id,
        isDefault: lockDefault || form.isDefault,
      })
      toast(editing ? 'Đã cập nhật địa chỉ' : 'Đã thêm địa chỉ')
      onClose()
    } catch (e) {
      setSaveError(e.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open
      onClose={saving ? undefined : onClose}
      title={editing ? 'Sửa địa chỉ' : 'Thêm địa chỉ'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>Hủy</Button>
          <Button type="submit" form="account-address" loading={saving}>Lưu địa chỉ</Button>
        </>
      }
    >
      <form id="account-address" onSubmit={save} noValidate>
        <fieldset disabled={saving} className="space-y-4">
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
          <Field label="Khu vực" required error={err('zoneId')} hint="Chọn khu vực giao hàng của cửa hàng">
            <Select value={selectedZone?.id ?? ''} onChange={set('zoneId')} className={clsx(err('zoneId') && 'border-danger')}>
              <option value="">Chọn khu vực…</option>
              {zones.map((z) => <option key={z.id} value={z.id}>{z.name} — phí {money(z.fee)}</option>)}
            </Select>
          </Field>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={lockDefault || form.isDefault} disabled={lockDefault} onChange={set('isDefault')} className="size-4 accent-primary" />
            Đặt làm địa chỉ mặc định
          </label>
          {saveError && <div role="alert"><Notice tone="danger">{saveError}</Notice></div>}
        </fieldset>
      </form>
    </Modal>
  )
}

function AddressesTab({ me }) {
  const toast = useToast()
  const [editing, setEditing] = useState(null)
  const [removing, setRemoving] = useState(null)
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState('')
  const [zones, setZones] = useState(null)
  const [zonesError, setZonesError] = useState('')
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    api.get('/storefront/checkout-meta', { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) {
          if (!Array.isArray(data?.zones)) throw new Error('Máy chủ không trả về khu vực giao hàng.')
          setZones(data.zones)
        }
      })
      .catch((e) => { if (!controller.signal.aborted) setZonesError(e.message) })
    return () => controller.abort()
  }, [attempt])

  const run = async (action, message) => {
    if (busy) return
    setBusy(true)
    setActionError('')
    try {
      await action()
      setRemoving(null)
      toast(message)
    } catch (e) {
      setActionError(e.message)
    } finally {
      setBusy(false)
    }
  }
  const zoneLabel = (id) => zoneOf(zones ?? [], id)?.name
  const canEdit = !busy && !!zones?.length
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-ink-muted">{me.addresses.length} địa chỉ đã lưu</p>
        <Button size="sm" disabled={!canEdit} onClick={() => setEditing({})}><Plus className="size-4" /> Thêm địa chỉ</Button>
      </div>
      {zonesError ? (
        <Notice tone="warning" title="Không tải được khu vực giao hàng">
          {zonesError} <Button size="sm" variant="ghost" onClick={() => { setZonesError(''); setAttempt((n) => n + 1) }}>Thử lại</Button>
        </Notice>
      ) : !zones ? <p role="status" className="text-sm text-ink-muted">Đang tải khu vực giao hàng…</p>
        : !zones.length ? <Notice tone="warning">Chưa có khu vực giao hàng.</Notice> : null}
      {actionError && !removing && <div role="alert"><Notice tone="danger">{actionError}</Notice></div>}
      {me.addresses.length === 0 ? (
        <Card>
          <EmptyState icon={MapPin} title="Chưa có địa chỉ" description="Lưu địa chỉ để đặt hàng nhanh hơn." action={<Button variant="soft" disabled={!canEdit} onClick={() => setEditing({})}><Plus className="size-4" /> Thêm địa chỉ</Button>} />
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
                <p className="text-sm text-ink-muted">{[a.street, zoneLabel(a.zoneId)].filter(Boolean).join(', ')}</p>
                <div className="mt-auto flex flex-wrap gap-1 pt-3">
                  <Button size="sm" variant="ghost" disabled={!canEdit} onClick={() => setEditing(a)}><Pencil className="size-3.5" /> Sửa</Button>
                  <Button size="sm" variant="ghost" className="hover:text-danger" disabled={busy} onClick={() => { setActionError(''); setRemoving(a) }}><Trash2 className="size-3.5" /> Xóa</Button>
                  {!a.isDefault && (
                    <Button size="sm" variant="ghost" disabled={busy} onClick={() => run(() => setDefaultAddress(a.id), 'Đã đặt làm địa chỉ mặc định')}>
                      <Star className="size-3.5" /> Đặt mặc định
                    </Button>
                  )}
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}

      {editing && <AddressModal key={editing.id ?? 'new'} initial={editing} me={me} zones={zones} onClose={() => setEditing(null)} />}
      <Modal
        open={!!removing}
        onClose={busy ? undefined : () => { setActionError(''); setRemoving(null) }}
        title="Xóa địa chỉ?"
        footer={
          <>
            <Button variant="secondary" disabled={busy} onClick={() => { setActionError(''); setRemoving(null) }}>Giữ lại</Button>
            <Button variant="danger" loading={busy} onClick={() => run(() => deleteAddress(removing.id), 'Đã xóa địa chỉ')}>Xóa</Button>
          </>
        }
      >
        {removing && <p className="text-sm text-ink-muted">Địa chỉ <b className="text-ink">{removing.label}</b> — {[removing.street, zoneLabel(removing.zoneId)].filter(Boolean).join(', ')} sẽ bị xóa khỏi sổ địa chỉ.</p>}
        {actionError && <div role="alert" className="mt-3"><Notice tone="danger">{actionError}</Notice></div>}
      </Modal>
    </div>
  )
}

// ===== Thông tin =====
function ChangeEmailModal({ currentEmail, onClose }) {
  const toast = useToast()
  const [step, setStep] = useState('email')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [deadline, setDeadline] = useState(0)
  const [now, setNow] = useState(Date.now)
  const left = Math.max(0, Math.ceil((deadline - now) / 1000))

  useEffect(() => {
    if (left <= 0) return
    const timer = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(timer)
  }, [left > 0])

  const sendOtp = async () => {
    const clean = normalizeGmail(email)
    if (!isGmail(clean)) return setError('Vui lòng nhập địa chỉ @gmail.com hợp lệ')
    if (clean === (currentEmail ?? '').toLowerCase()) return setError('Gmail mới trùng với Gmail hiện tại')
    if (busy || left > 0) return
    setBusy(true)
    setError('')
    try {
      const res = await requestEmailChangeOtp(clean)
      const sentAt = Date.now()
      setDeadline(sentAt + 30_000)
      setNow(sentAt)
      setEmail(clean)
      setCode('')
      setStep('otp')
      toast(res.message)
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  const verify = async () => {
    if (!/^\d{6}$/.test(code)) return setError('Mã xác thực gồm 6 chữ số')
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await verifyEmailChangeOtp(email, code)
      toast('Đã cập nhật Gmail')
      onClose()
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open
      onClose={busy ? undefined : onClose}
      title={step === 'email' ? 'Đổi Gmail đăng nhập' : 'Xác thực Gmail mới'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>Hủy</Button>
          <Button type="submit" form="account-change-email" loading={busy} disabled={busy || (step === 'email' && left > 0)}>
            {step === 'email' ? (left > 0 ? `Gửi lại sau ${left}s` : 'Nhận mã OTP') : 'Xác nhận đổi Gmail'}
          </Button>
        </>
      }
    >
      <form id="account-change-email" onSubmit={(e) => { e.preventDefault(); if (step === 'email') sendOtp(); else verify() }} noValidate className="space-y-4">
        <p className="text-sm text-ink-muted">
          {step === 'email'
            ? 'Xác nhận qua email mới để cập nhật. Chúng tôi sẽ gửi thông báo tới email cũ để bảo vệ tài khoản của bạn.'
            : <>Nhập mã OTP 6 chữ số đã gửi tới <b className="text-ink">{email}</b>.</>}
        </p>
        {step === 'email' ? (
          <Field label="Gmail mới" required>
            <Input type="email" value={email} onChange={(e) => { setEmail(e.target.value); setError('') }} placeholder="moi@gmail.com" autoComplete="email" autoFocus disabled={busy} />
          </Field>
        ) : (
          <>
            <Field label="Mã OTP" required>
              <Input value={code} onChange={(e) => { setCode(e.target.value.replace(/\D/g, '').slice(0, 6)); setError('') }} inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="••••••" autoFocus disabled={busy} className="num h-12 text-center text-xl tracking-[0.5em]" />
            </Field>
            <div className="flex items-center justify-between text-sm">
              <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => { setStep('email'); setCode(''); setError('') }}>Đổi Gmail khác</Button>
              <Button type="button" variant="ghost" size="sm" disabled={busy || left > 0} onClick={sendOtp}>
                {left > 0 ? `Gửi lại mã sau ${left}s` : 'Gửi lại mã'}
              </Button>
            </div>
          </>
        )}
        {error && <div role="alert"><Notice tone="danger">{error}</Notice></div>}
      </form>
    </Modal>
  )
}

function ProfileTab({ me }) {
  const toast = useToast()
  const [name, setName] = useState(me.name ?? '')
  const [phone, setPhone] = useState(me.phone ?? '')
  const [changingEmail, setChangingEmail] = useState(false)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const dirty = name.trim() !== (me.name ?? '') || normalizePhone(phone) !== normalizePhone(me.phone ?? '')
  const save = async (e) => {
    e.preventDefault()
    if (saving || !dirty) return
    if (!name.trim()) return setError('Vui lòng nhập họ tên')
    if (!isPhone(phone)) return setError('Số điện thoại gồm 10 số, bắt đầu bằng 0')
    setError('')
    setSaving(true)
    try {
      const customer = await updateProfile({ name: name.trim(), phone: normalizePhone(phone) })
      setName(customer.name)
      setPhone(customer.phone)
      toast('Đã lưu thông tin')
    } catch (e) {
      setError(e.message)
    } finally {
      setSaving(false)
    }
  }
  return (
    <Card className="max-w-xl p-5">
      <form onSubmit={save} noValidate className="space-y-4">
        <Field label="Họ tên" required>
          <Input value={name} onChange={(e) => { setName(e.target.value); setError('') }} autoComplete="name" disabled={saving} />
        </Field>
        <Field label="Gmail" hint="Xác nhận qua email mới để cập nhật. Chúng tôi sẽ gửi thông báo tới email cũ để bảo vệ tài khoản của bạn.">
          <div className="flex gap-2">
            <Input type="email" value={me.email ?? ''} disabled readOnly className="flex-1" />
            <Button type="button" variant="secondary" onClick={() => setChangingEmail(true)} disabled={saving}>Đổi Gmail</Button>
          </div>
        </Field>
        <Field label="Số điện thoại" required>
          <Input value={phone} onChange={(e) => { setPhone(e.target.value); setError('') }} inputMode="tel" autoComplete="tel" disabled={saving} className="num" />
        </Field>
        {error && <div role="alert"><Notice tone="danger">{error}</Notice></div>}
        <Button type="submit" loading={saving} disabled={!dirty || saving}>Lưu thay đổi</Button>
      </form>
      {changingEmail && <ChangeEmailModal currentEmail={me.email} onClose={() => setChangingEmail(false)} />}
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
    navigate('/', { replace: true })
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
      {tab === 'thong-tin' && <ProfileTab key={me.id} me={me} />}
    </div>
  )
}
