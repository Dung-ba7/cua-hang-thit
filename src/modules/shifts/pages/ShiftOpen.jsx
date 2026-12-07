import clsx from 'clsx'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRightLeft, History, PlayCircle, ShieldAlert, Wand2 } from 'lucide-react'
import { Alert, Badge, Button, Card, CardHeader, Field, Input, KeyValue, Select, Textarea, useToast } from '@/components/ui'
import { dateTime, money } from '@/lib/format'
import { usePos } from '@/lib/pos'
import { useSession } from '@/lib/session'
import { staff, store } from '@/mocks/data'
import DenominationTable from '../components/DenominationTable'
import { COUNTERS, otherOpenShifts, previousHandover } from '../mocks'
import { denomTotal } from '../utils'

const OPEN_DIFF_REASONS = ['Ca trước bàn giao thiếu', 'Đếm nhầm khi bàn giao', 'Chủ tiệm rút bớt / bổ sung tiền ngoài phiếu', 'Có tiền rách, không nhận']

export default function ShiftOpen() {
  const { shift, openShift, lastClosed } = usePos()
  const { user, can } = useSession()
  const navigate = useNavigate()
  const toast = useToast()
  const [counter, setCounter] = useState(shift?.counter ?? 'Quầy 1')
  const people = staff.filter((s) => s.status === 'active' && ['staff', 'owner'].includes(s.role))
  const [holder, setHolder] = useState(user.name)
  const [counts, setCounts] = useState({})
  const [reason, setReason] = useState('')
  const [note, setNote] = useState('')

  // Bàn giao ca trước: nếu vừa đóng ca trên máy này thì lấy số để lại ca sau
  const handover = lastClosed && lastClosed.counter === counter ? { shiftId: lastClosed.id, staff: lastClosed.staff, at: lastClosed.closedAt, amount: lastClosed.leave ?? previousHandover.amount, denominations: null } : previousHandover

  const total = denomTotal(counts)
  const diff = total - handover.amount
  const thisDevice = shift && shift.counter === counter
  const otherDup = otherOpenShifts.find((s) => s.counter === counter)
  const dup = thisDevice ? { id: shift.id, staff: shift.staff, openedAt: shift.openedAt } : otherDup
  const deviceBusy = shift && !thisDevice
  const needReason = diff !== 0 && total > 0
  const valid = !dup && !deviceBusy && total > 0 && (!needReason || (reason && (reason !== 'Khác' || note.trim())))

  const submit = () => {
    openShift({
      counter,
      staff: user.name,
      cashHolder: holder,
      openingCash: total,
      openingDenoms: counts,
      openingDiff: diff,
      openingReason: needReason ? `${reason}${note ? ` — ${note}` : ''}` : null,
      openingApproval: diff === 0 ? null : can('shift.approve') ? 'approved' : 'pending',
      handoverFrom: handover.shiftId,
    })
    toast(diff === 0 ? `Đã mở ca tại ${counter} với ${money(total)}` : `Đã mở ca — chênh lệch ${money(diff)} ${can('shift.approve') ? 'đã ghi nhận' : 'chờ Chủ tiệm duyệt'}`)
    navigate('/pos')
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-6xl mx-auto p-6 pb-28">
        <div className="mb-5">
          <h1 className="text-2xl font-bold">Mở ca bán hàng</h1>
          <p className="text-sm text-ink-muted mt-1">Khai báo quầy, người giữ két và tiền đầu ca theo mệnh giá. Mọi giao dịch tại quầy sẽ gắn với ca này.</p>
        </div>

        {dup && (
          <Alert
            tone="danger"
            title={`${counter} đang có ca mở — không thể mở trùng`}
            className="mb-4"
            action={
              thisDevice && (
                <div className="flex gap-2">
                  <Button variant="secondary" onClick={() => navigate('/pos')}>
                    Về bán hàng
                  </Button>
                  <Button variant="danger" onClick={() => navigate('/pos/shift/close')}>
                    Đóng ca hiện tại
                  </Button>
                </div>
              )
            }
          >
            Ca {dup.id} do {dup.staff} mở lúc {dateTime(dup.openedAt)}. Đóng ca đó trước hoặc chọn quầy khác.
          </Alert>
        )}
        {deviceBusy && (
          <Alert tone="warning" title="Máy POS này đang có ca khác mở" className="mb-4">
            Ca {shift.id} ({shift.counter}) vẫn đang mở trên thiết bị. Đóng ca đó trước khi mở ca mới.
          </Alert>
        )}

        <div className="grid lg:grid-cols-5 gap-5">
          <div className="lg:col-span-2 space-y-5">
            <Card>
              <CardHeader title="Thông tin ca" />
              <div className="space-y-3">
                <div>
                  <p className="text-xs font-medium text-ink-muted mb-1.5">
                    Quầy POS <span className="text-danger">*</span>
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {COUNTERS.map((c) => {
                      const busy = otherOpenShifts.some((s) => s.counter === c) || (shift && shift.counter === c)
                      return (
                        <button key={c} onClick={() => setCounter(c)} className={clsx('h-14 rounded-lg border text-sm font-medium', counter === c ? 'border-primary bg-primary-soft text-primary' : 'border-line hover:bg-surface-muted')}>
                          {c}
                          {busy && <span className="block text-[11px] font-normal text-danger">Đang có ca mở</span>}
                        </button>
                      )
                    })}
                  </div>
                </div>
                <Field label="Người mở ca">
                  <Input value={user.name} disabled />
                </Field>
                <Field label="Người giữ két" required hint="Chịu trách nhiệm tiền trong két đến khi bàn giao.">
                  <Select className="!h-12" value={holder} onChange={(e) => setHolder(e.target.value)} options={[...new Set([user.name, ...people.map((p) => p.name)])]} />
                </Field>
              </div>
            </Card>

            <Card>
              <CardHeader title="Bàn giao từ ca trước" actions={<History className="size-4 text-ink-subtle" />} />
              <KeyValue
                cols={2}
                items={[
                  ['Ca trước', handover.shiftId],
                  ['Người bàn giao', handover.staff],
                  ['Thời điểm', dateTime(handover.at)],
                  ['Số tiền bàn giao', <span className="num font-semibold">{money(handover.amount)}</span>],
                ]}
              />
              {handover.denominations && (
                <Button variant="secondary" icon={Wand2} className="mt-4" block onClick={() => setCounts(handover.denominations)}>
                  Điền theo bảng mệnh giá bàn giao
                </Button>
              )}
            </Card>
          </div>

          <div className="lg:col-span-3 space-y-5">
            <Card>
              <CardHeader title="Tiền đầu ca theo mệnh giá" subtitle="Đếm từng loại tờ trong két" actions={<Button variant="ghost" size="sm" onClick={() => setCounts({})}>Đặt lại</Button>} />
              <DenominationTable counts={counts} onChange={setCounts} totalLabel="Tiền đầu ca" />
            </Card>

            <Card className={clsx(total > 0 && diff !== 0 && 'border-warning/50')}>
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm text-ink-muted inline-flex items-center gap-1.5">
                    <ArrowRightLeft className="size-4" /> Chênh lệch so với bàn giao
                  </p>
                  <p className="text-xs text-ink-subtle mt-0.5 num">
                    {money(total)} − {money(handover.amount)}
                  </p>
                </div>
                <div className="text-right">
                  <p className={clsx('num text-3xl font-bold', total === 0 ? 'text-ink-subtle' : diff === 0 ? 'text-fresh' : 'text-warning')}>{total === 0 ? '—' : `${diff > 0 ? '+' : ''}${money(diff)}`}</p>
                  {total > 0 && <Badge tone={diff === 0 ? 'fresh' : 'warning'}>{diff === 0 ? 'Khớp bàn giao' : diff < 0 ? 'Thiếu so với bàn giao' : 'Thừa so với bàn giao'}</Badge>}
                </div>
              </div>
              {needReason && (
                <div className="mt-4 pt-4 border-t border-line space-y-3">
                  <div className="flex items-center gap-2">
                    <Badge tone="warning" icon={ShieldAlert}>
                      Cần Chủ tiệm duyệt
                    </Badge>
                    <span className="text-xs text-ink-muted">{can('shift.approve') ? 'Bạn có quyền duyệt — chênh lệch được ghi nhận khi mở ca.' : 'Ca vẫn được mở; chênh lệch chờ Chủ tiệm duyệt.'}</span>
                  </div>
                  <Field label="Lý do chênh lệch" required>
                    <Select className="!h-12" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Chọn lý do" options={[...OPEN_DIFF_REASONS, 'Khác']} />
                  </Field>
                  <Field label="Ghi chú">
                    <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Mô tả chi tiết…" />
                  </Field>
                </div>
              )}
            </Card>
          </div>
        </div>
      </div>

      <div className="fixed bottom-0 left-0 right-0 bg-surface border-t border-line">
        <div className="max-w-6xl mx-auto px-6 py-3 flex items-center gap-4">
          <div className="flex-1">
            <p className="text-xs text-ink-muted">
              {counter} · {store.name} · Giữ két: {holder}
            </p>
            <p className="num text-2xl font-bold">{money(total)}</p>
          </div>
          <Button variant="secondary" size="pos" onClick={() => navigate(-1)}>
            Quay lại
          </Button>
          <Button size="pos" icon={PlayCircle} disabled={!valid} onClick={submit} title={dup ? 'Quầy đang có ca mở' : total === 0 ? 'Nhập tiền đầu ca' : needReason && !reason ? 'Nhập lý do chênh lệch' : undefined}>
            Mở ca
          </Button>
        </div>
      </div>
    </div>
  )
}
