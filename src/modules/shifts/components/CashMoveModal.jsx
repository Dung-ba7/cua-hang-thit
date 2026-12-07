import clsx from 'clsx'
import { useState } from 'react'
import { ArrowDownLeft, ArrowUpRight, Paperclip, X } from 'lucide-react'
import { Alert, Button, Field, Input, Modal, Select, Textarea } from '@/components/ui'
import { money, number } from '@/lib/format'
import { CASH_TYPES, VOUCHER_REASONS, VOUCHER_TYPES, codHandovers } from '../mocks'

/** Tạo phiếu thu/chi trong ca. usedCod: các mã bàn giao COD đã nộp. */
export default function CashMoveModal({ expectedCash, usedCod = [], onClose, onSave }) {
  const [type, setType] = useState('topup')
  const [amount, setAmount] = useState(0)
  const [reason, setReason] = useState('')
  const [note, setNote] = useState('')
  const [codId, setCodId] = useState('')
  const [file, setFile] = useState(null)
  const meta = CASH_TYPES[type]
  const cod = codHandovers.find((c) => c.id === codId)
  const openCods = codHandovers.filter((c) => !usedCod.includes(c.id))
  const overDrawer = meta.dir < 0 && amount > expectedCash
  const valid = amount > 0 && reason && (reason !== 'Khác' || note.trim()) && (type !== 'cod_in' || cod) && !overDrawer

  const pickType = (t) => {
    setType(t)
    setReason(t === 'cod_in' ? VOUCHER_REASONS.cod_in[0] : '')
    setCodId('')
    setAmount(0)
  }

  const save = () =>
    onSave({
      type,
      amount,
      note: type === 'cod_in' ? `${cod.shipper} nộp COD (${cod.id}) · ${cod.orders.length} đơn${note ? ` — ${note}` : ''}` : `${reason}${note ? ` — ${note}` : ''}`,
      reason,
      codId: cod?.id,
      codExpected: cod?.expected,
      attachment: file,
    })

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title="Tạo phiếu thu / chi"
      subtitle="Phiếu ngoài bán hàng — ghi nhận người thực hiện, lý do và chứng từ"
      footer={
        <>
          <Button variant="secondary" size="pos" onClick={onClose}>
            Hủy
          </Button>
          <Button size="pos" disabled={!valid} onClick={save}>
            Lưu phiếu {meta.dir > 0 ? 'thu' : 'chi'} {amount > 0 && money(amount)}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-5 gap-2">
          {VOUCHER_TYPES.map((t) => {
            const m = CASH_TYPES[t]
            const Icon = m.dir > 0 ? ArrowDownLeft : ArrowUpRight
            return (
              <button key={t} onClick={() => pickType(t)} className={clsx('h-16 rounded-lg border text-xs font-medium px-2 inline-flex flex-col items-center justify-center gap-1 leading-tight text-center', type === t ? 'border-primary bg-primary-soft text-primary' : 'border-line hover:bg-surface-muted')}>
                <Icon className={clsx('size-4', m.dir > 0 ? 'text-fresh' : 'text-danger')} />
                {m.label}
              </button>
            )
          })}
        </div>
        <p className="text-xs text-ink-muted">
          Loại phiếu: <b>{meta.dir > 0 ? 'Thu — tiền vào két' : 'Chi — tiền ra khỏi két'}</b> · Tiền mặt dự kiến hiện có trong két: <span className="num">{money(expectedCash)}</span>
        </p>

        {type === 'cod_in' && (
          <>
            <Field label="Liên kết bàn giao COD" required>
              <Select
                className="!h-12"
                value={codId}
                onChange={(e) => {
                  setCodId(e.target.value)
                  const c = codHandovers.find((x) => x.id === e.target.value)
                  if (c) setAmount(c.expected)
                }}
                placeholder={openCods.length ? 'Chọn lần bàn giao COD của shipper' : 'Không có bàn giao COD đang chờ nộp'}
                options={openCods.map((c) => ({ value: c.id, label: `${c.id} · ${c.shipper} · ${c.orders.length} đơn · ${money(c.expected)}` }))}
              />
            </Field>
            <Alert tone="info" title="Không ghi nhận doanh thu">
              Doanh thu đã ghi khi đơn giao thành công. Phiếu này chỉ ghi tiền mặt COD thực nộp vào két và đối chiếu với bàn giao.
            </Alert>
          </>
        )}

        <div className="grid grid-cols-2 gap-4">
          <Field label="Số tiền" required>
            <Input size="lg" inputMode="numeric" className="num" suffix="₫" value={amount ? number(amount) : ''} onChange={(e) => setAmount(Number(e.target.value.replace(/\D/g, '')) || 0)} placeholder="0" />
          </Field>
          <Field label="Lý do" required>
            <Select className="!h-12" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Chọn lý do" options={[...VOUCHER_REASONS[type], 'Khác']} />
          </Field>
        </div>
        {cod && amount !== cod.expected && amount > 0 && (
          <Alert tone="warning" title={`Lệch ${money(amount - cod.expected)} so với bàn giao`}>
            Shipper nộp {money(amount)} trong khi bàn giao {cod.id} ghi {money(cod.expected)}. Ghi rõ lý do trong ghi chú; khoản lệch sẽ treo công nợ shipper.
          </Alert>
        )}
        {overDrawer && <Alert tone="danger">Số tiền chi vượt tiền mặt dự kiến trong két ({money(expectedCash)}).</Alert>}
        <Field label="Ghi chú">
          <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Người nhận/nộp, số hóa đơn mua hàng…" />
        </Field>
        <div className="flex items-center gap-3">
          {file ? (
            <span className="inline-flex items-center gap-2 rounded-md border border-line px-3 h-10 text-sm">
              <Paperclip className="size-4 text-ink-muted" />
              {file}
              <button onClick={() => setFile(null)} aria-label="Bỏ chứng từ" className="text-ink-muted hover:text-danger">
                <X className="size-4" />
              </button>
            </span>
          ) : (
            <Button variant="secondary" icon={Paperclip} onClick={() => setFile(`chung-tu-${type}-${Date.now() % 10000}.jpg`)}>
              Đính kèm chứng từ (chụp ảnh)
            </Button>
          )}
          <span className="text-xs text-ink-subtle">Không bắt buộc với phiếu dưới 200.000 ₫</span>
        </div>
      </div>
    </Modal>
  )
}
