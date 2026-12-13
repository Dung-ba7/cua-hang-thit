// Thanh toán: người nhận, hình thức nhận, khung giờ, phương thức thanh toán, mã giảm giá, ghi chú → tạo đơn.
import { useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { Truck, Store, MapPin, Banknote, QrCode, Flame, X, TicketPercent, Plus, ChevronRight } from 'lucide-react'
import { Badge, Button, Card, ChoiceCard, Field, Input, Notice, Select, Textarea, clsx } from '@/components/ui'
import { MaterialIcon } from '@/components/MaterialIcon'
import { useCart, clearCart, cartTotals, checkPromo } from '@/lib/cart'
import { useAvailability } from '@/lib/availability'
import { placeOrder } from '@/lib/orders'
import { useCustomer, saveAddress, defaultAddress } from '@/lib/session'
import { nowDate, todayIso, addDays } from '@/lib/clock'
import { money, dayMonth, isPhone, normalizePhone } from '@/lib/format'
import { productOf, lineLabel, lineAmount } from '@/lib/catalog'
import { store } from '@/mocks/catalog'
import { ZONES, SLOTS, LEAD_MINUTES, FULL_SLOTS, PAY_METHODS, PROMO_CODES, FREE_SHIP_FROM } from '@/mocks/shop'

const PAY_ICONS = { cod: Banknote, vietqr: QrCode }
const zoneOf = (id) => ZONES.find((z) => z.id === id)

/** 'ok' | 'past' (đã qua / quá sát giờ) | 'full' (đã kín) */
function slotState(day, slot) {
  if (FULL_SLOTS.includes(`${day}_${slot.id}`)) return 'full'
  if (day === todayIso()) {
    const now = nowDate()
    const [h, m] = slot.start.split(':').map(Number)
    const start = new Date(now)
    start.setHours(h, m, 0, 0)
    if (start.getTime() <= now.getTime() + LEAD_MINUTES * 60000) return 'past'
  }
  return 'ok'
}
const firstFree = (day) => SLOTS.find((s) => slotState(day, s) === 'ok')

function initialSchedule() {
  const today = todayIso()
  const day = firstFree(today) ? today : addDays(today, 1)
  return { day, slotId: firstFree(day)?.id ?? null }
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

  const [placedId, setPlacedId] = useState(null)
  const [name, setName] = useState(() => me?.name || defaultAddress(me)?.receiver || '')
  const [phone, setPhone] = useState(() => me?.phone || defaultAddress(me)?.phone || '')
  const [fulfillment, setFulfillment] = useState('delivery')
  const [addrChoice, setAddrChoice] = useState(() => defaultAddress(me)?.id ?? 'new')
  const [street, setStreet] = useState('')
  const [zoneId, setZoneId] = useState('')
  const [saveNew, setSaveNew] = useState(true)
  const [schedule, setSchedule] = useState(initialSchedule)
  const [payMethod, setPayMethod] = useState('cod')
  const [promoInput, setPromoInput] = useState('')
  const [promoCode, setPromoCode] = useState(null)
  const [promoErr, setPromoErr] = useState('')
  const [note, setNote] = useState('')
  const [consent, setConsent] = useState(false)
  const [tried, setTried] = useState(false)

  if (placedId) return <Navigate to={`/dat-hang-thanh-cong/${placedId}`} replace />
  if (!lines.length) return <Navigate to="/gio-hang" replace />

  const addresses = me?.addresses ?? []
  const savedAddr = me && addrChoice !== 'new' ? addresses.find((a) => a.id === addrChoice) : null
  const delivery = fulfillment === 'delivery'
  const effZoneId = delivery ? (savedAddr ? savedAddr.zoneId : zoneId) : undefined
  const zone = zoneOf(effZoneId)
  const today = todayIso()
  const tomorrow = addDays(today, 1)
  const todayOpen = !!firstFree(today)
  const slot = SLOTS.find((s) => s.id === schedule.slotId)
  const hasDeal = lines.some((l) => l.deal)
  const shortages = av.shortages(lines)
  const t = cartTotals(lines, { fulfillment, zoneId: effZoneId, promoCode })

  // ===== Kiểm tra =====
  const errors = {}
  if (!name.trim()) errors.name = 'Vui lòng nhập tên người nhận'
  if (!isPhone(phone)) errors.phone = 'Số điện thoại gồm 10 số, bắt đầu bằng 0'
  if (delivery && !savedAddr) {
    if (!street.trim()) errors.street = 'Vui lòng nhập số nhà, tên đường'
    if (!zoneId) errors.zone = 'Vui lòng chọn khu vực giao'
  }
  if (!slot) errors.slot = 'Vui lòng chọn khung giờ'
  else if (slotState(schedule.day, slot) !== 'ok') errors.slot = 'Khung giờ này không còn nhận đơn, vui lòng chọn khung khác'
  if (hasDeal && !consent) errors.consent = 'Vui lòng xác nhận để tiếp tục'
  if (shortages.length) errors.stock = 'Một số sản phẩm không đủ hàng'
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
    const r = checkPromo(code, lines)
    if (r.error) {
      setPromoErr(r.error)
      return
    }
    setPromoCode(r.promo.code)
    setPromoErr('')
    setPromoInput('')
  }

  const submit = (e) => {
    e.preventDefault()
    setTried(true)
    const first = ['name', 'phone', 'street', 'zone', 'slot', 'consent', 'stock'].find((k) => errors[k])
    if (first) {
      const target = { name: 'nguoi-nhan', phone: 'nguoi-nhan', street: 'hinh-thuc', zone: 'hinh-thuc', slot: 'thoi-gian', consent: 'xac-nhan', stock: 'tom-tat' }[first]
      document.getElementById(target)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      return
    }
    const streetVal = savedAddr ? savedAddr.street : street.trim()
    const address = delivery ? `${streetVal}, ${zone.name}` : undefined
    if (me && delivery && !savedAddr && saveNew) {
      saveAddress({ label: 'Khác', receiver: name.trim(), phone: normalizePhone(phone), street: streetVal, zoneId })
    }
    const id = placeOrder({
      customer: { name: name.trim(), phone: normalizePhone(phone) },
      fulfillment,
      address,
      zoneId: effZoneId,
      date: schedule.day,
      slot: slot.label,
      payMethod,
      lines: lines.map(({ key: _key, ...l }) => l),
      fee: t.fee,
      discount: t.discount,
      promo: t.promo?.code,
      note: note.trim() || undefined,
    })
    setPlacedId(id)
    clearCart()
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:py-10">
      <div className="mb-5 flex items-center gap-1.5 text-sm text-ink-muted">
        <Link to="/gio-hang" className="hover:text-primary">Giỏ hàng</Link>
        <ChevronRight className="size-4" />
        <span className="font-medium text-ink">Đặt hàng</span>
      </div>
      <h1 className="mb-5 text-2xl font-bold sm:text-3xl">Đặt hàng</h1>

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
                  <span className="block text-xs text-ink-muted">15.000–30.000 ₫ · miễn phí đơn từ {money(FREE_SHIP_FROM)}</span>
                </span>
              </ChoiceCard>
              <ChoiceCard checked={!delivery} onClick={() => setFulfillment('pickup')} className="flex items-start gap-3 p-3">
                <Store className="mt-0.5 size-5 shrink-0" />
                <span>
                  <span className="block font-semibold">Nhận tại cửa hàng</span>
                  <span className="block text-xs text-ink-muted">Miễn phí · {store.hours}</span>
                </span>
              </ChoiceCard>
            </div>

            {!delivery && (
              <div className="mt-4 flex items-start gap-2.5 rounded-lg bg-cream p-3 text-sm">
                <MapPin className="mt-0.5 size-4 shrink-0 text-primary" />
                <div>
                  <p className="font-semibold">{store.name}</p>
                  <p className="text-ink-muted">{store.address}</p>
                  <p className="text-xs text-ink-subtle">Mở cửa {store.hours} · Hotline {store.hotline}</p>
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
                    <Field label="Khu vực" required error={err('zone')} hint={zone ? `Phí ${money(zone.fee)} · ${zone.eta}` : 'Giao trong bán kính ~5 km quanh Hòa Lạc'}>
                      <Select value={zoneId} onChange={(e) => setZoneId(e.target.value)} className={clsx(err('zone') && 'border-danger')}>
                        <option value="">Chọn khu vực…</option>
                        {ZONES.map((z) => <option key={z.id} value={z.id}>{z.name} — {money(z.fee)}</option>)}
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
            <p className="mt-2 text-xs text-ink-subtle">Đơn trong ngày cần đặt trước giờ bắt đầu ít nhất {LEAD_MINUTES} phút để cửa hàng cắt và đóng gói.</p>
            <ErrorText>{err('slot')}</ErrorText>
          </Section>

          {/* (d) Thanh toán */}
          <Section step={4} title="Thanh toán">
            <div className="space-y-2" role="radiogroup">
              {Object.entries(PAY_METHODS).map(([id, m]) => {
                const Icon = PAY_ICONS[id] ?? Banknote
                const on = payMethod === id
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
            {promoCode && t.promo ? (
              <div className="flex items-center justify-between gap-3 rounded-lg border border-fresh/30 bg-fresh-soft p-3">
                <div className="flex min-w-0 items-start gap-2">
                  <TicketPercent className="mt-0.5 size-4 shrink-0 text-fresh" />
                  <div className="min-w-0">
                    <p className="font-mono font-bold text-fresh">{t.promo.code}</p>
                    <p className="text-xs text-ink-muted">{t.promo.desc}</p>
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
                {promoCode && t.promoError && <p className="mt-1.5 text-xs text-danger">Mã {promoCode} không còn áp dụng: {t.promoError}</p>}
                <div className="mt-3 flex flex-wrap gap-2">
                  {PROMO_CODES.map((c) => (
                    <button key={c.code} type="button" onClick={() => applyPromo(c.code)} title={c.desc}
                      className="rounded-lg border border-dashed border-primary/40 bg-primary-soft/50 px-2.5 py-1.5 text-left text-xs hover:border-primary">
                      <span className="font-mono font-bold text-primary">{c.code}</span>
                      <span className="block text-ink-muted">{c.desc}</span>
                    </button>
                  ))}
                </div>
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
              <dd className="num">{money(t.subtotal)}</dd>
            </div>
            {t.saving > 0 && (
              <div className="-mt-1 flex items-center gap-1 text-xs text-fresh">
                Tạm tính đã gồm giảm giá tốt {money(t.saving)}
              </div>
            )}
            <div className="flex justify-between gap-3">
              <dt className="text-ink-muted">Phí giao</dt>
              <dd className="text-right">
                {!delivery ? (
                  <span className="text-fresh">Miễn phí</span>
                ) : !zone ? (
                  <span className="text-ink-subtle">Chọn khu vực</span>
                ) : t.fee === 0 ? (
                  <>
                    <span className="text-fresh">Miễn phí</span>
                    {t.shipWaived > 0 && <span className="num ml-1.5 text-xs text-ink-subtle line-through">{money(t.shipWaived)}</span>}
                  </>
                ) : (
                  <span className="num">{money(t.fee)}</span>
                )}
              </dd>
            </div>
            {t.discount > 0 && (
              <div className="flex justify-between gap-3 text-fresh">
                <dt>Giảm giá mã {t.promo?.code}</dt>
                <dd className="num">−{money(t.discount)}</dd>
              </div>
            )}
            <div className="flex items-baseline justify-between gap-3 border-t border-line pt-3">
              <dt className="font-semibold">Tổng cộng</dt>
              <dd className="num text-xl font-bold text-primary">{money(t.total)}</dd>
            </div>
          </dl>
          {delivery && t.freeShipGap > 0 && (
            <p className="text-xs text-ink-subtle">Mua thêm {money(t.freeShipGap)} để được miễn phí giao.</p>
          )}

          <Button type="submit" block size="lg" disabled={shortages.length > 0}>Đặt hàng</Button>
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
