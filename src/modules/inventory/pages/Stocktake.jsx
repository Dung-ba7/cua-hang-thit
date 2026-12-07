import clsx from 'clsx'
import { useMemo, useState } from 'react'
import { ClipboardCheck, ClipboardList, Plus, Save, Scale, ShieldCheck, Wand2 } from 'lucide-react'
import {
  Alert, Badge, Button, Can, Card, Checkbox, EmptyState, FilterBar, Input, LotChip, Modal, Money, PageHeader, Progress, ReasonModal, Select, StatCard, StatusBadge, Table, Tabs, useToast,
} from '@/components/ui'
import { dateTime, money, number, weight } from '@/lib/format'
import { productOf, staffOf } from '@/mocks/data'
import { useSession } from '@/lib/session'
import { LOCATIONS, STOCKTAKE_STATUS, allLots, findLot, isCountLot, stocktakeHistory, stocktakeSession, unitName, valueOf } from '../mocks'
import { ProductCell, Qty } from '../components/shared'

const TOLERANCE_PCT = 1 // lệch ≤ 1% xem như khớp (sai số cân)

const fmtDiff = (lot, d) => {
  if (!d) return '0'
  const s = d > 0 ? '+' : '−'
  return isCountLot(lot) ? `${s}${number(Math.abs(d))} ${unitName(productOf(lot.productId)?.unit)}` : `${s}${weight(Math.abs(d))}`
}

export default function Stocktake() {
  const toast = useToast()
  const { can, user, store } = useSession()
  const canAdjust = can('stock.adjust')
  const [session, setSession] = useState({ ...stocktakeSession, status: 'counting', lines: stocktakeSession.lines.map((l) => ({ ...l, counted: l.counted == null ? '' : String(l.counted) })) })
  const [history, setHistory] = useState(stocktakeHistory)
  const [tab, setTab] = useState('session')
  const [search, setSearch] = useState('')
  const [loc, setLoc] = useState('')
  const [onlyDiff, setOnlyDiff] = useState(false)
  const [approveOpen, setApproveOpen] = useState(false)
  const [newOpen, setNewOpen] = useState(false)

  const lines = session.lines.map((l) => {
    const lot = findLot(l.lotId)
    const counted = l.counted === '' ? null : Number(l.counted)
    const diff = counted == null ? null : counted - l.system
    const pctDiff = counted == null || !l.system ? 0 : (diff / l.system) * 100
    const state = counted == null ? 'pending' : diff === 0 || Math.abs(pctDiff) <= TOLERANCE_PCT ? 'match' : 'diff'
    return { ...l, id: l.lotId, lot, counted, diff, pctDiff, state, value: diff == null ? 0 : valueOf(lot, diff) }
  })

  const filtered = lines.filter((l) => {
    const s = search.trim().toLowerCase()
    return (!s || l.lotId.toLowerCase().includes(s) || productOf(l.lot.productId)?.name.toLowerCase().includes(s)) && (!loc || l.lot.location === loc) && (!onlyDiff || l.state === 'diff')
  })

  const stats = useMemo(() => {
    const done = lines.filter((l) => l.state !== 'pending')
    const diffs = lines.filter((l) => l.state === 'diff')
    return {
      done: done.length,
      total: lines.length,
      diffCount: diffs.length,
      diffGrams: diffs.filter((l) => !isCountLot(l.lot)).reduce((s, l) => s + l.diff, 0),
      value: diffs.reduce((s, l) => s + l.value, 0),
    }
  }, [lines])

  const locked = session.status !== 'counting'
  const setCounted = (lotId, v) => setSession((s) => ({ ...s, lines: s.lines.map((l) => (l.lotId === lotId ? { ...l, counted: v } : l)) }))

  const columns = [
    { key: 'product', header: 'Sản phẩm', render: (l) => <ProductCell productId={l.lot.productId} sub={<LotChip lot={l.lot} showExpiry={false} />} /> },
    { key: 'loc', header: 'Vị trí', render: (l) => <span className="text-xs whitespace-nowrap">{l.lot.location}</span> },
    { key: 'system', header: 'Tồn hệ thống', align: 'right', render: (l) => <Qty lot={l.lot} value={l.system} /> },
    {
      key: 'counted',
      header: 'Thực đếm / cân',
      align: 'right',
      width: 170,
      render: (l) =>
        locked ? (
          <Qty lot={l.lot} value={l.counted} strong />
        ) : (
          <Input
            size="sm"
            type="number"
            min={0}
            value={l.counted ?? ''}
            onChange={(e) => setCounted(l.lotId, e.target.value)}
            suffix={isCountLot(l.lot) ? unitName(productOf(l.lot.productId)?.unit) : 'g'}
            placeholder="Nhập…"
            className="w-36 ml-auto [&_input]:text-right [&_input]:num"
          />
        ),
    },
    {
      key: 'diff',
      header: 'Chênh lệch',
      align: 'right',
      render: (l) =>
        l.diff == null ? (
          <span className="text-ink-subtle">—</span>
        ) : (
          <div className="flex flex-col items-end">
            <span className={clsx('num font-medium', l.state === 'diff' ? (l.diff < 0 ? 'text-danger' : 'text-warning') : 'text-ink-muted')}>{fmtDiff(l.lot, l.diff)}</span>
            {l.diff !== 0 && <span className="num text-[11px] text-ink-subtle">{l.pctDiff > 0 ? '+' : ''}{number(l.pctDiff, 1)}%</span>}
          </div>
        ),
    },
    { key: 'value', header: 'Giá trị chênh', align: 'right', render: (l) => (l.diff ? <Can perm="cost.view" mode="mask"><Money value={l.value} className={l.value < 0 ? 'text-danger' : ''} /></Can> : <span className="text-ink-subtle">—</span>) },
    {
      key: 'state',
      header: 'Kết quả',
      render: (l) => (l.state === 'pending' ? <Badge>Chưa đếm</Badge> : l.state === 'match' ? <Badge tone="fresh">Khớp</Badge> : <Badge tone="warning">Lệch</Badge>),
    },
  ]

  const fillRemaining = () => {
    setSession((s) => ({ ...s, lines: s.lines.map((l) => (l.counted === '' ? { ...l, counted: String(l.system) } : l)) }))
    toast('Đã điền số hệ thống cho các dòng chưa đếm')
  }

  const approve = ({ reason }) => {
    setSession((s) => ({ ...s, status: 'approved' }))
    setHistory((h) => [{ id: session.id, date: '2026-12-03T09:00:00', scope: session.scope, lines: lines.length, variance: stats.diffGrams, value: stats.value, status: 'approved', staffId: session.staffId, approverName: user.name, reason }, ...h])
    setApproveOpen(false)
    toast(`Đã duyệt ${session.id} — điều chỉnh ${stats.diffCount} lô`)
  }

  const historyColumns = [
    { key: 'id', header: 'Phiên', render: (h) => <span className="num font-medium">{h.id}</span> },
    { key: 'date', header: 'Thời gian', render: (h) => <span className="num text-xs">{dateTime(h.date)}</span> },
    { key: 'scope', header: 'Phạm vi' },
    { key: 'lines', header: 'Số lô', align: 'right', render: (h) => <span className="num">{h.lines}</span> },
    { key: 'variance', header: 'Chênh lệch (cân)', align: 'right', render: (h) => <span className={clsx('num', h.variance < 0 && 'text-danger')}>{h.variance ? `${h.variance > 0 ? '+' : '−'}${weight(Math.abs(h.variance))}` : '0'}</span> },
    { key: 'value', header: 'Giá trị', align: 'right', render: (h) => <Can perm="cost.view" mode="mask"><Money value={h.value} /></Can> },
    { key: 'by', header: 'Người đếm / duyệt', render: (h) => <span className="text-xs">{staffOf(h.staffId)?.name} / {h.approverName ?? staffOf(h.approver)?.name ?? '—'}</span> },
    { key: 'status', header: 'Trạng thái', render: (h) => <StatusBadge map={STOCKTAKE_STATUS} value={h.status} /> },
  ]

  return (
    <div>
      <PageHeader
        title="Kiểm kê kho"
        subtitle={`${store?.name} · so sánh tồn hệ thống với số đếm/cân thực tế theo từng lô`}
        breadcrumbs={[{ label: 'Kho & lô' }, { label: 'Kiểm kê' }]}
        actions={
          tab === 'session' && !locked ? (
            <>
              <Button variant="secondary" icon={Wand2} onClick={fillRemaining} disabled={stats.done === stats.total}>Điền số hệ thống</Button>
              <Button variant="secondary" icon={Save} onClick={() => toast('Đã lưu tạm phiên kiểm kê')}>Lưu tạm</Button>
              <Button
                icon={ShieldCheck}
                disabled={!canAdjust || stats.done < stats.total}
                title={!canAdjust ? 'Cần quyền “Điều chỉnh kho”' : stats.done < stats.total ? 'Còn lô chưa đếm' : 'Duyệt và điều chỉnh tồn theo số thực đếm'}
                onClick={() => setApproveOpen(true)}
              >
                Duyệt điều chỉnh
              </Button>
            </>
          ) : (
            <Button icon={Plus} onClick={() => setNewOpen(true)} disabled={!locked && tab === 'session'}>Phiên kiểm kê mới</Button>
          )
        }
      />

      <Tabs
        value={tab}
        onChange={setTab}
        className="mb-5"
        tabs={[
          { id: 'session', label: `Phiên ${session.id}` },
          { id: 'history', label: 'Lịch sử kiểm kê', count: history.length },
        ]}
      />

      {tab === 'session' ? (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
            <div className="bg-surface border border-line rounded-lg p-4">
              <div className="flex items-start justify-between">
                <span className="text-xs font-medium text-ink-muted">Tiến độ đếm</span>
                <StatusBadge map={STOCKTAKE_STATUS} value={session.status} />
              </div>
              <div className="num text-2xl font-bold mt-1.5">
                {stats.done}/{stats.total}
              </div>
              <Progress value={stats.done} max={stats.total || 1} tone={stats.done === stats.total ? 'fresh' : 'primary'} className="mt-2" />
            </div>
            <StatCard label="Lô lệch (> ±1%)" icon={ClipboardList} tone="warning" value={number(stats.diffCount)} hint="cần giải trình" />
            <StatCard label="Tổng chênh (hàng cân)" icon={Scale} tone={stats.diffGrams < 0 ? 'danger' : 'neutral'} value={stats.diffGrams ? `${stats.diffGrams > 0 ? '+' : '−'}${weight(Math.abs(stats.diffGrams))}` : '0 g'} />
            <StatCard label="Giá trị chênh" icon={ClipboardCheck} tone={stats.value < 0 ? 'danger' : 'neutral'} value={<Can perm="cost.view" mode="mask">{money(stats.value)}</Can>} hint="theo giá vốn" />
          </div>

          {locked ? (
            <Alert tone="fresh" title={`Phiên ${session.id} đã được duyệt`} className="mb-5">
              Tồn các lô đã được điều chỉnh theo số thực đếm và ghi nhật ký. Bắt đầu phiên mới khi cần kiểm kê tiếp.
            </Alert>
          ) : (
            <Alert tone="info" className="mb-5" title={`Phạm vi: ${session.scope} · bắt đầu ${dateTime(session.startedAt)} bởi ${staffOf(session.staffId)?.name}`}>
              Cân/đếm từng lô và nhập số thực tế. Lệch trong ±{TOLERANCE_PCT}% xem như khớp (sai số cân). {!canAdjust && 'Bạn cần quyền “Điều chỉnh kho” để duyệt.'}
            </Alert>
          )}

          <Card padded={false}>
            <FilterBar search={search} onSearch={setSearch} placeholder="Tìm mã lô, sản phẩm…" actions={<Checkbox label="Chỉ dòng lệch" checked={onlyDiff} onChange={(e) => setOnlyDiff(e.target.checked)} />}>
              <Select size="sm" className="w-40" value={loc} onChange={(e) => setLoc(e.target.value)} placeholder="Mọi vị trí" options={[...new Set(lines.map((l) => l.lot.location))]} />
            </FilterBar>
            <Table
              columns={columns}
              rows={filtered}
              rowClassName={(l) => clsx(l.state === 'diff' && 'bg-warning-soft/40')}
              empty={<EmptyState icon={ClipboardCheck} title={onlyDiff ? 'Không có lô lệch' : 'Không có lô trong phạm vi'} description={onlyDiff ? 'Tất cả lô đã đếm đều khớp hệ thống.' : 'Thử bỏ bộ lọc.'} />}
            />
          </Card>
        </>
      ) : (
        <Card padded={false}>
          <Table columns={historyColumns} rows={history} empty={<EmptyState icon={ClipboardList} title="Chưa có phiên kiểm kê" />} />
        </Card>
      )}

      <ReasonModal
        open={approveOpen}
        onClose={() => setApproveOpen(false)}
        title={`Duyệt điều chỉnh ${session.id}`}
        description={`Điều chỉnh ${stats.diffCount} lô lệch, tổng giá trị ${can('cost.view') ? money(stats.value) : '••••'}. Tồn hệ thống sẽ được cập nhật theo số thực đếm.`}
        reasons={['Hao hụt tự nhiên / mất nước', 'Sai sót khi cân bán', 'Hàng hỏng chưa ghi nhận', 'Nhập kho sai số lượng']}
        confirmLabel="Duyệt & điều chỉnh"
        onConfirm={approve}
      />

      <NewSessionModal
        open={newOpen}
        onClose={() => setNewOpen(false)}
        onCreate={(locs) => {
          const id = 'KK-1203-02'
          setSession({
            id,
            storeId: store?.id,
            scope: locs.join(', '),
            startedAt: '2026-12-03T09:00:00',
            staffId: 'u2',
            status: 'counting',
            lines: allLots.filter((l) => l.qty > 0 && locs.includes(l.location)).map((l) => ({ lotId: l.id, system: l.qty, counted: '' })),
          })
          setNewOpen(false)
          setTab('session')
          toast(`Đã tạo phiên ${id}`)
        }}
      />
    </div>
  )
}

function NewSessionModal({ open, onClose, onCreate }) {
  const [locs, setLocs] = useState(['Kho đông C1', 'Tủ trưng bày 1', 'Tủ trưng bày 2'])
  const toggle = (l) => setLocs((s) => (s.includes(l) ? s.filter((x) => x !== l) : [...s, l]))
  const count = allLots.filter((l) => l.qty > 0 && locs.includes(l.location)).length
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Tạo phiên kiểm kê"
      subtitle="Chọn vị trí cần kiểm kê. Hệ thống chụp số tồn tại thời điểm bắt đầu."
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Hủy</Button>
          <Button disabled={!count} onClick={() => onCreate(locs)}>Bắt đầu ({count} lô)</Button>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-2">
        {LOCATIONS.map((l) => (
          <Checkbox key={l} label={l} checked={locs.includes(l)} onChange={() => toggle(l)} />
        ))}
      </div>
    </Modal>
  )
}
