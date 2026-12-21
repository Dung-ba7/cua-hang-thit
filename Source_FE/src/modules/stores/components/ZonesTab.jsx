import { useState } from 'react'
import { MapPin, Plus, Save } from 'lucide-react'
import { Alert, Button, Card, CardHeader, EmptyState, Field, Input, Modal, Switch, useToast } from '@/components/ui'
import { number } from '@/lib/format'
import { intOf, decOf } from '../utils'

const ZONE_COLORS = ['#0E9F6E', '#1570EF', '#DC6803', '#0BA5EC', '#A8A29E']

function ZoneMap({ zones }) {
  const active = zones.filter((z) => z.isActive)
  return (
    <div className="relative rounded-lg border border-line overflow-hidden bg-[#F3F1EE]" style={{ backgroundImage: 'linear-gradient(#E7E5E4 1px, transparent 1px), linear-gradient(90deg, #E7E5E4 1px, transparent 1px)', backgroundSize: '28px 28px' }}>
      <svg viewBox="0 0 360 340" className="w-full h-[340px]" role="img" aria-label="Sơ đồ vùng giao hàng">
        <path d="M0 210 C 80 190, 140 240, 220 205 S 340 170, 360 180" stroke="#BFDBFE" strokeWidth="14" fill="none" opacity="0.9" />
        <path d="M60 0 L 120 340" stroke="#fff" strokeWidth="6" />
        <path d="M0 110 L 360 140" stroke="#fff" strokeWidth="6" />
        <path d="M250 0 L 230 340" stroke="#fff" strokeWidth="4" />
        {active.map((z, i) => {
          const idx = zones.indexOf(z)
          const pts = [[180, 170], [120, 90], [250, 80], [290, 200], [200, 290], [90, 240]]
          const a = pts[(i % 5) + 1]
          return <ellipse key={z.id} cx={(180 + a[0]) / 2} cy={(170 + a[1]) / 2} rx={70 - i * 8} ry={50 - i * 5} fill={ZONE_COLORS[idx % 5]} fillOpacity="0.15" stroke={ZONE_COLORS[idx % 5]} strokeWidth="1.5" />
        })}
        <circle cx="180" cy="170" r="9" fill="#B42318" stroke="#fff" strokeWidth="3" />
      </svg>
      <div className="absolute left-3 top-3 rounded-md bg-surface/95 border border-line px-2.5 py-1.5 text-xs shadow-pop flex items-center gap-1.5">
        <MapPin className="size-3.5 text-primary" /> Cửa hàng
      </div>
      <div className="absolute right-3 bottom-3 rounded-md bg-surface/95 border border-line px-2.5 py-2 text-[11px] space-y-1 shadow-pop">
        {active.length ? active.map((z) => (
          <div key={z.id} className="flex items-center gap-1.5"><span className="size-2.5 rounded-full" style={{ background: ZONE_COLORS[zones.indexOf(z) % 5] }} />{z.name}</div>
        )) : <span className="text-ink-subtle">Chưa có vùng đang bật</span>}
      </div>
      <div className="absolute left-3 bottom-3 text-[10px] text-ink-subtle">Bản đồ minh họa · kết nối bản đồ tại Cài đặt › Tích hợp</div>
    </div>
  )
}

/** Modal thêm vùng — POST /store-settings/zones; mã vùng do server sinh và không đổi được sau này. */
function AddZoneModal({ open, onClose, onAdd }) {
  const toast = useToast()
  const [form, setForm] = useState({ name: '', fee: 20000, etaText: '30 phút' })
  const [submitting, setSubmitting] = useState(false)
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }))
  const submit = async () => {
    setSubmitting(true)
    try {
      await onAdd({ name: form.name.trim(), fee: intOf(form.fee), etaText: form.etaText.trim(), isActive: true })
      setForm({ name: '', fee: 20000, etaText: '30 phút' })
      onClose()
    } catch (e) {
      toast(e.message, 'danger')
    } finally {
      setSubmitting(false)
    }
  }
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Thêm vùng giao"
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Hủy</Button>
          <Button disabled={!form.name.trim()} loading={submitting} onClick={submit}>Thêm</Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Tên vùng" required hint="VD: Vùng 4 — mở rộng">
          <Input value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="Vùng 4 — mở rộng" />
        </Field>
        <Field label="Phí giao"><Input value={number(intOf(form.fee))} onChange={(e) => set('fee', e.target.value)} className="num text-right" suffix="₫" /></Field>
        <Field label="Dự kiến giao" hint="Văn bản hiển thị cho khách, VD: 30 phút">
          <Input value={form.etaText} onChange={(e) => set('etaText', e.target.value)} placeholder="30 phút" />
        </Field>
      </div>
    </Modal>
  )
}

// Tab "Vùng giao & phí": danh sách vùng thật từ GET /store-settings.
// Sửa vùng qua PUT /store-settings/zones/:id (mã vùng bất biến, không xóa vùng); thêm qua POST /store-settings/zones.
export default function ZonesTab({ draft, setDraft, canEdit, saving, onSave, onAddZone }) {
  const [adding, setAdding] = useState(false)
  const setRadius = (e) => setDraft((d) => ({ ...d, serviceRadiusKm: decOf(e.target.value) }))
  const setZone = (id, patch) => setDraft((d) => ({ ...d, zones: d.zones.map((z) => (z.id === id ? { ...z, ...patch } : z)) }))
  const zones = draft.zones

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader title="Bán kính giao hàng" subtitle="Địa chỉ khách ngoài bán kính này không thể đặt giao" />
        <div className="sm:w-64">
          <Field label="Bán kính tối đa">
            <Input value={draft.serviceRadiusKm} disabled={!canEdit} onChange={setRadius} className="num text-right" suffix="km" />
          </Field>
        </div>
      </Card>

      <Card padded={false}>
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-line">
          <div>
            <h3 className="text-base font-semibold">Vùng giao & phí</h3>
            <p className="text-xs text-ink-muted">Phí giao và thời gian dự kiến theo từng vùng. Mã vùng do hệ thống sinh, không sửa/xóa.</p>
          </div>
          <Button size="sm" icon={Plus} disabled={!canEdit} onClick={() => setAdding(true)}>Thêm vùng</Button>
        </div>
        {zones.length === 0 ? (
          <EmptyState icon={MapPin} title="Chưa có vùng giao" description="Thêm vùng đầu tiên để bật giao hàng lân cận cho cửa hàng." action={<Button size="sm" icon={Plus} disabled={!canEdit} onClick={() => setAdding(true)}>Thêm vùng</Button>} />
        ) : (
          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-surface-muted border-b border-line text-xs text-ink-muted text-left">
                  <th className="px-4 py-2.5 font-medium">Mã</th>
                  <th className="px-2 py-2.5 font-medium">Tên vùng</th>
                  <th className="px-2 py-2.5 font-medium text-right">Phí giao</th>
                  <th className="px-2 py-2.5 font-medium">Dự kiến giao</th>
                  <th className="px-2 py-2.5 font-medium text-center">Bật</th>
                </tr>
              </thead>
              <tbody>
                {zones.map((z, i) => (
                  <tr key={z.id} className={`border-b border-line last:border-0 ${z.isActive ? '' : 'opacity-55'}`}>
                    <td className="px-4 py-2">
                      <div className="flex items-center gap-2">
                        <span className="size-2.5 rounded-full shrink-0" style={{ background: ZONE_COLORS[i % 5] }} />
                        <span className="num font-medium">{z.code}</span>
                      </div>
                    </td>
                    <td className="px-2 py-2">
                      <Input size="sm" value={z.name} disabled={!canEdit} onChange={(e) => setZone(z.id, { name: e.target.value })} className="min-w-40" />
                    </td>
                    <td className="px-2 py-2">
                      <Input size="sm" value={number(z.fee)} disabled={!canEdit} onChange={(e) => setZone(z.id, { fee: intOf(e.target.value) })} className="w-32 num text-right" suffix="₫" />
                    </td>
                    <td className="px-2 py-2">
                      <Input size="sm" value={z.etaText} disabled={!canEdit} onChange={(e) => setZone(z.id, { etaText: e.target.value })} placeholder="30 phút" className="min-w-32" />
                    </td>
                    <td className="px-2 py-2 text-center"><Switch checked={z.isActive} disabled={!canEdit} onChange={(v) => setZone(z.id, { isActive: v })} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="flex items-center justify-end px-5 py-3 border-t border-line">
          <Button icon={Save} size="sm" loading={saving} disabled={!canEdit} onClick={onSave}>Lưu vùng giao</Button>
        </div>
      </Card>

      <div className="grid lg:grid-cols-5 gap-6">
        <div className="lg:col-span-3"><ZoneMap zones={zones} /></div>
        <div className="lg:col-span-2 space-y-4">
          <Card>
            <CardHeader title="Giao theo khu vực" />
            <p className="text-sm text-ink-muted">Khách chọn khu vực/xã khi đặt hàng; hệ thống áp phí theo vùng khớp.</p>
          </Card>
          <Alert tone="info" title="Ghi chú">
            Phí giao tính theo vùng nhận hàng; đơn đạt ngưỡng miễn phí (tab Chính sách) sẽ không cộng phí.
          </Alert>
        </div>
      </div>

      <AddZoneModal open={adding} onClose={() => setAdding(false)} onAdd={onAddZone} />
    </div>
  )
}
