import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { CalendarClock, Lock, MapPin, Phone, Truck, Users } from 'lucide-react'
import { Alert, Badge, Button, Card, CardHeader, EmptyState, KeyValue, PageHeader, ReasonModal, StatusBadge, Tabs, useToast } from '@/components/ui'
import { dateTime, money } from '@/lib/format'
import { useSession } from '@/lib/session'
import { useLoad } from '@/lib/useLoad'
import { storeSettingsApi } from '../api'
import { STORE_STATUS, ZONE_FIELDS, hhmm, pick, zoneOf } from '../utils'
import InfoTab from '../components/InfoTab'
import ZonesTab from '../components/ZonesTab'
import SlotsTab from '../components/SlotsTab'
import PolicyTab from '../components/PolicyTab'

// Nhóm trường vô hướng gửi qua PUT /store-settings theo từng tab.
const INFO_FIELDS = ['name', 'address', 'phone', 'openTime', 'closeTime', 'bankName', 'bankAccount', 'bankHolder']
const SLOT_FIELDS = ['slotCapacity', 'sameDayCutoff', 'minLeadMinutes', 'maxAdvanceDays']
const POLICY_FIELDS = ['freeShipFrom', 'returnWindowHours']

const TAB_IDS = ['info', 'zones', 'slots', 'policy']

const draftOf = (data) => ({
  code: data.code ?? '',
  status: data.status ?? 'active',
  name: data.name ?? '',
  address: data.address ?? '',
  phone: data.phone ?? '',
  openTime: hhmm(data.openTime),
  closeTime: hhmm(data.closeTime),
  sameDayCutoff: hhmm(data.sameDayCutoff),
  minLeadMinutes: Number(data.minLeadMinutes) || 0,
  maxAdvanceDays: Number(data.maxAdvanceDays) || 0,
  slotCapacity: Number(data.slotCapacity) || 0,
  serviceRadiusKm: Number(data.serviceRadiusKm) || 0,
  freeShipFrom: Number(data.freeShipFrom) || 0,
  returnWindowHours: Number(data.returnWindowHours) || 0,
  bankName: data.bankName ?? '',
  bankAccount: data.bankAccount ?? '',
  bankHolder: data.bankHolder ?? '',
  zones: (data.zones ?? []).map(zoneOf),
})

// Thông tin & cấu hình của cửa hàng duy nhất — dữ liệu thật từ GET /api/store-settings
// (mọi vai trò xem; Quản trị hệ thống chỉnh sửa qua can('store.config')). Vùng giao có endpoint riêng.
export default function StoreDetail() {
  const navigate = useNavigate()
  const toast = useToast()
  const { can, store: sessionStore } = useSession()
  const canEdit = can('store.config')
  const { data, error, loading, reload } = useLoad(() => storeSettingsApi.get(), [])

  const [draft, setDraft] = useState(null) // bản đang sửa (trường vô hướng + zones)
  const [saved, setSaved] = useState(null) // ảnh chụp đã lưu — để tính "chưa lưu"
  const [saving, setSaving] = useState(false)
  const [askReason, setAskReason] = useState(false) // tab Chính sách: phải nhập lý do trước khi lưu
  const [params] = useSearchParams()
  const [tab, setTab] = useState(() => (TAB_IDS.includes(params.get('tab')) ? params.get('tab') : 'info'))

  useEffect(() => {
    if (!data) return
    const next = draftOf(data)
    setDraft(next)
    setSaved(next)
  }, [data])

  const set = (k, v) => setDraft((d) => ({ ...d, [k]: v }))
  const dirty = !!draft && JSON.stringify(draft) !== JSON.stringify(saved)
  const zonesOn = draft?.zones.filter((z) => z.isActive) ?? []

  /** PUT /store-settings với đúng nhóm trường của tab; cập nhật ảnh chụp và toast kết quả. */
  const saveScalars = async (fields, label, extra = {}) => {
    if (!draft || !saved) return
    setSaving(true)
    try {
      await storeSettingsApi.update({ ...pick(draft, fields), ...extra })
      setSaved((s) => ({ ...s, ...pick(draft, fields) }))
      toast(`Đã lưu “${label}”`)
    } catch (e) {
      toast(e.message, 'danger')
    } finally {
      setSaving(false)
    }
  }

  /** PUT từng vùng có thay đổi (name/fee/etaText/isActive) + bán kính giao nếu đổi. Không xóa vùng. */
  const saveZones = async () => {
    if (!draft || !saved) return
    const changed = draft.zones.filter((z) => {
      const old = saved.zones.find((s) => s.id === z.id)
      return !old || ZONE_FIELDS.some((k) => z[k] !== old[k])
    })
    const radiusChanged = draft.serviceRadiusKm !== saved.serviceRadiusKm
    if (!changed.length && !radiusChanged) return toast('Không có thay đổi để lưu')
    setSaving(true)
    try {
      if (radiusChanged) await storeSettingsApi.update({ serviceRadiusKm: draft.serviceRadiusKm })
      for (const z of changed) await storeSettingsApi.updateZone(z.id, pick(z, ZONE_FIELDS))
      setSaved((s) => ({ ...s, serviceRadiusKm: draft.serviceRadiusKm, zones: draft.zones.map((z) => ({ ...z })) }))
      toast('Đã lưu “Vùng giao & phí”')
    } catch (e) {
      toast(e.message, 'danger')
    } finally {
      setSaving(false)
    }
  }

  /** POST vùng mới — server trả về vùng đã tạo (kèm id và mã do server sinh). */
  const addZone = async (body) => {
    const created = zoneOf(await storeSettingsApi.addZone(body))
    setDraft((d) => ({ ...d, zones: [...d.zones, created] }))
    setSaved((s) => ({ ...s, zones: [...s.zones, { ...created }] }))
    toast('Đã thêm vùng giao')
  }

  const updatedAt = data?.updatedAt
    ? `${dateTime(data.updatedAt)}${data.updatedBy ? ` · ${data.updatedBy}` : ''}`
    : '—'

  return (
    <>
      <PageHeader
        title={draft?.name ?? sessionStore.name}
        breadcrumbs={[{ label: 'Cửa hàng' }, { label: 'Thông tin & cấu hình' }]}
        badge={
          <>
            <Badge dot={false} className="num">{draft?.code ?? sessionStore.code}</Badge>
            {draft?.status && <StatusBadge map={STORE_STATUS} value={draft.status} />}
          </>
        }
        subtitle={draft?.address ?? sessionStore.address}
        actions={dirty && <Badge tone="info">Có thay đổi chưa lưu</Badge>}
      />
      {!canEdit && (
        <Alert tone="info" className="mb-4" title="Chế độ chỉ xem">
          <span className="inline-flex items-center gap-1"><Lock className="size-3.5" /> Chỉ Quản trị hệ thống được chỉnh sửa thông tin & cấu hình cửa hàng.</span>
        </Alert>
      )}

      {error ? (
        <Card padded={false}>
          <EmptyState
            title="Không tải được cấu hình cửa hàng"
            description={error.message}
            action={<Button size="sm" variant="secondary" onClick={reload}>Thử lại</Button>}
          />
        </Card>
      ) : !draft ? (
        <Card padded={false}>
          <EmptyState title={loading ? 'Đang tải cấu hình cửa hàng…' : 'Chưa có dữ liệu cấu hình'} />
        </Card>
      ) : (
        <div className="grid xl:grid-cols-[minmax(0,1fr)_300px] gap-6">
          <Tabs
            value={tab}
            onChange={setTab}
            tabs={[
              { id: 'info', label: 'Thông tin', content: <InfoTab draft={draft} set={set} canEdit={canEdit} saving={saving} onSave={() => saveScalars(INFO_FIELDS, 'Thông tin & ngân hàng')} /> },
              { id: 'zones', label: 'Vùng giao & phí', count: zonesOn.length, content: <ZonesTab draft={draft} setDraft={setDraft} canEdit={canEdit} saving={saving} onSave={saveZones} onAddZone={addZone} /> },
              { id: 'slots', label: 'Khung giờ', content: <SlotsTab draft={draft} set={set} canEdit={canEdit} saving={saving} onSave={() => saveScalars(SLOT_FIELDS, 'Khung giờ nhận đơn')} /> },
              { id: 'policy', label: 'Chính sách', content: <PolicyTab draft={draft} set={set} canEdit={canEdit} saving={saving} onSave={() => setAskReason(true)} /> },
            ]}
          />
          <div className="space-y-6">
            <Card>
              <CardHeader title="Tóm tắt" />
              <KeyValue
                items={[
                  ['Điện thoại', <span key="p" className="num inline-flex items-center gap-1.5"><Phone className="size-3.5 text-ink-subtle" />{draft.phone || '—'}</span>],
                  ['Giờ mở cửa', <span key="h" className="num">{draft.openTime && draft.closeTime ? `${draft.openTime} – ${draft.closeTime}` : '—'}</span>],
                  ['Cập nhật gần nhất', <span key="u" className="text-xs">{updatedAt}</span>],
                ]}
              />
            </Card>
            <Card padded={false}>
              {[
                { icon: MapPin, label: 'Vùng giao đang bật', value: zonesOn.length ? `${zonesOn.length} vùng · phí từ ${money(Math.min(...zonesOn.map((z) => z.fee)))}` : 'Chưa cấu hình', warn: !zonesOn.length, tab: 'zones' },
                { icon: Truck, label: 'Sức chứa mỗi khung giờ', value: `${draft.slotCapacity} đơn/khung`, tab: 'slots' },
                { icon: Users, label: 'Nhân sự', value: 'Xem & phân quyền', to: '/app/staff' },
                { icon: CalendarClock, label: 'Chốt đơn trong ngày', value: draft.sameDayCutoff ? `trước ${draft.sameDayCutoff}` : '—', tab: 'slots' },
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
      )}

      <ReasonModal
        open={askReason}
        onClose={() => setAskReason(false)}
        title="Lưu chính sách"
        description="Chính sách ảnh hưởng trực tiếp tới tiền thu của khách. Thay đổi sẽ được ghi nhật ký kèm dữ liệu trước/sau."
        reasons={['Điều chỉnh theo phản hồi khách', 'Thay đổi quy trình vận hành', 'Yêu cầu của chủ tiệm']}
        confirmLabel="Lưu & ghi nhật ký"
        onConfirm={({ reason, note }) => {
          setAskReason(false)
          saveScalars(POLICY_FIELDS, 'Chính sách', note.trim() ? { reason: note.trim(), reasonCode: reason } : { reason })
        }}
      />
    </>
  )
}
