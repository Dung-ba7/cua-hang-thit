import { useMemo, useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { Alert, Button, Field, Input, Modal, Money, ProductThumb, Select, Textarea, useToast, unitLabel } from '@/components/ui'
import { customers, productOf } from '@/mocks/data'
import { weight as fmtWeight } from '@/lib/format'
import { addOrder, nextOrderId, nowIso } from '../store'
import { POLICY, SLOTS, provisionalLine, sellableProducts } from '../mocks'

const emptyLine = () => ({ key: Math.random(), productId: '', orderedWeight: 500, qty: 1, prep: '' })

/** Modal "Ghi nhận đơn đặt" — khách đặt qua điện thoại / Zalo / Facebook, nhân viên nhập đơn */
export default function CreateOrderModal({ open, onClose, onCreated }) {
  const toast = useToast()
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
  const subtotal = useMemo(() => validLines.reduce((s, l) => s + provisionalLine(l), 0), [validLines])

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
    lines: validLines.length === 0 ? 'Thêm ít nhất 1 sản phẩm' : null,
  }
  const hasError = Object.values(errors).some(Boolean)

  const submit = () => {
    setTried(true)
    if (hasError) return
    const id = nextOrderId()
    const at = nowIso()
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
      deposit: 0,
      address: fulfillment === 'delivery' ? address.trim() || cust?.address : null,
      distanceKm: fulfillment === 'delivery' ? 1.5 : undefined,
      lines: validLines.map((l) => {
        const p = productOf(l.productId)
        return p.unit === 'kg' ? { productId: l.productId, orderedWeight: Number(l.orderedWeight), actualWeight: null, lotId: null, prep: l.prep || undefined } : { productId: l.productId, qty: Number(l.qty), lotId: null }
      }),
      history: [{ at, title: 'Tạo đơn', description: channel === 'phone' ? 'Nhận đơn qua điện thoại' : 'Nhận đơn qua Zalo / Facebook', by: 'Trần Văn Phúc', tone: 'neutral' }],
      notes: note.trim() ? [{ at, by: 'Trần Văn Phúc', text: note.trim() }] : [],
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
      subtitle="Khách đặt qua điện thoại hoặc Zalo / Facebook — giá tạm tính, chốt sau khi cân"
      size="xl"
      footer={
        <>
          <div className="mr-auto text-sm">
            Tạm tính <Money value={subtotal + fee} strong className="text-base ml-1" />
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
            <Input value={address} onChange={(e) => setAddress(e.target.value)} placeholder={cust?.address ?? 'Số nhà, đường, phường, quận'} />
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
            return (
              <div key={l.key} className="p-3 grid grid-cols-12 gap-2 items-end">
                <div className="col-span-12 sm:col-span-5 flex items-end gap-2">
                  <ProductThumb product={p} size="md" />
                  <Field label="Sản phẩm" className="flex-1">
                    <Select value={l.productId} onChange={(e) => setLine(l.key, { productId: e.target.value, prep: '' })} placeholder="Chọn sản phẩm" options={sellableProducts.map((x) => ({ value: x.id, label: `${x.name} — ${x.price.toLocaleString('vi-VN')} ₫${unitLabel(x.unit)}` }))} />
                  </Field>
                </div>
                {p?.unit === 'kg' ? (
                  <Field label="Trọng lượng đặt" className="col-span-5 sm:col-span-2" hint={`Tối thiểu ${fmtWeight(p.minWeight)}`}>
                    <Input type="number" min={p.minWeight} step={p.step} value={l.orderedWeight} onChange={(e) => setLine(l.key, { orderedWeight: e.target.value })} suffix="g" />
                  </Field>
                ) : (
                  <Field label="Số lượng" className="col-span-5 sm:col-span-2">
                    <Input type="number" min={1} value={l.qty} onChange={(e) => setLine(l.key, { qty: e.target.value })} disabled={!p} />
                  </Field>
                )}
                <Field label="Sơ chế" className="col-span-7 sm:col-span-2">
                  <Select value={l.prep} onChange={(e) => setLine(l.key, { prep: e.target.value })} placeholder="Không" options={p?.prep ?? []} disabled={!p?.prep?.length} />
                </Field>
                <div className="col-span-10 sm:col-span-2 text-right pb-2.5">
                  <Money value={p ? provisionalLine(l) : 0} />
                </div>
                <div className="col-span-2 sm:col-span-1 flex justify-end pb-1">
                  <Button variant="ghost" size="sm" icon={Trash2} aria-label="Xóa dòng" onClick={() => setLines((ls) => (ls.length > 1 ? ls.filter((x) => x.key !== l.key) : [emptyLine()]))} />
                </div>
              </div>
            )
          })}
        </div>
        <Button variant="secondary" size="sm" icon={Plus} className="mt-2" onClick={() => setLines((ls) => [...ls, emptyLine()])}>
          Thêm sản phẩm
        </Button>
        <p className="text-xs text-ink-muted mt-3">Hàng bán theo cân: giá chốt theo trọng lượng thực tế, chênh lệch cho phép ±{POLICY.weightTolerance}% — vượt mức sẽ hỏi lại khách.</p>
      </div>

      <Field label="Ghi chú nội bộ" className="mt-4">
        <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="VD: khách dặn chia túi, gọi trước khi giao…" />
      </Field>
    </Modal>
  )
}
