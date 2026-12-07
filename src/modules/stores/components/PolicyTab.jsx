import { useState } from 'react'
import { Ban, Receipt, Save, Scale, Undo2 } from 'lucide-react'
import { Alert, Button, Card, Field, Input, Select, Switch, Textarea } from '@/components/ui'
import { money, number, weight } from '@/lib/format'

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

function Radio({ name, value, checked, onChange, disabled, title, desc }) {
  return (
    <label className={`flex gap-3 rounded-lg border p-3 ${checked ? 'border-primary bg-primary-soft/40' : 'border-line'} ${disabled ? 'opacity-60' : 'cursor-pointer hover:bg-surface-muted'}`}>
      <input type="radio" name={name} value={value} checked={checked} disabled={disabled} onChange={() => onChange(value)} className="mt-1 accent-primary" />
      <span>
        <span className="block text-sm font-medium">{title}</span>
        {desc && <span className="block text-xs text-ink-muted mt-0.5">{desc}</span>}
      </span>
    </label>
  )
}

const intOf = (v) => parseInt(String(v).replace(/\D/g, ''), 10) || 0

export default function PolicyTab({ cfg, setCfg, canEdit, onSave }) {
  const p = cfg.policy
  const set = (k, v) => setCfg((c) => ({ ...c, policy: { ...c.policy, [k]: v } }))
  const [sample, setSample] = useState(500)
  const tol = Math.max((sample * p.weightPct) / 100, p.weightGram)

  return (
    <div className="space-y-6">
      <Section icon={Scale} title="Chênh lệch cân nặng" subtitle="Áp dụng khi cân thực tế khác trọng lượng khách đặt (bán theo cân)">
        <div className="grid sm:grid-cols-3 gap-4">
          <Field label="Ngưỡng theo %" hint="± so với trọng lượng đặt">
            <Input value={p.weightPct} disabled={!canEdit} onChange={(e) => set('weightPct', Math.min(30, intOf(e.target.value)))} suffix="± %" className="num" />
          </Field>
          <Field label="Ngưỡng tối thiểu theo gram" hint="Dùng cho đơn nhỏ">
            <Input value={p.weightGram} disabled={!canEdit} onChange={(e) => set('weightGram', intOf(e.target.value))} suffix="± g" className="num" />
          </Field>
          <Field label="Thử với đơn đặt" hint="Xem khoảng được tự chấp nhận">
            <Input value={sample} onChange={(e) => setSample(intOf(e.target.value))} suffix="g" className="num" />
          </Field>
        </div>
        <div className="mt-3 rounded-md bg-surface-muted border border-line px-4 py-3 text-sm">
          Đặt <span className="num font-semibold">{weight(sample)}</span> → chấp nhận <span className="num font-semibold text-fresh">{weight(Math.round(sample - tol))} – {weight(Math.round(sample + tol))}</span>
          <span className="text-ink-muted"> (lấy ngưỡng lớn hơn giữa ±{p.weightPct}% và ±{p.weightGram} g)</span>
        </div>
        <p className="text-xs font-medium text-ink-muted mt-5 mb-2">Quy tắc tự chấp nhận</p>
        <div className="grid md:grid-cols-3 gap-3">
          <Radio name="auto" value="within" checked={p.autoAccept === 'within'} disabled={!canEdit} onChange={(v) => set('autoAccept', v)} title="Tự chấp nhận trong ngưỡng" desc="Trong ngưỡng: chốt tiền theo cân thực tế, không hỏi khách." />
          <Radio name="auto" value="always_ask" checked={p.autoAccept === 'always_ask'} disabled={!canEdit} onChange={(v) => set('autoAccept', v)} title="Luôn hỏi khách" desc="Mọi chênh lệch đều chờ khách xác nhận." />
          <Radio name="auto" value="precommit" checked={p.autoAccept === 'precommit'} disabled={!canEdit} onChange={(v) => set('autoAccept', v)} title="Theo lựa chọn của khách" desc="Khách chọn trước khi đặt: tự đồng ý hoặc cần hỏi lại." />
        </div>
        <div className="grid sm:grid-cols-2 gap-4 mt-4">
          <Field label="Khi vượt ngưỡng">
            <Select value={p.overAction} disabled={!canEdit} onChange={(e) => set('overAction', e.target.value)} options={[{ value: 'ask', label: 'Gửi khách xác nhận (Zalo/SMS) trước khi giao' }, { value: 'recut', label: 'Cắt / cân lại cho đúng ngưỡng' }, { value: 'cap', label: 'Chỉ thu tối đa bằng tiền đặt + ngưỡng' }]} />
          </Field>
          <div className="flex items-end pb-2">
            <Switch checked={p.chargeOver} disabled={!canEdit} onChange={(v) => set('chargeOver', v)} label="Cho phép thu phần vượt khi khách đã đồng ý" />
          </div>
        </div>
      </Section>

      <Section icon={Undo2} title="Đổi trả" subtitle="Hiển thị trên trang đặt hàng, hóa đơn và trang QR">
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

      <Section icon={Receipt} title="Duyệt chênh lệch tiền khi đóng ca" subtitle="Ngưỡng tự chấp nhận / Chủ tiệm duyệt">
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Tự chấp nhận khi lệch ≤" hint="Ghi nhận, không cần duyệt. Trên mức này cần Chủ tiệm duyệt"><Input value={number(p.shiftAutoOk)} disabled={!canEdit} onChange={(e) => set('shiftAutoOk', intOf(e.target.value))} suffix="₫" className="num" /></Field>
        </div>
        <div className="grid grid-cols-2 gap-2 mt-4 text-xs">
          <div className="rounded-md bg-fresh-soft px-3 py-2"><span className="block font-semibold text-[#067647]">Tự động</span><span className="num text-ink-muted">0 – {money(p.shiftAutoOk)}</span></div>
          <div className="rounded-md bg-danger-soft px-3 py-2"><span className="block font-semibold text-[#B42318]">Chủ tiệm duyệt</span><span className="num text-ink-muted">&gt; {money(p.shiftAutoOk)}</span></div>
        </div>
      </Section>

      <Alert tone="info">Thay đổi chính sách cần nhập lý do và được ghi vào nhật ký thao tác (dữ liệu trước/sau).</Alert>
      <div className="flex justify-end">
        <Button icon={Save} disabled={!canEdit} onClick={() => onSave('Chính sách', true)}>Lưu chính sách</Button>
      </div>
    </div>
  )
}
