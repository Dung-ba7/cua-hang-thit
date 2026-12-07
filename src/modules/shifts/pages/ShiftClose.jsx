import clsx from 'clsx'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertCircle, CircleCheck, FileText, Lock, LockKeyhole, PlayCircle, Printer, Send } from 'lucide-react'
import { Alert, Badge, Button, Card, CardHeader, Checkbox, ConfirmDialog, Field, Input, KeyValue, Money, Select, Textarea, useToast } from '@/components/ui'
import { dateTime, money, number, time } from '@/lib/format'
import { usePos } from '@/lib/pos'
import { useSession } from '@/lib/session'
import { orders } from '@/mocks/data'
import NoShiftPanel from '@/modules/pos/components/NoShiftPanel'
import DenominationTable from '../components/DenominationTable'
import ShiftPrintModal from '../components/ShiftPrintModal'
import { CASH_TYPES, DIFF_REASONS, SHIFT_STATUS, pendingElectronic } from '../mocks'
import { cashSummary, denomTotal, diffLabel } from '../utils'

const parse = (v) => Number(String(v).replace(/\D/g, '')) || 0
const MoneyIn = ({ value, onChange, ...p }) => <Input inputMode="numeric" className="num" suffix="₫" value={value ? number(value) : ''} onChange={(e) => onChange(parse(e.target.value))} {...p} />

function LockedSummary({ r }) {
  const navigate = useNavigate()
  const [print, setPrint] = useState(false)
  const st = SHIFT_STATUS[r.status]
  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-3xl mx-auto p-6">
        <Card className="text-center">
          <div className="mx-auto size-16 rounded-full bg-canvas flex items-center justify-center mb-3">
            <LockKeyhole className="size-8 text-ink-muted" />
          </div>
          <h1 className="text-2xl font-bold">Ca #{r.number} đã đóng</h1>
          <div className="flex justify-center gap-2 mt-2">
            <Badge tone={st.tone}>{st.label}</Badge>
            <Badge icon={Lock}>Dữ liệu ca đã khóa — sửa bằng nghiệp vụ điều chỉnh</Badge>
          </div>
          <div className="text-left mt-6">
            <KeyValue
              cols={3}
              items={[
                ['Quầy', r.counter],
                ['Nhân viên', r.staff],
                ['Thời gian', `${time(r.openedAt)} – ${time(r.closedAt)}`],
                ['Doanh thu', <Money value={r.stats.revenue} strong />],
                ['Số hóa đơn', <span className="num">{r.stats.invoices}</span>],
                ['Tiền dự kiến', <Money value={r.expected} />],
                ['Tiền thực tế', <Money value={r.actual} strong />],
                ['Chênh lệch', <span className={clsx('num font-semibold', r.diff === 0 ? 'text-fresh' : 'text-danger')}>{money(r.diff)}</span>],
                ['Lý do', r.diffReason || '—'],
                ['Nộp quỹ', <Money value={r.deposit} />],
                ['Để lại ca sau', <Money value={r.leave} />],
                ['Người duyệt', r.approver ?? (r.status === 'pending' ? 'Chờ Chủ tiệm duyệt' : '—')],
              ]}
            />
          </div>
          <div className="flex justify-center gap-2 mt-6">
            <Button variant="secondary" size="pos" icon={Printer} onClick={() => setPrint(true)}>
              In biên bản
            </Button>
            <Button variant="secondary" size="pos" icon={FileText} onClick={() => navigate(`/app/shifts/${r.id}`)}>
              Xem báo cáo ca
            </Button>
            <Button size="pos" icon={PlayCircle} onClick={() => navigate('/pos/shift/open')}>
              Mở ca mới
            </Button>
          </div>
        </Card>
      </div>
      {print && <ShiftPrintModal r={{ ...r, byMethod: r.stats.byMethod, denoms: r.denoms }} onClose={() => setPrint(false)} />}
    </div>
  )
}

export default function ShiftClose() {
  const { shift, stats, cashMoves, heldBills, closeShift, lastClosed } = usePos()
  const { user, can } = useSession()
  const navigate = useNavigate()
  const toast = useToast()
  const [counts, setCounts] = useState({})
  const [reason, setReason] = useState('')
  const [note, setNote] = useState('')
  const [bank, setBank] = useState(() => ({ transfer: (stats.byMethod.transfer ?? 0) - pendingElectronic.transfer, wallet: (stats.byMethod.wallet ?? 0) - pendingElectronic.wallet }))
  const [leave, setLeave] = useState(2000000)
  const [deposit, setDeposit] = useState(null)
  const [ackHeld, setAckHeld] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [print, setPrint] = useState(false)
  const [confirm, setConfirm] = useState(false)

  if (!shift) return lastClosed ? <LockedSummary r={lastClosed} /> : <NoShiftPanel title="Không có ca đang mở" description="Không có ca nào để đóng trên quầy này." />

  const sum = cashSummary(shift.openingCash, cashMoves)
  const actual = denomTotal(counts)
  const counted = actual > 0
  const diff = actual - sum.expected
  const dep = deposit ?? Math.max(0, actual - leave)
  const splitOk = !counted || dep + leave === actual
  const unfinished = orders.filter((o) => ['ready', 'awaiting_customer'].includes(o.status))
  const elec = [
    { id: 'transfer', label: 'Chuyển khoản / VietQR', sys: stats.byMethod.transfer ?? 0, n: stats.countByMethod.transfer ?? 0 },
    { id: 'wallet', label: 'Ví / thẻ', sys: stats.byMethod.wallet ?? 0, n: stats.countByMethod.wallet ?? 0 },
  ].map((e) => ({ ...e, bank: bank[e.id], diff: bank[e.id] - e.sys }))
  const unreconciled = elec.filter((e) => e.diff !== 0)
  const needReason = counted && diff !== 0
  const reasonOk = !needReason || (reason && (reason !== 'Khác' || note.trim()))
  const heldOk = heldBills.length === 0 || ackHeld
  const canSubmit = counted && reasonOk && splitOk
  const canClose = canSubmit && heldOk && (diff === 0 || submitted || can('shift.approve'))
  const diffReason = needReason ? `${reason}${note ? ` — ${note}` : ''}` : null

  const report = {
    ...shift,
    cashIn: sum.cashIn,
    cashOut: sum.cashOut,
    totalIn: sum.totalIn,
    totalOut: sum.totalOut,
    expected: sum.expected,
    actual,
    diff,
    diffReason,
    byMethod: stats.byMethod,
    bank,
    deposit: dep,
    leave,
    denoms: counts,
    approver: diff !== 0 && can('shift.approve') ? user.name : null,
  }

  const doClose = () => {
    const status = diff === 0 ? 'closed' : can('shift.approve') ? 'closed' : 'pending'
    closeShift({ ...report, status, closedBy: user.name, unreconciled: unreconciled.map((e) => e.id), heldCarried: heldBills.length })
    setConfirm(false)
    toast(status === 'pending' ? 'Đã đóng ca — chờ Chủ tiệm duyệt chênh lệch' : 'Đã đóng ca và khóa dữ liệu')
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-7xl mx-auto p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold">Đóng ca #{shift.number}</h1>
              <Badge tone="warning">{submitted ? 'Đã gửi duyệt' : 'Đang đóng ca'}</Badge>
            </div>
            <p className="text-sm text-ink-muted mt-1">
              {shift.staff} · {shift.counter} · Mở {time(shift.openedAt)} – {time(new Date().toISOString())} · Giữ két {shift.cashHolder}
            </p>
          </div>
        </div>

        {heldBills.length > 0 && (
          <Alert tone="warning" title={`Còn ${heldBills.length} hóa đơn treo chưa xử lý (${heldBills.map((h) => h.id).join(', ')})`} action={<Button variant="secondary" size="sm" onClick={() => navigate('/pos/held')}>Xem bill</Button>}>
            <Checkbox className="mt-1" checked={ackHeld} onChange={(e) => setAckHeld(e.target.checked)} label="Bàn giao các hóa đơn treo cho ca sau (không tính vào ca này)" />
          </Alert>
        )}
        {unfinished.length > 0 && (
          <Alert tone="info" title={`${unfinished.length} đơn chưa hoàn tất tại cửa hàng`}>
            {unfinished.map((o) => o.id).join(', ')} — chưa thu tiền tại quầy nên không ảnh hưởng két. Bàn giao cho ca sau theo dõi.
          </Alert>
        )}
        {unreconciled.length > 0 && (
          <Alert tone="warning" title="Có khoản thanh toán điện tử chưa đối soát">
            {unreconciled.map((e) => `${e.label}: lệch ${money(e.diff)}`).join(' · ')}. Kiểm tra sao kê trước khi gửi duyệt.
          </Alert>
        )}

        <div className="grid lg:grid-cols-5 gap-5">
          <div className="lg:col-span-3 space-y-5">
            <Card>
              <CardHeader title="Tiền mặt dự kiến" actions={<span className="text-xs text-ink-muted uppercase tracking-wide">Sổ quỹ ca #{shift.number}</span>} />
              <div className="flex justify-between rounded-lg bg-surface-muted px-4 py-3 text-sm">
                <span className="font-medium">Tiền đầu ca</span>
                <Money value={shift.openingCash} strong />
              </div>
              <div className="mt-4">
                <div className="flex justify-between text-xs font-semibold uppercase tracking-wide text-[#067647]">
                  <span>Tiền mặt vào</span>
                  <span className="num">+ {money(sum.totalIn)}</span>
                </div>
                {Object.entries(sum.cashIn).map(([k, v]) => (
                  <div key={k} className="flex justify-between text-sm px-4 py-1">
                    <span className="text-ink-muted">{k === 'cod_in' ? 'COD shipper đã nộp tại quầy' : CASH_TYPES[k].label}</span>
                    <span className="num text-fresh">+ {number(v)} ₫</span>
                  </div>
                ))}
              </div>
              <div className="mt-3">
                <div className="flex justify-between text-xs font-semibold uppercase tracking-wide text-danger">
                  <span>Tiền mặt ra</span>
                  <span className="num">− {money(sum.totalOut)}</span>
                </div>
                {Object.entries(sum.cashOut).map(([k, v]) => (
                  <div key={k} className="flex justify-between text-sm px-4 py-1">
                    <span className="text-ink-muted">{CASH_TYPES[k].label}</span>
                    <span className="num text-danger">− {number(v)} ₫</span>
                  </div>
                ))}
              </div>
              <div className="mt-4 rounded-lg bg-surface-muted border border-line px-4 py-3">
                <p className="num text-xs text-ink-muted">
                  Tiền dự kiến = đầu ca + vào − ra = {number(shift.openingCash)} + {number(sum.totalIn)} − {number(sum.totalOut)}
                </p>
                <p className="num text-3xl font-bold mt-1">{money(sum.expected)}</p>
              </div>
              <p className="text-xs text-ink-subtle mt-2">COD shipper đang giữ không tính vào két; nộp COD không ghi doanh thu lần hai.</p>
            </Card>

            <Card padded={false}>
              <div className="flex items-center justify-between px-5 pt-5 pb-3">
                <h3 className="font-semibold">Thanh toán điện tử (đối soát riêng)</h3>
                <span className="text-xs text-ink-muted">{elec.reduce((a, e) => a + e.n, 0)} giao dịch</span>
              </div>
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-surface-muted text-xs text-ink-muted">
                    <th className="text-left px-5 py-2.5 font-medium">Phương thức</th>
                    <th className="text-right px-3 py-2.5 font-medium">Số GD</th>
                    <th className="text-right px-3 py-2.5 font-medium">Hệ thống</th>
                    <th className="text-right px-3 py-2.5 font-medium w-48">Ngân hàng / đối tác xác nhận</th>
                    <th className="text-right px-5 py-2.5 font-medium">Trạng thái</th>
                  </tr>
                </thead>
                <tbody>
                  {elec.map((e) => (
                    <tr key={e.id} className="border-t border-line">
                      <td className="px-5 py-3">{e.label}</td>
                      <td className="px-3 py-3 text-right num">{e.n}</td>
                      <td className="px-3 py-3 text-right">
                        <Money value={e.sys} />
                      </td>
                      <td className="px-3 py-2">
                        <MoneyIn value={e.bank} onChange={(v) => setBank((b) => ({ ...b, [e.id]: v }))} />
                      </td>
                      <td className="px-5 py-3 text-right">
                        {e.diff === 0 ? <Badge tone="fresh">Khớp</Badge> : <Badge tone="warning">Chờ đối soát {money(e.diff)}</Badge>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          </div>

          <div className="lg:col-span-2 space-y-5">
            <Card>
              <CardHeader title="Kiểm đếm tiền mặt" subtitle="Nhập số tờ thực tế trong két" />
              <DenominationTable counts={counts} onChange={setCounts} totalLabel="Tiền đếm thực tế" />
            </Card>

            <div className={clsx('rounded-lg border px-5 py-4 flex items-center justify-between', !counted ? 'bg-surface border-line' : diff === 0 ? 'bg-fresh-soft border-fresh/30' : 'bg-danger-soft border-danger/30')}>
              <span className={clsx('inline-flex items-center gap-2 font-semibold', !counted ? 'text-ink-muted' : diff === 0 ? 'text-[#067647]' : 'text-[#B42318]')}>
                {diff === 0 && counted ? <CircleCheck className="size-5" /> : <AlertCircle className="size-5" />}
                {counted ? diffLabel(diff) : 'Chưa kiểm đếm'}
              </span>
              <div className="text-right">
                <p className="text-xs text-ink-muted">Chênh lệch = thực tế − dự kiến</p>
                <p className={clsx('num text-3xl font-bold', !counted ? 'text-ink-subtle' : diff === 0 ? 'text-[#067647]' : 'text-[#B42318]')}>{counted ? `${diff > 0 ? '+' : ''}${money(diff)}` : '—'}</p>
              </div>
            </div>

            {needReason && (
              <Card>
                <Field label="Lý do chênh lệch" required error={!reason ? 'Bắt buộc nhập lý do' : undefined}>
                  <Select className="!h-12" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Chọn lý do" options={[...DIFF_REASONS, 'Khác']} />
                </Field>
                <Field label="Diễn giải" className="mt-3" error={reason === 'Khác' && !note.trim() ? 'Bắt buộc khi chọn “Khác”' : undefined}>
                  <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Mô tả chi tiết…" />
                </Field>
              </Card>
            )}

            <Card>
              <CardHeader title="Xử lý tiền cuối ca" />
              <div className="grid grid-cols-2 gap-3">
                <Field label="Để lại cho ca sau">
                  <MoneyIn
                    size="lg"
                    value={leave}
                    onChange={(v) => {
                      setLeave(v)
                      setDeposit(null)
                    }}
                  />
                </Field>
                <Field label="Số tiền nộp quỹ">
                  <MoneyIn size="lg" value={dep} onChange={setDeposit} />
                </Field>
              </div>
              {!splitOk && <p className="text-xs text-danger mt-2">Nộp quỹ + để lại ({money(dep + leave)}) phải bằng tiền thực tế ({money(actual)}).</p>}
            </Card>

            <Card>
              <p className="text-xs text-ink-muted mb-3">{diff !== 0 && counted ? (can('shift.approve') ? 'Bạn có quyền duyệt chênh lệch — có thể đóng ca trực tiếp.' : 'Có chênh lệch: gửi Chủ tiệm duyệt trước khi đóng ca.') : 'Chủ tiệm sẽ duyệt và khóa ca sau khi đóng.'}</p>
              <div className="grid grid-cols-3 gap-2">
                <Button variant="secondary" size="pos" icon={Printer} onClick={() => setPrint(true)} disabled={!counted}>
                  In biên bản
                </Button>
                <Button
                  variant="secondary"
                  size="pos"
                  icon={Send}
                  disabled={!canSubmit || submitted}
                  onClick={() => {
                    setSubmitted(true)
                    toast('Đã gửi biên bản cho Chủ tiệm Trần Văn Phúc duyệt')
                  }}
                >
                  {submitted ? 'Đã gửi' : 'Gửi duyệt'}
                </Button>
                <Button size="pos" icon={Lock} disabled={!canClose} onClick={() => setConfirm(true)} title={!counted ? 'Nhập kiểm đếm tiền' : !reasonOk ? 'Nhập lý do chênh lệch' : !heldOk ? 'Xử lý hóa đơn treo' : !splitOk ? 'Nộp quỹ + để lại chưa khớp' : !canClose ? 'Gửi duyệt chênh lệch trước' : undefined}>
                  Đóng ca
                </Button>
              </div>
            </Card>
          </div>
        </div>
      </div>

      {print && <ShiftPrintModal r={{ ...report, closedAt: null }} onClose={() => setPrint(false)} />}
      <ConfirmDialog
        open={confirm}
        onClose={() => setConfirm(false)}
        title={`Đóng ca #${shift.number}?`}
        description={`Tiền thực tế ${money(actual)} (chênh lệch ${money(diff)}). Nộp quỹ ${money(dep)}, để lại ${money(leave)}. Sau khi đóng, dữ liệu ca bị khóa — chỉ sửa bằng nghiệp vụ điều chỉnh có quyền. Thời điểm: ${dateTime(new Date().toISOString())}.`}
        confirmLabel="Đóng ca & khóa dữ liệu"
        onConfirm={doClose}
      />
    </div>
  )
}
