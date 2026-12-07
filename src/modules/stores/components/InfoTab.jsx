import { CopyCheck, Save } from 'lucide-react'
import { Button, Card, CardHeader, Field, Input, Select, Switch } from '@/components/ui'
import { STORE_STATUS } from '../mocks'

export default function InfoTab({ info, setInfo, cfg, setCfg, canEdit, onSave }) {
  const setDay = (i, patch) => setCfg((c) => ({ ...c, weekly: c.weekly.map((d, j) => (j === i ? { ...d, ...patch } : d)) }))
  const copyMonday = () => setCfg((c) => ({ ...c, weekly: c.weekly.map((d) => ({ ...d, open: c.weekly[0].open, from: c.weekly[0].from, to: c.weekly[0].to })) }))
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader title="Thông tin cửa hàng" subtitle="Hiển thị trên hóa đơn, trang đặt hàng và trang truy xuất QR" />
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Tên cửa hàng" required><Input value={info.name} disabled={!canEdit} onChange={(e) => setInfo({ ...info, name: e.target.value })} /></Field>
          <Field label="Mã cửa hàng" hint="Dùng làm tiền tố mã ca, mã hóa đơn"><Input value={info.code} disabled className="num" /></Field>
          <Field label="Địa chỉ" required className="sm:col-span-2"><Input value={info.address} disabled={!canEdit} onChange={(e) => setInfo({ ...info, address: e.target.value })} /></Field>
          <Field label="Điện thoại"><Input value={info.phone} disabled={!canEdit} onChange={(e) => setInfo({ ...info, phone: e.target.value })} /></Field>
          <Field label="Email"><Input value={cfg.email} disabled={!canEdit} onChange={(e) => setCfg({ ...cfg, email: e.target.value })} /></Field>
          <Field label="Mã số thuế"><Input value={cfg.taxCode} disabled={!canEdit} onChange={(e) => setCfg({ ...cfg, taxCode: e.target.value })} className="num" /></Field>
          <Field label="Trạng thái">
            <Select value={info.status} disabled={!canEdit} onChange={(e) => setInfo({ ...info, status: e.target.value })} options={Object.entries(STORE_STATUS).map(([v, s]) => ({ value: v, label: s.label }))} />
          </Field>
        </div>
      </Card>

      <Card padded={false}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-line">
          <div>
            <h3 className="text-base font-semibold">Giờ mở cửa theo ngày</h3>
            <p className="text-xs text-ink-muted">Ngoài giờ mở cửa, nhân viên vẫn nhận đơn điện thoại / Zalo cho khung giờ hôm sau.</p>
          </div>
          <Button variant="secondary" size="sm" icon={CopyCheck} disabled={!canEdit} onClick={copyMonday}>Áp dụng giờ Thứ 2 cho cả tuần</Button>
        </div>
        <div className="divide-y divide-line">
          {cfg.weekly.map((d, i) => (
            <div key={d.day} className="flex items-center gap-4 px-5 py-2.5">
              <span className="w-24 text-sm font-medium">{d.day}</span>
              <Switch checked={d.open} disabled={!canEdit} onChange={(v) => setDay(i, { open: v })} label={d.open ? 'Mở' : 'Nghỉ'} />
              {d.open ? (
                <div className="flex items-center gap-2 ml-auto">
                  <Input type="time" size="sm" value={d.from} disabled={!canEdit} onChange={(e) => setDay(i, { from: e.target.value })} className="w-28 num" aria-label={`Giờ mở ${d.day}`} />
                  <span className="text-ink-subtle">–</span>
                  <Input type="time" size="sm" value={d.to} disabled={!canEdit} onChange={(e) => setDay(i, { to: e.target.value })} className="w-28 num" aria-label={`Giờ đóng ${d.day}`} />
                </div>
              ) : (
                <span className="ml-auto text-xs text-ink-subtle italic">Đóng cửa cả ngày</span>
              )}
            </div>
          ))}
        </div>
      </Card>
      <div className="flex justify-end">
        <Button icon={Save} disabled={!canEdit} onClick={() => onSave('Thông tin & giờ mở cửa')}>Lưu thông tin</Button>
      </div>
    </div>
  )
}
