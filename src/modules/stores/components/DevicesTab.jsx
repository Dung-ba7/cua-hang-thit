import { useState } from 'react'
import { Monitor, Plus, Printer, RefreshCw, Scale, Tag, Trash2, UserCog } from 'lucide-react'
import { Avatar, Badge, Button, Card, Checkbox, EmptyState, Field, IconButton, Input, Modal, Phase2Badge, Select, StatusBadge, useToast } from '@/components/ui'
import { staff, staffOf } from '@/mocks/data'
import { DEVICE_KIND, DEVICE_STATUS } from '../mocks'

const KIND_ICON = { scale: Scale, receipt: Printer, label: Tag }
const COUNTER_STATUS = { open: { label: 'Đang mở ca', tone: 'fresh' }, idle: { label: 'Chưa mở ca', tone: 'neutral' } }

export default function DevicesTab({ cfg, setCfg, canEdit }) {
  const toast = useToast()
  const [testing, setTesting] = useState(null)
  const [assign, setAssign] = useState(null)
  const [addDev, setAddDev] = useState(false)
  const [newDev, setNewDev] = useState({ kind: 'scale', name: '', counter: cfg.counters[0]?.id ?? '', conn: 'USB', address: '' })
  const storeStaff = staff.filter((s) => s.status === 'active' && s.role === 'staff')

  const test = (d) => {
    setTesting(d.id)
    setTimeout(() => {
      setTesting(null)
      const ok = d.status !== 'offline' || Math.random() > 0.5
      setCfg((c) => ({ ...c, devices: c.devices.map((x) => (x.id === d.id ? { ...x, status: ok ? (x.note ? 'warning' : 'online') : 'offline' } : x)) }))
      if (ok) toast(`${d.name}: kết nối tốt${d.kind === 'scale' ? ' · đọc cân 0,000 kg' : ' · đã in trang thử'}`)
      else toast(`${d.name}: không phản hồi tại ${d.address} — kiểm tra dây/nguồn`, 'danger')
    }, 900)
  }
  const addCounter = () => setCfg((c) => ({ ...c, counters: [...c.counters, { id: `c${Date.now()}`, name: `Quầy ${c.counters.length + 1}`, type: 'POS', staff: [], status: 'idle', device: 'Chưa ghép thiết bị' }] }))

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-base font-semibold">Quầy & nhân sự</h3>
          <Button variant="secondary" size="sm" icon={Plus} disabled={!canEdit} onClick={addCounter}>Thêm quầy</Button>
        </div>
        {cfg.counters.length === 0 ? (
          <Card><EmptyState icon={Monitor} title="Chưa có quầy POS" description="Thêm quầy để nhân viên mở ca và bán tại cửa hàng." /></Card>
        ) : (
          <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
            {cfg.counters.map((c) => {
              const devs = cfg.devices.filter((d) => d.counter === c.id)
              return (
                <Card key={c.id}>
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <span className="size-10 rounded-lg bg-canvas flex items-center justify-center"><Monitor className="size-5 text-ink-muted" /></span>
                      <div>
                        <p className="font-semibold">{c.name}</p>
                        <p className="text-xs text-ink-muted">{c.type} · {c.device}</p>
                      </div>
                    </div>
                    <StatusBadge map={COUNTER_STATUS} value={c.status} />
                  </div>
                  <div className="mt-4 flex items-center justify-between">
                    <div className="flex -space-x-2">
                      {c.staff.length ? c.staff.map((id) => <Avatar key={id} name={staffOf(id)?.name} size="sm" className="ring-2 ring-surface" />) : <span className="text-xs text-ink-subtle italic">Chưa phân công</span>}
                    </div>
                    <Button variant="ghost" size="xs" icon={UserCog} disabled={!canEdit} onClick={() => setAssign({ ...c })}>Phân công</Button>
                  </div>
                  <div className="mt-3 pt-3 border-t border-line flex flex-wrap gap-1.5">
                    {devs.length ? devs.map((d) => {
                      const I = KIND_ICON[d.kind]
                      return <Badge key={d.id} tone={DEVICE_STATUS[d.status].tone} icon={I}>{DEVICE_KIND[d.kind].label}</Badge>
                    }) : <span className="text-xs text-ink-subtle">Chưa gắn thiết bị</span>}
                  </div>
                </Card>
              )
            })}
          </div>
        )}
      </div>

      <Card padded={false}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-line">
          <div>
            <div className="flex items-center gap-2"><h3 className="text-base font-semibold">Thiết bị</h3><Phase2Badge /></div>
            <p className="text-xs text-ink-muted">Cân điện tử, máy in hóa đơn, máy in tem. MVP: đọc cân/in qua driver cục bộ; kết nối sâu theo thiết bị ở giai đoạn 2.</p>
          </div>
          <Button size="sm" icon={Plus} disabled={!canEdit || !cfg.counters.length} onClick={() => setAddDev(true)}>Thêm thiết bị</Button>
        </div>
        {cfg.devices.length === 0 ? (
          <EmptyState icon={Printer} title="Chưa có thiết bị" description="Thêm cân và máy in để POS đọc cân và in hóa đơn/tem QR." />
        ) : (
          <div className="divide-y divide-line">
            {cfg.devices.map((d) => {
              const I = KIND_ICON[d.kind]
              return (
                <div key={d.id} className="flex flex-wrap items-center gap-4 px-5 py-3">
                  <span className={`size-9 rounded-md flex items-center justify-center ${d.status === 'online' ? 'bg-fresh-soft text-fresh' : d.status === 'offline' ? 'bg-danger-soft text-danger' : 'bg-warning-soft text-warning'}`}><I className="size-4" /></span>
                  <div className="flex-1 min-w-48">
                    <p className="text-sm font-medium">{d.name}</p>
                    <p className="text-xs text-ink-muted">{DEVICE_KIND[d.kind].label} · {d.conn} · <span className="num">{d.address}</span>{d.note && <span className="text-warning"> · {d.note}</span>}</p>
                  </div>
                  <Select size="sm" className="w-36" value={d.counter} disabled={!canEdit} onChange={(e) => setCfg((c) => ({ ...c, devices: c.devices.map((x) => (x.id === d.id ? { ...x, counter: e.target.value } : x)) }))} options={cfg.counters.map((c) => ({ value: c.id, label: c.name }))} />
                  <StatusBadge map={DEVICE_STATUS} value={d.status} />
                  <Button variant="secondary" size="sm" icon={RefreshCw} loading={testing === d.id} onClick={() => test(d)}>Kiểm tra</Button>
                  <IconButton size="sm" icon={Trash2} label="Gỡ thiết bị" disabled={!canEdit} className="hover:text-danger" onClick={() => { setCfg((c) => ({ ...c, devices: c.devices.filter((x) => x.id !== d.id) })); toast(`Đã gỡ ${d.name}`) }} />
                </div>
              )
            })}
          </div>
        )}
      </Card>

      <Modal
        open={!!assign}
        onClose={() => setAssign(null)}
        title={`Phân công ${assign?.name ?? ''}`}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setAssign(null)}>Hủy</Button>
            <Button onClick={() => { setCfg((c) => ({ ...c, counters: c.counters.map((x) => (x.id === assign.id ? assign : x)) })); setAssign(null); toast('Đã cập nhật phân công quầy') }}>Lưu</Button>
          </>
        }
      >
        {assign && (
          <div className="space-y-2">
            {storeStaff.length ? storeStaff.map((s) => (
              <div key={s.id} className="flex items-center gap-3 rounded-md border border-line px-3 py-2">
                <Checkbox checked={assign.staff.includes(s.id)} onChange={(e) => setAssign({ ...assign, staff: e.target.checked ? [...assign.staff, s.id] : assign.staff.filter((x) => x !== s.id) })} />
                <Avatar name={s.name} size="sm" />
                <span className="text-sm">{s.name}</span>
              </div>
            )) : <p className="text-sm text-ink-muted">Chưa có nhân viên nào thuộc cửa hàng này.</p>}
          </div>
        )}
      </Modal>

      <Modal
        open={addDev}
        onClose={() => setAddDev(false)}
        title="Thêm thiết bị"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setAddDev(false)}>Hủy</Button>
            <Button
              disabled={!newDev.name.trim() || !newDev.address.trim()}
              onClick={() => {
                setCfg((c) => ({ ...c, devices: [...c.devices, { ...newDev, id: `dv${Date.now()}`, status: 'offline' }] }))
                setAddDev(false)
                toast('Đã thêm thiết bị — bấm “Kiểm tra” để thử kết nối')
                setNewDev({ ...newDev, name: '', address: '' })
              }}
            >
              Thêm
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Loại thiết bị"><Select value={newDev.kind} onChange={(e) => setNewDev({ ...newDev, kind: e.target.value })} options={Object.entries(DEVICE_KIND).map(([v, k]) => ({ value: v, label: k.label }))} /></Field>
          <Field label="Tên / model" required><Input value={newDev.name} onChange={(e) => setNewDev({ ...newDev, name: e.target.value })} placeholder="VD: Cân CAS PR-II" /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Kết nối"><Select value={newDev.conn} onChange={(e) => setNewDev({ ...newDev, conn: e.target.value })} options={['USB', 'USB-Serial', 'RS232', 'LAN', 'Bluetooth']} /></Field>
            <Field label="Địa chỉ / cổng" required><Input value={newDev.address} onChange={(e) => setNewDev({ ...newDev, address: e.target.value })} placeholder="COM3 / 192.168.1.x" /></Field>
          </div>
          <Field label="Gắn với quầy"><Select value={newDev.counter} onChange={(e) => setNewDev({ ...newDev, counter: e.target.value })} options={cfg.counters.map((c) => ({ value: c.id, label: c.name }))} /></Field>
        </div>
      </Modal>
    </div>
  )
}
