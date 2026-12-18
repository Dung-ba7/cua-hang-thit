import { Link } from 'react-router-dom'
import { BadgePercent, Save, Truck, Undo2 } from 'lucide-react'
import { Alert, Button, Card, Field, Input, StorageTag } from '@/components/ui'
import { number } from '@/lib/format'
import { useStorageTypes } from '@/modules/inventory/store'
import { intOf } from '../utils'

function Section({ icon: Icon, title, subtitle, children }) {
  return (
    <Card>
      <div className="flex items-start gap-3 mb-5">
        <span className="size-9 rounded-md bg-canvas flex items-center justify-center shrink-0"><Icon className="size-4 text-ink-muted" /></span>
        <div>
          <h3 className="text-base font-semibold text-ink">{title}</h3>
          {subtitle && <p className="text-xs text-ink-muted mt-0.5">{subtitle}</p>}
        </div>
      </div>
      {children}
    </Card>
  )
}

/* ---------------- Giảm giá hàng cận hạn (chỉ xem — cấu hình ở Kiểu bảo quản) ---------------- */
/** "còn ≤1 ngày −25% · còn 0 ngày −40%" hoặc "Không giảm" */
const tierSummary = (tiers) =>
  tiers?.length
    ? [...tiers]
        .sort((a, b) => b.days - a.days)
        .map((t) => `còn ${t.days > 0 ? '≤' : ''}${t.days} ngày −${t.pct}%`)
        .join(' · ')
    : 'Không giảm'

function ClearanceSummary() {
  const types = useStorageTypes().filter((t) => t.active)
  return (
    <Section icon={BadgePercent} title="Giảm giá hàng cận hạn" subtitle="Quy tắc giá tốt theo từng kiểu bảo quản — do Quản trị hệ thống cấu hình">
      <ul className="divide-y divide-line border border-line rounded-lg">
        {types.map((t) => (
          <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
            <StorageTag type={t} />
            <span className={t.tiers?.length ? 'text-sm text-warning font-medium' : 'text-sm text-ink-subtle'}>{tierSummary(t.tiers)}</span>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex justify-end">
        <Link to="/app/storage-types" className="text-sm text-primary hover:underline">
          Quản lý ở Kiểu bảo quản →
        </Link>
      </div>
    </Section>
  )
}

// Tab "Chính sách": freeShipFrom & returnWindowHours — lưu bằng cùng PUT /store-settings,
// phải nhập lý do (ReasonModal ở StoreDetail) trước khi lưu.
export default function PolicyTab({ draft, set, canEdit, saving, onSave }) {
  return (
    <div className="space-y-6">
      <Section icon={Truck} title="Miễn phí giao hàng" subtitle="Hiển thị trên trang đặt hàng">
        <div className="sm:w-64">
          <Field label="Miễn phí giao từ" hint="Đơn đạt giá trị này không cộng phí giao">
            <Input value={number(draft.freeShipFrom)} disabled={!canEdit} onChange={(e) => set('freeShipFrom', intOf(e.target.value))} className="num text-right" suffix="₫" />
          </Field>
        </div>
      </Section>

      <Section icon={Undo2} title="Đổi trả" subtitle="Hiển thị trên trang đặt hàng và hóa đơn">
        <div className="sm:w-64">
          <Field label="Thời hạn nhận đổi/trả" hint="Tính từ lúc khách nhận hàng">
            <Input value={draft.returnWindowHours} disabled={!canEdit} onChange={(e) => set('returnWindowHours', intOf(e.target.value))} suffix="giờ" className="num" />
          </Field>
        </div>
      </Section>

      <Alert tone="info">Thay đổi chính sách cần nhập lý do và được ghi vào nhật ký thao tác (dữ liệu trước/sau).</Alert>
      <div className="flex justify-end">
        <Button icon={Save} loading={saving} disabled={!canEdit} onClick={onSave}>Lưu chính sách</Button>
      </div>

      <ClearanceSummary />
    </div>
  )
}
