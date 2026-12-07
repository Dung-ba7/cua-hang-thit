import clsx from 'clsx'
import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { QRCodeSVG } from 'qrcode.react'
import { ArrowLeft, Boxes, Factory, Lock, PackageSearch, Printer, SlidersHorizontal, Trash2, Unlock } from 'lucide-react'
import {
  Alert, Badge, Button, Can, Card, CardHeader, EmptyState, ExpiryTag, Field, Input, KeyValue, LotStatusBadge, Modal, Money, PageHeader, Progress, ReasonModal,
  StatusBadge, StorageTag, Table, Tabs, useToast,
} from '@/components/ui'
import { date, dateTime, number, weight } from '@/lib/format'
import { CHANNELS, ORDER_STATUS, customerOf, productOf, staffOf, supplierOf } from '@/mocks/data'
import { useSession } from '@/lib/session'
import { BLOCKED, BLOCK_REASON, MOVE_TYPES, available, batchProducing, findLot, isCountLot, movementsOf, ordersUsing, unitName, valueOf } from '../mocks'
import { LotGenealogy, Qty } from '../components/shared'

export default function LotDetail() {
  const { id } = useParams()
  const base = findLot(id)
  if (!base)
    return (
      <Card>
        <EmptyState
          icon={PackageSearch}
          title={`Không tìm thấy lô ${id}`}
          description="Mã lô không tồn tại hoặc đã bị xóa khỏi hệ thống."
          action={
            <Link to="/app/inventory">
              <Button variant="secondary" icon={ArrowLeft}>Về tồn kho</Button>
            </Link>
          }
        />
      </Card>
    )
  return <LotDetailInner key={id} base={base} />
}

function LotDetailInner({ base }) {
  const navigate = useNavigate()
  const toast = useToast()
  const { can, user } = useSession()
  const [lot, setLot] = useState(base)
  const [moves, setMoves] = useState(() => movementsOf(base.id))
  const [tab, setTab] = useState('info')
  const [lockOpen, setLockOpen] = useState(false)
  const [adjustOpen, setAdjustOpen] = useState(false)
  const [adjustQty, setAdjustQty] = useState('')
  const [adjustReasonOpen, setAdjustReasonOpen] = useState(false)

  const p = productOf(lot.productId)
  const blocked = BLOCKED.includes(lot.status)
  const usedIn = useMemo(() => ordersUsing(lot.id), [lot.id])
  const producing = batchProducing(lot.id)
  const unit = isCountLot(lot) ? unitName(p?.unit) : 'g'
  const isLocked = lot.status === 'locked'
  const canLock = can('lot.lock')
  const canAdjust = can('stock.adjust')
  const now = '2026-12-03T09:00:00'

  const addMove = (m) =>
    setMoves((s) => [{ at: now, staffId: null, staffName: user.name, ref: null, ...m, balance: m.balance ?? lot.qty + m.qty }, ...s])

  const doLock = ({ reason, note }) => {
    if (isLocked) {
      setLot((l) => ({ ...l, status: 'active', lockReason: null }))
      addMove({ type: 'lock', qty: 0, note: `Mở khóa lô — ${reason}${note ? `: ${note}` : ''}` })
      toast(`Đã mở khóa lô ${lot.id}`)
    } else {
      setLot((l) => ({ ...l, status: 'locked', lockReason: `${reason}${note ? ` — ${note}` : ''}` }))
      addMove({ type: 'lock', qty: 0, note: `Khóa lô — ${reason}${note ? `: ${note}` : ''}` })
      toast(`Đã khóa lô ${lot.id} — chặn bán trên POS và đơn đặt`)
    }
    setLockOpen(false)
  }

  const newQty = adjustQty === '' ? null : Number(adjustQty)
  const diff = newQty == null ? 0 : newQty - lot.qty

  const doAdjust = ({ reason, note }) => {
    addMove({ type: 'adjust', qty: diff, balance: newQty, note: `${reason}${note ? `: ${note}` : ''}` })
    setLot((l) => ({ ...l, qty: newQty, reserved: Math.min(l.reserved, newQty) }))
    setAdjustReasonOpen(false)
    setAdjustQty('')
    toast(`Đã điều chỉnh tồn lô ${lot.id}: ${diff > 0 ? '+' : ''}${isCountLot(lot) ? `${diff} ${unit}` : weight(diff)}`)
  }

  const moveColumns = [
    { key: 'at', header: 'Thời gian', render: (m) => <span className="num text-xs whitespace-nowrap">{dateTime(m.at)}</span> },
    { key: 'type', header: 'Loại', render: (m) => <StatusBadge map={MOVE_TYPES} value={m.type} /> },
    {
      key: 'ref',
      header: 'Chứng từ',
      render: (m) =>
        m.ref ? (
          m.type === 'sale' ? (
            <Link to={`/app/orders/${m.ref}`} className="num text-xs text-primary hover:underline" onClick={(e) => e.stopPropagation()}>{m.ref}</Link>
          ) : (
            <span className="num text-xs">{m.ref}</span>
          )
        ) : (
          <span className="text-ink-subtle">—</span>
        ),
    },
    { key: 'note', header: 'Diễn giải', render: (m) => <span className="text-xs text-ink-muted">{m.note || '—'}</span> },
    { key: 'by', header: 'Người thực hiện', render: (m) => <span className="text-xs">{m.staffName ?? staffOf(m.staffId)?.name ?? '—'}</span> },
    {
      key: 'qty',
      header: 'Số lượng',
      align: 'right',
      render: (m) =>
        m.qty === 0 ? (
          <span className="text-ink-subtle">—</span>
        ) : (
          <span className={clsx('num font-medium', m.qty > 0 ? 'text-fresh' : 'text-ink')}>
            {m.qty > 0 ? '+' : '−'}
            {isCountLot(lot) ? `${number(Math.abs(m.qty))} ${unit}` : weight(Math.abs(m.qty))}
          </span>
        ),
    },
    { key: 'balance', header: 'Tồn sau', align: 'right', render: (m) => <Qty lot={lot} value={m.balance} className="text-ink-muted" /> },
  ]

  const orderColumns = [
    { key: 'id', header: 'Mã đơn', render: (o) => <span className="num font-medium text-primary">{o.id}</span> },
    { key: 'channel', header: 'Kênh', render: (o) => <Badge>{CHANNELS[o.channel]}</Badge> },
    { key: 'customer', header: 'Khách hàng', render: (o) => (o.customerId ? <Can perm="customer.view" mode="mask">{customerOf(o.customerId)?.name}</Can> : <span className="text-ink-subtle">Khách lẻ</span>) },
    { key: 'at', header: 'Thời gian', render: (o) => <span className="num text-xs">{dateTime(o.createdAt)}</span> },
    {
      key: 'qty',
      header: 'Lấy từ lô',
      align: 'right',
      render: (o) => {
        const q = o.lines.filter((l) => l.lotId === lot.id).reduce((s, l) => s + (isCountLot(lot) ? l.qty ?? 1 : l.actualWeight ?? l.orderedWeight ?? 0), 0)
        return <Qty lot={lot} value={q} strong />
      },
    },
    { key: 'status', header: 'Trạng thái', render: (o) => <StatusBadge map={ORDER_STATUS} value={o.status} /> },
  ]

  const infoTab = (
    <div className="space-y-5">
      <Card>
        <CardHeader title="Thông tin lô" />
        <KeyValue
          cols={3}
          items={[
            ['Sản phẩm', <Link to={`/app/products/${p?.id}`} className="text-primary hover:underline">{p?.name}</Link>],
            ['SKU', <span className="num">{p?.sku}</span>],
            ['Nguồn', lot.supplierId ? 'Nhập từ nhà cung cấp' : `Sơ chế nội bộ${producing ? ` — mẻ ${producing.id}` : ''}`],
            ['Nhà cung cấp', lot.supplierId ? <Link to={`/app/suppliers/${lot.supplierId}`} className="text-primary hover:underline">{supplierOf(lot.supplierId)?.name}</Link> : null],
            ['Mã lô NCC', lot.supplierLot && <span className="num">{lot.supplierLot}</span>],
            ['Nguồn gốc', p?.origin],
            ['Ngày nhập', <span className="num">{date(lot.receivedAt)}</span>],
            ['Ngày SX / giết mổ', <span className="num">{date(lot.producedAt)}</span>],
            ['Hạn sử dụng', <span className="inline-flex items-center gap-2"><span className="num">{date(lot.expiry)}</span><ExpiryTag expiry={lot.expiry} /></span>],
            ['Vị trí', lot.location],
            ['Bảo quản', <StorageTag storage={lot.storage} />],
            ['Đơn vị theo dõi', isCountLot(lot) ? `Đếm theo ${unit}` : 'Theo cân (gram)'],
          ]}
        />
      </Card>
      <Card>
        <CardHeader title="Phả hệ lô" subtitle="Lô cha → lô hiện tại → lô con. Mẻ trộn nhiều lô đầu vào hiển thị đầy đủ lượng sử dụng." />
        <LotGenealogy lot={lot} />
      </Card>
    </div>
  )

  return (
    <div>
      <PageHeader
        title={`Lô ${lot.id}`}
        subtitle={`${p?.name} · ${lot.location}`}
        badge={<LotStatusBadge status={lot.status} />}
        breadcrumbs={[{ label: 'Kho & lô' }, { label: 'Tồn kho theo lô', to: '/app/inventory' }, { label: lot.id }]}
        actions={
          <>
            <Button variant="secondary" icon={Printer} onClick={() => toast(`Đã gửi lệnh in ${Math.max(1, Math.ceil(isCountLot(lot) ? lot.qty : lot.qty / 1000))} tem lô ${lot.id}`)}>
              In tem
            </Button>
            <Button
              variant="secondary"
              icon={SlidersHorizontal}
              disabled={!canAdjust}
              title={canAdjust ? 'Điều chỉnh tồn thực tế' : 'Cần quyền “Điều chỉnh kho”'}
              onClick={() => {
                setAdjustQty(String(lot.qty))
                setAdjustOpen(true)
              }}
            >
              Điều chỉnh
            </Button>
            <Button
              variant={isLocked ? 'secondary' : 'danger'}
              icon={isLocked ? Unlock : Lock}
              disabled={!canLock || lot.status === 'recalled' || lot.status === 'expired'}
              title={!canLock ? 'Cần quyền “Khóa / thu hồi lô”' : lot.status === 'recalled' ? 'Lô đang thu hồi — xử lý tại trang Thu hồi lô' : lot.status === 'expired' ? 'Lô đã hết hạn, đã tự động chặn bán' : ''}
              onClick={() => setLockOpen(true)}
            >
              {isLocked ? 'Mở khóa lô' : 'Khóa lô'}
            </Button>
          </>
        }
      />

      {blocked && (
        <Alert
          tone="danger"
          title={`${BLOCK_REASON[lot.status]} — đang chặn bán`}
          className="mb-5"
          action={
            lot.status === 'recalled' ? (
              <Link to="/app/recalls">
                <Button size="sm" variant="danger">Xem đợt thu hồi</Button>
              </Link>
            ) : lot.status === 'expired' && lot.qty > 0 ? (
              <Button size="sm" variant="danger" icon={Trash2} onClick={() => navigate(`/app/waste?lot=${lot.id}`)}>Ghi nhận hủy</Button>
            ) : null
          }
        >
          {lot.lockReason ?? (lot.status === 'recalled' ? 'Trang QR công khai đang hiển thị cảnh báo thu hồi cho khách đã mua.' : 'POS và đơn đặt sẽ không cho chọn lô này.')}
        </Alert>
      )}

      <div className="grid lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2">
          <Tabs
            value={tab}
            onChange={setTab}
            tabs={[
              { id: 'info', label: 'Thông tin & phả hệ', content: infoTab },
              {
                id: 'moves',
                label: 'Lịch sử xuất nhập',
                count: moves.length,
                content: (
                  <Card padded={false}>
                    <Table columns={moveColumns} rows={moves.map((m, i) => ({ ...m, id: i }))} empty={<EmptyState icon={Boxes} title="Chưa có biến động" />} />
                  </Card>
                ),
              },
              {
                id: 'orders',
                label: 'Đơn hàng đã dùng',
                count: usedIn.length,
                content: (
                  <Card padded={false}>
                    <Table
                      columns={orderColumns}
                      rows={usedIn}
                      onRowClick={(o) => navigate(`/app/orders/${o.id}`)}
                      empty={<EmptyState icon={PackageSearch} title="Chưa có đơn nào dùng lô này" description="Khi lô được xuất cho đơn đặt hoặc bán tại quầy, đơn sẽ hiện ở đây để phục vụ truy xuất & thu hồi." />}
                    />
                  </Card>
                ),
              },
            ]}
          />
        </div>

        <div className="space-y-5">
          <Card>
            <CardHeader title="Số lượng" />
            <div className="space-y-3">
              <Row label="Tồn thực tế" value={<Qty lot={lot} value={lot.qty} strong />} />
              <Row label="Đã giữ cho đơn" value={<Qty lot={lot} value={lot.reserved} />} />
              <Row label="Có thể bán" value={blocked ? <span className="text-danger text-sm font-medium">0 — chặn bán</span> : <Qty lot={lot} value={available(lot)} strong className="text-fresh" />} />
              {lot.qty > 0 && <Progress value={lot.reserved} max={lot.qty} tone="warning" />}
              <div className="pt-3 border-t border-line">
                <Row label="Giá trị tồn" value={<Can perm="cost.view" mode="mask"><Money value={valueOf(lot)} strong /></Can>} />
              </div>
            </div>
          </Card>
          <Card>
            <CardHeader title="Thao tác nhanh" />
            <div className="grid gap-2">
              <Button
                variant="secondary"
                icon={Factory}
                block
                disabled={blocked || lot.qty <= 0}
                title={blocked ? `${BLOCK_REASON[lot.status]} — không dùng làm đầu vào sơ chế` : ''}
                onClick={() => navigate(`/app/processing/new?lot=${lot.id}`)}
              >
                Sơ chế từ lô này
              </Button>
              <Button variant="secondary" icon={Trash2} block disabled={lot.qty <= 0} onClick={() => navigate(`/app/waste?lot=${lot.id}`)}>
                Ghi nhận hao hụt / hủy
              </Button>
              <Button variant="secondary" icon={PackageSearch} block onClick={() => navigate(`/app/trace?q=${lot.id}`)}>
                Tra cứu truy xuất
              </Button>
            </div>
          </Card>
          <Card>
            <CardHeader title="Mã QR truy xuất theo lô" subtitle="Khách quét để xem nguồn gốc, HSD" />
            <div className="flex items-center gap-4">
              <div className="p-2 rounded-lg border border-line bg-white">
                <QRCodeSVG value={`https://freshmeat.vn/t/${lot.id}`} size={96} />
              </div>
              <div className="text-xs text-ink-muted space-y-1.5">
                <p className="num text-ink">freshmeat.vn/t/{lot.id}</p>
                <p>Không hiển thị giá vốn, ghi chú nội bộ.</p>
                <Link to={`/t/${lot.id}`} className="text-primary hover:underline">Xem trang khách →</Link>
              </div>
            </div>
          </Card>
        </div>
      </div>

      <ReasonModal
        open={lockOpen}
        onClose={() => setLockOpen(false)}
        onConfirm={doLock}
        danger={!isLocked}
        title={isLocked ? `Mở khóa lô ${lot.id}` : `Khóa lô ${lot.id}`}
        description={
          isLocked
            ? 'Lô sẽ được bán trở lại trên POS và đơn đặt. Chỉ mở khóa khi đã có kết quả kiểm tra đạt.'
            : `Lô sẽ bị chặn bán ngay trên POS và đơn đặt. ${lot.reserved ? `${isCountLot(lot) ? `${lot.reserved} ${unit}` : weight(lot.reserved)} đang giữ cho đơn cần đổi lô.` : ''}`
        }
        reasons={isLocked ? ['Kiểm tra cảm quan đạt', 'NCC bổ sung giấy tờ', 'Khóa nhầm'] : ['Nghi ngờ chất lượng', 'Chờ kết quả kiểm tra cảm quan', 'Thiếu giấy tờ nguồn gốc', 'Mất nhiệt độ bảo quản', 'Phản ánh của khách hàng']}
        confirmLabel={isLocked ? 'Mở khóa' : 'Khóa lô'}
      />

      <Modal
        open={adjustOpen}
        onClose={() => setAdjustOpen(false)}
        title={`Điều chỉnh tồn lô ${lot.id}`}
        subtitle="Nhập số lượng thực tế sau khi cân / đếm lại."
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setAdjustOpen(false)}>Hủy</Button>
            <Button
              disabled={newQty == null || Number.isNaN(newQty) || newQty < 0 || diff === 0}
              onClick={() => {
                setAdjustOpen(false)
                setAdjustReasonOpen(true)
              }}
            >
              Tiếp tục
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-lg bg-surface-muted border border-line p-3">
              <p className="text-xs text-ink-muted">Tồn hệ thống</p>
              <p className="text-lg"><Qty lot={lot} value={lot.qty} strong /></p>
            </div>
            <div className={clsx('rounded-lg border p-3', diff === 0 ? 'border-line' : diff > 0 ? 'border-fresh/30 bg-fresh-soft' : 'border-warning/30 bg-warning-soft')}>
              <p className="text-xs text-ink-muted">Chênh lệch</p>
              <p className="num text-lg font-semibold">
                {diff > 0 ? '+' : diff < 0 ? '−' : ''}
                {isCountLot(lot) ? `${number(Math.abs(diff))} ${unit}` : weight(Math.abs(diff))}
              </p>
            </div>
          </div>
          <Field label={`Tồn thực tế (${unit})`} required hint={diff !== 0 && !Number.isNaN(diff) ? <>Giá trị chênh: <Can perm="cost.view" mode="mask"><Money value={valueOf(lot, diff)} /></Can></> : 'Bước tiếp theo yêu cầu nhập lý do.'}>
            <Input type="number" min={0} value={adjustQty} onChange={(e) => setAdjustQty(e.target.value)} suffix={unit} autoFocus />
          </Field>
        </div>
      </Modal>

      <ReasonModal
        open={adjustReasonOpen}
        onClose={() => setAdjustReasonOpen(false)}
        onConfirm={doAdjust}
        title="Lý do điều chỉnh kho"
        description={`Điều chỉnh ${diff > 0 ? 'tăng' : 'giảm'} ${isCountLot(lot) ? `${number(Math.abs(diff))} ${unit}` : weight(Math.abs(diff))} cho lô ${lot.id}. Thao tác được ghi nhật ký.`}
        reasons={['Cân lại sai lệch', 'Rã đông / mất nước', 'Đếm sai khi nhập', 'Hao hụt tự nhiên', 'Hàng hỏng chưa ghi nhận']}
        confirmLabel="Xác nhận điều chỉnh"
      />
    </div>
  )
}

function Row({ label, value }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-sm text-ink-muted">{label}</span>
      <span className="text-sm">{value}</span>
    </div>
  )
}
