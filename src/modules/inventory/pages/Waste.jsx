import clsx from 'clsx'
import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Camera, Check, Clock, Plus, Scale, Trash2, Wallet, X } from 'lucide-react'
import {
  Alert, Button, Can, Card, EmptyState, ExpiryTag, Field, FilterBar, Input, LotChip, Modal, Money, PageHeader, ReasonModal, Select, StatCard, StatusBadge, Table, Tabs, Textarea, useToast,
} from '@/components/ui'
import { dateTime, money, number, weight } from '@/lib/format'
import { productOf, staffOf } from '@/mocks/data'
import { useSession } from '@/lib/session'
import { WASTE_METHODS, WASTE_REASONS, WASTE_STATUS, findLot, isCountLot, unitName, valueOf, wasteLogs } from '../mocks'
import { LotPickerModal, ProductCell, Qty } from '../components/shared'

const qtyText = (lot, q) => (isCountLot(lot) ? `${number(q)} ${unitName(productOf(lot.productId)?.unit)}` : weight(q))

export default function Waste() {
  const toast = useToast()
  const { can, user } = useSession()
  const [params] = useSearchParams()
  const [logs, setLogs] = useState(wasteLogs)
  const [tab, setTab] = useState('all')
  const [search, setSearch] = useState('')
  const [reason, setReason] = useState('')
  const [createOpen, setCreateOpen] = useState(!!params.get('lot'))
  const [approve, setApprove] = useState(null)
  const [reject, setReject] = useState(null)
  const canApprove = can('stock.adjust')

  const rows = useMemo(() => {
    const s = search.trim().toLowerCase()
    return logs
      .filter((w) => tab === 'all' || w.status === tab)
      .filter((w) => !reason || w.reason === reason)
      .filter((w) => !s || w.id.toLowerCase().includes(s) || w.lotId.toLowerCase().includes(s) || productOf(findLot(w.lotId)?.productId)?.name.toLowerCase().includes(s))
  }, [logs, tab, search, reason])

  const kpi = useMemo(() => {
    const ok = logs.filter((w) => w.status === 'approved')
    const byReason = {}
    ok.forEach((w) => (byReason[w.reason] = (byReason[w.reason] ?? 0) + valueOf(findLot(w.lotId), w.qty)))
    const top = Object.entries(byReason).sort((a, b) => b[1] - a[1])[0]
    return {
      value: ok.reduce((s, w) => s + valueOf(findLot(w.lotId), w.qty), 0),
      grams: ok.filter((w) => !isCountLot(findLot(w.lotId))).reduce((s, w) => s + w.qty, 0),
      pending: logs.filter((w) => w.status === 'pending').length,
      pendingValue: logs.filter((w) => w.status === 'pending').reduce((s, w) => s + valueOf(findLot(w.lotId), w.qty), 0),
      top,
    }
  }, [logs])

  const columns = [
    {
      key: 'id',
      header: 'Phiếu',
      render: (w) => (
        <div>
          <p className="num font-medium">{w.id}</p>
          <p className="num text-xs text-ink-subtle">{dateTime(w.createdAt)}</p>
        </div>
      ),
    },
    { key: 'product', header: 'Sản phẩm', render: (w) => <ProductCell productId={findLot(w.lotId)?.productId} sub={<LotChip lot={findLot(w.lotId)} showExpiry={false} to={`/app/lots/${w.lotId}`} />} /> },
    { key: 'qty', header: 'Số lượng', align: 'right', render: (w) => <Qty lot={findLot(w.lotId)} value={w.qty} strong /> },
    {
      key: 'reason',
      header: 'Lý do',
      render: (w) => (
        <div className="max-w-56">
          <p className="text-sm">{w.reason}</p>
          {w.note && <p className="text-xs text-ink-subtle truncate" title={w.note}>{w.note}</p>}
        </div>
      ),
    },
    { key: 'method', header: 'Xử lý', render: (w) => <span className="text-xs whitespace-nowrap">{w.method}</span> },
    { key: 'value', header: 'Giá trị', align: 'right', render: (w) => <Can perm="cost.view" mode="mask"><Money value={valueOf(findLot(w.lotId), w.qty)} /></Can> },
    { key: 'by', header: 'Người ghi', render: (w) => <span className="text-xs whitespace-nowrap">{w.staffName ?? staffOf(w.staffId)?.name}</span> },
    { key: 'status', header: 'Trạng thái', render: (w) => <StatusBadge map={WASTE_STATUS} value={w.status} /> },
    {
      key: 'act',
      header: '',
      align: 'right',
      render: (w) =>
        w.status === 'pending' ? (
          <div className="flex justify-end gap-1.5">
            <Button size="xs" variant="secondary" icon={X} disabled={!canApprove} title={canApprove ? 'Từ chối phiếu' : 'Cần quyền “Điều chỉnh kho”'} onClick={() => setReject(w)}>
              Từ chối
            </Button>
            <Button size="xs" icon={Check} disabled={!canApprove} title={canApprove ? 'Duyệt & trừ kho' : 'Cần quyền “Điều chỉnh kho”'} onClick={() => setApprove(w)}>
              Duyệt
            </Button>
          </div>
        ) : null,
    },
  ]

  const create = (entry) => {
    const id = `HH-1203-${String(logs.filter((l) => l.id.startsWith('HH-1203')).length + 1).padStart(2, '0')}`
    setLogs((s) => [{ id, createdAt: '2026-12-03T09:00:00', staffId: null, staffName: user.name, status: 'pending', ...entry }, ...s])
    setCreateOpen(false)
    toast(`Đã tạo phiếu ${id} — chờ Chủ tiệm duyệt trừ kho`)
  }

  return (
    <div>
      <PageHeader
        title="Hao hụt & hủy hàng"
        subtitle="Ghi nhận hàng hỏng, hết hạn, hao hụt sơ chế, hàng thu hồi — kèm lý do và giá trị. Trừ kho sau khi Chủ tiệm duyệt."
        breadcrumbs={[{ label: 'Kho & lô' }, { label: 'Hao hụt & hủy' }]}
        actions={<Button icon={Plus} onClick={() => setCreateOpen(true)}>Ghi nhận hủy</Button>}
      />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
        <StatCard label="Giá trị đã hủy (tháng 12)" icon={Wallet} tone="danger" value={<Can perm="cost.view" mode="mask">{money(kpi.value)}</Can>} hint="theo giá vốn" />
        <StatCard label="Khối lượng hủy" icon={Scale} value={weight(kpi.grams)} hint="hàng bán theo cân" />
        <StatCard label="Phiếu chờ duyệt" icon={Clock} tone="warning" value={number(kpi.pending)} hint={<Can perm="cost.view" mode="mask">{money(kpi.pendingValue)}</Can>} />
        <StatCard label="Lý do lớn nhất" icon={Trash2} value={<span className="text-base">{kpi.top?.[0] ?? '—'}</span>} hint={kpi.top ? <Can perm="cost.view" mode="mask">{money(kpi.top[1])}</Can> : null} />
      </div>

      {!canApprove && kpi.pending > 0 && (
        <Alert tone="info" className="mb-5" title="Bạn có thể ghi nhận nhưng không thể duyệt">
          Duyệt trừ kho cần quyền “Điều chỉnh kho” (chỉ Chủ tiệm).
        </Alert>
      )}

      <Card padded={false}>
        <div className="px-4 pt-3">
          <Tabs
            value={tab}
            onChange={setTab}
            tabs={[
              { id: 'all', label: 'Tất cả', count: logs.length },
              { id: 'pending', label: 'Chờ duyệt', count: logs.filter((w) => w.status === 'pending').length },
              { id: 'approved', label: 'Đã duyệt', count: logs.filter((w) => w.status === 'approved').length },
              { id: 'rejected', label: 'Từ chối', count: logs.filter((w) => w.status === 'rejected').length },
            ]}
          />
        </div>
        <FilterBar search={search} onSearch={setSearch} placeholder="Tìm mã phiếu, mã lô, sản phẩm…">
          <Select size="sm" className="w-52" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Mọi lý do" options={WASTE_REASONS} />
        </FilterBar>
        <Table
          columns={columns}
          rows={rows}
          rowClassName={(w) => clsx(w.status === 'rejected' && 'opacity-60')}
          empty={<EmptyState icon={Trash2} title="Không có phiếu hủy phù hợp" description="Hàng hết hạn, hỏng hoặc hao hụt sơ chế sẽ được ghi nhận tại đây." action={<Button size="sm" icon={Plus} onClick={() => setCreateOpen(true)}>Ghi nhận hủy</Button>} />}
        />
      </Card>

      {createOpen && <CreateWasteModal initialLotId={params.get('lot')} onClose={() => setCreateOpen(false)} onCreate={create} />}

      <ReasonModal
        open={!!approve}
        onClose={() => setApprove(null)}
        title={`Duyệt phiếu ${approve?.id ?? ''}`}
        description={approve ? `Trừ ${qtyText(findLot(approve.lotId), approve.qty)} khỏi lô ${approve.lotId} (${approve.reason}). Thao tác được ghi nhật ký.` : ''}
        reasons={['Đã kiểm tra thực tế', 'Có ảnh / biên bản hủy', 'Theo thông báo thu hồi']}
        confirmLabel="Duyệt & trừ kho"
        onConfirm={() => {
          setLogs((s) => s.map((w) => (w.id === approve.id ? { ...w, status: 'approved' } : w)))
          toast(`Đã duyệt ${approve.id} và trừ kho lô ${approve.lotId}`)
          setApprove(null)
        }}
      />
      <ReasonModal
        open={!!reject}
        onClose={() => setReject(null)}
        danger
        title={`Từ chối phiếu ${reject?.id ?? ''}`}
        reasons={['Ghi nhầm lô', 'Sai số lượng', 'Hàng còn sử dụng được', 'Thiếu ảnh chứng minh']}
        confirmLabel="Từ chối"
        onConfirm={({ reason: r }) => {
          setLogs((s) => s.map((w) => (w.id === reject.id ? { ...w, status: 'rejected', note: `${w.note ? `${w.note} · ` : ''}Từ chối: ${r}` } : w)))
          toast(`Đã từ chối phiếu ${reject.id}`)
          setReject(null)
        }}
      />
    </div>
  )
}

function CreateWasteModal({ initialLotId, onClose, onCreate }) {
  const initLot = initialLotId ? findLot(initialLotId) : null
  const defaultReason = (l) => (l?.status === 'recalled' ? 'Thu hồi lô' : l?.status === 'expired' ? 'Hết hạn sử dụng' : '')
  const [lot, setLot] = useState(initLot)
  const [picker, setPicker] = useState(false)
  const [qty, setQty] = useState('')
  const [reason, setReason] = useState(defaultReason(initLot))
  const [method, setMethod] = useState('Tiêu hủy')
  const [note, setNote] = useState('')
  const [photo, setPhoto] = useState(false)

  const q = Number(qty) || 0
  const over = lot && q > lot.qty
  const valid = lot && q > 0 && !over && reason
  const unit = lot ? (isCountLot(lot) ? unitName(productOf(lot.productId)?.unit) : 'g') : 'g'

  return (
    <>
      <Modal
        open
        onClose={onClose}
        title="Ghi nhận hao hụt / hủy hàng"
        subtitle="Phiếu được gửi Chủ tiệm duyệt trước khi trừ kho."
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={onClose}>Hủy</Button>
            <Button variant="danger-solid" icon={Trash2} disabled={!valid} onClick={() => onCreate({ lotId: lot.id, qty: q, reason, method, note })}>
              Tạo phiếu hủy
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Lô hàng" required>
            {lot ? (
              <div className="flex items-center justify-between gap-3 rounded-lg border border-line px-3 py-2.5">
                <ProductCell productId={lot.productId} sub={<LotChip lot={lot} />} />
                <div className="flex items-center gap-3">
                  <ExpiryTag expiry={lot.expiry} />
                  <span className="text-xs text-ink-muted">Tồn <Qty lot={lot} value={lot.qty} strong /></span>
                  <Button size="xs" variant="ghost" onClick={() => setPicker(true)}>Đổi lô</Button>
                </div>
              </div>
            ) : (
              <Button variant="secondary" icon={Plus} onClick={() => setPicker(true)}>Chọn lô</Button>
            )}
          </Field>
          <div className="grid sm:grid-cols-3 gap-4">
            <Field label={`Số lượng hủy (${unit})`} required error={over ? 'Vượt tồn của lô' : null}>
              <Input type="number" min={0} value={qty} onChange={(e) => setQty(e.target.value)} suffix={unit} disabled={!lot} />
              {lot && (
                <button type="button" className="text-[11px] text-primary hover:underline mt-1" onClick={() => setQty(String(lot.qty))}>
                  Hủy toàn bộ tồn
                </button>
              )}
            </Field>
            <Field label="Lý do" required>
              <Select value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Chọn lý do" options={WASTE_REASONS} />
            </Field>
            <Field label="Hình thức xử lý">
              <Select value={method} onChange={(e) => setMethod(e.target.value)} options={WASTE_METHODS} />
            </Field>
          </div>
          <Field label="Ghi chú">
            <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Tình trạng hàng, nơi phát hiện…" rows={2} />
          </Field>
          <button
            type="button"
            onClick={() => setPhoto((v) => !v)}
            className={clsx('w-full flex items-center justify-center gap-2 rounded-lg border-2 border-dashed py-4 text-sm', photo ? 'border-fresh/40 bg-fresh-soft text-[#067647]' : 'border-line text-ink-muted hover:bg-surface-muted')}
          >
            <Camera className="size-4" />
            {photo ? 'Đã đính kèm 1 ảnh (anh-huy-hang.jpg) — bấm để bỏ' : 'Đính kèm ảnh hàng hủy (khuyến nghị)'}
          </button>
          {lot && q > 0 && !over && (
            <div className="flex items-center justify-between rounded-lg bg-danger-soft/60 border border-danger/20 px-4 py-3">
              <span className="text-sm text-ink-muted">Giá trị hủy dự kiến</span>
              <Can perm="cost.view" mode="mask">
                <Money value={valueOf(lot, q)} strong className="text-lg text-danger" />
              </Can>
            </div>
          )}
        </div>
      </Modal>
      <LotPickerModal
        open={picker}
        onClose={() => setPicker(false)}
        blockStatuses={[]}
        title="Chọn lô cần hủy"
        subtitle="Bao gồm cả lô hết hạn, bị khóa, thu hồi."
        onPick={(l) => {
          setLot(l)
          setQty('')
          if (!reason) setReason(defaultReason(l))
          setPicker(false)
        }}
      />
    </>
  )
}
