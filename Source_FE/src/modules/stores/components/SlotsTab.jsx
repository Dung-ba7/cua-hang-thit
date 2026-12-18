import { Save } from 'lucide-react'
import { Alert, Button, Card, CardHeader, Field, Input } from '@/components/ui'
import { intOf } from '../utils'

// Tab "Khung giờ": các trường vô hướng slotCapacity / sameDayCutoff / minLeadMinutes / maxAdvanceDays
// (PUT /store-settings). Không còn khung giờ từng dòng — khung giờ do hệ thống sinh theo giờ mở cửa.
export default function SlotsTab({ draft, set, canEdit, saving, onSave }) {
  const num = (k) => (e) => set(k, intOf(e.target.value))
  const earliest = () => {
    const t = 9 * 60 + draft.minLeadMinutes
    return `${String(Math.ceil(t / 60)).padStart(2, '0')}:00`
  }
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader title="Nhận đơn & giờ chốt" subtitle="Áp cho mọi khung giờ khách được chọn khi đặt hàng trên website" />
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Field label="Chốt đơn giao trong ngày lúc" hint="Sau giờ này chỉ đặt cho hôm sau">
            <Input type="time" value={draft.sameDayCutoff} disabled={!canEdit} onChange={(e) => set('sameDayCutoff', e.target.value)} className="num" />
          </Field>
          <Field label="Đặt trước tối thiểu" hint="Tính từ lúc đặt tới đầu khung giờ">
            <Input value={draft.minLeadMinutes} disabled={!canEdit} onChange={num('minLeadMinutes')} suffix="phút" className="num" />
          </Field>
          <Field label="Đặt trước tối đa" hint="Số ngày được hẹn trước">
            <Input value={draft.maxAdvanceDays} disabled={!canEdit} onChange={num('maxAdvanceDays')} suffix="ngày" className="num" />
          </Field>
          <Field label="Sức chứa mỗi khung giờ" hint="Số đơn giao tối đa của một khung">
            <Input value={draft.slotCapacity} disabled={!canEdit} onChange={num('slotCapacity')} suffix="đơn" className="num" />
          </Field>
        </div>
        <p className="text-xs text-ink-muted mt-4 rounded-md bg-surface-muted border border-line px-3 py-2">
          Ví dụ: nhận đơn lúc 09:00 thì khung sớm nhất bắt đầu từ <span className="num font-medium text-ink">{earliest()}</span>;
          đặt sau <span className="num font-medium text-ink">{draft.sameDayCutoff || '—'}</span> chỉ hẹn được khung của ngày mai.
        </p>
      </Card>

      <Alert tone="info" title="Cách hệ thống sinh khung giờ">
        Khung giờ giao/nhận do hệ thống tự chia theo giờ mở cửa của cửa hàng; mỗi khung nhận tối đa “sức chứa mỗi khung giờ” đơn.
        Muốn đổi nhịp khung giờ, chỉnh giờ mở/đóng cửa ở tab Thông tin.
      </Alert>

      <div className="flex justify-end">
        <Button icon={Save} loading={saving} disabled={!canEdit} onClick={onSave}>Lưu khung giờ</Button>
      </div>
    </div>
  )
}
