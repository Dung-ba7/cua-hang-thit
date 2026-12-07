import clsx from 'clsx'
import { useMemo, useState } from 'react'
import { PackageX, Printer, ReceiptText, RotateCcw, Search, ShieldCheck } from 'lucide-react'
import { Alert, Badge, Button, Checkbox, ConfirmDialog, EmptyState, Field, Input, LotChip, Modal, Money, ProductThumb, Select, Textarea, useToast } from '@/components/ui'
import { dateTime, money, number, weight } from '@/lib/format'
import { usePos } from '@/lib/pos'
import { useSession } from '@/lib/session'
import { customerOf, productOf } from '@/mocks/data'
import NoShiftPanel from '../components/NoShiftPanel'
import { PAY_METHODS, RETURN_REASONS, posLotOf, recentInvoices } from '../mocks'
import { isWeighed, round100 } from '../utils'

const REFUND_METHODS = [
  { value: 'cash', label: 'Tiền mặt tại quầy (trừ két)' },
  { value: 'transfer', label: 'Chuyển khoản lại cho khách' },
  { value: 'wallet', label: 'Hoàn về ví / thẻ đã thanh toán' },
]

export default function Returns() {
  const { shift, sales, logEvent, addCashMove } = usePos()
  const { can, user, store } = useSession()
  const toast = useToast()
  const [code, setCode] = useState('')
  const [invoiceId, setInvoiceId] = useState(null)
  const [sel, setSel] = useState({}) // key -> { on, amount (g | qty) }
  const [reason, setReason] = useState('')
  const [note, setNote] = useState('')
  const [method, setMethod] = useState('cash')
  const [returned, setReturned] = useState(() => Object.fromEntries(recentInvoices.map((i) => [i.id, i.returned ?? {}])))
  const [confirm, setConfirm] = useState(false)
  const [slip, setSlip] = useState(null)

  const invoices = useMemo(
    () => [
      ...sales.map((s) => ({ id: s.id, at: s.at, staff: s.by, counter: s.counter, shiftId: s.shiftId, customerId: s.customerId, payments: s.payments, lines: s.lines, subtotal: s.subtotal, discountAmount: s.discountAmount })).reverse(),
      ...recentInvoices,
    ],
    [sales],
  )
  const list = invoices.filter((i) => !code || i.id.toLowerCase().includes(code.trim().toLowerCase()))
  const inv = invoices.find((i) => i.id === invoiceId)
  const done = (inv && returned[inv.id]) ?? {}
  const ratio = inv?.discountAmount && inv.subtotal ? 1 - inv.discountAmount / inv.subtotal : 1

  const find = (e) => {
    e.preventDefault()
    const hit = invoices.find((i) => i.id.toLowerCase() === code.trim().toLowerCase() || i.id.endsWith(code.trim()))
    if (hit) pick(hit.id)
    else toast(`Không tìm thấy hóa đơn “${code}”`, 'danger')
  }
  const pick = (id) => {
    setInvoiceId(id)
    setSel({})
    setReason('')
    setNote('')
    const i = invoices.find((x) => x.id === id)
    setMethod(i?.payments[0]?.method ?? 'cash')
  }

  const rows = (inv?.lines ?? []).map((l) => {
    const p = productOf(l.productId)
    const total = isWeighed(p) ? l.weight : l.qty
    const left = total - (done[l.key] ?? 0)
    const s = sel[l.key]
    const amt = s?.on ? Math.min(left, s.amount || 0) : 0
    const refund = isWeighed(p) ? round100((l.amount * amt * ratio) / l.weight) : Math.round(l.price * amt * ratio)
    return { l, p, total, left, s, amt, refund }
  })
  const refundTotal = rows.reduce((a, r) => a + r.refund, 0)
  const anySel = rows.some((r) => r.amt > 0)
  const canRefund = can('refund.create')
  const valid = anySel && reason && (reason !== 'Khác' || note.trim()) && canRefund

  const toggle = (r, on) => setSel((s) => ({ ...s, [r.l.key]: { on, amount: s[r.l.key]?.amount ?? r.left } }))
  const setAmt = (r, v) => setSel((s) => ({ ...s, [r.l.key]: { on: true, amount: Math.max(0, Math.min(r.left, v)) } }))

  const submit = () => {
    const id = `PH-${String(1200 + Math.floor(Math.random() * 800))}`
    logEvent({ type: 'refund', amount: refundTotal, method, invoiceId: inv.id, reason, note, by: user.name })
    if (method === 'cash') addCashMove({ type: 'refund', amount: refundTotal, note: `Hoàn tiền ${inv.id} (${id})`, by: user.name })
    setReturned((m) => {
      const cur = { ...(m[inv.id] ?? {}) }
      rows.forEach((r) => {
        if (r.amt > 0) cur[r.l.key] = (cur[r.l.key] ?? 0) + r.amt
      })
      return { ...m, [inv.id]: cur }
    })
    setSlip({ id, at: new Date().toISOString(), inv, rows: rows.filter((r) => r.amt > 0), total: refundTotal, method, reason, note })
    setSel({})
    setConfirm(false)
    toast(`Đã hoàn ${money(refundTotal)} cho ${inv.id}`)
  }

  if (!shift) return <NoShiftPanel description="Đổi trả và hoàn tiền tại quầy phải gắn với ca đang mở để đối soát két." />

  return (
    <div className="h-full flex min-h-0">
      {/* Danh sách hóa đơn */}
      <aside className="w-[34%] flex flex-col min-h-0 border-r border-line bg-surface">
        <form onSubmit={find} className="p-3 border-b border-line flex gap-2">
          <Input icon={Search} size="lg" value={code} onChange={(e) => setCode(e.target.value)} placeholder="Mã hóa đơn (VD: 008812)" className="flex-1 num" autoFocus />
          <Button type="submit" size="pos">
            Tìm
          </Button>
        </form>
        <div className="flex-1 overflow-y-auto scrollbar-thin">
          {list.length === 0 && <EmptyState icon={ReceiptText} title="Không có hóa đơn phù hợp" />}
          {list.map((i) => {
            const total = i.payments.reduce((a, p) => a + p.amount, 0)
            const c = i.customerId ? customerOf(i.customerId) : null
            const hasReturn = Object.keys(returned[i.id] ?? {}).length > 0
            return (
              <button key={i.id} onClick={() => pick(i.id)} className={clsx('w-full text-left px-4 py-3 border-b border-line min-h-16', i.id === invoiceId ? 'bg-primary-soft' : 'hover:bg-surface-muted')}>
                <div className="flex justify-between gap-2">
                  <span className="num font-semibold">{i.id}</span>
                  <Money value={total} strong />
                </div>
                <div className="flex justify-between gap-2 text-xs text-ink-muted mt-1">
                  <span className="truncate">
                    {dateTime(i.at)} · {c?.name ?? 'Khách lẻ'}
                  </span>
                  {hasReturn && <Badge tone="warning">Đã trả một phần</Badge>}
                </div>
              </button>
            )
          })}
        </div>
      </aside>

      {/* Chi tiết đổi trả */}
      <section className="flex-1 min-w-0 overflow-y-auto">
        {!inv ? (
          <EmptyState icon={RotateCcw} title="Chọn hóa đơn cần đổi trả" description="Quét mã trên hóa đơn hoặc nhập mã để tìm. Chỉ hoàn trên hóa đơn gốc, không quá số lượng đã bán." className="h-full" />
        ) : (
          <div className="p-5 space-y-4 max-w-4xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h1 className="text-xl font-bold num">{inv.id}</h1>
                <p className="text-sm text-ink-muted mt-0.5">
                  {dateTime(inv.at)} · {inv.counter} · Ca {inv.shiftId} · Thu ngân {inv.staff}
                </p>
              </div>
              <div className="text-right text-sm">
                {inv.payments.map((p, i) => (
                  <p key={i}>
                    {PAY_METHODS[p.method]}
                    {p.provider ? ` (${p.provider})` : ''}: <Money value={p.amount} strong />
                  </p>
                ))}
              </div>
            </div>

            {!canRefund && (
              <Alert tone="warning" title="Cần quyền “Hoàn tiền”">
                Tài khoản của bạn có thể lập yêu cầu nhưng không xác nhận hoàn tiền. Nhờ Chủ tiệm đăng nhập để duyệt.
              </Alert>
            )}

            <div className="bg-surface border border-line rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-line bg-surface-muted text-xs font-medium text-ink-muted grid grid-cols-[1fr_140px_180px_110px] gap-3">
                <span>Sản phẩm / lô</span>
                <span className="text-right">Đã bán / còn trả được</span>
                <span className="text-right">Trả lại</span>
                <span className="text-right">Hoàn</span>
              </div>
              {rows.map((r) => (
                <div key={r.l.key} className={clsx('px-4 py-3 border-b border-line last:border-0 grid grid-cols-[1fr_140px_180px_110px] gap-3 items-center', r.left <= 0 && 'opacity-60')}>
                  <div className="flex items-center gap-3 min-w-0">
                    <Checkbox checked={!!r.s?.on} disabled={r.left <= 0} onChange={(e) => toggle(r, e.target.checked)} className="[&_input]:size-5" />
                    <ProductThumb product={r.p} size="sm" />
                    <div className="min-w-0">
                      <p className="font-medium truncate">{r.p.name}</p>
                      {r.l.lotId ? <LotChip lot={posLotOf(r.l.lotId)} /> : <span className="text-xs text-ink-subtle">Không quản lý lô</span>}
                    </div>
                  </div>
                  <div className="text-right num text-sm">
                    <p>{isWeighed(r.p) ? weight(r.total) : `${r.total}`}</p>
                    <p className="text-xs text-ink-muted">{r.left <= 0 ? 'Đã trả hết' : `còn ${isWeighed(r.p) ? weight(r.left) : r.left}`}</p>
                  </div>
                  <div className="flex justify-end">
                    {r.left > 0 && (
                      <Input
                        inputMode="numeric"
                        className="num w-full"
                        size="lg"
                        suffix={isWeighed(r.p) ? 'g' : 'sp'}
                        disabled={!r.s?.on}
                        value={r.s?.on ? String(r.s.amount) : ''}
                        onChange={(e) => setAmt(r, Number(e.target.value.replace(/\D/g, '')) || 0)}
                        placeholder="—"
                      />
                    )}
                  </div>
                  <Money value={r.refund} strong={r.refund > 0} muted={!r.refund} className="text-right" />
                </div>
              ))}
            </div>
            {ratio < 1 && <p className="text-xs text-ink-muted">Hóa đơn có giảm giá {money(inv.discountAmount)} — số tiền hoàn được phân bổ theo tỷ lệ.</p>}

            <div className="grid md:grid-cols-2 gap-4">
              <div className="space-y-3">
                <Field label="Lý do đổi trả" required>
                  <Select value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Chọn lý do" options={RETURN_REASONS} className="!h-12" />
                </Field>
                <Field label="Ghi chú" hint={reason === 'Khác' ? 'Bắt buộc khi chọn “Khác”' : 'Mô tả tình trạng hàng khách mang trả'}>
                  <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} />
                </Field>
              </div>
              <div className="space-y-3">
                <p className="text-xs font-medium text-ink-muted">Phương thức hoàn tiền</p>
                {REFUND_METHODS.map((m) => (
                  <button key={m.value} onClick={() => setMethod(m.value)} className={clsx('w-full h-14 rounded-lg border px-4 text-left text-sm font-medium', method === m.value ? 'border-primary bg-primary-soft text-primary' : 'border-line bg-surface hover:bg-surface-muted')}>
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            <Alert tone="info" title="Hàng trả về không nhập lại kho bán">
              Thịt tươi khách đã mang về không bán lại. Hàng trả được ghi vào Hao hụt & hủy.
            </Alert>

            <div className="flex items-center justify-between rounded-xl bg-ink text-white px-5 py-4">
              <div>
                <p className="text-sm text-stone-300">Tổng tiền hoàn</p>
                <p className="num text-4xl font-bold">{money(refundTotal)}</p>
              </div>
              <Button
                size="pos"
                icon={RotateCcw}
                disabled={!valid}
                title={!canRefund ? 'Cần quyền “Hoàn tiền” (chỉ Chủ tiệm)' : !anySel ? 'Chọn dòng hàng trả lại' : !reason ? 'Chọn lý do' : undefined}
                onClick={() => setConfirm(true)}
              >
                Xác nhận hoàn tiền
              </Button>
            </div>
          </div>
        )}
      </section>

      <ConfirmDialog
        open={confirm}
        onClose={() => setConfirm(false)}
        title="Xác nhận hoàn tiền"
        description={`Hoàn ${money(refundTotal)} cho ${inv?.id} bằng ${REFUND_METHODS.find((m) => m.value === method)?.label.toLowerCase()}. Lý do: ${reason}. Thao tác gắn với ca ${shift.id} và được ghi nhật ký.`}
        confirmLabel="Hoàn tiền"
        danger
        onConfirm={submit}
      />

      {slip && (
        <Modal
          open
          onClose={() => setSlip(null)}
          title="Phiếu hoàn tiền"
          subtitle={`${slip.id} · ${dateTime(slip.at)}`}
          footer={
            <>
              <Button variant="secondary" size="pos" onClick={() => setSlip(null)}>
                Đóng
              </Button>
              <Button size="pos" icon={Printer} onClick={() => toast(`Đã gửi ${slip.id} tới máy in`)}>
                In phiếu hoàn
              </Button>
            </>
          }
        >
          <div className="mx-auto w-[340px] bg-white border border-line shadow-pop rounded-sm px-5 py-6 text-[12px] leading-relaxed">
            <div className="text-center">
              <p className="font-bold text-sm">{store.name.toUpperCase()}</p>
              <p className="font-semibold mt-1">PHIẾU HOÀN TIỀN / ĐỔI TRẢ</p>
              <p className="num">{slip.id}</p>
            </div>
            <div className="border-t border-dashed border-line my-2" />
            <p>Hóa đơn gốc: <span className="num">{slip.inv.id}</span></p>
            <p>Quầy: {shift.counter} · Ca #{shift.number}</p>
            <p>Người lập: {user.name}</p>
            <div className="border-t border-dashed border-line my-2" />
            {slip.rows.map((r) => (
              <div key={r.l.key} className="flex justify-between num">
                <span className="font-sans">
                  {r.p.name} · {isWeighed(r.p) ? weight(r.amt) : `× ${r.amt}`}
                </span>
                <span>{number(r.refund)}</span>
              </div>
            ))}
            <div className="border-t border-dashed border-line my-2" />
            <div className="flex justify-between font-bold text-sm">
              <span>TỔNG HOÀN</span>
              <span className="num">{money(slip.total)}</span>
            </div>
            <p>Hình thức: {REFUND_METHODS.find((m) => m.value === slip.method)?.label}</p>
            <p>Lý do: {slip.reason}{slip.note ? ` — ${slip.note}` : ''}</p>
            <p className="mt-2 flex items-center gap-1 text-ink-muted">
              <PackageX className="size-3.5" /> Hàng trả ghi vào hao hụt & hủy
            </p>
            <div className="grid grid-cols-2 text-center mt-6 text-ink-muted">
              <span>Khách hàng ký</span>
              <span className="inline-flex items-center justify-center gap-1">
                <ShieldCheck className="size-3" /> Người duyệt
              </span>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}
