import clsx from 'clsx'
import { useState } from 'react'
import { AlertTriangle, Plus, Tag, Trash2 } from 'lucide-react'
import { Alert, Badge, Button, Field, Input, Modal, Money, ProductThumb, Select, Textarea, useToast, unitLabel } from '@/components/ui'
import { comboAvailable, customers, dealPrice, lineAmount, productOf, stockUsage } from '@/mocks/data'
import { date } from '@/lib/format'
import { useSession } from '@/lib/session'
import { consumeStock, formatStock, useDealOffers, useStock } from '@/modules/inventory/store'
import { addOrder, nextOrderId, nowIso } from '../store'
import { POLICY, SLOTS, comboParts, sellableProducts, shortDate } from '../mocks'

/** deal: null = giá thường · { pct } = suất "Giá tốt" (hàng cận hạn) khách chọn */
const emptyLine = () => ({ key: Math.random(), productId: '', optionId: '', qty: 1, prep: '', deal: null })

/** Giá trị ô chọn sản phẩm: "p01" (giá thường) hoặc "deal:p01:25" (giá tốt −25%) */
const pickerValue = (l) => (l.deal ? `deal:${l.productId}:${l.deal.pct}` : l.productId)
/** Khóa nhóm tồn của dòng: cùng sản phẩm + cùng phần tồn (giá thường / giá tốt cùng %) dùng chung giới hạn */
const poolKey = (l) => (l.deal ? `${l.productId}:${l.deal.pct}` : l.productId)

/** Nhãn sản phẩm trong ô chọn: hàng cắt hiện giá từ quy cách nhỏ nhất, còn lại giá / đơn vị */
const productLabel = (p) =>
  p.type === 'cut' ? `${p.name} — từ ${p.options[0].price.toLocaleString('vi-VN')} ₫ / ${p.options[0].label}` : `${p.name} — ${p.price.toLocaleString('vi-VN')} ₫${unitLabel(p.unit)}`

/** Dòng đơn lưu vào store: hàng cắt kèm quy cách + sơ chế, còn lại chỉ số lượng */
const toOrderLine = (l) => {
  const p = productOf(l.productId)
  const qty = Number(l.qty) || 1
  const base = p.type === 'cut' ? { productId: p.id, optionId: l.optionId, qty, prep: l.prep || undefined } : { productId: p.id, qty }
  return l.deal ? { ...base, deal: l.deal } : base
}

/** Modal "Ghi nhận đơn đặt" — khách đặt qua điện thoại / Zalo / Facebook, nhân viên nhập đơn */
export default function CreateOrderModal({ open, onClose, onCreated }) {
  const toast = useToast()
  const { user } = useSession()
  const stock = useStock()
  const offers = useDealOffers()
  const [customerId, setCustomerId] = useState('')
  const [guest, setGuest] = useState({ name: '', phone: '' })
  const [channel, setChannel] = useState('phone')
  const [fulfillment, setFulfillment] = useState('delivery')
  const [address, setAddress] = useState('')
  const [slot, setSlot] = useState('17:00 – 18:00')
  const [lines, setLines] = useState([emptyLine()])
  const [note, setNote] = useState('')
  const [tried, setTried] = useState(false)

  const cust = customers.find((c) => c.id === customerId)
  const fee = fulfillment === 'delivery' ? 15000 : 0
  const validLines = lines.filter((l) => l.productId)
  const subtotal = validLines.reduce((s, l) => s + lineAmount(toOrderLine(l)), 0)
  const sellableOffers = offers.filter((o) => productOf(o.productId)?.status === 'selling')
  const offerOf = (l) => (l.deal ? offers.find((o) => o.productId === l.productId && o.pct === l.deal.pct) : null)

  // Giới hạn tồn: cộng dồn lượng cần của mọi dòng theo sản phẩm — dòng thường và thành phần combo cùng dùng tồn giá thường,
  // dòng giá tốt tính theo suất (sản phẩm × %). So với tồn giá thường / lượng còn của suất.
  const need = {}
  validLines.forEach((l) => {
    const line = toOrderLine(l)
    stockUsage(line).forEach((u) => {
      const key = poolKey({ productId: u.productId, deal: line.deal })
      need[key] = (need[key] ?? 0) + u.amount
    })
  })
  /** Lỗi tồn của một dòng: "Còn 3 set", "Còn 7,6 kg giá thường", "Còn 2 gói giá tốt" — null nếu đủ */
  const stockError = (l) => {
    const p = productOf(l.productId)
    if (!p) return null
    if (p.type === 'combo') {
      const avail = comboAvailable(p, stock)
      if (Number(l.qty) > avail) return `Còn ${avail} set`
      const short = p.components.find((c) => need[c.productId] > (stock[c.productId] ?? 0))
      return short ? `Không đủ ${productOf(short.productId)?.name} giá thường cho cả đơn` : null
    }
    const avail = l.deal ? (offerOf(l)?.qty ?? 0) : (stock[p.id] ?? 0)
    return need[poolKey(l)] > avail ? `Còn ${formatStock(p, avail)} ${l.deal ? 'giá tốt' : 'giá thường'}` : null
  }
  const overLines = validLines.filter(stockError)

  const setLine = (key, patch) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)))

  const reset = () => {
    setCustomerId('')
    setGuest({ name: '', phone: '' })
    setAddress('')
    setLines([emptyLine()])
    setNote('')
    setTried(false)
  }

  const errors = {
    customer: !customerId && !(guest.name.trim() && guest.phone.trim()) ? 'Chọn khách hoặc nhập tên + SĐT khách mới' : null,
    address: fulfillment === 'delivery' && !(address.trim() || cust?.address) ? 'Nhập địa chỉ giao' : null,
    lines: validLines.length === 0 ? 'Thêm ít nhất 1 sản phẩm' : overLines.length ? 'Số lượng vượt quá tồn còn bán được' : null,
  }
  const hasError = Object.values(errors).some(Boolean)

  const submit = () => {
    setTried(true)
    if (hasError) return
    const id = nextOrderId()
    const at = nowIso()
    // Trừ tồn trước (FEFO) để lưu dòng kèm `picks` — soạn hàng biết lấy lần nhập nào, hủy đơn hoàn đúng chỗ
    const allocated = consumeStock(validLines.map(toOrderLine), { reason: `Đơn ${id}`, by: user.name })
    addOrder({
      id,
      channel,
      customerId: customerId || null,
      guest: customerId ? undefined : { ...guest, group: 'new' },
      createdAt: at,
      slot,
      fulfillment,
      status: 'new',
      payment: 'unpaid',
      payMethod: 'cod',
      delivery: fulfillment === 'delivery' ? 'unassigned' : 'none',
      shipperId: null,
      fee,
      paid: 0,
      address: fulfillment === 'delivery' ? address.trim() || cust?.address : null,
      distanceKm: fulfillment === 'delivery' ? 1.5 : undefined,
      lines: allocated,
      history: [{ at, title: 'Tạo đơn', description: `${channel === 'phone' ? 'Nhận đơn qua điện thoại' : 'Nhận đơn qua Zalo / Facebook'}. Đã trừ tồn kho.`, by: user.name, tone: 'neutral' }],
      notes: note.trim() ? [{ at, by: user.name, text: note.trim() }] : [],
    })
    toast(`Đã tạo đơn ${id}`)
    reset()
    onCreated?.(id)
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Ghi nhận đơn đặt"
      subtitle="Khách đặt qua điện thoại hoặc Zalo / Facebook — giá cố định theo quy cách"
      size="xl"
      footer={
        <>
          <div className="mr-auto text-sm">
            Tổng <Money value={subtotal + fee} strong className="text-base ml-1" />
          </div>
          <Button variant="secondary" onClick={onClose}>
            Hủy
          </Button>
          <Button onClick={submit}>Tạo đơn</Button>
        </>
      }
    >
      <div className="grid md:grid-cols-2 gap-4">
        <Field label="Khách hàng" required error={tried && errors.customer}>
          <Select value={customerId} onChange={(e) => setCustomerId(e.target.value)} placeholder="— Khách mới —" options={customers.map((c) => ({ value: c.id, label: `${c.name} · ${c.phone}` }))} />
        </Field>
        <Field label="Kênh">
          <Select value={channel} onChange={(e) => setChannel(e.target.value)} options={[{ value: 'phone', label: 'Điện thoại' }, { value: 'social', label: 'Zalo / Facebook' }]} />
        </Field>
        {!customerId && (
          <>
            <Field label="Tên khách mới" required>
              <Input value={guest.name} onChange={(e) => setGuest({ ...guest, name: e.target.value })} placeholder="VD: Nguyễn Văn A" />
            </Field>
            <Field label="Số điện thoại" required>
              <Input value={guest.phone} onChange={(e) => setGuest({ ...guest, phone: e.target.value })} placeholder="09xx xxx xxx" inputMode="tel" />
            </Field>
          </>
        )}
        {cust?.note && (
          <Alert tone="info" className="md:col-span-2" title="Ghi chú khách">
            {cust.note}
          </Alert>
        )}
        <Field label="Hình thức nhận">
          <Select value={fulfillment} onChange={(e) => setFulfillment(e.target.value)} options={[{ value: 'delivery', label: 'Giao hàng (phí 15.000 ₫)' }, { value: 'pickup', label: 'Nhận tại tiệm' }]} />
        </Field>
        <Field label="Khung giờ">
          <Select value={slot} onChange={(e) => setSlot(e.target.value)} options={SLOTS} />
        </Field>
        {fulfillment === 'delivery' && (
          <Field label="Địa chỉ giao" required className="md:col-span-2" error={tried && errors.address} hint={`Vùng phục vụ: bán kính ${POLICY.serviceRadiusKm} km quanh cửa hàng`}>
            <Input value={address} onChange={(e) => setAddress(e.target.value)} placeholder={cust?.address ?? 'Số nhà/thôn, đường, khu vực/xã'} />
          </Field>
        )}
      </div>

      <div className="mt-5">
        <div className="flex items-center justify-between mb-2">
          <p className="text-sm font-semibold">Sản phẩm</p>
          {tried && errors.lines && <span className="text-xs text-danger">{errors.lines}</span>}
        </div>
        <div className="rounded-lg border border-line divide-y divide-line">
          {lines.map((l) => {
            const p = productOf(l.productId)
            const avail = p?.type === 'combo' ? comboAvailable(p, stock) : null
            const offer = offerOf(l)
            const priceOf = (price) => (l.deal ? dealPrice(price, l.deal.pct) : price)
            return (
              <div key={l.key} className="p-3 space-y-2">
                <div className="grid grid-cols-12 gap-2 items-end">
                  <div className="col-span-12 sm:col-span-7 flex items-end gap-2">
                    <ProductThumb product={p} size="md" />
                    <Field label="Sản phẩm" className="flex-1">
                      <Select
                        value={pickerValue(l)}
                        onChange={(e) => {
                          const [productId, pct] = e.target.value.startsWith('deal:') ? e.target.value.slice(5).split(':') : [e.target.value]
                          const np = productOf(productId)
                          setLine(l.key, { productId, deal: pct ? { pct: Number(pct) } : null, optionId: np?.type === 'cut' ? np.options[0].id : '', prep: '', qty: 1 })
                        }}
                        placeholder="Chọn sản phẩm"
                        options={[
                          ...sellableProducts.map((x) => ({ value: x.id, label: productLabel(x) })),
                          ...(sellableOffers.length ? [{ value: '__deal', label: '── Giá tốt · hàng cận hạn ──', disabled: true }] : []),
                          ...sellableOffers.map((o) => {
                            const op = productOf(o.productId)
                            return { value: `deal:${o.productId}:${o.pct}`, label: `🏷 ${op.name} — Giá tốt −${o.pct}% · HSD ${shortDate(o.expiry)} · còn ${formatStock(op, o.qty)}` }
                          }),
                        ]}
                      />
                    </Field>
                  </div>
                  <Field label={p?.type === 'combo' ? 'Số set' : 'Số lượng'} className="col-span-5 sm:col-span-2" error={stockError(l)}>
                    <Input type="number" min={1} max={avail ?? undefined} value={l.qty} onChange={(e) => setLine(l.key, { qty: e.target.value })} disabled={!p} />
                  </Field>
                  <div className="col-span-5 sm:col-span-2 text-right pb-2.5">
                    <Money value={p ? lineAmount(toOrderLine(l)) : 0} strong />
                  </div>
                  <div className="col-span-2 sm:col-span-1 flex justify-end pb-1">
                    <Button variant="ghost" size="sm" icon={Trash2} aria-label="Xóa dòng" onClick={() => setLines((ls) => (ls.length > 1 ? ls.filter((x) => x.key !== l.key) : [emptyLine()]))} />
                  </div>
                </div>
                {p?.type === 'cut' && (
                  <div className="flex flex-wrap items-end gap-3">
                    <div>
                      <p className="text-xs font-medium text-ink-muted mb-1">Quy cách</p>
                      <div className="flex flex-wrap gap-1.5">
                        {p.options.map((o) => (
                          <button
                            key={o.id}
                            type="button"
                            onClick={() => setLine(l.key, { optionId: o.id })}
                            className={clsx('rounded-md border px-2.5 py-1 text-xs', l.optionId === o.id ? 'border-primary bg-primary-soft text-primary font-medium' : 'border-line hover:bg-surface-muted')}
                          >
                            {o.label} · {l.deal && <span className="num line-through text-ink-subtle mr-1">{o.price.toLocaleString('vi-VN')}</span>}
                            <span className="num">{priceOf(o.price).toLocaleString('vi-VN')} ₫</span>
                          </button>
                        ))}
                      </div>
                    </div>
                    {p.prep?.length > 0 && (
                      <Field label="Sơ chế" className="w-40">
                        <Select size="sm" value={l.prep} onChange={(e) => setLine(l.key, { prep: e.target.value })} placeholder="Không" options={p.prep} />
                      </Field>
                    )}
                  </div>
                )}
                {l.deal && (
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <Badge tone="warning" icon={Tag}>
                      Giá tốt −{l.deal.pct}%
                    </Badge>
                    <span className="inline-flex items-center gap-1 text-[#B54708]">
                      <AlertTriangle className="size-3.5" />
                      Hàng cận hạn — báo khách hạn sử dụng {offer ? date(offer.expiry) : '—'} trước khi chốt
                    </span>
                  </div>
                )}
                {p?.type === 'combo' && (
                  <p className="text-xs text-ink-muted">
                    {comboParts(p)}
                    {p.extras ? ` · Kèm: ${p.extras}` : ''} · <span className={clsx('font-medium', avail > 0 ? 'text-fresh' : 'text-danger')}>{avail > 0 ? `Còn bán được ${avail} set` : 'Hết hàng thành phần'}</span>
                  </p>
                )}
              </div>
            )
          })}
        </div>
        <Button variant="secondary" size="sm" icon={Plus} className="mt-2" onClick={() => setLines((ls) => [...ls, emptyLine()])}>
          Thêm sản phẩm
        </Button>
      </div>

      <Field label="Ghi chú nội bộ" className="mt-4">
        <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="VD: khách dặn chia túi, gọi trước khi giao…" />
      </Field>
    </Modal>
  )
}
