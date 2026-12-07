import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CalendarClock, Lock, MapPin, Monitor, Phone, Printer, Truck, Users } from 'lucide-react'
import { Alert, Badge, Button, Card, CardHeader, KeyValue, PageHeader, ReasonModal, StatusBadge, Tabs, useToast } from '@/components/ui'
import { useSession } from '@/lib/session'
import { money } from '@/lib/format'
import { STORE, STORE_STATUS, configOf } from '../mocks'
import InfoTab from '../components/InfoTab'
import ZonesTab from '../components/ZonesTab'
import SlotsTab from '../components/SlotsTab'
import DevicesTab from '../components/DevicesTab'
import PolicyTab from '../components/PolicyTab'

// Thông tin & cấu hình của cửa hàng duy nhất (Chủ tiệm chỉnh sửa; vai trò khác chỉ xem).
export default function StoreDetail() {
  const navigate = useNavigate()
  const toast = useToast()
  const { can, store } = useSession()
  const [info, setInfo] = useState(() => ({ ...STORE, ...store }))
  const [cfg, setCfg] = useState(() => configOf(store.id))
  const [saved, setSaved] = useState(() => configOf(store.id))
  const [tab, setTab] = useState('info')
  const [pending, setPending] = useState(null)
  const [updatedAt, setUpdatedAt] = useState('20:31 02/12/2026 · Trần Văn Phúc')

  const canEdit = can('store.config')
  const commit = (section) => {
    setSaved(cfg)
    setUpdatedAt('09:00 03/12/2026 · bạn')
    toast(`Đã lưu “${section}”`)
  }
  const onSave = (section, needReason) => (needReason ? setPending(section) : commit(section))
  const dirty = JSON.stringify(cfg) !== JSON.stringify(saved)
  const zonesOn = cfg.zones.filter((z) => z.active)
  const devOff = cfg.devices.filter((d) => d.status !== 'online')
  const slotCap = cfg.deliverySlots.reduce((s, x) => s + x.capacity, 0)
  const slotBooked = cfg.deliverySlots.reduce((s, x) => s + x.booked, 0)
  const tabProps = { cfg, setCfg, canEdit, onSave }

  return (
    <>
      <PageHeader
        title={info.name}
        breadcrumbs={[{ label: 'Cửa hàng' }, { label: 'Thông tin & cấu hình' }]}
        badge={<><Badge dot={false} className="num">{info.code}</Badge><StatusBadge map={STORE_STATUS} value={info.status} /></>}
        subtitle={info.address}
        actions={
          <>
            {dirty && <Badge tone="info">Có thay đổi chưa lưu</Badge>}
            <Button variant="secondary" icon={Monitor} disabled={info.status !== 'active'} onClick={() => navigate('/pos')}>Vào POS</Button>
          </>
        }
      />
      {!canEdit && <Alert tone="info" className="mb-4" title="Chế độ chỉ xem"><span className="inline-flex items-center gap-1"><Lock className="size-3.5" /> Chỉ Chủ tiệm được chỉnh sửa thông tin & cấu hình cửa hàng.</span></Alert>}

      <div className="grid xl:grid-cols-[minmax(0,1fr)_300px] gap-6">
        <Tabs
          value={tab}
          onChange={setTab}
          tabs={[
            { id: 'info', label: 'Thông tin', content: <InfoTab info={info} setInfo={setInfo} {...tabProps} /> },
            { id: 'zones', label: 'Vùng giao & phí', count: zonesOn.length, content: <ZonesTab {...tabProps} storeName={info.name} /> },
            { id: 'slots', label: 'Khung giờ', content: <SlotsTab {...tabProps} /> },
            { id: 'devices', label: 'Quầy POS & thiết bị', count: devOff.length || undefined, content: <DevicesTab {...tabProps} /> },
            { id: 'policy', label: 'Chính sách', content: <PolicyTab {...tabProps} /> },
          ]}
        />
        <div className="space-y-6">
          <Card>
            <CardHeader title="Tóm tắt" />
            <KeyValue
              items={[
                ['Điện thoại', <span key="p" className="num inline-flex items-center gap-1.5"><Phone className="size-3.5 text-ink-subtle" />{info.phone}</span>],
                ['Giờ mở cửa hôm nay (T5)', cfg.weekly[3].open ? <span key="h" className="num">{cfg.weekly[3].from} – {cfg.weekly[3].to}</span> : 'Nghỉ'],
                ['Cập nhật gần nhất', <span key="u" className="text-xs">{updatedAt}</span>],
              ]}
            />
          </Card>
          <Card padded={false}>
            {[
              { icon: MapPin, label: 'Vùng giao đang bật', value: zonesOn.length ? `${zonesOn.length} vùng · phí từ ${money(Math.min(...zonesOn.map((z) => z.fee)))}` : 'Chưa cấu hình', warn: !zonesOn.length, tab: 'zones' },
              { icon: Truck, label: 'Khung giao hôm nay', value: `${slotBooked}/${slotCap} đơn`, warn: slotCap && slotBooked / slotCap > 0.85, tab: 'slots' },
              { icon: Monitor, label: 'Quầy POS', value: `${cfg.counters.length} quầy · ${cfg.counters.filter((c) => c.status === 'open').length} đang mở ca`, tab: 'devices' },
              { icon: Printer, label: 'Thiết bị', value: devOff.length ? `${devOff.length}/${cfg.devices.length} cần kiểm tra` : `${cfg.devices.length} thiết bị ổn định`, warn: devOff.length > 0, tab: 'devices' },
              { icon: Users, label: 'Nhân sự', value: `${info.staffCount} người đang làm`, to: '/app/staff' },
              { icon: CalendarClock, label: 'Chốt đơn trong ngày', value: `trước ${cfg.cutoff.sameDayUntil}`, tab: 'slots' },
            ].map((r) => (
              <button
                key={r.label}
                onClick={() => (r.to ? navigate(r.to) : setTab(r.tab))}
                className="w-full flex items-center gap-3 px-5 py-3 border-b border-line last:border-0 text-left hover:bg-surface-muted first:rounded-t-lg last:rounded-b-lg"
              >
                <r.icon className={`size-4 ${r.warn ? 'text-warning' : 'text-ink-subtle'}`} />
                <span className="flex-1 min-w-0">
                  <span className="block text-xs text-ink-muted">{r.label}</span>
                  <span className={`block text-sm ${r.warn ? 'text-warning font-medium' : ''}`}>{r.value}</span>
                </span>
              </button>
            ))}
          </Card>
        </div>
      </div>

      <ReasonModal
        open={!!pending}
        onClose={() => setPending(null)}
        title={`Lưu ${pending ?? ''}`}
        description="Chính sách ảnh hưởng trực tiếp tới tiền thu của khách và duyệt ca. Thay đổi sẽ được ghi nhật ký kèm dữ liệu trước/sau."
        reasons={['Điều chỉnh theo phản hồi khách', 'Thay đổi quy trình vận hành', 'Yêu cầu của chủ tiệm']}
        confirmLabel="Lưu & ghi nhật ký"
        onConfirm={() => {
          commit(pending)
          setPending(null)
        }}
      />
    </>
  )
}
