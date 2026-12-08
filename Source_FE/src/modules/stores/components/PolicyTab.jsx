import { Link } from 'react-router-dom'
import { Ban, BadgePercent, Save, Undo2 } from 'lucide-react'
import { Alert, Button, Card, Field, Input, Select, StorageTag, Textarea } from '@/components/ui'
import { useStorageTypes } from '@/modules/inventory/store'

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

const intOf = (v) => parseInt(String(v).replace(/\D/g, ''), 10) || 0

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

export default function PolicyTab({ cfg, setCfg, canEdit, onSave }) {
  const p = cfg.policy
  const set = (k, v) => setCfg((c) => ({ ...c, policy: { ...c.policy, [k]: v } }))

  return (
    <div className="space-y-6">
      <Section icon={Undo2} title="Đổi trả" subtitle="Hiển thị trên trang đặt hàng và hóa đơn">
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Thời hạn nhận đổi/trả"><Input value={p.returnHours} disabled={!canEdit} onChange={(e) => set('returnHours', intOf(e.target.value))} suffix="giờ" className="num" /></Field>
          <Field label="Hình thức xử lý">
            <Select value={p.returnRefund} disabled={!canEdit} onChange={(e) => set('returnRefund', e.target.value)} options={[{ value: 'refund_or_exchange', label: 'Hoàn tiền hoặc đổi hàng (khách chọn)' }, { value: 'exchange_only', label: 'Chỉ đổi hàng' }, { value: 'refund_only', label: 'Chỉ hoàn tiền' }]} />
          </Field>
          <Field label="Điều kiện đổi trả" className="sm:col-span-2"><Textarea rows={3} value={p.returnConditions} disabled={!canEdit} onChange={(e) => set('returnConditions', e.target.value)} /></Field>
        </div>
      </Section>

      <Section icon={Ban} title="Hủy đơn" subtitle="Cửa sổ thời gian khách được hủy đơn đã đặt">
        <div className="grid sm:grid-cols-3 gap-4">
          <Field label="Hủy miễn phí trước khung giờ" hint="Trước khi bắt đầu chuẩn bị"><Input value={p.cancelFreeMinutes} disabled={!canEdit} onChange={(e) => set('cancelFreeMinutes', intOf(e.target.value))} suffix="phút" className="num" /></Field>
          <Field label="Phí hủy khi đã sơ chế" hint="% giá trị dòng đã cắt/thái"><Input value={p.cancelAfterPrepFeePct} disabled={!canEdit} onChange={(e) => set('cancelAfterPrepFeePct', Math.min(100, intOf(e.target.value)))} suffix="%" className="num" /></Field>
          <Field label="Sau khi đã giao cho shipper">
            <Select value={p.cancelAfterDispatch} disabled={!canEdit} onChange={(e) => set('cancelAfterDispatch', e.target.value)} options={[{ value: 'not_allowed', label: 'Không cho hủy — xử lý như trả hàng' }, { value: 'fee_ship', label: 'Cho hủy, thu phí giao' }]} />
          </Field>
        </div>
        <div className="mt-4 flex items-center gap-0 text-[11px] text-ink-muted">
          <div className="flex-1 h-2 rounded-l-full bg-fresh" />
          <div className="flex-1 h-2 bg-warning" />
          <div className="flex-1 h-2 rounded-r-full bg-danger" />
        </div>
        <div className="grid grid-cols-3 text-[11px] text-ink-muted mt-1.5">
          <span>Miễn phí (trước {p.cancelFreeMinutes} phút)</span>
          <span className="text-center">Đã sơ chế: phí {p.cancelAfterPrepFeePct}%</span>
          <span className="text-right">{p.cancelAfterDispatch === 'not_allowed' ? 'Đang giao: không hủy' : 'Đang giao: thu phí giao'}</span>
        </div>
      </Section>

      <Alert tone="info">Thay đổi chính sách cần nhập lý do và được ghi vào nhật ký thao tác (dữ liệu trước/sau).</Alert>
      <div className="flex justify-end">
        <Button icon={Save} disabled={!canEdit} onClick={() => onSave('Chính sách', true)}>Lưu chính sách</Button>
      </div>

      <ClearanceSummary />
    </div>
  )
}
