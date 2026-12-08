import { CalendarClock, Minus, Plus, Save, Store, Trash2, Truck } from 'lucide-react'
import { Badge, Button, Card, CardHeader, EmptyState, Field, IconButton, Input, Progress } from '@/components/ui'

function Stepper({ value, onChange, disabled, min = 0 }) {
  return (
    <div className="inline-flex items-center rounded-md border border-line">
      <button type="button" disabled={disabled || value <= min} onClick={() => onChange(value - 1)} className="size-8 inline-flex items-center justify-center text-ink-muted hover:bg-canvas disabled:opacity-40" aria-label="Giảm">
        <Minus className="size-3.5" />
      </button>
      <span className="num w-9 text-center text-sm font-semibold">{value}</span>
      <button type="button" disabled={disabled} onClick={() => onChange(value + 1)} className="size-8 inline-flex items-center justify-center text-ink-muted hover:bg-canvas disabled:opacity-40" aria-label="Tăng">
        <Plus className="size-3.5" />
      </button>
    </div>
  )
}

function SlotTable({ title, subtitle, icon: Icon, slots, onChange, canEdit, unit }) {
  const set = (id, patch) => onChange(slots.map((s) => (s.id === id ? { ...s, ...patch } : s)))
  const add = () => {
    const last = slots[slots.length - 1]
    const h = last ? parseInt(last.to, 10) : 8
    onChange([...slots, { id: `s${Date.now()}`, from: `${String(h).padStart(2, '0')}:00`, to: `${String(h + 1).padStart(2, '0')}:00`, capacity: last?.capacity ?? 8, booked: 0 }])
  }
  const totalCap = slots.reduce((s, x) => s + x.capacity, 0)
  const totalBooked = slots.reduce((s, x) => s + x.booked, 0)
  return (
    <Card padded={false}>
      <div className="flex items-center justify-between px-5 py-4 border-b border-line">
        <div className="flex items-center gap-3">
          <span className="size-9 rounded-md bg-canvas flex items-center justify-center"><Icon className="size-4 text-ink-muted" /></span>
          <div>
            <h3 className="text-base font-semibold">{title}</h3>
            <p className="text-xs text-ink-muted">{subtitle}</p>
          </div>
        </div>
        <span className="text-xs text-ink-muted num">Hôm nay: {totalBooked}/{totalCap} {unit}</span>
      </div>
      {slots.length === 0 ? (
        <EmptyState icon={CalendarClock} title="Chưa có khung giờ" action={<Button size="sm" icon={Plus} disabled={!canEdit} onClick={add}>Thêm khung giờ</Button>} />
      ) : (
        <>
          <div className="divide-y divide-line">
            {slots.map((s) => {
              const full = s.booked >= s.capacity
              const ratio = s.capacity ? s.booked / s.capacity : 0
              return (
                <div key={s.id} className="flex flex-wrap items-center gap-4 px-5 py-2.5">
                  <div className="flex items-center gap-1.5">
                    <Input type="time" size="sm" value={s.from} disabled={!canEdit} onChange={(e) => set(s.id, { from: e.target.value })} className="w-28 num" aria-label="Bắt đầu" />
                    <span className="text-ink-subtle">–</span>
                    <Input type="time" size="sm" value={s.to} disabled={!canEdit} onChange={(e) => set(s.id, { to: e.target.value })} className="w-28 num" aria-label="Kết thúc" />
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-ink-muted">Sức chứa</span>
                    <Stepper value={s.capacity} min={Math.max(1, s.booked)} disabled={!canEdit} onChange={(v) => set(s.id, { capacity: v })} />
                  </div>
                  <div className="flex-1 min-w-36">
                    <div className="flex justify-between text-[11px] text-ink-muted mb-1">
                      <span>Đã đặt hôm nay</span>
                      <span className="num">{s.booked}/{s.capacity}</span>
                    </div>
                    <Progress value={s.booked} max={s.capacity} tone={full ? 'danger' : ratio >= 0.8 ? 'warning' : 'fresh'} />
                  </div>
                  {full ? <Badge tone="danger">Đã đầy</Badge> : <span className="w-[62px]" />}
                  <IconButton size="sm" icon={Trash2} label={s.booked ? 'Khung đã có đơn — không xóa được' : 'Xóa khung'} disabled={!canEdit || s.booked > 0} className="hover:text-danger" onClick={() => onChange(slots.filter((x) => x.id !== s.id))} />
                </div>
              )
            })}
          </div>
          <div className="px-5 py-3 border-t border-line">
            <Button variant="ghost" size="sm" icon={Plus} disabled={!canEdit} onClick={add}>Thêm khung giờ</Button>
          </div>
        </>
      )}
    </Card>
  )
}

export default function SlotsTab({ cfg, setCfg, canEdit, onSave }) {
  const c = cfg.cutoff
  const setCut = (k, v) => setCfg((x) => ({ ...x, cutoff: { ...x.cutoff, [k]: v } }))
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader title="Nhận đơn & giờ chốt" subtitle="Khung giờ nhân viên được chọn khi nhận đơn điện thoại / Zalo / Facebook" />
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Field label="Chốt đơn giao trong ngày lúc" hint="Sau giờ này chỉ đặt cho hôm sau">
            <Input type="time" value={c.sameDayUntil} disabled={!canEdit} onChange={(e) => setCut('sameDayUntil', e.target.value)} className="num" />
          </Field>
          <Field label="Đặt trước tối thiểu" hint="Tính từ lúc đặt tới đầu khung giờ">
            <Input value={c.leadMinutes} disabled={!canEdit} onChange={(e) => setCut('leadMinutes', parseInt(e.target.value, 10) || 0)} suffix="phút" className="num" />
          </Field>
          <Field label="Thời gian sơ chế chuẩn" hint="Dùng ước tính giờ sẵn sàng">
            <Input value={c.prepMinutes} disabled={!canEdit} onChange={(e) => setCut('prepMinutes', parseInt(e.target.value, 10) || 0)} suffix="phút" className="num" />
          </Field>
          <Field label="Đặt trước tối đa" hint="Số ngày được hẹn trước">
            <Input value={c.maxDaysAhead} disabled={!canEdit} onChange={(e) => setCut('maxDaysAhead', parseInt(e.target.value, 10) || 0)} suffix="ngày" className="num" />
          </Field>
        </div>
        <p className="text-xs text-ink-muted mt-4 rounded-md bg-surface-muted border border-line px-3 py-2">
          Ví dụ: nhận đơn lúc 09:00 thì khung sớm nhất là bắt đầu từ <span className="num font-medium text-ink">{(() => { const t = 9 * 60 + c.leadMinutes; return `${String(Math.ceil(t / 60)).padStart(2, '0')}:00` })()}</span>; đặt sau <span className="num font-medium text-ink">{c.sameDayUntil}</span> chỉ hẹn được khung của ngày mai.
        </p>
      </Card>
      <SlotTable title="Khung giờ giao hàng" subtitle="Số đơn tối đa mỗi khung (theo số shipper khả dụng)" icon={Truck} unit="đơn" slots={cfg.deliverySlots} canEdit={canEdit} onChange={(v) => setCfg((x) => ({ ...x, deliverySlots: v }))} />
      <SlotTable title="Khung giờ nhận tại tiệm" subtitle="Số đơn chuẩn bị sẵn tối đa mỗi khung" icon={Store} unit="đơn" slots={cfg.pickupSlots} canEdit={canEdit} onChange={(v) => setCfg((x) => ({ ...x, pickupSlots: v }))} />
      <div className="flex justify-end">
        <Button icon={Save} disabled={!canEdit} onClick={() => onSave('Khung giờ')}>Lưu khung giờ</Button>
      </div>
    </div>
  )
}
