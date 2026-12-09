import { useState } from 'react'
import { Calculator, MapPin, Plus, Save, Trash2 } from 'lucide-react'
import { Alert, Badge, Button, Card, CardHeader, EmptyState, Field, IconButton, Input, Money, Switch } from '@/components/ui'
import { money, number } from '@/lib/format'

const ZONE_COLORS = ['#0E9F6E', '#1570EF', '#DC6803', '#0BA5EC', '#A8A29E']

function ZoneMap({ zones, mode, storeName }) {
  const active = zones.filter((z) => z.active)
  const maxKm = Math.max(4, ...zones.map((z) => Number(z.to) || 0))
  const R = 150
  return (
    <div className="relative rounded-lg border border-line overflow-hidden bg-[#F3F1EE]" style={{ backgroundImage: 'linear-gradient(#E7E5E4 1px, transparent 1px), linear-gradient(90deg, #E7E5E4 1px, transparent 1px)', backgroundSize: '28px 28px' }}>
      <svg viewBox="0 0 360 340" className="w-full h-[340px]" role="img" aria-label="Sơ đồ vùng giao hàng">
        <path d="M0 210 C 80 190, 140 240, 220 205 S 340 170, 360 180" stroke="#BFDBFE" strokeWidth="14" fill="none" opacity="0.9" />
        <path d="M60 0 L 120 340" stroke="#fff" strokeWidth="6" />
        <path d="M0 110 L 360 140" stroke="#fff" strokeWidth="6" />
        <path d="M250 0 L 230 340" stroke="#fff" strokeWidth="4" />
        {mode === 'radius'
          ? [...active].sort((a, b) => b.to - a.to).map((z) => {
              const idx = zones.indexOf(z)
              const r = (Number(z.to) / maxKm) * R
              return (
                <g key={z.id}>
                  <circle cx="180" cy="170" r={r} fill={ZONE_COLORS[idx % 5]} fillOpacity="0.1" stroke={ZONE_COLORS[idx % 5]} strokeWidth="1.5" strokeDasharray="5 4" />
                  <text x={180 + r * 0.71 + 4} y={170 - r * 0.71} fontSize="11" fill={ZONE_COLORS[idx % 5]} fontWeight="600">{z.to} km</text>
                </g>
              )
            })
          : active.map((z, i) => {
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

function FeeCalculator({ zones }) {
  const [km, setKm] = useState('2.8')
  const [amount, setAmount] = useState('320000')
  const d = parseFloat(km)
  const v = parseInt(amount, 10) || 0
  const zone = zones.filter((z) => z.active && z.type === 'radius').find((z) => d >= Number(z.from) && d < Number(z.to))
  return (
    <Card>
      <CardHeader title="Thử tính phí giao" subtitle="Kiểm tra cấu hình trước khi áp dụng" />
      <div className="grid grid-cols-2 gap-3">
        <Field label="Khoảng cách"><Input value={km} onChange={(e) => setKm(e.target.value)} suffix="km" inputMode="decimal" /></Field>
        <Field label="Giá trị đơn"><Input value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ''))} suffix="₫" inputMode="numeric" /></Field>
      </div>
      <div className="mt-4 rounded-md bg-surface-muted border border-line p-3 text-sm">
        {Number.isNaN(d) ? (
          <span className="text-ink-subtle">Nhập khoảng cách để tính.</span>
        ) : !zone ? (
          <span className="text-danger font-medium">Ngoài vùng phục vụ — khách chỉ chọn được “Nhận tại tiệm”.</span>
        ) : v < zone.minOrder ? (
          <span className="text-warning font-medium">{zone.name}: chưa đạt đơn tối thiểu {money(zone.minOrder)} (thiếu {money(zone.minOrder - v)}).</span>
        ) : (
          <div className="flex items-center justify-between gap-3">
            <span>
              <span className="font-medium">{zone.name}</span>
              <span className="block text-xs text-ink-muted">Dự kiến {zone.eta} phút · miễn phí từ {money(zone.freeShip)}</span>
            </span>
            {v >= zone.freeShip ? <Badge tone="fresh">Miễn phí giao</Badge> : <Money value={zone.fee} strong className="text-lg" />}
          </div>
        )}
      </div>
    </Card>
  )
}

export default function ZonesTab({ cfg, setCfg, canEdit, onSave, storeName }) {
  const mode = cfg.zoneMode
  const setZone = (id, patch) => setCfg((c) => ({ ...c, zones: c.zones.map((z) => (z.id === id ? { ...z, ...patch } : z)) }))
  const addZone = () => {
    const last = cfg.zones[cfg.zones.length - 1]
    const from = last ? Number(last.to) : 0
    setCfg((c) => ({ ...c, zones: [...c.zones, { id: `z${Date.now()}`, name: `Vùng ${c.zones.length + 1}`, type: mode, from, to: from + 2, areas: '', fee: (last?.fee ?? 10000) + 10000, minOrder: last?.minOrder ?? 150000, freeShip: last?.freeShip ?? 500000, eta: (last?.eta ?? 20) + 15, active: true }] }))
  }
  const overlap = mode === 'radius' && cfg.zones.some((z, i) => cfg.zones.some((y, j) => i !== j && z.active && y.active && Number(z.from) < Number(y.to) && Number(y.from) < Number(z.to)))
  const num = (v) => v.replace(/[^\d.]/g, '')

  return (
    <div className="space-y-6">
      <Card padded={false}>
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-line">
          <div>
            <h3 className="text-base font-semibold">Vùng giao & phí</h3>
            <p className="text-xs text-ink-muted">Phí giao, đơn tối thiểu và ngưỡng miễn phí theo từng vùng.</p>
          </div>
          <div className="inline-flex bg-canvas rounded-lg p-1">
            {[{ v: 'radius', l: 'Theo bán kính' }, { v: 'area', l: 'Theo khu vực' }].map((o) => (
              <button key={o.v} disabled={!canEdit} onClick={() => setCfg({ ...cfg, zoneMode: o.v, zones: cfg.zones.map((z) => ({ ...z, type: o.v })) })} className={`h-7 px-3 rounded-md text-xs font-medium ${mode === o.v ? 'bg-surface shadow-sm text-ink' : 'text-ink-muted'}`}>
                {o.l}
              </button>
            ))}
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
                  <th className="px-2 py-2.5 font-medium">{mode === 'radius' ? 'Bán kính (km)' : 'Khu vực / xã'}</th>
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
                      {mode === 'radius' ? (
                        <div className="flex items-center gap-1">
                          <Input size="sm" value={z.from} disabled={!canEdit} onChange={(e) => setZone(z.id, { from: num(e.target.value) })} className="w-14 num text-right" aria-label="Từ km" />
                          <span className="text-ink-subtle">–</span>
                          <Input size="sm" value={z.to} disabled={!canEdit} onChange={(e) => setZone(z.id, { to: num(e.target.value) })} className="w-14 num text-right" aria-label="Đến km" />
                        </div>
                      ) : (
                        <Input size="sm" value={z.areas} disabled={!canEdit} onChange={(e) => setZone(z.id, { areas: e.target.value })} placeholder="Thạch Hòa, Tân Xã…" className="min-w-48" />
                      )}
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
            <Button icon={Save} size="sm" disabled={!canEdit || overlap} onClick={() => onSave('Vùng giao & phí')}>Lưu vùng giao</Button>
          </div>
        )}
      </Card>
      {overlap && <Alert tone="warning" title="Các vùng đang chồng nhau">Điều chỉnh bán kính để mỗi khoảng cách chỉ thuộc một vùng trước khi lưu.</Alert>}

      <div className="grid lg:grid-cols-5 gap-6">
        <div className="lg:col-span-3"><ZoneMap zones={cfg.zones} mode={mode} storeName={storeName} /></div>
        <div className="lg:col-span-2 space-y-4">
          {mode === 'radius' ? <FeeCalculator zones={cfg.zones} /> : (
            <Card>
              <CardHeader title="Giao theo khu vực" />
              <p className="text-sm text-ink-muted">Khách chọn khu vực/xã khi đặt hàng; hệ thống áp phí theo khu vực khớp. Danh sách khu vực hỗ trợ tự gợi ý khi kết nối bản đồ.</p>
            </Card>
          )}
          <Alert tone="info" title="Ghi chú">
            <span className="inline-flex items-center gap-1"><Calculator className="size-3.5" /> Phí giao tính theo khoảng cách đường đi từ cửa hàng; đơn đạt ngưỡng miễn phí sẽ không cộng phí.</span>
          </Alert>
        </div>
      </div>
    </div>
  )
}
