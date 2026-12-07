import { useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { CirclePlus, Printer, QrCode } from 'lucide-react'
import { Badge, Button, Modal, useToast } from '@/components/ui'
import { date, dateTime, money, number, weight } from '@/lib/format'
import { customerOf, productOf } from '@/mocks/data'
import { useSession } from '@/lib/session'
import { PAY_METHODS, posLotOf } from '../mocks'
import { isWeighed } from '../utils'

/** Xem trước hóa đơn sau thanh toán + in hóa đơn / in tem QR */
export default function ReceiptModal({ sale, onClose }) {
  const { store } = useSession()
  const toast = useToast()
  const [view, setView] = useState('receipt')
  const [printed, setPrinted] = useState({ receipt: false, labels: false })
  const customer = sale.customerId ? customerOf(sale.customerId) : null
  const qrBase = typeof window !== 'undefined' ? window.location.origin : ''

  const print = (what) => {
    setPrinted((p) => ({ ...p, [what]: true }))
    toast(what === 'receipt' ? `Đã gửi ${sale.id} tới máy in hóa đơn` : `Đã gửi ${sale.lines.length} tem QR tới máy in tem`)
  }

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title="Thanh toán thành công"
      subtitle={`${sale.id} · ${dateTime(sale.at)}`}
      footer={
        <>
          <Button variant="secondary" size="pos" icon={Printer} onClick={() => print('receipt')}>
            In hóa đơn {printed.receipt && '✓'}
          </Button>
          <Button variant="secondary" size="pos" icon={QrCode} onClick={() => (view === 'labels' ? print('labels') : setView('labels'))}>
            {view === 'labels' ? 'In tem QR' : 'Xem tem QR'} {printed.labels && '✓'}
          </Button>
          <Button size="pos" icon={CirclePlus} onClick={onClose}>
            Hóa đơn mới
          </Button>
        </>
      }
    >
      <div className="flex gap-2 mb-4">
        <Button size="sm" variant={view === 'receipt' ? 'dark' : 'secondary'} onClick={() => setView('receipt')}>
          Hóa đơn
        </Button>
        <Button size="sm" variant={view === 'labels' ? 'dark' : 'secondary'} onClick={() => setView('labels')}>
          Tem QR ({sale.lines.length})
        </Button>
      </div>

      {view === 'receipt' ? (
        <div className="mx-auto w-[340px] bg-white border border-line shadow-pop rounded-sm px-5 py-6 text-[12px] leading-relaxed">
          <div className="text-center">
            <p className="font-bold text-sm">{store.name.toUpperCase()}</p>
            <p className="text-ink-muted">{store.address}</p>
            <p className="text-ink-muted">ĐT {store.phone}</p>
            <p className="font-semibold mt-2">HÓA ĐƠN BÁN LẺ</p>
            <p className="num">{sale.id}</p>
          </div>
          <div className="border-t border-dashed border-line my-2" />
          <p className="num">Ngày: {dateTime(sale.at)}</p>
          <p>
            Quầy: {sale.counter} · Ca #{sale.shiftNumber}
          </p>
          <p>Thu ngân: {sale.by}</p>
          {customer && (
            <p>
              Khách: {customer.name} ({customer.phone})
            </p>
          )}
          <div className="border-t border-dashed border-line my-2" />
          {sale.lines.map((l) => {
            const p = productOf(l.productId)
            return (
              <div key={l.key} className="mb-1.5">
                <p className="font-medium">{p?.name}</p>
                <div className="flex justify-between num text-ink-muted">
                  <span>{isWeighed(p) ? `${weight(l.weight)} × ${number(l.price)}` : `${l.qty} × ${number(l.price)}`}</span>
                  <span className="text-ink">{number(l.amount)}</span>
                </div>
                {l.lotId && <p className="num text-[10px] text-ink-subtle">Lô {l.lotId}{l.packCode ? ` · Tem ${l.packCode}` : ''}</p>}
              </div>
            )
          })}
          <div className="border-t border-dashed border-line my-2" />
          <div className="flex justify-between">
            <span>Tạm tính</span>
            <span className="num">{number(sale.subtotal)}</span>
          </div>
          {sale.discountAmount > 0 && (
            <div className="flex justify-between">
              <span>Giảm giá</span>
              <span className="num">−{number(sale.discountAmount)}</span>
            </div>
          )}
          <div className="flex justify-between font-bold text-sm mt-1">
            <span>TỔNG CỘNG</span>
            <span className="num">{money(sale.total)}</span>
          </div>
          {sale.payments.map((p, i) => (
            <div key={i} className="flex justify-between">
              <span>{PAY_METHODS[p.method]}{p.provider ? ` (${p.provider})` : ''}</span>
              <span className="num">{number(p.amount)}</span>
            </div>
          ))}
          {sale.tendered > 0 && (
            <>
              <div className="flex justify-between">
                <span>Khách đưa</span>
                <span className="num">{number(sale.tendered)}</span>
              </div>
              <div className="flex justify-between">
                <span>Tiền thối</span>
                <span className="num">{number(sale.change)}</span>
              </div>
            </>
          )}
          <div className="border-t border-dashed border-line my-2" />
          <div className="flex flex-col items-center gap-1">
            <QRCodeSVG value={`${qrBase}/t/${sale.id}`} size={72} />
            <p className="text-center text-ink-muted">Quét QR để xem nguồn gốc thịt</p>
            <p className="text-center">Cảm ơn quý khách!</p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          {sale.lines.map((l, i) => {
            const p = productOf(l.productId)
            const lot = l.lotId ? posLotOf(l.lotId) : null
            const code = l.packCode ?? `PK-1203-${String(9100 + i + (Number(sale.id.slice(-3)) % 50) * 10).padStart(4, '0')}`
            return (
              <div key={l.key} className="flex gap-3 border border-line rounded-md p-3 bg-white">
                <QRCodeSVG value={`${qrBase}/t/${code}`} size={84} />
                <div className="min-w-0 text-xs leading-snug">
                  <p className="font-semibold text-sm truncate">{p?.name}</p>
                  <p className="num">{isWeighed(p) ? weight(l.weight) : `${l.qty} ${p?.unit === 'tray' ? 'khay' : 'gói'}`} · {money(l.amount)}</p>
                  {lot ? (
                    <>
                      <p className="num text-ink-muted">Lô {lot.id}</p>
                      <p className="text-ink-muted">HSD {date(lot.expiry)}</p>
                    </>
                  ) : (
                    <Badge>Không quản lý lô</Badge>
                  )}
                  <p className="num text-[10px] text-ink-subtle mt-1">{code}</p>
                </div>
              </div>
            )
          })}
          <p className="col-span-2 text-xs text-ink-muted">Tem chỉ hiển thị thông tin công khai (sản phẩm, lô, HSD, nguồn gốc) — không có giá vốn hay dữ liệu khách.</p>
        </div>
      )}
    </Modal>
  )
}
