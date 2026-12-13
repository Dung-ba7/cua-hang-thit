// Thanh toán: người nhận, hình thức nhận, khung giờ, phương thức thanh toán, mã giảm giá, ghi chú → tạo đơn thật xuống SQL Server.
import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { Truck, Store, MapPin, Banknote, QrCode, Flame, X, TicketPercent, Plus, ChevronRight } from 'lucide-react'
import { Badge, Button, Card, ChoiceCard, Field, Input, Notice, Select, Textarea, clsx } from '@/components/ui'
import { MaterialIcon } from '@/components/MaterialIcon'
import { api } from '@/lib/api'
import { useCart, clearCart } from '@/lib/cart'
import { toQuoteLines, useCartQuote } from '@/lib/useCartQuote'
import { placeStorefrontOrder } from '@/lib/orders'
import { useCustomer, saveAddress, defaultAddress } from '@/lib/session'
import { money, dayMonth, isPhone, normalizePhone } from '@/lib/format'
import { productOf, lineLabel, lineAmount } from '@/lib/catalog'
import { store as fallbackStore } from '@/mocks/catalog'
import { ZONES as FALLBACK_ZONES, SLOTS, LEAD_MINUTES, PAY_METHODS, PROMO_CODES as FALLBACK_PROMOS, FREE_SHIP_FROM } from '@/mocks/shop'

const PAY_ICONS = { cod: Banknote, vietqr: QrCode }

function localTodayIso() {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}
function addIsoDays(iso, n) {
  const d = new Date(`${iso}T12:00:00`)
  d.setDate(d.getDate() + n)
  const p = (x) => String(x).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}
function hhmmToMinutes(hhmm) {
  const [h, m] = String(hhmm ?? '00:00').split(':').map(Number)
  return h * 60 + (m || 0)
}

function Section({ id, step, title, children, className }) {
  return (
    <Card id={id} className={clsx('scroll-mt-40 p-4 sm:p-5', className)}>
      <h2 className="mb-4 flex items-center gap-2.5 text-lg font-bold">
        <span className="grid size-7 place-items-center rounded-full bg-primary-soft text-sm text-primary">{step}</span>
        {title}
      </h2>
      {children}
    </Card>
  )
}

const ErrorText = ({ children }) => (children ? <p className="mt-2 text-xs text-danger">{children}</p> : null)

export default function Checkout() {
  const lines = useCart()
  const { quote, loading: quoteLoading, error: quoteError } = useCartQuote(lines)
  const me = useCustomer()

  const [meta, setMeta] = useState(null)
  const [placedId, setPlacedId] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [name, setName] = useState(() => me?.name || defaultAddress(me)?.receiver || '')
  const [phone, setPhone] = useState(() => me?.phone || defaultAddress(me)?.phone || '')
  const [fulfillment, setFulfillment] = useState('delivery')
  const [addrChoice, setAddrChoice] = useState(() => defaultAddress(me)?.id ?? 'new')
  const [street, setStreet] = useState('')
  const [zoneId, setZoneId] = useState('')
  const [saveNew, setSaveNew] = useState(true)
  const [schedule, setSchedule] = useState(() => ({ day: localTodayIso(), slotId: null }))
  const [payMethod, setPayMethod] = useState('cod')
  const [promoInput, setPromoInput] = useState('')
  const [promoCode, setPromoCode] = useState(null)
  const [promoErr, setPromoErr] = useState('')
  const [note, setNote] = useState('')
  const [consent, setConsent] = useState(false)
  const [tried, setTried] = useState(false)

  useEffect(() => {
    let cancelled = false
    api
      .get('/storefront/orders/checkout-meta')
      .then((data) => {
        if (!cancelled) setMeta(data)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])

  const today = meta?.today ?? localTodayIso()
  const tomorrow = meta?.tomorrow ?? addIsoDays(today, 1)
  const nowMinutes = useMemo(() => {
    if (meta?.nowTime) return hhmmToMinutes(meta.nowTime)
    const d = new Date()
    return d.getHours() * 60 + d.getMinutes()
  }, [meta?.nowTime])
  const cutoffMinutes = hhmmToMinutes(meta?.store?.sameDayCutoff ?? '15:00')
  const leadMinutes = meta?.store?.minLeadMinutes ?? LEAD_MINUTES
  const fullSlots = meta?.fullSlots ?? []
  const zones = meta?.zones?.length ? meta.zones : FALLBACK_ZONES
  const promos = meta?.promos ?? FALLBACK_PROMOS
  const freeShipFrom = meta?.store?.freeShipFrom ?? quote?.totals?.freeShipFrom ?? FREE_SHIP_FROM
  const storeInfo = meta?.store ? { ...fallbackStore, ...meta.store } : fallbackStore

  const slotState = (day, s) => {
    if (fullSlots.includes(`${day}_${s.id}`)) return 'full'
    if (day === today) {
      if (nowMinutes > cutoffMinutes) return 'past'
      if (hhmmToMinutes(s.start) < nowMinutes + leadMinutes) return 'past'
    }
    return 'ok'
  }
  const firstFree = (day) => SLOTS.find((s) => slotState(day, s) === 'ok')
  const todayOpen = Boolean(firstFree(today))

  // Khi meta từ server về, tự chọn ngày và khung giờ hợp lệ đầu tiên
  useEffect(() => {
    setSchedule((prev) => {
      const validDay = prev.day === today && !todayOpen ? tomorrow : (prev.day === today || prev.day === tomorrow ? prev.day : (todayOpen ? today : tomorrow))
      const curSlot = SLOTS.find((x) => x.id === prev.slotId)
      const validSlot = curSlot && slotState(validDay, curSlot) === 'ok' ? curSlot.id : (firstFree(validDay)?.id ?? null)
      if (prev.day === validDay && prev.slotId === validSlot) return prev
      return { day: validDay, slotId: validSlot }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [today, tomorrow, todayOpen, meta])

  if (placedId) return <Navigate to={`/dat-hang-thanh-cong/${placedId}`} replace />
  if (!lines.length) return <Navigate to="/gio-hang" replace />

  const zoneOf = (id) => {
    if (!id) return undefined
    const direct = zones.find((z) => String(z.id) === String(id) || String(z.zoneId) === String(id))
    if (direct) return direct
    const legacyCode = { hl: 'Z1', tx: 'Z1', cnc: 'Z1', by: 'Z2', hb: 'Z2', pc: 'Z2' }[String(id).toLowerCase()]
    return legacyCode ? zones.find((z) => z.id === legacyCode) : undefined
  }

  const addresses = me?.addresses ?? []
  const savedAddr = me && addrChoice !== 'new' ? addresses.find((a) => a.id === addrChoice) : null
  const delivery = fulfillment === 'delivery'
  const effZoneId = delivery ? (savedAddr ? savedAddr.zoneId : zoneId) : undefined
  const zone = zoneOf(effZoneId)
  const slot = SLOTS.find((s) => s.id === schedule.slotId)
  const hasDeal = lines.some((l) => l.deal)
  const quoteByKey = new Map((quote?.lines ?? []).map((ql) => [ql.key, ql]))
  const shortages = quote ? quote.shortages : []

  // Tính tiền đơn khớp quy tắc sp_Order_Place (mã giảm giá chỉ tính trên dòng hàng giá thường)
  const subtotal = quote ? quote.totals.subtotal : lines.reduce((s, l) => s + lineAmount(l), 0)
  const saving = quote ? quote.totals.saving : 0
  const regularLines = lines.filter((l) => !l.deal)
  const regularSub = regularLines.reduce((s, l) => s + (quoteByKey.get(l.key)?.lineAmount ?? lineAmount(l)), 0)

  const checkLivePromo = (rawCode) => {
    const c = promos.find((p) => p.code === String(rawCode ?? '').trim().toUpperCase())
    if (!c) return { error: 'Mã không tồn tại, chưa bắt đầu hoặc đã hết hạn' }
    if (regularSub <= 0) return { error: 'Mã khuyến mãi không áp dụng cho giỏ chỉ có hàng giá tốt' }
    if (regularSub < (c.min ?? 0)) {
      return { error: `Đơn hàng giá thường cần từ ${(c.min ?? 0).toLocaleString('vi-VN')} ₫ (không tính hàng giá tốt)` }
    }
    if (c.combo && !regularLines.some((l) => productOf(l.productId)?.type === 'combo')) {
      return { error: 'Mã chỉ áp dụng khi đơn có set lẩu / combo' }
    }
    if (c.categoryCode) {
      const catSub = regularLines
        .filter((l) => productOf(l.productId)?.category === c.categoryCode)
        .reduce((s, l) => s + (quoteByKey.get(l.key)?.lineAmount ?? lineAmount(l)), 0)
      if (catSub <= 0) return { error: `Mã chỉ áp dụng cho danh mục ${c.categoryName || c.categoryCode}` }
    }
    return { promo: c }
  }

  const promoResult = promoCode ? checkLivePromo(promoCode) : {}
  const activePromo = promoResult.promo
  const baseFee = !delivery ? 0 : (zone?.fee ?? 0)
  const isFreeShip = subtotal >= freeShipFrom || activePromo?.type === 'freeship'
  const fee = isFreeShip ? 0 : baseFee
  const shipWaived = baseFee > 0 && fee === 0 ? baseFee : 0

  let discount = 0
  if (activePromo) {
    const basis = activePromo.categoryCode
      ? regularLines
          .filter((l) => productOf(l.productId)?.category === activePromo.categoryCode)
          .reduce((s, l) => s + (quoteByKey.get(l.key)?.lineAmount ?? lineAmount(l)), 0)
      : regularSub
    if (activePromo.type === 'percent') {
      const raw = Math.round((basis * activePromo.value) / 100)
      discount = activePromo.max ? Math.min(activePromo.max, raw) : raw
    } else if (activePromo.type === 'fixed') {
      discount = Math.min(basis, activePromo.value)
    }
  }
  const total = Math.max(0, subtotal + fee - discount)

  // ===== Kiểm tra =====
  const errors = {}
  if (!name.trim()) errors.name = 'Vui lòng nhập tên người nhận'
  if (!isPhone(phone)) errors.phone = 'Số điện thoại gồm 10 số, bắt đầu bằng 0'
  if (delivery && !savedAddr) {
    if (!street.trim()) errors.street = 'Vui lòng nhập số nhà, tên đường'
    if (!zone) errors.zone = 'Vui lòng chọn khu vực giao'
  }
  if (!slot) errors.slot = 'Vui lòng chọn khung giờ'
  else if (slotState(schedule.day, slot) !== 'ok') errors.slot = 'Khung giờ này không còn nhận đơn, vui lòng chọn khung khác'
  if (hasDeal && !consent) errors.consent = 'Vui lòng xác nhận để tiếp tục'
  if (shortages.length || quoteError) errors.stock = quoteError || 'Một số sản phẩm không đủ hàng'
  const err = (k) => (tried ? errors[k] : undefined)

  const pickDay = (day) => {
    setSchedule((s) => ({ day, slotId: SLOTS.some((x) => x.id === s.slotId && slotState(day, x) === 'ok') ? s.slotId : (firstFree(day)?.id ?? null) }))
  }
  const pickAddress = (a) => {
    setAddrChoice(a.id)
    if (a.receiver) setName(a.receiver)
    if (a.phone) setPhone(a.phone)
  }
  const applyPromo = (code) => {
    const r = checkLivePromo(code)
    if (r.error) {
      setPromoErr(r.error)
      return
    }
    setPromoCode(r.promo.code)
    setPromoErr('')
    setPromoInput('')
  }

  const submit = async (e) => {
    e.preventDefault()
    setTried(true)
    setSubmitError('')
    const first = ['name', 'phone', 'street', 'zone', 'slot', 'consent', 'stock'].find((k) => errors[k])
    if (first) {
      const target = { name: 'nguoi-nhan', phone: 'nguoi-nhan', street: 'hinh-thuc', zone: 'hinh-thuc', slot: 'thoi-gian', consent: 'xac-nhan', stock: 'tom-tat' }[first]
      document.getElementById(target)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      return
    }

    const streetVal = savedAddr ? savedAddr.street : street.trim()
    const address = delivery ? `${streetVal}, ${zone.name}` : null
    const [slotStart, slotEnd] = slot.label.split('–').map((s) => s.trim())

    // Nếu khách chọn nhận tại cửa hàng + trả khi nhận: trên kênh web dùng vietqr nếu chọn vietqr, hoặc cod cho đơn giao
    setSubmitting(true)
    try {
      if (me && delivery && !savedAddr && saveNew) {
        saveAddress({ label: 'Khác', receiver: name.trim(), phone: normalizePhone(phone), street: streetVal, zoneId: zone.id })
      }
      const created = await placeStorefrontOrder({
        receiverName: name.trim(),
        receiverPhone: normalizePhone(phone),
        fulfillment,
        addressText: address,
        zoneId: delivery ? (zone.zoneId ?? zone.id) : null,
        slotDate: schedule.day,
        slotStart,
        slotEnd,
        payMethod: !delivery && payMethod === 'cod' ? 'vietqr' : payMethod,
        couponCode: activePromo?.code ?? null,
        customerNote: note.trim() || null,
        items: toQuoteLines(lines),
      })
      clearCart()
      setPlacedId(created.id)
    } catch (apiErr) {
      setSubmitError(apiErr?.message || 'Không đặt được đơn hàng, vui lòng thử lại.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:py-10">
      <div className="mb-5 flex items-center gap-1.5 text-sm text-ink-muted">
        <Link to="/gio-hang" className="hover:text-primary">Giỏ hàng</Link>
        <ChevronRight className="size-4" />
        <span className="font-medium text-ink">Đặt hàng</span>
      </div>
      <h1 className="mb-5 text-2xl font-bold sm:text-3xl">Đặt hàng</h1>

      {submitError && (
        <Notice tone="danger" title="Không thể đặt đơn" className="mb-5">
          {submitError}
        </Notice>
      )}

      <form onSubmit={submit} noValidate className="grid items-start gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-4">
          {/* (a) Người nhận */}
          <Section id="nguoi-nhan" step={1} title="Người nhận">
            {!me && (
              <Notice tone="info" className="mb-4">
                <Link to="/dang-nhap?next=/thanh-toan" className="font-semibold text-info hover:underline">Đăng nhập</Link> để dùng địa chỉ đã lưu và xem lại đơn — không bắt buộc.
              </Notice>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Họ tên" required error={err('name')}>
                <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nguyễn Văn A" autoComplete="name" invalid={!!err('name')} />
              </Field>
              <Field label="Số điện thoại" required error={err('phone')} hint="Dùng để liên hệ khi giao và tra cứu đơn">
                <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0912 345 678" inputMode="tel" autoComplete="tel" invalid={!!err('phone')} />
              </Field>
            </div>
          </Section>

          {/* (b) Hình thức nhận */}
          <Section id="hinh-thuc" step={2} title="Hình thức nhận">
            <div className="grid gap-3 sm:grid-cols-2">
              <ChoiceCard checked={delivery} onClick={() => setFulfillment('delivery')} className="flex items-start gap-3 p-3">
                <Truck className="mt-0.5 size-5 shrink-0" />
                <span>
                  <span className="block font-semibold">Giao tận nơi</span>
                  <span className="block text-xs text-ink-muted">15.000–25.000 ₫ · miễn phí đơn từ {money(freeShipFrom)}</span>
                </span>
              </ChoiceCard>
              <ChoiceCard checked={!delivery} onClick={() => { setFulfillment('pickup'); setPayMethod('vietqr') }} className="flex items-start gap-3 p-3">
                <Store className="mt-0.5 size-5 shrink-0" />
                <span>
                  <span className="block font-semibold">Nhận tại cửa hàng</span>
                  <span className="block text-xs text-ink-muted">Miễn phí · {storeInfo.openTime ?? '06:00'} – {storeInfo.closeTime ?? '20:00'}</span>
                </span>
              </ChoiceCard>
            </div>

            {!delivery && (
              <div className="mt-4 flex items-start gap-2.5 rounded-lg bg-cream p-3 text-sm">
                <MapPin className="mt-0.5 size-4 shrink-0 text-primary" />
                <div>
                  <p className="font-semibold">{storeInfo.name}</p>
                  <p className="text-ink-muted">{storeInfo.address}</p>
                  <p className="text-xs text-ink-subtle">Mở cửa {storeInfo.openTime ?? '06:00'} – {storeInfo.closeTime ?? '20:00'} · ĐT {storeInfo.phone}</p>
                </div>
              </div>
            )}

            {delivery && (
              <div className="mt-4 space-y-3">
                {me && addresses.length > 0 && (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {addresses.map((a) => (
                      <ChoiceCard key={a.id} checked={addrChoice === a.id} onClick={() => pickAddress(a)} className="p-3">
                        <span className="flex items-center gap-1.5">
                          <span className="font-semibold">{a.label}</span>
                          {a.isDefault && <Badge tone="fresh">Mặc định</Badge>}
                        </span>
                        <span className="mt-0.5 block text-ink">{a.street}, {zoneOf(a.zoneId)?.name}</span>
                        <span className="block text-xs text-ink-muted">{a.receiver} · {a.phone}</span>
                      </ChoiceCard>
                    ))}
                    <ChoiceCard checked={addrChoice === 'new'} onClick={() => setAddrChoice('new')} className="flex items-center gap-2 p-3 font-semibold">
                      <Plus className="size-4" /> Địa chỉ khác
                    </ChoiceCard>
                  </div>
                )}

                {!savedAddr && (
                  <div className="grid gap-4 sm:grid-cols-[1fr_220px]">
                    <Field label="Địa chỉ" required error={err('street')}>
                      <Input value={street} onChange={(e) => setStreet(e.target.value)} placeholder="Số nhà/thôn, đường, xã" autoComplete="street-address" invalid={!!err('street')} />
                    </Field>
                    <Field label="Khu vực" required error={err('zone')} hint={zone ? `Phí ${money(zone.fee)} · ${zone.eta}` : 'Giao quanh khu vực Hòa Lạc'}>
                      <Select value={zoneId} onChange={(e) => setZoneId(e.target.value)} className={clsx(err('zone') && 'border-danger')}>
                        <option value="">Chọn khu vực…</option>
                        {zones.map((z) => <option key={z.id} value={z.id}>{z.name} — {money(z.fee)}</option>)}
                      </Select>
                    </Field>
                    {me && (
                      <label className="flex items-center gap-2 text-sm sm:col-span-2">
                        <input type="checkbox" checked={saveNew} onChange={(e) => setSaveNew(e.target.checked)} className="size-4 accent-primary" />
                        Lưu địa chỉ này
                      </label>
                    )}
                  </div>
                )}
                {savedAddr && zone && <p className="text-xs text-ink-subtle">Phí giao {zone.name}: {money(zone.fee)} · dự kiến {zone.eta} sau khi xuất kho</p>}
              </div>
            )}
          </Section>

          {/* (c) Thời gian */}
          <Section id="thoi-gian" step={3} title={delivery ? 'Giờ giao' : 'Giờ nhận'}>
            <div className="mb-3 flex gap-2">
              {[
                { day: today, label: 'Hôm nay', disabled: !todayOpen },
                { day: tomorrow, label: 'Ngày mai', disabled: false },
              ].map((d) => (
                <ChoiceCard key={d.day} checked={schedule.day === d.day} disabled={d.disabled} onClick={() => pickDay(d.day)} className="min-w-28 px-4">
                  <span className="block font-semibold">{d.label}</span>
                  <span className="block text-xs text-ink-muted">{d.disabled ? 'Hết khung giờ' : dayMonth(`${d.day}T12:00:00`)}</span>
                </ChoiceCard>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
              {SLOTS.map((s) => {
                const st = slotState(schedule.day, s)
                return (
                  <ChoiceCard key={s.id} checked={schedule.slotId === s.id && st === 'ok'} disabled={st !== 'ok'} onClick={() => setSchedule((x) => ({ ...x, slotId: s.id }))} className="text-center">
                    <span className="num block font-semibold">{s.label}</span>
                    {st === 'full' && <span className="block text-xs text-danger">Đã kín</span>}
                    {st === 'past' && <span className="block text-xs text-ink-subtle">Không kịp</span>}
                  </ChoiceCard>
                )
              })}
            </div>
            <p className="mt-2 text-xs text-ink-subtle">Đơn trong ngày cần đặt trước giờ bắt đầu ít nhất {leadMinutes} phút (chốt đơn trong ngày lúc {storeInfo.sameDayCutoff ?? '15:00'}).</p>
            <ErrorText>{err('slot')}</ErrorText>
          </Section>

          {/* (d) Thanh toán */}
          <Section step={4} title="Thanh toán">
            <div className="space-y-2" role="radiogroup">
              {Object.entries(PAY_METHODS)
                .filter(([id]) => delivery || id === 'vietqr')
                .map(([id, m]) => {
                  const Icon = PAY_ICONS[id] ?? Banknote
                  const on = (delivery ? payMethod : 'vietqr') === id
                  return (
                    <ChoiceCard key={id} checked={on} onClick={() => setPayMethod(id)} className="flex w-full items-center gap-3 p-3">
                      <span className={clsx('grid size-5 shrink-0 place-items-center rounded-full border-2', on ? 'border-primary' : 'border-line')}>
                        {on && <span className="size-2.5 rounded-full bg-primary" />}
                      </span>
                      <Icon className="size-5 shrink-0" />
                      <span className="min-w-0">
                        <span className="block font-semibold">{m.label}</span>
                        <span className="block text-xs text-ink-muted">{m.hint}</span>
                      </span>
                    </ChoiceCard>
                  )
                })}
            </div>
          </Section>

          {/* (e) Mã giảm giá */}
          <Section step={5} title="Mã giảm giá">
            {promoCode && activePromo ? (
              <div className="flex items-center justify-between gap-3 rounded-lg border border-fresh/30 bg-fresh-soft p-3">
                <div className="flex min-w-0 items-start gap-2">
                  <TicketPercent className="mt-0.5 size-4 shrink-0 text-fresh" />
                  <div className="min-w-0">
                    <p className="font-mono font-bold text-fresh">{activePromo.code}</p>
                    <p className="text-xs text-ink-muted">{activePromo.desc}</p>
                  </div>
                </div>
                <Button size="sm" variant="ghost" onClick={() => setPromoCode(null)}><X className="size-4" /> Bỏ mã</Button>
              </div>
            ) : (
              <>
                <div className="flex gap-2">
                  <Input
                    value={promoInput}
                    onChange={(e) => {
                      setPromoInput(e.target.value.toUpperCase())
                      setPromoErr('')
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        if (promoInput.trim()) applyPromo(promoInput)
                      }
                    }}
                    placeholder="Nhập mã giảm giá"
                    aria-label="Mã giảm giá"
                    className="font-mono uppercase"
                    invalid={!!promoErr}
                  />
                  <Button variant="secondary" className="h-11" disabled={!promoInput.trim()} onClick={() => applyPromo(promoInput)}>Áp dụng</Button>
                </div>
                {promoErr && <p className="mt-1.5 text-xs text-danger">{promoErr}</p>}
                {promoCode && promoResult.error && <p className="mt-1.5 text-xs text-danger">Mã {promoCode} không còn áp dụng: {promoResult.error}</p>}
                {promos.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {promos.map((c) => (
                      <button
                        key={c.code}
                        type="button"
                        onClick={() => applyPromo(c.code)}
                        title={c.desc}
                        className="rounded-lg border border-dashed border-primary/40 bg-primary-soft/50 px-2.5 py-1.5 text-left text-xs hover:border-primary"
                      >
                        <span className="font-mono font-bold text-primary">{c.code}</span>
                        <span className="block text-ink-muted">{c.desc}</span>
                      </button>
                    ))}
                  </div>
                )}
                <p className="mt-2 text-xs text-ink-subtle">Mã giảm giá không áp dụng cho hàng giá tốt.</p>
              </>
            )}
          </Section>

          {/* (f) Ghi chú */}
          <Section step={6} title="Ghi chú cho cửa hàng">
            <Textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ví dụ: giao ở cổng sau, chia 2 túi, gọi trước 5 phút…"
              maxLength={300}
            />
          </Section>

          {/* (g) Xác nhận hàng giá tốt */}
          {hasDeal && (
            <Card id="xac-nhan" className={clsx('scroll-mt-40 border-warning/40 bg-warning-soft/50 p-4 sm:p-5', err('consent') && 'border-danger')}>
              <label className="flex cursor-pointer items-start gap-3">
                <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1 size-4 shrink-0 accent-primary" />
                <span className="text-sm">
                  <span className="flex items-center gap-1.5 font-semibold text-ink"><Flame className="size-4 text-warning" /> Xác nhận mua hàng giá tốt (cận hạn)</span>
                  <span className="mt-0.5 block text-ink-muted">Tôi đã xem hạn sử dụng của từng sản phẩm giá tốt trong đơn và đồng ý nhận hàng để chế biến sớm.</span>
                </span>
              </label>
              <ErrorText>{err('consent')}</ErrorText>
            </Card>
          )}
        </div>

        {/* Cột phải: Tóm tắt đơn */}
        <Card id="tom-tat" className="space-y-4 p-4 sm:p-5 lg:sticky lg:top-40">
          <div className="flex items-baseline justify-between">
            <h2 className="text-lg font-bold">Đơn hàng ({lines.reduce((s, l) => s + l.qty, 0)})</h2>
            <Link to="/gio-hang" className="text-sm font-medium text-primary hover:underline">Sửa giỏ</Link>
          </div>
          {shortages.length > 0 && (
            <Notice tone="danger" title="Không đủ hàng">
              Một số sản phẩm vừa hết hoặc vượt tồn. Vui lòng <Link to="/gio-hang" className="font-semibold underline">quay lại giỏ hàng</Link> để điều chỉnh.
            </Notice>
          )}

          <ul className="max-h-72 divide-y divide-line overflow-y-auto pr-1 text-sm">
            {lines.map((l) => {
              const ql = quoteByKey.get(l.key)
              return (
                <li key={l.key} className="flex items-start justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-ink">
                      <MaterialIcon name={productOf(l.productId)?.image ?? 'restaurant'} className="mr-1 size-4 align-[-0.2em] text-ink-muted" />
                      {lineLabel(l)}
                    </p>
                    <p className="text-xs text-ink-muted">
                      SL: <span className="num font-semibold">{l.qty}</span>
                      {l.deal && <span className="ml-1.5 text-warning">· Giá tốt −{l.deal.pct}%</span>}
                    </p>
                  </div>
                  <span className="num shrink-0 font-semibold">{money(ql ? ql.lineAmount : lineAmount(l))}</span>
                </li>
              )
            })}
          </ul>

          <dl className="space-y-2 border-t border-line pt-3 text-sm">
            <div className="flex justify-between">
              <dt className="text-ink-muted">Tạm tính</dt>
              <dd className="num font-semibold">{money(subtotal)}</dd>
            </div>
            {saving > 0 && (
              <div className="flex justify-between text-xs text-fresh">
                <dt>Tiết kiệm giá tốt</dt>
                <dd className="num">−{money(saving)}</dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt className="text-ink-muted">Phí giao hàng</dt>
              <dd className="num font-semibold">
                {!delivery ? 'Miễn phí' : !zone ? 'Chọn khu vực' : fee === 0 ? (
                  <span>{shipWaived > 0 && <span className="mr-1.5 text-xs font-normal text-ink-subtle line-through">{money(shipWaived)}</span>}<span className="text-fresh">Miễn phí</span></span>
                ) : money(fee)}
              </dd>
            </div>
            {discount > 0 && (
              <div className="flex justify-between text-fresh">
                <dt>Mã giảm giá ({activePromo?.code})</dt>
                <dd className="num font-semibold">−{money(discount)}</dd>
              </div>
            )}
            <div className="flex items-baseline justify-between border-t border-line pt-3">
              <dt className="text-base font-bold">Tổng thanh toán</dt>
              <dd className="num text-xl font-extrabold text-primary">{money(total)}</dd>
            </div>
          </dl>

          <Button type="submit" block size="lg" loading={submitting} disabled={submitting || quoteLoading || shortages.length > 0}>
            {submitting ? 'Đang tạo đơn…' : 'Đặt hàng'}
          </Button>
          <p className="text-center text-xs text-ink-subtle">
            Bằng việc đặt hàng, bạn đồng ý với <Link to="/chinh-sach" className="underline hover:text-primary">chính sách bán hàng</Link> của FreshMeat.
          </p>
        </Card>
      </form>
    </div>
  )
}
