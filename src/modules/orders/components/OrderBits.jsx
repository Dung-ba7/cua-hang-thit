import clsx from 'clsx'
import { MessageCircle, Phone, Store } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { Badge, Button, Modal, Money, StatusBadge, useToast } from '@/components/ui'
import { ORDER_STATUS, PAYMENT_STATUS, DELIVERY_STATUS, CHANNELS, productOf } from '@/mocks/data'
import { date, dateTime, weight } from '@/lib/format'
import { useSession } from '@/lib/session'
import { findLot, finalTotal, isFinal, isKg, linePortions, orderCustomer, packCode, provisionalTotal, PAY_METHODS, FULFILLMENT, paidAmount } from '../mocks'

/** 3 badge tách biệt: trạng thái đơn / thanh toán / giao hàng */
export function OrderBadges({ order, className, labels }) {
  return (
    <span className={clsx('inline-flex flex-wrap items-center gap-1.5', className)}>
      <span title="Trạng thái đơn" className="inline-flex items-center gap-1">
        {labels && <span className="text-[11px] text-ink-subtle">Đơn</span>}
        <StatusBadge map={ORDER_STATUS} value={order.status} />
      </span>
      <span title="Thanh toán" className="inline-flex items-center gap-1">
        {labels && <span className="text-[11px] text-ink-subtle">TT</span>}
        <StatusBadge map={PAYMENT_STATUS} value={order.payment} />
      </span>
      <span title="Giao hàng" className="inline-flex items-center gap-1">
        {labels && <span className="text-[11px] text-ink-subtle">Giao</span>}
        <StatusBadge map={DELIVERY_STATUS} value={order.delivery} />
      </span>
    </span>
  )
}

const CH_ICON = { pos: Store, phone: Phone, social: MessageCircle }
export function ChannelTag({ channel, className }) {
  const Icon = CH_ICON[channel] ?? Phone
  return (
    <span className={clsx('inline-flex items-center gap-1 text-xs text-ink-muted whitespace-nowrap', className)}>
      <Icon className="size-3.5" />
      {CHANNELS[channel] ?? channel}
    </span>
  )
}

/** Tổng tiền: Tạm tính (chưa cân đủ) hoặc Đã chốt */
export function OrderTotal({ order, align = 'right' }) {
  const final = isFinal(order)
  return (
    <div className={clsx('leading-tight', align === 'right' && 'text-right')}>
      <Money value={final ? finalTotal(order) : provisionalTotal(order)} strong={final} muted={!final} />
      <div className={clsx('text-[11px] mt-0.5', final ? 'text-fresh' : 'text-warning')}>{final ? 'Đã chốt' : 'Tạm tính'}</div>
    </div>
  )
}

/** Danh sách tem cho đơn (mỗi phần lô = 1 tem) */
export function labelsForOrder(order) {
  const out = []
  order.lines
    .filter((l) => !l.removed)
    .forEach((l) => {
      const p = productOf(l.productId)
      const portions = linePortions(l)
      const list = portions.length ? portions : [{ lotId: l.lotId, weight: l.actualWeight, qty: l.qty }]
      list.forEach((pt) => {
        const lot = findLot(pt.lotId)
        out.push({ code: packCode(order.id, out.length), product: p, weight: pt.weight, qty: pt.qty, lotId: pt.lotId, expiry: lot?.expiry, prep: l.prep, price: isKg(l) && pt.weight ? Math.round((pt.weight / 1000) * p.price) : (pt.qty ?? 1) * p.price })
      })
    })
  return out
}

export function LabelCard({ label, orderId }) {
  const url = `${window.location.origin}/t/${label.code}`
  return (
    <div className="border border-dashed border-ink-subtle rounded-md p-3 flex gap-3 bg-white break-inside-avoid">
      <div className="shrink-0 flex flex-col items-center gap-1">
        <QRCodeSVG value={url} size={84} level="M" />
        <span className="num text-[10px] text-ink-muted">{label.code}</span>
      </div>
      <div className="min-w-0 text-xs space-y-0.5">
        <p className="font-semibold text-sm text-ink leading-tight">{label.product?.name}</p>
        {label.prep && <p className="text-ink-muted">{label.prep}</p>}
        <p className="num">
          {label.weight ? weight(label.weight) : `${label.qty ?? 1} ${label.product?.unit === 'tray' ? 'khay' : label.product?.unit === 'portion' ? 'phần' : 'gói'}`} · <Money value={label.price} strong />
        </p>
        <p className="num text-ink-muted">Lô {label.lotId ?? '—'}</p>
        <p className="num text-ink-muted">HSD {label.expiry ? date(label.expiry) : '—'}</p>
        <p className="text-[10px] text-ink-subtle">Đơn {orderId} · Bảo quản 0–4°C</p>
      </div>
    </div>
  )
}

/** Xem trước tem QR */
export function LabelPreviewModal({ open, onClose, labels, orderId }) {
  const toast = useToast()
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Xem trước tem QR"
      subtitle={`${labels.length} tem · khổ 50×30 mm · quét QR mở trang truy xuất /t/<mã gói>`}
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Đóng
          </Button>
          <Button
            onClick={() => {
              toast(`Đã gửi ${labels.length} tem tới máy in tem`)
              onClose()
            }}
            disabled={!labels.length}
          >
            In {labels.length} tem
          </Button>
        </>
      }
    >
      {labels.length === 0 ? (
        <p className="text-sm text-ink-muted py-6 text-center">Chưa có phần lô nào được cân — cân và chọn lô trước khi in tem.</p>
      ) : (
        <div className="grid sm:grid-cols-2 gap-3">
          {labels.map((l) => (
            <LabelCard key={l.code} label={l} orderId={orderId} />
          ))}
        </div>
      )}
    </Modal>
  )
}

/** Xem trước hóa đơn / phiếu soạn hàng */
export function PrintModal({ open, onClose, order, type }) {
  const toast = useToast()
  const { store } = useSession()
  if (!order) return null
  const cust = orderCustomer(order)
  const final = isFinal(order)
  const isInvoice = type === 'invoice'
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isInvoice ? 'Xem trước hóa đơn' : 'Xem trước phiếu soạn hàng'}
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Đóng
          </Button>
          <Button
            onClick={() => {
              toast(isInvoice ? `Đã in hóa đơn ${order.id}` : `Đã in phiếu soạn ${order.id}`)
              onClose()
            }}
          >
            In
          </Button>
        </>
      }
    >
      <div className="rounded-md border border-line bg-white p-5 text-xs font-mono space-y-3">
        <div className="text-center">
          <p className="font-sans font-bold text-sm">{store?.name}</p>
          <p className="text-ink-muted">{store?.address}</p>
          <p className="font-sans font-semibold mt-2 text-sm">{isInvoice ? 'HÓA ĐƠN BÁN HÀNG' : 'PHIẾU SOẠN HÀNG'}</p>
          <p>
            {order.id} · {dateTime(order.createdAt)}
          </p>
        </div>
        <div className="border-t border-dashed border-line pt-2 space-y-0.5">
          <p>Khách: {cust.name}</p>
          {order.slot && <p>Khung giờ: {order.slot} · {FULFILLMENT[order.fulfillment]}</p>}
          {order.address && <p>Địa chỉ: {order.address}</p>}
        </div>
        <table className="w-full border-t border-dashed border-line">
          <tbody>
            {order.lines
              .filter((l) => !l.removed)
              .map((l, i) => {
                const p = productOf(l.productId)
                return (
                  <tr key={i} className="align-top">
                    <td className="py-1 pr-2">
                      {!isInvoice && <span className="inline-block size-3 border border-ink mr-1.5 align-middle" />}
                      {p?.name}
                      {l.prep && <div className="text-ink-muted pl-0">  {l.prep}</div>}
                      {!isInvoice &&
                        linePortions(l).map((pt, j) => (
                          <div key={j} className="text-ink-muted">
                            {'  '}Lô {pt.lotId} {pt.weight ? weight(pt.weight) : ''}
                          </div>
                        ))}
                    </td>
                    <td className="py-1 text-right whitespace-nowrap">{isKg(l) ? weight(l.actualWeight ?? l.orderedWeight) : `x${l.qty ?? 1}`}</td>
                    {isInvoice && (
                      <td className="py-1 text-right whitespace-nowrap pl-2">
                        <Money value={isKg(l) ? Math.round(((l.actualWeight ?? l.orderedWeight) / 1000) * p.price) : (l.qty ?? 1) * p.price} />
                      </td>
                    )}
                  </tr>
                )
              })}
          </tbody>
        </table>
        {isInvoice && (
          <div className="border-t border-dashed border-line pt-2 space-y-0.5">
            <p className="flex justify-between">
              <span>Phí giao</span>
              <Money value={order.fee ?? 0} />
            </p>
            <p className="flex justify-between font-bold text-sm">
              <span>{final ? 'TỔNG (đã chốt)' : 'TẠM TÍNH'}</span>
              <Money value={final ? finalTotal(order) : provisionalTotal(order)} />
            </p>
            <p className="flex justify-between">
              <span>Đã thanh toán ({PAY_METHODS[order.payMethod]})</span>
              <Money value={paidAmount(order)} />
            </p>
          </div>
        )}
        {!isInvoice && <p className="border-t border-dashed border-line pt-2">Ghi chú đóng gói: {order.packNote || '—'}</p>}
        <p className="text-center text-ink-muted font-sans">Cảm ơn quý khách — FreshMeat</p>
      </div>
    </Modal>
  )
}

export function SlotTag({ slot }) {
  if (!slot) return <span className="text-ink-subtle text-xs">—</span>
  return <Badge tone="neutral" dot={false} className="num">{slot}</Badge>
}
