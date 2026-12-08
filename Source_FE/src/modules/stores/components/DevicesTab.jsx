import { useState } from 'react'
import { Plus, Printer, RefreshCw, Scale, Tag, Trash2 } from 'lucide-react'
import { Button, Card, EmptyState, Field, IconButton, Input, Modal, Phase2Badge, Select, StatusBadge, useToast } from '@/components/ui'
import { DEVICE_KIND, DEVICE_STATUS } from '../mocks'

const KIND_ICON = { scale: Scale, label: Tag }

export default function DevicesTab({ cfg, setCfg, canEdit }) {
  const toast = useToast()
  const [testing, setTesting] = useState(null)
  const [addDev, setAddDev] = useState(false)
  const [newDev, setNewDev] = useState({ kind: 'scale', name: '', place: '', conn: 'USB', address: '' })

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

  return (
    <div className="space-y-6">
      <Card padded={false}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-line">
          <div>
            <div className="flex items-center gap-2"><h3 className="text-base font-semibold">Thiết bị</h3><Phase2Badge /></div>
            <p className="text-xs text-ink-muted">Cân điện tử để cắt đúng quy cách khi soạn đơn, máy in tem dán lên gói hàng giao. MVP: đọc cân/in qua driver cục bộ; kết nối sâu theo thiết bị ở giai đoạn 2.</p>
          </div>
          <Button size="sm" icon={Plus} disabled={!canEdit} onClick={() => setAddDev(true)}>Thêm thiết bị</Button>
        </div>
        {cfg.devices.length === 0 ? (
          <EmptyState icon={Printer} title="Chưa có thiết bị" description="Thêm cân và máy in tem để soạn đúng quy cách và in tem cho đơn giao." />
        ) : (
          <div className="divide-y divide-line">
            {cfg.devices.map((d) => {
              const I = KIND_ICON[d.kind]
              return (
                <div key={d.id} className="flex flex-wrap items-center gap-4 px-5 py-3">
                  <span className={`size-9 rounded-md flex items-center justify-center ${d.status === 'online' ? 'bg-fresh-soft text-fresh' : d.status === 'offline' ? 'bg-danger-soft text-danger' : 'bg-warning-soft text-warning'}`}><I className="size-4" /></span>
                  <div className="flex-1 min-w-48">
                    <p className="text-sm font-medium">{d.name}</p>
                    <p className="text-xs text-ink-muted">{DEVICE_KIND[d.kind].label} · {d.place} · {d.conn} · <span className="num">{d.address}</span>{d.note && <span className="text-warning"> · {d.note}</span>}</p>
                  </div>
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
                setCfg((c) => ({ ...c, devices: [...c.devices, { ...newDev, place: newDev.place.trim() || 'Chưa đặt vị trí', id: `dv${Date.now()}`, status: 'offline' }] }))
                setAddDev(false)
                toast('Đã thêm thiết bị — bấm “Kiểm tra” để thử kết nối')
                setNewDev({ ...newDev, name: '', place: '', address: '' })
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
          <Field label="Vị trí"><Input value={newDev.place} onChange={(e) => setNewDev({ ...newDev, place: e.target.value })} placeholder="VD: Bàn soạn đơn" /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Kết nối"><Select value={newDev.conn} onChange={(e) => setNewDev({ ...newDev, conn: e.target.value })} options={['USB', 'USB-Serial', 'RS232', 'LAN', 'Bluetooth']} /></Field>
            <Field label="Địa chỉ / cổng" required><Input value={newDev.address} onChange={(e) => setNewDev({ ...newDev, address: e.target.value })} placeholder="COM3 / 192.168.1.x" /></Field>
          </div>
        </div>
      </Modal>
    </div>
  )
}
