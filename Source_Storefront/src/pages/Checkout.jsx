// Thanh toán: người nhận, hình thức nhận, khung giờ, phương thức thanh toán, mã giảm giá, ghi chú → gọi API tạo đơn vào SQL Server.
import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { Truck, Store, MapPin, Banknote, QrCode, Flame, X, TicketPercent, Plus, ChevronRight } from 'lucide-react'
import { Badge, Button, Card, ChoiceCard, Field, Input, Notice, Select, Textarea, clsx, useToast } from '@/components/ui'
import { MaterialIcon } from '@/components/MaterialIcon'
import { api, customerTokenStore } from '@/lib/api'
import { useCart, clearCart } from '@/lib/cart'
import { useAvailability } from '@/lib/availability'
import { upsertServerOrder } from '@/lib/orders'
import { useCustomer, refreshCustomer, defaultAddress } from '@/lib/session'
import { money, dayMonth, isPhone, normalizePhone } from '@/lib/format'
import { productOf, lineLabel, lineAmount, lineBaseAmount } from '@/lib/catalog'
import { store as fallbackStore } from '@/mocks/catalog'
import { ZONES as FALLBACK_ZONES, SLOTS as FALLBACK_SLOTS, LEAD_MINUTES, PAY_METHODS, FREE_SHIP_FROM } from '@/mocks/shop'

const PAY_ICONS = { cod: Banknote, vietqr: QrCode }
const LEGACY_ZONE_CODE = { hl: 'Z1', tx: 'Z1', cnc: 'Z1', by: 'Z2', hb: 'Z2', pc: 'Z3' }

function localIsoDate(offsetDays = 0) {
  const d = new Date()
  d.setDate(d.getDate() + offsetDays)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function buildFallbackDays() {
  const now = new Date()
  const today = localIsoDate(0)
  const tomorrow = localIsoDate(1)
  const mkSlots = (isToday) =>
    FALLBACK_SLOTS.map((s) => {
      const [sh, sm] = s.start.split(':').map(Number)
      const [eh] = s.label.split(/[–-]/)[1]?.trim().split(':').map(Number) ?? [sh + 1]
      const end = `${String(eh).padStart(2, '0')}:${String(sm).padStart(2, '0')}`
      let state = 'ok'
      if (isToday) {
        const startDt = new Date(now)
        startDt.setHours(sh, sm, 0, 0)
        if (startDt.getTime() <= now.getTime() + LEAD_MINUTES * 60000) state = 'past'
      }
      return { ...s, end, state }
    })
  return [
    { date: today, isToday: true, slots: mkSlots(true) },
    { date: tomorrow, isToday: false, slots: mkSlots(false) },
  ]
}

function findZone(zones, zoneInput) {
  if (zoneInput === null || zoneInput === undefined || zoneInput === '') return undefined
  const raw = String(zoneInput).trim()
  const mappedCode = LEGACY_ZONE_CODE[raw.toLowerCase()] ?? raw.toUpperCase()
  return zones.find((z) => String(z.id) === raw || (z.code && z.code.toUpperCase() === mappedCode))
}

function pickInitialSchedule(days) {
  for (const d of days) {
    const free = d.slots.find((s) => s.state === 'ok')
    if (free) return { day: d.date, slotId: free.id }
  }
  return { day: days[0]?.date ?? localIsoDate(1), slotId: null }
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
  const av = useAvailability()
  const me = useCustomer()
  const toast = useToast()

  const [meta, setMeta] = useState(null)
  const [placedResult, setPlacedResult] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [submitErr, setSubmitErr] = useState('')

  const [name, setName] = useState(() => me?.name || defaultAddress(me)?.receiver || '')
  const [phone, setPhone] = useState(() => me?.phone || defaultAddress(me)?.phone || '')
  const [fulfillment, setFulfillment] = useState('delivery')
  const [addrChoice, setAddrChoice] = useState(() => defaultAddress(me)?.id ?? 'new')
  const [street, setStreet] = useState('')
  const [zoneId, setZoneId] = useState('')
  const [saveNew, setSaveNew] = useState(true)
  const [schedule, setSchedule] = useState(() => pickInitialSchedule(buildFallbackDays()))
  const [payMethod, setPayMethod] = useState('cod')

  const [promoInput, setPromoInput] = useState('')
  const [promoCode, setPromoCode] = useState(null)
  const [appliedPromo, setAppliedPromo] = useState(null)
  const [checkingPromo, setCheckingPromo] = useState(false)
  const [promoErr, setPromoErr] = useState('')

  const [note, setNote] = useState('')
  const [consent, setConsent] = useState(false)
  const [tried, setTried] = useState(false)

  // Tải cấu hình cửa hàng, khu vực giao, tải khung giờ thật & khuyến mãi từ SQL Server
  useEffect(() => {
    let cancelled = false
    api
      .get('/storefront/checkout-meta')
      .then((data) => {
        if (cancelled) return
        setMeta(data)
        if (data.scheduleDays?.length) {
          setSchedule((prev) => {
            const curDay = data.scheduleDays.find((d) => d.date === prev.day)
            const curSlotOk = curDay?.slots.some((s) => s.id === prev.slotId && s.state === 'ok')
            if (curDay && curSlotOk) return prev
            return pickInitialSchedule(data.scheduleDays)
          })
        }
      })
      .catch((e) => {
        if (!cancelled) setSubmitErr(e.message)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const zones = useMemo(() => meta?.zones ?? FALLBACK_ZONES, [meta])
  const scheduleDays = useMemo(() => (meta?.scheduleDays?.length ? meta.scheduleDays : buildFallbackDays()), [meta])
  const storeInfo = meta?.store
    ? {
        name: meta.store.name,
        address: meta.store.address,
        hours: `${meta.store.openTime} – ${meta.store.closeTime}`,
        hotline: fallbackStore.hotline,
        minLeadMinutes: meta.store.minLeadMinutes,
        freeShipFrom: meta.store.freeShipFrom,
      }
    : { ...fallbackStore, minLeadMinutes: LEAD_MINUTES, freeShipFrom: FREE_SHIP_FROM }
  const promoList = meta?.promotions ?? []

  const addresses = me?.addresses ?? []
  const savedAddr = me && addrChoice !== 'new' ? addresses.find((a) => String(a.id) === String(addrChoice)) : null
  const delivery = fulfillment === 'delivery'
  const savedAddrZone = savedAddr ? findZone(zones, savedAddr.zoneId) : undefined
  const effZoneId = delivery ? (savedAddrZone ? savedAddrZone.id : zoneId) : undefined
  const zone = findZone(zones, effZoneId)

  // Tự kiểm tra lại mã giảm giá trên BE khi khách đổi khu vực, hình thức nhận hoặc giỏ hàng
  useEffect(() => {
    if (!promoCode || !lines.length) return
    let cancelled = false
    api
      .post('/storefront/promos/check', {
        couponCode: promoCode,
        fulfillment,
        zoneId: zone?.id ?? effZoneId ?? null,
        receiverPhone: phone || null,
        items: lines,
      })
      .then((res) => {
        if (!cancelled) {
          setAppliedPromo(res)
          setPromoErr('')
        }
      })
      .catch((e) => {
        if (!cancelled) {
          setPromoCode(null)
          setAppliedPromo(null)
          setPromoErr(`Mã ${promoCode} không còn áp dụng: ${e.message}`)
        }
      })
    return () => {
      cancelled = true
    }
  }, [promoCode, fulfillment, zone?.id, effZoneId, phone, lines])

  if (placedResult) {
    return (
      <Navigate
        to={`/dat-hang-thanh-cong/${placedResult.order.orderCode}`}
        replace
        state={{
          initialOrder: placedResult.order,
          initialPayment: placedResult.payment,
          payosError: placedResult.payosError,
        }}
      />
    )
  }
  if (!me) return <Navigate to="/dang-nhap?next=/thanh-toan" replace />
  if (!lines.length) return <Navigate to="/gio-hang" replace />

  const visibleDays = scheduleDays.slice(0, 2)
  const activeDayObj = scheduleDays.find((d) => d.date === schedule.day) ?? visibleDays[0]
  const daySlots = activeDayObj?.slots ?? []
  const slot = daySlots.find((s) => s.id === schedule.slotId)
  const hasDeal = lines.some((l) => l.deal)
  const shortages = av.shortages(lines)

  // Tính tổng hiển thị (ưu tiên kết quả đối soát từ BE khi đang áp mã giảm giá)
  const subtotal = appliedPromo?.subtotal ?? lines.reduce((s, l) => s + lineAmount(l), 0)
  const saving = lines.reduce((s, l) => s + lineBaseAmount(l) - lineAmount(l), 0)
  const baseFee = delivery ? Number(zone?.fee ?? 0) : 0
  const freeByThreshold = subtotal >= storeInfo.freeShipFrom
  const fee = !delivery || freeByThreshold ? 0 : baseFee
  const isFreeshipPromo = appliedPromo?.promo?.valueType === 'freeship'
  const discount = appliedPromo ? (isFreeshipPromo ? Math.min(fee, appliedPromo.promo.maxDiscount ?? fee) : appliedPromo.discount) : 0
  const total = Math.max(0, subtotal + fee - discount)
  const freeShipGap = delivery && subtotal < storeInfo.freeShipFrom ? storeInfo.freeShipFrom - subtotal : 0

  // ===== Kiểm tra dữ liệu trước khi gửi =====
  const errors = {}
  if (!name.trim()) errors.name = 'Vui lòng nhập tên người nhận'
  if (!isPhone(phone)) errors.phone = 'Số điện thoại gồm 10 số, bắt đầu bằng 0'
  if (delivery) {
    if (!savedAddr && !street.trim()) errors.street = 'Vui lòng nhập số nhà, tên đường'
    else if (savedAddr && !String(savedAddr.street ?? '').trim()) errors.street = 'Địa chỉ đã lưu thiếu số nhà, tên đường'
    if (!zone) errors.zone = 'Vui lòng chọn khu vực giao'
  }
  if (!slot) errors.slot = 'Vui lòng chọn khung giờ'
  else if (slot.state !== 'ok') errors.slot = 'Khung giờ này không còn nhận đơn, vui lòng chọn khung khác'
  if (hasDeal && !consent) errors.consent = 'Vui lòng xác nhận để tiếp tục'
  if (shortages.length) errors.stock = 'Một số sản phẩm không đủ hàng'
  const err = (k) => (tried ? errors[k] : undefined)

  const pickDay = (day) => {
    const targetDay = scheduleDays.find((d) => d.date === day)
    const keepCurrent = targetDay?.slots.some((x) => x.id === schedule.slotId && x.state === 'ok')
    const firstOk = targetDay?.slots.find((x) => x.state === 'ok')
    setSchedule({ day, slotId: keepCurrent ? schedule.slotId : (firstOk?.id ?? null) })
  }

  const pickAddress = (a) => {
    setAddrChoice(a.id)
    if (a.receiver) setName(a.receiver)
    if (a.phone) setPhone(a.phone)
  }

  const applyPromo = async (code) => {
    const clean = String(code ?? '').trim().toUpperCase()
    if (!clean) return
    setCheckingPromo(true)
    setPromoErr('')
    try {
      const res = await api.post('/storefront/promos/check', {
        couponCode: clean,
        fulfillment,
        zoneId: zone?.id ?? effZoneId ?? null,
        receiverPhone: phone || null,
        items: lines,
      })
      setPromoCode(res.promo.code)
      setAppliedPromo(res)
      setPromoInput('')
    } catch (e) {
      setPromoErr(e.message)
    } finally {
      setCheckingPromo(false)
    }
  }

  const removePromo = () => {
    setPromoCode(null)
    setAppliedPromo(null)
    setPromoErr('')
  }

  const submit = async (e) => {
    e.preventDefault()
    if (submitting) return
    setTried(true)
    setSubmitErr('')
    const first = ['name', 'phone', 'street', 'zone', 'slot', 'consent', 'stock'].find((k) => errors[k])
    if (first) {
      const target = { name: 'nguoi-nhan', phone: 'nguoi-nhan', street: 'hinh-thuc', zone: 'hinh-thuc', slot: 'thoi-gian', consent: 'xac-nhan', stock: 'tom-tat' }[first]
      document.getElementById(target)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      return
    }

    const streetVal = savedAddr ? savedAddr.street : street.trim()
    const shouldSave = Boolean(delivery && !savedAddr && saveNew)
    const token = customerTokenStore.get()
    setSubmitting(true)
    try {
      const res = await api.post('/storefront/orders', {
        receiverName: name.trim(),
        receiverPhone: normalizePhone(phone),
        fulfillment,
        street: delivery ? streetVal : null,
        zoneId: delivery ? (zone?.id ?? effZoneId) : null,
        slotDate: schedule.day,
        slotStart: slot.start,
        slotEnd: slot.end,
        paymentMethod: payMethod,
        couponCode: promoCode,
        customerNote: note.trim() || null,
        saveAddress: shouldSave,
        items: lines.map(({ key: _key, ...l }) => l),
      })

      upsertServerOrder(res.order)
      setPlacedResult(res)
      if (token === customerTokenStore.get()) {
        clearCart()
        // API đặt hàng đã xử lý lưu địa chỉ; chỉ tải lại sổ, không gửi thêm POST.
        if (shouldSave) refreshCustomer().catch((e) => {
          if (token === customerTokenStore.get()) toast({ title: 'Chưa thể tải lại sổ địa chỉ', description: e.message, tone: 'warning' })
        })
      }
    } catch (err2) {
      setSubmitErr(err2.message)
      toast({ title: 'Không thể đặt hàng', description: err2.message, tone: 'danger' })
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

      {submitErr && (
        <Notice tone="danger" title="Lỗi đặt hàng" className="mb-5">
          {submitErr}
        </Notice>
      )}

      <form onSubmit={submit} noValidate className="grid items-start gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-4">
          {/* (a) Người nhận */}
          <Section id="nguoi-nhan" step={1} title="Người nhận">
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
                  <span className="block text-xs text-ink-muted">15.000–35.000 ₫ · miễn phí đơn từ {money(storeInfo.freeShipFrom)}</span>
                </span>
              </ChoiceCard>
              <ChoiceCard
                checked={!delivery}
                onClick={() => {
                  setFulfillment('pickup')
                  if (payMethod === 'cod') setPayMethod('vietqr')
                }}
                className="flex items-start gap-3 p-3"
              >
                <Store className="mt-0.5 size-5 shrink-0" />
                <span>
                  <span className="block font-semibold">Nhận tại cửa hàng</span>
                  <span className="block text-xs text-ink-muted">Miễn phí · {storeInfo.hours}</span>
                </span>
              </ChoiceCard>
            </div>

            {!delivery && (
              <div className="mt-4 flex items-start gap-2.5 rounded-lg bg-cream p-3 text-sm">
                <MapPin className="mt-0.5 size-4 shrink-0 text-primary" />
                <div>
                  <p className="font-semibold">{storeInfo.name}</p>
                  <p className="text-ink-muted">{storeInfo.address}</p>
                  <p className="text-xs text-ink-subtle">Mở cửa {storeInfo.hours} · Hotline {storeInfo.hotline}</p>
                </div>
              </div>
            )}

            {delivery && (
              <div className="mt-4 space-y-3">
                {me && addresses.length > 0 && (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {addresses.map((a) => {
                      const az = findZone(zones, a.zoneId)
                      return (
                        <ChoiceCard key={a.id} checked={String(addrChoice) === String(a.id)} onClick={() => pickAddress(a)} className="p-3">
                          <span className="flex items-center gap-1.5">
                            <span className="font-semibold">{a.label}</span>
                            {a.isDefault && <Badge tone="fresh">Mặc định</Badge>}
                          </span>
                          <span className="mt-0.5 block text-ink">{a.street}{az ? `, ${az.name}` : ''}</span>
                          <span className="block text-xs text-ink-muted">{a.receiver} · {a.phone}</span>
                        </ChoiceCard>
                      )
                    })}
                    <ChoiceCard checked={addrChoice === 'new'} onClick={() => setAddrChoice('new')} className="flex items-center gap-2 p-3 font-semibold">
                      <Plus className="size-4" /> Địa chỉ khác
                    </ChoiceCard>
                  </div>
                )}

                {!savedAddr && (
                  <div className="grid gap-4 sm:grid-cols-[1fr_240px]">
                    <Field label="Địa chỉ" required error={err('street')}>
                      <Input value={street} onChange={(e) => setStreet(e.target.value)} placeholder="Số nhà/thôn, đường, xã" autoComplete="street-address" invalid={!!err('street')} />
                    </Field>
                    <Field label="Khu vực" required error={err('zone')} hint={zone ? `Phí ${money(zone.fee)} · ${zone.eta}` : 'Giao trong vùng phục vụ quanh Hòa Lạc'}>
                      <Select value={zoneId} onChange={(e) => setZoneId(e.target.value)} className={clsx(err('zone') && 'border-danger')}>
                        <option value="">Chọn khu vực…</option>
                        {zones.map((z) => <option key={z.id} value={String(z.id)}>{z.name} — {money(z.fee)}</option>)}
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
                {savedAddr && !savedAddrZone && (
                  <Field label="Khu vực" required error={err('zone')} hint={zone ? `Phí ${money(zone.fee)} · ${zone.eta}` : 'Địa chỉ đã lưu chưa có khu vực hợp lệ, vui lòng chọn khu vực giao'}>
                    <Select value={zoneId} onChange={(e) => setZoneId(e.target.value)} className={clsx(err('zone') && 'border-danger')}>
                      <option value="">Chọn khu vực…</option>
                      {zones.map((z) => <option key={z.id} value={String(z.id)}>{z.name} — {money(z.fee)}</option>)}
                    </Select>
                  </Field>
                )}
                {savedAddr && <ErrorText>{err('street')}</ErrorText>}
                {savedAddr && zone && <p className="text-xs text-ink-subtle">Phí giao {zone.name}: {money(zone.fee)} · dự kiến {zone.eta} sau khi xuất kho</p>}
              </div>
            )}
          </Section>

          {/* (c) Thời gian */}
          <Section id="thoi-gian" step={3} title={delivery ? 'Giờ giao' : 'Giờ nhận'}>
            <div className="mb-3 flex flex-wrap gap-2">
              {visibleDays.map((d, idx) => {
                const dayHasOpen = d.slots.some((s) => s.state === 'ok')
                const label = d.isToday ? 'Hôm nay' : idx === 1 ? 'Ngày mai' : dayMonth(`${d.date}T12:00:00`)
                return (
                  <ChoiceCard key={d.date} checked={schedule.day === d.date} disabled={!dayHasOpen} onClick={() => pickDay(d.date)} className="min-w-28 px-4">
                    <span className="block font-semibold">{label}</span>
                    <span className="block text-xs text-ink-muted">{!dayHasOpen ? 'Hết khung giờ' : dayMonth(`${d.date}T12:00:00`)}</span>
                  </ChoiceCard>
                )
              })}
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
              {daySlots.map((s) => {
                const st = s.state
                return (
                  <ChoiceCard key={s.id} checked={schedule.slotId === s.id && st === 'ok'} disabled={st !== 'ok'} onClick={() => setSchedule((x) => ({ ...x, slotId: s.id }))} className="text-center">
                    <span className="num block font-semibold">{s.label}</span>
                    {st === 'full' && <span className="block text-xs text-danger">Đã kín</span>}
                    {st === 'past' && <span className="block text-xs text-ink-subtle">Không kịp</span>}
                  </ChoiceCard>
                )
              })}
            </div>
            <p className="mt-2 text-xs text-ink-subtle">Đơn trong ngày cần đặt trước giờ bắt đầu ít nhất {storeInfo.minLeadMinutes} phút để cửa hàng cắt và đóng gói.</p>
            <ErrorText>{err('slot')}</ErrorText>
          </Section>

          {/* (d) Thanh toán */}
          <Section step={4} title="Thanh toán">
            <div className="space-y-2" role="radiogroup">
              {Object.entries(PAY_METHODS).map(([id, m]) => {
                const Icon = PAY_ICONS[id] ?? Banknote
                const disabled = !delivery && id === 'cod'
                const on = payMethod === id
                return (
                  <ChoiceCard key={id} checked={on} disabled={disabled} onClick={() => !disabled && setPayMethod(id)} className="flex w-full items-center gap-3 p-3">
                    <span className={clsx('grid size-5 shrink-0 place-items-center rounded-full border-2', on ? 'border-primary' : 'border-line')}>
                      {on && <span className="size-2.5 rounded-full bg-primary" />}
                    </span>
                    <Icon className="size-5 shrink-0" />
                    <span className="min-w-0">
                      <span className="block font-semibold">{m.label}</span>
                      <span className="block text-xs text-ink-muted">{disabled ? 'Chỉ áp dụng cho đơn giao tận nơi — đơn nhận tại cửa hàng vui lòng chọn VietQR.' : m.hint}</span>
                    </span>
                  </ChoiceCard>
                )
              })}
            </div>
          </Section>

          {/* (e) Mã giảm giá */}
          <Section step={5} title="Mã giảm giá">
            {promoCode && appliedPromo?.promo ? (
              <div className="flex items-center justify-between gap-3 rounded-lg border border-fresh/30 bg-fresh-soft p-3">
                <div className="flex min-w-0 items-start gap-2">
                  <TicketPercent className="mt-0.5 size-4 shrink-0 text-fresh" />
                  <div className="min-w-0">
                    <p className="font-mono font-bold text-fresh">{appliedPromo.promo.code}</p>
                    <p className="text-xs text-ink-muted">{appliedPromo.promo.desc || appliedPromo.promo.name}</p>
                  </div>
                </div>
                <Button size="sm" variant="ghost" onClick={removePromo}><X className="size-4" /> Bỏ mã</Button>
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
                        if (promoInput.trim() && !checkingPromo) applyPromo(promoInput)
                      }
                    }}
                    placeholder="Nhập mã giảm giá"
                    aria-label="Mã giảm giá"
                    className="font-mono uppercase"
                    invalid={!!promoErr}
                  />
                  <Button variant="secondary" className="h-11" disabled={!promoInput.trim() || checkingPromo} onClick={() => applyPromo(promoInput)}>
                    {checkingPromo ? 'Đang kiểm…' : 'Áp dụng'}
                  </Button>
                </div>
                {promoErr && <p className="mt-1.5 text-xs text-danger">{promoErr}</p>}
                {promoList.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {promoList.map((c) => (
                      <button
                        key={c.code}
                        type="button"
                        disabled={checkingPromo}
                        onClick={() => applyPromo(c.code)}
                        title={c.desc}
                        className="rounded-lg border border-dashed border-primary/40 bg-primary-soft/50 px-2.5 py-1.5 text-left text-xs hover:border-primary disabled:opacity-60"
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
          <Section step={6} title="Ghi chú">
            <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ví dụ: thái mỏng hơn, gọi trước khi giao, để ở bảo vệ…" maxLength={300} />
          </Section>

          {hasDeal && (
            <Card id="xac-nhan" className={clsx('scroll-mt-40 border-warning/40 bg-warning-soft p-4', err('consent') && 'border-danger')}>
              <label className="flex items-start gap-2.5 text-sm">
                <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 size-4 shrink-0 accent-primary" />
                <span>
                  <span className="inline-flex items-center gap-1 font-semibold text-warning"><Flame className="size-4" /> Đơn có hàng giá tốt</span>
                  <span className="block text-ink">Tôi đã biết hàng giá tốt có hạn sử dụng ngắn và sẽ chế biến sớm. <span className="text-primary">*</span></span>
                </span>
              </label>
              <ErrorText>{err('consent')}</ErrorText>
            </Card>
          )}
        </div>

        {/* Tóm tắt */}
        <Card id="tom-tat" className="scroll-mt-40 space-y-4 p-4 sm:p-5 lg:sticky lg:top-40">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold">Đơn hàng ({lines.length})</h2>
            <Link to="/gio-hang" className="text-sm font-medium text-primary hover:underline">Sửa giỏ</Link>
          </div>
          <ul className="max-h-64 space-y-2.5 overflow-y-auto pr-1 text-sm">
            {lines.map((l) => (
              <li key={l.key} className="flex items-start justify-between gap-3">
                <span className="min-w-0">
                  <MaterialIcon name={productOf(l.productId)?.image ?? 'restaurant'} className="mr-0.5 size-4 align-[-0.2em]" />
                  {lineLabel(l)} <span className="num text-ink-muted">×{l.qty}</span>
                  {l.deal && <Badge tone="deal" className="ml-1.5">−{l.deal.pct}%</Badge>}
                </span>
                <span className="num shrink-0 font-medium">{money(lineAmount(l))}</span>
              </li>
            ))}
          </ul>

          {shortages.length > 0 && (
            <Notice tone="danger" title="Không đủ hàng">
              Vui lòng quay lại <Link to="/gio-hang" className="font-semibold text-danger underline">giỏ hàng</Link> để điều chỉnh số lượng.
            </Notice>
          )}

          <dl className="space-y-2 border-t border-line pt-3 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-ink-muted">Tạm tính</dt>
              <dd className="num">{money(subtotal)}</dd>
            </div>
            {saving > 0 && (
              <div className="-mt-1 flex items-center gap-1 text-xs text-fresh">
                Tạm tính đã gồm giảm giá tốt {money(saving)}
              </div>
            )}
            <div className="flex justify-between gap-3">
              <dt className="text-ink-muted">Phí giao</dt>
              <dd className="text-right">
                {!delivery ? (
                  <span className="text-fresh">Miễn phí</span>
                ) : !zone ? (
                  <span className="text-ink-subtle">Chọn khu vực</span>
                ) : fee === 0 ? (
                  <>
                    <span className="text-fresh">Miễn phí</span>
                    {baseFee > 0 && <span className="num ml-1.5 text-xs text-ink-subtle line-through">{money(baseFee)}</span>}
                  </>
                ) : (
                  <span className="num">{money(fee)}</span>
                )}
              </dd>
            </div>
            {discount > 0 && (
              <div className="flex justify-between gap-3 text-fresh">
                <dt>Giảm giá mã {appliedPromo?.promo?.code}</dt>
                <dd className="num">−{money(discount)}</dd>
              </div>
            )}
            <div className="flex items-baseline justify-between gap-3 border-t border-line pt-3">
              <dt className="font-semibold">Tổng cộng</dt>
              <dd className="num text-xl font-bold text-primary">{money(total)}</dd>
            </div>
          </dl>
          {delivery && freeShipGap > 0 && (
            <p className="text-xs text-ink-subtle">Mua thêm {money(freeShipGap)} để được miễn phí giao.</p>
          )}

          {submitErr && (
            <Notice tone="danger" title="Không thể đặt hàng">
              {submitErr}
            </Notice>
          )}
          <Button type="submit" block size="lg" disabled={shortages.length > 0 || submitting}>
            {submitting
              ? (payMethod === 'vietqr' ? 'Đang tạo đơn & mã QR…' : 'Đang đặt hàng…')
              : (payMethod === 'vietqr' ? 'Tiếp tục thanh toán VietQR' : 'Đặt hàng')}
          </Button>
          {tried && Object.keys(errors).length > 0 && (
            <p className="text-center text-xs text-danger">Vui lòng kiểm tra lại các thông tin được đánh dấu.</p>
          )}
          <p className="text-center text-xs text-ink-subtle">
            Bằng việc đặt hàng, bạn đồng ý với <Link to="/chinh-sach" className="underline hover:text-primary">chính sách giao hàng & đổi trả</Link>.
          </p>
        </Card>
      </form>
    </div>
  )
}
