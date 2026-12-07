import clsx from 'clsx'
import { useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { Banknote, CircleCheck, Loader2, Plus, QrCode, Split, Trash2, Wallet } from 'lucide-react'
import { Alert, Button, Checkbox, Input, Modal, Money, Select } from '@/components/ui'
import { money, number } from '@/lib/format'
import { BANK, PAY_METHODS, WALLETS } from '../mocks'
import { cashSuggestions } from '../utils'

const TABS = [
  { id: 'cash', label: 'Tiền mặt', icon: Banknote },
  { id: 'transfer', label: 'Chuyển khoản / VietQR', icon: QrCode },
  { id: 'wallet', label: 'Ví / thẻ khác', icon: Wallet },
  { id: 'split', label: 'Chia nhiều phương thức', icon: Split },
]

const parseMoney = (s) => Number(String(s).replace(/[^\d]/g, '')) || 0

function MoneyInput({ value, onChange, ...props }) {
  return <Input size="lg" inputMode="numeric" className="num" suffix="₫" value={value ? number(value) : ''} onChange={(e) => onChange(parseMoney(e.target.value))} {...props} />
}

function VietQR({ amount, billId, confirmed, onConfirmed }) {
  const [checking, setChecking] = useState(false)
  const [manual, setManual] = useState(false)
  const payload = `00020101021238570010A00000072701270006${BANK.bin}0113${BANK.account.replace(/\s/g, '')}0208QRIBFTTA53037045405${amount}5802VN62${String(billId).length + 4}08${billId}6304`
  const check = () => {
    setChecking(true)
    setTimeout(() => {
      setChecking(false)
      onConfirmed(true)
    }, 1100)
  }
  return (
    <div className="flex gap-6 items-start">
      <div className="rounded-xl border border-line p-3 bg-white">
        <QRCodeSVG value={payload} size={196} level="M" />
        <p className="text-center text-[11px] text-ink-muted mt-1">VietQR · Napas 247</p>
      </div>
      <div className="flex-1 space-y-3">
        <div className="text-sm space-y-1">
          <p>
            <span className="text-ink-muted">Ngân hàng:</span> {BANK.name}
          </p>
          <p>
            <span className="text-ink-muted">Số TK:</span> <span className="num">{BANK.account}</span>
          </p>
          <p>
            <span className="text-ink-muted">Chủ TK:</span> {BANK.holder}
          </p>
          <p>
            <span className="text-ink-muted">Nội dung:</span> <span className="num font-medium">{billId}</span>
          </p>
        </div>
        <div className="rounded-lg bg-surface-muted border border-line p-3">
          <p className="text-xs text-ink-muted">Số tiền chuyển khoản</p>
          <p className="num text-3xl font-bold">{money(amount)}</p>
        </div>
        {confirmed ? (
          <Alert tone="fresh" title="Đã nhận tiền">Ngân hàng báo có {money(amount)} — nội dung {billId}.</Alert>
        ) : (
          <>
            <Button size="pos" variant="secondary" block onClick={check} disabled={checking}>
              {checking ? <Loader2 className="size-4 animate-spin" /> : <CircleCheck className="size-4" />}
              {checking ? 'Đang kiểm tra giao dịch…' : 'Kiểm tra giao dịch'}
            </Button>
            <Checkbox
              checked={manual}
              onChange={(e) => {
                setManual(e.target.checked)
                onConfirmed(e.target.checked)
              }}
              label="Xác nhận thủ công (đã thấy biến động trên app ngân hàng)"
            />
          </>
        )}
      </div>
    </div>
  )
}

export default function PaymentModal({ total, billId, onClose, onPaid }) {
  const [tab, setTab] = useState('cash')
  const [given, setGiven] = useState(0)
  const [qrOk, setQrOk] = useState(false)
  const [wallet, setWallet] = useState('momo')
  const [ref, setRef] = useState('')
  const [rows, setRows] = useState([
    { method: 'cash', amount: 0 },
    { method: 'transfer', amount: 0 },
  ])

  const change = given - total
  const splitSum = rows.reduce((s, r) => s + r.amount, 0)
  const remaining = total - splitSum

  let canPay = false
  if (tab === 'cash') canPay = given >= total
  if (tab === 'transfer') canPay = qrOk
  if (tab === 'wallet') canPay = ref.trim().length >= 4
  if (tab === 'split') canPay = remaining === 0 && rows.every((r) => r.amount > 0) && rows.length >= 2

  const pay = () => {
    if (tab === 'cash') return onPaid({ payments: [{ method: 'cash', amount: total }], tendered: given, change })
    if (tab === 'transfer') return onPaid({ payments: [{ method: 'transfer', amount: total, provider: BANK.name }] })
    if (tab === 'wallet') return onPaid({ payments: [{ method: 'wallet', amount: total, provider: WALLETS.find((w) => w.id === wallet)?.label, ref }] })
    return onPaid({ payments: rows.map((r) => ({ method: r.method, amount: r.amount })) })
  }

  const setRow = (i, patch) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)))

  return (
    <Modal
      open
      onClose={onClose}
      size="xl"
      title="Thanh toán"
      subtitle={`Hóa đơn ${billId}`}
      footer={
        <>
          <Button variant="secondary" size="pos" onClick={onClose}>
            Quay lại (Esc)
          </Button>
          <Button variant="fresh" size="pos" disabled={!canPay} onClick={pay} icon={CircleCheck}>
            Xác nhận đã thu <Money value={total} />
          </Button>
        </>
      }
    >
      <div className="flex items-end justify-between rounded-xl bg-ink text-white px-5 py-4 mb-4">
        <span className="text-sm text-stone-300">Khách cần trả</span>
        <span className="num text-5xl font-bold">{money(total)}</span>
      </div>
      <div className="grid grid-cols-4 gap-2 mb-5">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={clsx('h-16 rounded-lg border text-sm font-medium inline-flex flex-col items-center justify-center gap-1', tab === t.id ? 'border-primary bg-primary-soft text-primary' : 'border-line hover:bg-surface-muted')}
          >
            <t.icon className="size-5" />
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'cash' && (
        <div className="grid grid-cols-2 gap-6">
          <div className="space-y-3">
            <p className="text-xs font-medium text-ink-muted">Khách đưa</p>
            <MoneyInput value={given} onChange={setGiven} autoFocus placeholder="Nhập số tiền khách đưa" />
            <div className="grid grid-cols-3 gap-2">
              {cashSuggestions(total).map((v) => (
                <button key={v} onClick={() => setGiven(v)} className={clsx('h-14 rounded-lg border num text-sm font-medium', given === v ? 'border-primary bg-primary-soft text-primary' : 'border-line hover:bg-surface-muted')}>
                  {v === total ? 'Đủ tiền' : number(v)}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-4 gap-2">
              {[500000, 200000, 100000, 50000].map((v) => (
                <button key={v} onClick={() => setGiven((g) => g + v)} className="h-12 rounded-lg border border-dashed border-line num text-xs hover:bg-surface-muted">
                  +{number(v / 1000)}k
                </button>
              ))}
            </div>
            <Button variant="ghost" size="sm" onClick={() => setGiven(0)}>
              Xóa số tiền
            </Button>
          </div>
          <div className={clsx('rounded-xl border p-5 flex flex-col justify-center', change >= 0 && given > 0 ? 'border-fresh/30 bg-fresh-soft' : 'border-line bg-surface-muted')}>
            <p className="text-sm text-ink-muted">Tiền thối lại khách</p>
            <p className={clsx('num text-5xl font-bold mt-1', change >= 0 && given > 0 ? 'text-[#067647]' : 'text-ink-subtle')}>{given > 0 && change >= 0 ? money(change) : '—'}</p>
            {given > 0 && change < 0 && <p className="text-sm text-danger font-medium mt-2">Khách đưa còn thiếu {money(-change)}</p>}
            <p className="text-xs text-ink-muted mt-3">Phần tiền mặt {money(total)} được ghi vào biến động két của ca.</p>
          </div>
        </div>
      )}

      {tab === 'transfer' && <VietQR amount={total} billId={billId} confirmed={qrOk} onConfirmed={setQrOk} />}

      {tab === 'wallet' && (
        <div className="space-y-4">
          <div className="grid grid-cols-4 gap-2">
            {WALLETS.map((w) => (
              <button key={w.id} onClick={() => setWallet(w.id)} className={clsx('h-14 rounded-lg border text-sm font-medium', wallet === w.id ? 'border-primary bg-primary-soft text-primary' : 'border-line hover:bg-surface-muted')}>
                {w.label}
              </button>
            ))}
          </div>
          <div>
            <p className="text-xs font-medium text-ink-muted mb-1.5">Mã giao dịch / mã chuẩn chi (bắt buộc)</p>
            <Input size="lg" value={ref} onChange={(e) => setRef(e.target.value.toUpperCase())} placeholder="VD: MM2612030918" className="num" />
          </div>
          <p className="text-xs text-ink-muted">Thanh toán điện tử được đối soát riêng khi đóng ca, không cộng vào tiền mặt trong két.</p>
        </div>
      )}

      {tab === 'split' && (
        <div className="space-y-3">
          {rows.map((r, i) => (
            <div key={i} className="flex items-center gap-2">
              <Select
                value={r.method}
                onChange={(e) => setRow(i, { method: e.target.value })}
                options={Object.entries(PAY_METHODS).map(([value, label]) => ({ value, label }))}
                className="!h-12 w-64"
              />
              <MoneyInput value={r.amount} onChange={(v) => setRow(i, { amount: v })} placeholder="Số tiền" className="flex-1" />
              <Button variant="secondary" size="lg" onClick={() => setRow(i, { amount: r.amount + Math.max(0, remaining) })} disabled={remaining <= 0}>
                Phần còn lại
              </Button>
              <button className="size-12 inline-flex items-center justify-center rounded-md text-ink-muted hover:bg-canvas disabled:opacity-40" disabled={rows.length <= 2} onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))} aria-label="Xóa dòng">
                <Trash2 className="size-4" />
              </button>
            </div>
          ))}
          <Button variant="ghost" icon={Plus} onClick={() => setRows((rs) => [...rs, { method: 'wallet', amount: 0 }])} disabled={rows.length >= 4}>
            Thêm phương thức
          </Button>
          <div className={clsx('flex items-center justify-between rounded-lg px-4 py-3 text-sm font-medium', remaining === 0 ? 'bg-fresh-soft text-[#067647]' : 'bg-warning-soft text-[#B54708]')}>
            <span>{remaining === 0 ? 'Đã đủ số tiền cần thu' : remaining > 0 ? 'Còn thiếu' : 'Vượt quá'}</span>
            <span className="num text-lg">{money(Math.abs(remaining))}</span>
          </div>
          <p className="text-xs text-ink-muted">Phần chuyển khoản/ví cần xác nhận trên app ngân hàng trước khi bấm xác nhận. Chỉ phần tiền mặt vào két.</p>
        </div>
      )}
    </Modal>
  )
}
