import { MapPin, Plus, Save, Trash2 } from 'lucide-react'
import { Alert, Button, Card, CardHeader, EmptyState, IconButton, Input, Switch } from '@/components/ui'
import { number } from '@/lib/format'

const ZONE_COLORS = ['#0E9F6E', '#1570EF', '#DC6803', '#0BA5EC', '#A8A29E']

function ZoneMap({ zones, storeName }) {
  const active = zones.filter((z) => z.active)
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
        <MapPin className="size-3.5 text-primary" /> {storeName}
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

export default function ZonesTab({ cfg, setCfg, canEdit, onSave, storeName }) {
  const setZone = (id, patch) => setCfg((c) => ({ ...c, zones: c.zones.map((z) => (z.id === id ? { ...z, ...patch } : z)) }))
  const addZone = () => {
    const last = cfg.zones[cfg.zones.length - 1]
    setCfg((c) => ({ ...c, zones: [...c.zones, { id: `z${Date.now()}`, name: `Vùng ${c.zones.length + 1}`, type: 'area', areas: '', fee: (last?.fee ?? 10000) + 10000, minOrder: last?.minOrder ?? 150000, freeShip: last?.freeShip ?? 500000, eta: (last?.eta ?? 20) + 15, active: true }] }))
  }

  return (
    <div className="space-y-6">
      <Card padded={false}>
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-line">
          <div>
            <h3 className="text-base font-semibold">Vùng giao & phí</h3>
            <p className="text-xs text-ink-muted">Phí giao, đơn tối thiểu và ngưỡng miễn phí theo từng khu vực.</p>
          </div>
        </div>
        {cfg.zones.length === 0 ? (
          <EmptyState icon={MapPin} title="Chưa có vùng giao" description="Thêm vùng đầu tiên để bật giao hàng lân cận cho cửa hàng này." action={<Button size="sm" icon={Plus} disabled={!canEdit} onClick={addZone}>Thêm vùng</Button>} />
        ) : (
          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-surface-muted border-b border-line text-xs text-ink-muted text-left">
                  <th className="px-4 py-2.5 font-medium">Tên vùng</th>
                  <th className="px-2 py-2.5 font-medium">Khu vực / xã</th>
                  <th className="px-2 py-2.5 font-medium text-right">Phí giao</th>
                  <th className="px-2 py-2.5 font-medium text-right">Đơn tối thiểu</th>
                  <th className="px-2 py-2.5 font-medium text-right">Miễn phí từ</th>
                  <th className="px-2 py-2.5 font-medium text-right">Dự kiến</th>
                  <th className="px-2 py-2.5 font-medium text-center">Bật</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {cfg.zones.map((z, i) => (
                  <tr key={z.id} className={`border-b border-line last:border-0 ${z.active ? '' : 'opacity-55'}`}>
                    <td className="px-4 py-2">
                      <div className="flex items-center gap-2">
                        <span className="size-2.5 rounded-full shrink-0" style={{ background: ZONE_COLORS[i % 5] }} />
                        <Input size="sm" value={z.name} disabled={!canEdit} onChange={(e) => setZone(z.id, { name: e.target.value })} className="min-w-40" />
                      </div>
                    </td>
                    <td className="px-2 py-2">
                      <Input size="sm" value={z.areas} disabled={!canEdit} onChange={(e) => setZone(z.id, { areas: e.target.value })} placeholder="Thạch Hòa, Tân Xã…" className="min-w-48" />
                    </td>
                    {['fee', 'minOrder', 'freeShip'].map((k) => (
                      <td key={k} className="px-2 py-2">
                        <Input size="sm" value={number(z[k])} disabled={!canEdit} onChange={(e) => setZone(z.id, { [k]: parseInt(e.target.value.replace(/\D/g, ''), 10) || 0 })} className="w-28 num text-right" suffix="₫" />
                      </td>
                    ))}
                    <td className="px-2 py-2">
                      <Input size="sm" value={z.eta} disabled={!canEdit} onChange={(e) => setZone(z.id, { eta: parseInt(e.target.value, 10) || 0 })} className="w-20 num text-right" suffix="ph" />
                    </td>
                    <td className="px-2 py-2 text-center"><Switch checked={z.active} disabled={!canEdit} onChange={(v) => setZone(z.id, { active: v })} /></td>
                    <td className="pr-3"><IconButton size="sm" icon={Trash2} label="Xóa vùng" disabled={!canEdit} className="hover:text-danger" onClick={() => setCfg((c) => ({ ...c, zones: c.zones.filter((x) => x.id !== z.id) }))} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {cfg.zones.length > 0 && (
          <div className="flex items-center justify-between px-5 py-3 border-t border-line">
            <Button variant="ghost" size="sm" icon={Plus} disabled={!canEdit} onClick={addZone}>Thêm vùng</Button>
            <Button icon={Save} size="sm" disabled={!canEdit} onClick={() => onSave('Vùng giao & phí')}>Lưu vùng giao</Button>
          </div>
        )}
      </Card>

      <div className="grid lg:grid-cols-5 gap-6">
        <div className="lg:col-span-3"><ZoneMap zones={cfg.zones} storeName={storeName} /></div>
        <div className="lg:col-span-2 space-y-4">
          <Card>
            <CardHeader title="Giao theo khu vực" />
            <p className="text-sm text-ink-muted">Khách chọn khu vực/xã khi đặt hàng; hệ thống áp phí theo khu vực khớp.</p>
          </Card>
          <Alert tone="info" title="Ghi chú">
            Phí giao tính theo khu vực nhận hàng; đơn đạt ngưỡng miễn phí sẽ không cộng phí.
          </Alert>
        </div>
      </div>
    </div>
  )
}
