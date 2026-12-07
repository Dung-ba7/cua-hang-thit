import clsx from 'clsx'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowDownLeft, ArrowUpRight, Ban, Banknote, BadgePercent, KeyRound, Paperclip, Plus, Receipt, RotateCcw, TrendingUp, UserCog, Vault } from 'lucide-react'
import { Alert, Badge, Button, Card, CardHeader, Checkbox, EmptyState, Field, Input, Modal, Money, Progress, Select, StatCard, Table, Tabs, Timeline, useToast } from '@/components/ui'
import { dateTime, money, number, time } from '@/lib/format'
import { usePos } from '@/lib/pos'
import { useSession } from '@/lib/session'
import { staff } from '@/mocks/data'
import NoShiftPanel from '@/modules/pos/components/NoShiftPanel'
import CashMoveModal from '../components/CashMoveModal'
import { CASH_TYPES } from '../mocks'
import { cashSummary } from '../utils'

const METHODS = [
  { id: 'cash', label: 'Tiền mặt', tone: 'fresh' },
  { id: 'transfer', label: 'Chuyển khoản / VietQR', tone: 'info' },
  { id: 'wallet', label: 'Ví / thẻ', tone: 'warning' },
]

function HandoverModal({ shift, expected, onClose, onConfirm }) {
  const { user } = useSession()
  const [kind, setKind] = useState('cash')
  const people = staff.filter((s) => s.status === 'active' && ['staff', 'owner'].includes(s.role) && s.name !== shift.cashHolder)
  const [to, setTo] = useState('')
  const [counted, setCounted] = useState(expected)
  const [ok, setOk] = useState(false)
  const diff = counted - expected
  return (
    <Modal
      open
      onClose={onClose}
      size="md"
      title="Bàn giao két / đổi người phụ trách"
      subtitle={`Người giữ két hiện tại: ${shift.cashHolder}`}
      footer={
        <>
          <Button variant="secondary" size="pos" onClick={onClose}>
            Hủy
          </Button>
          <Button size="pos" disabled={!to || !ok} onClick={() => onConfirm({ kind, to, counted, diff, by: user.name })}>
            Xác nhận bàn giao
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-2">
          {[
            ['cash', 'Đổi người giữ két'],
            ['shift', 'Đổi người phụ trách ca + két'],
          ].map(([id, label]) => (
            <button key={id} onClick={() => setKind(id)} className={clsx('h-14 rounded-lg border text-sm font-medium', kind === id ? 'border-primary bg-primary-soft text-primary' : 'border-line hover:bg-surface-muted')}>
              {label}
            </button>
          ))}
        </div>
        <Field label="Người nhận bàn giao" required>
          <Select className="!h-12" value={to} onChange={(e) => setTo(e.target.value)} placeholder="Chọn nhân viên" options={people.map((p) => p.name)} />
        </Field>
        <Field label="Tiền mặt kiểm đếm khi bàn giao" hint={`Dự kiến theo sổ: ${money(expected)}`}>
          <Input size="lg" inputMode="numeric" className="num" suffix="₫" value={counted ? number(counted) : ''} onChange={(e) => setCounted(Number(e.target.value.replace(/\D/g, '')) || 0)} />
        </Field>
        {diff !== 0 && (
          <Alert tone="warning" title={`Chênh lệch ${money(diff)}`}>
            Chênh lệch sẽ được ghi vào lịch sử bàn giao và hiển thị khi đóng ca.
          </Alert>
        )}
        <Checkbox checked={ok} onChange={(e) => setOk(e.target.checked)} label="Hai bên đã cùng kiểm đếm và xác nhận số tiền trên" />
      </div>
    </Modal>
  )
}

export default function ShiftCurrent() {
  const { shift, stats, cashMoves, addCashMove, updateShift, heldBills } = usePos()
  const { user } = useSession()
  const navigate = useNavigate()
  const toast = useToast()
  const [modal, setModal] = useState(null)
  const [filter, setFilter] = useState('all')

  if (!shift) return <NoShiftPanel />

  const sum = cashSummary(shift.openingCash, cashMoves)
  const moves = cashMoves.filter((m) => filter === 'all' || (filter === 'in' ? CASH_TYPES[m.type]?.dir > 0 : CASH_TYPES[m.type]?.dir < 0))
  const usedCod = cashMoves.flatMap((m) => [m.codId, ...(m.note?.match(/BG-\d+/g) ?? [])]).filter(Boolean)

  const handovers = [
    { title: `Mở ca — ${shift.staff} giữ két`, time: dateTime(shift.openedAt), description: `Tiền đầu ca ${money(shift.openingCash)}${shift.openingDiff ? ` · lệch ${money(shift.openingDiff)} (${shift.openingApproval === 'approved' ? 'đã duyệt' : 'chờ duyệt'})` : ''}`, tone: 'fresh' },
    ...(shift.handovers ?? []).map((h) => ({
      title: `${h.kind === 'shift' ? 'Đổi người phụ trách ca' : 'Bàn giao két'}: ${h.from} → ${h.to}`,
      time: dateTime(h.at),
      description: `Kiểm đếm ${money(h.counted)}${h.diff ? ` · chênh lệch ${money(h.diff)}` : ' · khớp sổ'} · xác nhận bởi ${h.by}`,
      tone: h.diff ? 'warning' : 'info',
    })),
  ]

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-7xl mx-auto p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold">Ca #{shift.number}</h1>
              <Badge tone="fresh">Đang mở</Badge>
            </div>
            <p className="text-sm text-ink-muted mt-1">
              {shift.counter} · Phụ trách {shift.staff} · Giữ két {shift.cashHolder} · Mở lúc {time(shift.openedAt)}
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="secondary" size="pos" icon={KeyRound} onClick={() => setModal('handover')}>
              Bàn giao két
            </Button>
            <Button variant="secondary" size="pos" icon={Plus} onClick={() => setModal('move')}>
              Phiếu thu / chi
            </Button>
            <Button size="pos" icon={Receipt} onClick={() => navigate('/pos/shift/close')}>
              Đóng ca
            </Button>
          </div>
        </div>

        {heldBills.length > 0 && (
          <Alert tone="warning" title={`${heldBills.length} hóa đơn treo chưa xử lý`} action={<Button variant="secondary" size="sm" onClick={() => navigate('/pos/held')}>Xem hóa đơn treo</Button>}>
            Cần thanh toán hoặc xóa trước khi đóng ca.
          </Alert>
        )}

        <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
          <StatCard label="Doanh thu" value={money(stats.revenue)} icon={TrendingUp} tone="primary" />
          <StatCard label="Số hóa đơn" value={number(stats.invoices)} icon={Receipt} hint={`TB ${money(stats.invoices ? stats.revenue / stats.invoices : 0)}`} />
          <StatCard label="Giảm giá" value={money(stats.discount)} icon={BadgePercent} tone="warning" />
          <StatCard label="Hủy hóa đơn" value={number(stats.cancelled)} icon={Ban} tone="danger" hint={money(stats.cancelledAmount)} />
          <StatCard label="Đổi trả / hoàn" value={number(stats.refunds)} icon={RotateCcw} tone="danger" hint={money(stats.refundAmount)} />
          <StatCard label="Tiền mặt dự kiến" value={money(sum.expected)} icon={Vault} tone="fresh" hint="trong két" />
        </div>

        <div className="grid lg:grid-cols-3 gap-5">
          <Card>
            <CardHeader title="Theo phương thức thanh toán" subtitle="Điện tử đối soát riêng, không cộng vào két" />
            <div className="space-y-4">
              {METHODS.map((m) => {
                const v = stats.byMethod[m.id] ?? 0
                return (
                  <div key={m.id}>
                    <div className="flex justify-between text-sm">
                      <span>
                        {m.label} <span className="text-xs text-ink-muted">· {stats.countByMethod[m.id] ?? 0} GD</span>
                      </span>
                      <Money value={v} strong />
                    </div>
                    <Progress value={v} max={stats.revenue || 1} tone={m.tone} className="mt-1.5" />
                  </div>
                )
              })}
            </div>
            <div className="mt-5 pt-4 border-t border-line space-y-1.5 text-sm">
              <div className="flex justify-between">
                <span className="text-ink-muted">Tiền đầu ca</span>
                <Money value={shift.openingCash} />
              </div>
              <div className="flex justify-between">
                <span className="text-ink-muted">Tiền mặt vào</span>
                <span className="num text-fresh">+{number(sum.totalIn)} ₫</span>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-muted">Tiền mặt ra</span>
                <span className="num text-danger">−{number(sum.totalOut)} ₫</span>
              </div>
              <div className="flex justify-between font-semibold pt-1.5 border-t border-line">
                <span>Dự kiến trong két</span>
                <Money value={sum.expected} />
              </div>
            </div>
          </Card>

          <Card padded={false} className="lg:col-span-2">
            <div className="flex items-center justify-between px-5 pt-4">
              <h3 className="font-semibold">Biến động tiền mặt trong ca</h3>
              <Tabs
                variant="pill"
                value={filter}
                onChange={setFilter}
                tabs={[
                  { id: 'all', label: 'Tất cả', count: cashMoves.length },
                  { id: 'in', label: 'Thu' },
                  { id: 'out', label: 'Chi' },
                ]}
              />
            </div>
            <Table
              className="mt-3"
              rows={moves}
              empty={<EmptyState icon={Banknote} title="Chưa có biến động" description="Bán tiền mặt, phiếu thu/chi, hoàn tiền sẽ hiện ở đây." />}
              columns={[
                { key: 'at', header: 'Giờ', render: (m) => <span className="num text-ink-muted">{time(m.at)}</span>, width: 70 },
                {
                  key: 'type',
                  header: 'Loại',
                  render: (m) => (
                    <Badge tone={CASH_TYPES[m.type]?.tone} icon={CASH_TYPES[m.type]?.dir > 0 ? ArrowDownLeft : ArrowUpRight}>
                      {CASH_TYPES[m.type]?.label}
                    </Badge>
                  ),
                },
                {
                  key: 'note',
                  header: 'Nội dung',
                  render: (m) => (
                    <div>
                      <p>{m.note}</p>
                      {m.type === 'cod_in' && <p className="text-xs text-ink-muted">Không ghi doanh thu</p>}
                      {m.attachment && (
                        <p className="text-xs text-info inline-flex items-center gap-1">
                          <Paperclip className="size-3" />
                          {m.attachment}
                        </p>
                      )}
                    </div>
                  ),
                },
                { key: 'by', header: 'Người thực hiện', render: (m) => <span className="text-ink-muted">{m.by}</span> },
                {
                  key: 'amount',
                  header: 'Số tiền',
                  align: 'right',
                  render: (m) => (
                    <span className={clsx('num font-semibold', CASH_TYPES[m.type]?.dir > 0 ? 'text-fresh' : 'text-danger')}>
                      {CASH_TYPES[m.type]?.dir > 0 ? '+' : '−'}
                      {number(m.amount)} ₫
                    </span>
                  ),
                },
              ]}
            />
          </Card>
        </div>

        <Card>
          <CardHeader
            title="Bàn giao & người phụ trách"
            subtitle={`Đang giữ két: ${shift.cashHolder}`}
            actions={
              <Button variant="secondary" icon={UserCog} onClick={() => setModal('handover')}>
                Bàn giao / đổi người
              </Button>
            }
          />
          <Timeline items={handovers} />
        </Card>
      </div>

      {modal === 'move' && (
        <CashMoveModal
          expectedCash={sum.expected}
          usedCod={usedCod}
          onClose={() => setModal(null)}
          onSave={(m) => {
            addCashMove({ ...m, by: user.name })
            setModal(null)
            toast(`Đã lưu phiếu ${CASH_TYPES[m.type].dir > 0 ? 'thu' : 'chi'} ${money(m.amount)}`)
          }}
        />
      )}
      {modal === 'handover' && (
        <HandoverModal
          shift={shift}
          expected={sum.expected}
          onClose={() => setModal(null)}
          onConfirm={(h) => {
            updateShift((s) => ({
              cashHolder: h.to,
              ...(h.kind === 'shift' ? { staff: h.to } : {}),
              handovers: [...(s.handovers ?? []), { ...h, from: s.cashHolder, at: new Date().toISOString() }],
            }))
            setModal(null)
            toast(`Đã bàn giao két cho ${h.to}`)
          }}
        />
      )}
    </div>
  )
}
