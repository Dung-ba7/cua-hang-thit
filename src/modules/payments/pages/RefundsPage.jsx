import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Check, Clock, Lock, Plus, Undo2, X } from 'lucide-react'
import { Alert, Badge, Button, Card, EmptyState, Field, FilterBar, Input, Modal, Money, PageHeader, ReasonModal, Select, StatCard, StatusBadge, Table, useToast } from '@/components/ui'
import { dateTime } from '@/lib/format'
import { useSession } from '@/lib/session'
import { nowIso, useOrders } from '@/modules/orders/store'
import { APPROVERS, PAY_METHODS, REFUND_STATUS } from '../mocks'
import { addRefund, nextRefundId, refundedOf, updateRefund, useRefunds, useTransactions } from '../store'
import { MethodTag } from './PaymentsPage'

const REASONS = ['Hủy đơn đã thanh toán', 'Hoàn chênh lệch cân sau chốt', 'Thiếu hàng / bỏ dòng', 'Khách trả hàng (đã kiểm tra)', 'Sản phẩm lỗi / phản ánh chất lượng', 'Thu trùng']

export default function RefundsPage() {
  const refunds = useRefunds()
  const txns = useTransactions()
  const orders = useOrders()
  const toast = useToast()
  const { can, user } = useSession()
  const [params, setParams] = useSearchParams()
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [createOpen, setCreateOpen] = useState(!!params.get('txn'))
  const [reject, setReject] = useState(null)
  const allowed = can('refund.create')

  const rows = useMemo(() => {
    const kw = q.trim().toLowerCase()
    return refunds.filter((r) => (!status || r.status === status) && (!kw || `${r.id} ${r.orderId} ${r.txnId} ${r.reason}`.toLowerCase().includes(kw)))
  }, [refunds, q, status])

  const today = refunds.filter((r) => r.at.startsWith('2026-12-03'))
  const doneToday = today.filter((r) => r.status === 'done').reduce((s, r) => s + r.amount, 0)
  const pend = refunds.filter((r) => r.status === 'pending')

  const approve = (r) => {
    updateRefund(r.id, { status: 'done', approver: user.name, doneAt: nowIso(), gatewayRef: r.method === 'cash' ? undefined : `RF-${r.method.toUpperCase()}-${Date.now().toString().slice(-8)}` })
    toast(`Đã duyệt & hoàn ${r.amount.toLocaleString('vi-VN')} ₫ — ${r.id}`)
  }
  const doReject = ({ reason, note }) => {
    updateRefund(reject.id, { status: 'rejected', approver: user.name, note: `${reason}${note ? ` — ${note}` : ''}` })
    toast(`Đã từ chối ${reject.id}`, 'danger')
    setReject(null)
  }

  const orderLink = (id) =>
    orders.some((o) => o.id === id) ? (
      <Link to={`/app/orders/${id}`} className="num text-primary hover:underline">
        {id}
      </Link>
    ) : (
      <span className="num text-ink-muted">{id}</span>
    )

  const columns = [
    {
      key: 'id',
      header: 'Mã hoàn',
      render: (r) => (
        <div>
          <p className="num font-semibold">{r.id}</p>
          <p className="num text-[11px] text-ink-subtle">{dateTime(r.at)}</p>
        </div>
      ),
    },
    { key: 'order', header: 'Đơn', render: (r) => orderLink(r.orderId) },
    { key: 'txn', header: 'Giao dịch gốc', render: (r) => <span className="num text-xs">{r.txnId}</span> },
    { key: 'type', header: 'Loại', render: (r) => <Badge tone={r.type === 'full' ? 'neutral' : 'warning'} dot={false}>{r.type === 'full' ? 'Toàn bộ' : 'Một phần'}</Badge> },
    { key: 'amount', header: 'Số tiền', align: 'right', render: (r) => <Money value={r.amount} strong /> },
    { key: 'method', header: 'Hoàn qua', render: (r) => <MethodTag method={r.method} /> },
    { key: 'reason', header: 'Lý do', render: (r) => <p className="text-xs max-w-60">{r.reason}{r.note && <span className="block text-ink-subtle mt-0.5">{r.note}</span>}</p> },
    {
      key: 'people',
      header: 'Yêu cầu / duyệt',
      render: (r) => (
        <div className="text-xs">
          <p>{r.requestedBy}</p>
          <p className="text-ink-muted">{r.approver ? `Duyệt: ${r.approver}` : 'Chưa duyệt'}</p>
        </div>
      ),
    },
    { key: 'status', header: 'Trạng thái', render: (r) => <StatusBadge map={REFUND_STATUS} value={r.status} /> },
    {
      key: 'act',
      header: '',
      align: 'right',
      render: (r) =>
        r.status === 'pending' ? (
          <div className="flex justify-end gap-1.5">
            <Button size="xs" variant="fresh" icon={Check} disabled={!allowed} title={!allowed ? 'Cần quyền Hoàn tiền' : undefined} onClick={() => approve(r)}>
              Duyệt
            </Button>
            <Button size="xs" variant="danger" icon={X} disabled={!allowed} title={!allowed ? 'Cần quyền Hoàn tiền' : undefined} onClick={() => setReject(r)}>
              Từ chối
            </Button>
          </div>
        ) : null,
    },
  ]

  return (
    <>
      <PageHeader
        title="Hoàn tiền"
        subtitle="Hoàn toàn bộ hoặc một phần, luôn liên kết giao dịch gốc và người duyệt"
        breadcrumbs={[{ label: 'Tài chính' }, { label: 'Hoàn tiền' }]}
        actions={
          <Button icon={allowed ? Plus : Lock} disabled={!allowed} title={!allowed ? 'Cần quyền “Hoàn tiền” (chỉ Chủ tiệm)' : undefined} onClick={() => setCreateOpen(true)}>
            Tạo hoàn tiền
          </Button>
        }
      />
      {!allowed && (
        <Alert tone="warning" title="Bạn chỉ có quyền xem" className="mb-4">
          Tạo / duyệt hoàn tiền cần quyền “Hoàn tiền” (chỉ Chủ tiệm).
        </Alert>
      )}
      <div className="grid sm:grid-cols-3 gap-4 mb-5">
        <StatCard label="Đã hoàn hôm nay" value={<Money value={doneToday} />} icon={Undo2} tone="fresh" hint={`${today.filter((r) => r.status === 'done').length} khoản`} />
        <StatCard label="Chờ duyệt" value={pend.length} icon={Clock} tone="warning" hint={<Money value={pend.reduce((s, r) => s + r.amount, 0)} />} />
        <StatCard label="Tổng khoản hoàn" value={refunds.length} icon={Undo2} hint="Gồm cả đã từ chối" />
      </div>
      <Card padded={false}>
        <FilterBar search={q} onSearch={setQ} placeholder="Mã hoàn, mã đơn, mã GD, lý do…">
          <Select size="sm" className="w-40" value={status} onChange={(e) => setStatus(e.target.value)} placeholder="Mọi trạng thái" options={Object.entries(REFUND_STATUS).map(([value, s]) => ({ value, label: s.label }))} />
        </FilterBar>
        <Table columns={columns} rows={rows} empty={<EmptyState icon={Undo2} title="Chưa có khoản hoàn tiền" description="Tạo hoàn tiền từ giao dịch gốc khi hủy đơn, trả hàng hoặc chênh lệch cân." />} />
      </Card>

      {createOpen && (
        <CreateRefundModal
          txns={txns}
          refunds={refunds}
          initialTxn={params.get('txn')}
          onClose={() => {
            setCreateOpen(false)
            if (params.get('txn')) setParams({})
          }}
        />
      )}
      <ReasonModal open={!!reject} onClose={() => setReject(null)} onConfirm={doReject} danger title={`Từ chối ${reject?.id ?? ''}`} reasons={['Chưa đủ bằng chứng', 'Vượt chính sách đổi trả', 'Sai số tiền / giao dịch gốc', 'Khách đã nhận bù hàng']} confirmLabel="Từ chối hoàn tiền" />
    </>
  )
}

function CreateRefundModal({ txns, refunds, initialTxn, onClose }) {
  const toast = useToast()
  const { user } = useSession()
  const eligible = txns.filter((t) => t.status === 'success' && t.kind !== 'Nộp COD')
  const [txnId, setTxnId] = useState(eligible.some((t) => t.id === initialTxn) ? initialTxn : '')
  const txn = eligible.find((t) => t.id === txnId)
  const remain = txn ? txn.amount - refundedOf(txn.id, refunds) : 0
  const [type, setType] = useState('partial')
  const [amount, setAmount] = useState('')
  const [method, setMethod] = useState('')
  const [approver, setApprover] = useState(APPROVERS[0])
  const [reasonOpen, setReasonOpen] = useState(false)
  const value = type === 'full' ? remain : Number(amount || 0)
  const err = !txn ? null : remain <= 0 ? 'Giao dịch đã hoàn hết' : value <= 0 ? 'Nhập số tiền hoàn' : value > remain ? `Tối đa ${remain.toLocaleString('vi-VN')} ₫` : null
  const valid = txn && !err

  const create = ({ reason, note }) => {
    const id = nextRefundId()
    addRefund({ id, at: nowIso(), orderId: txn.orderId ?? txn.ref, txnId: txn.id, type, amount: value, method: method || txn.method, reason: `${reason}${note ? ` — ${note}` : ''}`, requestedBy: user.name, approver: null, approverAssigned: approver, status: 'pending' })
    toast(`Đã tạo ${id} — chờ ${approver.split(' (')[0]} duyệt`)
    setReasonOpen(false)
    onClose()
  }

  return (
    <>
      <Modal
        open={!reasonOpen}
        onClose={onClose}
        title="Tạo hoàn tiền"
        subtitle="Bước 1/2 — chọn giao dịch gốc và số tiền"
        size="md"
        footer={
          <>
            <Button variant="secondary" onClick={onClose}>
              Hủy
            </Button>
            <Button disabled={!valid} onClick={() => setReasonOpen(true)}>
              Tiếp tục — nhập lý do
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Giao dịch gốc" required>
            <Select
              value={txnId}
              onChange={(e) => {
                setTxnId(e.target.value)
                setAmount('')
              }}
              placeholder="Chọn giao dịch thành công"
              options={eligible.map((t) => ({ value: t.id, label: `${t.id} · ${t.orderId ?? t.ref} · ${PAY_METHODS[t.method]} · ${t.amount.toLocaleString('vi-VN')} ₫` }))}
            />
          </Field>
          {txn && (
            <div className="rounded-md bg-surface-muted border border-line p-3 grid grid-cols-3 gap-2 text-sm">
              <div>
                <p className="text-xs text-ink-muted">Đã thu</p>
                <Money value={txn.amount} />
              </div>
              <div>
                <p className="text-xs text-ink-muted">Đã/đang hoàn</p>
                <Money value={txn.amount - remain} />
              </div>
              <div>
                <p className="text-xs text-ink-muted">Còn hoàn được</p>
                <Money value={remain} strong />
              </div>
            </div>
          )}
          <div className="grid grid-cols-2 gap-2">
            {[
              ['full', 'Hoàn toàn bộ'],
              ['partial', 'Hoàn một phần'],
            ].map(([v, label]) => (
              <button key={v} onClick={() => setType(v)} className={`h-10 rounded-md border text-sm font-medium ${type === v ? 'border-primary bg-primary-soft text-primary' : 'border-line'}`}>
                {label}
              </button>
            ))}
          </div>
          {type === 'partial' ? (
            <Field label="Số tiền hoàn" required error={txn && err}>
              <Input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} suffix="₫" placeholder="0" />
            </Field>
          ) : (
            <div className="flex justify-between items-center text-sm">
              <span className="text-ink-muted">Số tiền hoàn</span>
              <Money value={remain} strong className="text-xl" />
            </div>
          )}
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Hoàn qua" hint="Mặc định về phương thức gốc">
              <Select value={method} onChange={(e) => setMethod(e.target.value)} placeholder={txn ? `Như gốc (${PAY_METHODS[txn.method]})` : 'Như giao dịch gốc'} options={['cash', 'vietqr', 'bank'].map((m) => ({ value: m, label: PAY_METHODS[m] }))} />
            </Field>
            <Field label="Người duyệt" required>
              <Select value={approver} onChange={(e) => setApprover(e.target.value)} options={APPROVERS} />
            </Field>
          </div>
        </div>
      </Modal>
      <ReasonModal
        open={reasonOpen}
        onClose={() => setReasonOpen(false)}
        onConfirm={create}
        title={`Lý do hoàn ${value.toLocaleString('vi-VN')} ₫`}
        description={`Bước 2/2 — hoàn ${type === 'full' ? 'toàn bộ' : 'một phần'} giao dịch ${txnId}. Người duyệt: ${approver}.`}
        reasons={REASONS}
        confirmLabel="Tạo yêu cầu hoàn"
      />
    </>
  )
}
