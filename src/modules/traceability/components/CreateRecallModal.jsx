import { useState } from 'react'
import { AlertTriangle, Boxes, Lock, Package, ShoppingBag, Users } from 'lucide-react'
import { Alert, Button, Checkbox, Field, LotChip, LotStatusBadge, Modal, ReasonModal, Select, StatCard, Switch, Textarea } from '@/components/ui'
import { CHANNELS, customerOf, lots } from '@/mocks/data'
import { dateTime, number, weight } from '@/lib/format'
import { useSession } from '@/lib/session'
import { PackChip } from './shared'
import { RECALL_REASONS, findLot, impactOf, lockLotForRecall, nowIso, recallStore } from '../mocks'

const DEFAULT_MSG = 'Lô hàng này đang được cửa hàng thu hồi để kiểm tra chất lượng. Vui lòng NGỪNG SỬ DỤNG sản phẩm và liên hệ cửa hàng để được hoàn tiền hoặc đổi hàng.'

/** Tạo vụ thu hồi: chọn lô → xem phạm vi ảnh hưởng → khóa lô, cách ly, cảnh báo công khai */
export default function CreateRecallModal({ open, onClose, initialLot, feedbackId, onCreated }) {
  const { user, can } = useSession()
  const recalls = recallStore.get()
  const [lotId, setLotId] = useState(initialLot ?? '')
  const [severity, setSeverity] = useState('high')
  const [quarantine, setQuarantine] = useState(true)
  const [publicWarning, setPublicWarning] = useState(true)
  const [message, setMessage] = useState(DEFAULT_MSG)
  const [confirm, setConfirm] = useState(false)

  const activeIds = recalls.filter((r) => r.status === 'active').map((r) => r.lotId)
  const options = lots
    .map((l) => findLot(l.id))
    .map((l) => ({ value: l.id, label: `${l.id} · ${l.status === 'recalled' ? 'đang thu hồi' : 'HSD ' + l.expiry.slice(8, 10) + '/' + l.expiry.slice(5, 7)}${activeIds.includes(l.id) ? ' (đã có vụ thu hồi)' : ''}`, disabled: activeIds.includes(l.id) }))
  const imp = lotId ? impactOf(lotId) : null
  const contactable = imp ? imp.sales.filter((s) => s.customerId).length : 0
  const stockG = imp ? imp.stock.filter((s) => !s.unitCount).reduce((n, s) => n + s.qty, 0) : 0
  const stockU = imp ? imp.stock.filter((s) => s.unitCount).reduce((n, s) => n + s.qty, 0) : 0

  const create = ({ reason, note }) => {
    const id = `TH-2612-0${recalls.filter((r) => r.id.startsWith('TH-2612')).length + 1}`
    const at = nowIso()
    ;[imp.lot, ...imp.childLots].forEach((l) => lockLotForRecall(l.id, reason, quarantine))
    const rec = {
      id,
      lotId,
      status: 'active',
      severity,
      createdAt: at,
      createdBy: null,
      createdByName: user.name,
      reason,
      detail: note || '—',
      feedbackId,
      quarantine,
      publicWarning,
      publicMessage: message,
      stockQuarantined: imp.lot.qty,
      orders: imp.sales.map((s) => ({ ...s, contact: 'none', returned: 0, resolution: '', refund: 0, note: '' })),
      timeline: [
        ...(feedbackId ? [{ at, by: user.name, title: `Chuyển từ phản ánh ${feedbackId}`, tone: 'warning' }] : []),
        { at, by: user.name, title: `Khóa lô ${lotId}${imp.childLots.length ? ` và ${imp.childLots.length} lô con` : ''}, mở vụ thu hồi`, description: `Lý do: ${reason}`, tone: 'danger' },
        ...(quarantine ? [{ at, by: user.name, title: `Cách ly tồn kho sang Khu cách ly`, tone: 'warning' }] : []),
        ...(publicWarning ? [{ at, by: user.name, title: 'Bật cảnh báo công khai trên trang truy xuất', tone: 'danger' }] : []),
      ],
    }
    recallStore.set((s) => [rec, ...s])
    setConfirm(false)
    onCreated?.(rec)
  }

  return (
    <>
      <Modal
        open={open && !confirm}
        onClose={onClose}
        size="xl"
        title="Tạo vụ thu hồi lô"
        subtitle="Hệ thống tự tìm lô con, mã gói, tồn kho và đơn đã bán từ lô được chọn."
        footer={
          <>
            <Button variant="secondary" onClick={onClose}>
              Hủy
            </Button>
            <Button variant="danger-solid" icon={Lock} disabled={!imp || !can('lot.lock')} title={!can('lot.lock') ? 'Cần quyền Khóa / thu hồi lô' : undefined} onClick={() => setConfirm(true)}>
              Khóa lô & mở thu hồi
            </Button>
          </>
        }
      >
        <div className="space-y-5">
          <div className="grid sm:grid-cols-3 gap-3">
            <Field label="Lô cần thu hồi" required className="sm:col-span-2">
              <Select value={lotId} onChange={(e) => setLotId(e.target.value)} placeholder="Chọn lô nhập hoặc lô sơ chế" options={options} />
            </Field>
            <Field label="Mức độ">
              <Select value={severity} onChange={(e) => setSeverity(e.target.value)} options={[{ value: 'high', label: 'Cao — ảnh hưởng sức khỏe' }, { value: 'medium', label: 'Trung bình' }, { value: 'low', label: 'Thấp — phòng ngừa' }]} />
            </Field>
          </div>
          {feedbackId && (
            <Alert tone="warning" title={`Chuyển từ phản ánh ${feedbackId}`}>
              Vụ thu hồi sẽ liên kết với phản ánh này.
            </Alert>
          )}

          {!imp ? (
            <div className="rounded-lg border border-dashed border-line p-8 text-center text-sm text-ink-muted">Chọn lô để xem phạm vi ảnh hưởng.</div>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <LotChip lot={imp.lot} />
                <LotStatusBadge status={imp.lot.status} />
                <span className="text-sm text-ink-muted">{imp.product?.name}</span>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <StatCard label="Lô con & mã gói" value={`${imp.childLots.length} · ${imp.packs.length}`} icon={Package} hint="lô con · mã gói" />
                <StatCard label="Tồn trong kho" value={stockG ? weight(stockG) : `${stockU} đv`} icon={Boxes} tone="warning" hint={stockG && stockU ? `+ ${stockU} đơn vị sơ chế` : 'sẽ bị cách ly'} />
                <StatCard label="Đơn đã bán" value={number(imp.sales.length)} icon={ShoppingBag} tone="danger" />
                <StatCard label="Khách cần liên hệ" value={number(contactable)} icon={Users} hint={`${imp.sales.length - contactable} khách lẻ`} />
              </div>

              <div className="grid md:grid-cols-2 gap-4">
                <div className="rounded-lg border border-line">
                  <p className="px-4 py-2.5 border-b border-line text-xs font-semibold text-ink-muted">Lô con, gói & tồn kho</p>
                  <div className="p-4 space-y-2 text-sm">
                    {imp.stock.map((s) => (
                      <div key={s.lot.id} className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-2">
                          <LotChip lot={s.lot} showExpiry={false} /> <span className="text-xs text-ink-muted truncate">{s.product?.name}</span>
                        </span>
                        <span className="num">{s.unitCount ? `${s.qty} đv` : weight(s.qty)}</span>
                      </div>
                    ))}
                    {imp.packs.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-2">
                        {imp.packs.map((p) => (
                          <PackChip key={p.id} pack={p} />
                        ))}
                      </div>
                    )}
                  </div>
                </div>
                <div className="rounded-lg border border-line">
                  <p className="px-4 py-2.5 border-b border-line text-xs font-semibold text-ink-muted">Đơn đã bán ({imp.sales.length})</p>
                  <ul className="max-h-48 overflow-y-auto scrollbar-thin divide-y divide-line text-sm">
                    {imp.sales.length === 0 && <li className="px-4 py-6 text-center text-ink-subtle">Chưa có đơn nào — chỉ cần cách ly tồn.</li>}
                    {imp.sales.map((s) => (
                      <li key={s.orderId + (s.via ?? '')} className="flex items-center justify-between gap-2 px-4 py-2">
                        <span className="min-w-0">
                          <span className="num font-medium">{s.orderId}</span>
                          <span className="block text-xs text-ink-muted truncate">
                            {s.customerId ? (can('customer.view') ? customerOf(s.customerId)?.name : '••••') : 'Khách lẻ'} · {CHANNELS[s.channel]} · {dateTime(s.at)}
                          </span>
                        </span>
                        <span className="num text-xs">{s.weight ? weight(s.weight) : `${s.qty} gói`}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="rounded-lg border border-danger/30 bg-danger-soft/40 p-4 space-y-3">
                <p className="text-sm font-semibold flex items-center gap-2 text-danger">
                  <AlertTriangle className="size-4" /> Hành động khi xác nhận
                </p>
                <Checkbox label="Khóa bán lô và toàn bộ lô con (bắt buộc)" checked disabled />
                <div>
                  <Switch checked={quarantine} onChange={setQuarantine} label="Cách ly tồn kho sang “Khu cách ly”" />
                </div>
                <div className="space-y-2">
                  <Switch checked={publicWarning} onChange={setPublicWarning} label="Hiện cảnh báo thu hồi trên trang QR công khai (kể cả tem đã in)" />
                  {publicWarning && <Textarea rows={2} value={message} onChange={(e) => setMessage(e.target.value)} />}
                </div>
              </div>
            </>
          )}
        </div>
      </Modal>
      <ReasonModal
        open={confirm}
        onClose={() => setConfirm(false)}
        danger
        title={`Khóa lô ${lotId} và mở thu hồi`}
        description="Lô sẽ bị khóa bán ngay trên POS, đơn đặt và kho. Thao tác được ghi nhật ký."
        reasons={RECALL_REASONS}
        confirmLabel="Khóa lô & mở thu hồi"
        onConfirm={create}
      />
    </>
  )
}
