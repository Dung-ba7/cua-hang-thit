import clsx from 'clsx'
import { Globe } from 'lucide-react'
import { Badge, Button, Modal, Money, StatusBadge, useToast } from '@/components/ui'
import { ORDER_STATUS, PAYMENT_STATUS, DELIVERY_STATUS, CHANNELS, lineAmount, lineLabel, orderTotal, productOf, unitPrice } from '@/mocks/data'
import { dateTime } from '@/lib/format'
import { useSession } from '@/lib/session'
import { activeLines, orderCustomer, pickAmount, pickSources, shortDate, PAY_METHODS, FULFILLMENT, paidAmount } from '../mocks'

/** 3 badge tách biệt: trạng thái đơn / thanh toán / giao hàng */
export function OrderBadges({ order, className, labels, showDelivery = true }) {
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
      {showDelivery && (
        <span title="Giao hàng" className="inline-flex items-center gap-1">
          {labels && <span className="text-[11px] text-ink-subtle">Giao</span>}
          <StatusBadge map={DELIVERY_STATUS} value={order.delivery} />
        </span>
      )}
    </span>
  )
}

const CH_ICON = { web: Globe }
export function ChannelTag({ channel, className }) {
  const Icon = CH_ICON[channel] ?? Globe
  return (
    <span className={clsx('inline-flex items-center gap-1 text-xs text-ink-muted whitespace-nowrap', className)}>
      <Icon className="size-3.5" />
      {CHANNELS[channel] ?? 'Website'}
    </span>
  )
}

/** Tổng tiền đơn (giá cố định theo quy cách) */
export function OrderTotal({ order, align = 'right' }) {
  return (
    <div className={clsx('leading-tight', align === 'right' && 'text-right')}>
      <Money value={orderTotal(order)} strong />
    </div>
  )
}

/** Xem trước hóa đơn */
export function PrintModal({ open, onClose, order }) {
  const toast = useToast()
  const { store } = useSession()
  if (!order) return null
  const cust = orderCustomer(order)
  const lines = activeLines(order)
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Xem trước hóa đơn"
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Đóng
          </Button>
          <Button
            onClick={() => {
              toast(`Đã in hóa đơn ${order.id}`)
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
          <p className="font-sans font-semibold mt-2 text-sm">HÓA ĐƠN BÁN HÀNG</p>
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
          <thead>
            <tr className="text-ink-muted">
              <th className="py-1 text-left font-normal">Sản phẩm</th>
              <th className="py-1 text-right font-normal">SL</th>
              <th className="py-1 text-right font-normal pl-2">Đơn giá</th>
              <th className="py-1 text-right font-normal pl-2">T.tiền</th>
            </tr>
          </thead>
          <tbody>
            {lines.map((l, i) => (
              <tr key={i} className="align-top">
                <td className="py-1 pr-2">{lineLabel(l)}</td>
                <td className="py-1 text-right whitespace-nowrap">x{l.qty ?? 1}</td>
                <td className="py-1 text-right whitespace-nowrap pl-2">
                  <Money value={unitPrice(l)} />
                </td>
                <td className="py-1 text-right whitespace-nowrap pl-2">
                  <Money value={lineAmount(l)} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="border-t border-dashed border-line pt-2 space-y-0.5">
          <p className="flex justify-between">
            <span>Phí giao</span>
            <Money value={order.fee ?? 0} />
          </p>
          <p className="flex justify-between font-bold text-sm">
            <span>TỔNG</span>
            <Money value={orderTotal(order)} />
          </p>
          <p className="flex justify-between">
            <span>Đã thanh toán ({PAY_METHODS[order.payMethod]})</span>
            <Money value={paidAmount(order)} />
          </p>
        </div>
        <p className="text-center text-ink-muted font-sans">Cảm ơn quý khách — FreshMeat</p>
      </div>
    </Modal>
  )
}

/**
 * Nguồn lấy hàng của một món soạn (từ pickItems): ngày nhập · HSD · lượng; phần thiếu hiện badge đỏ.
 */
export function PickSources({ item }) {
  const sources = pickSources(item?.picks)
  if (!sources.length) return null
  const product = productOf(item.productId)
  return (
    <div className="mt-1 flex flex-col items-start gap-0.5 text-xs text-ink-muted">
      {sources.map((s) =>
        s.batchId ? (
          <p key={s.batchId}>
            {item.suggested && <span className="italic">Gợi ý: </span>}
            Ngày nhập <span className="num font-medium text-ink">{shortDate(s.receivedAt)}</span> · HSD <span className="num font-medium text-ink">{shortDate(s.expiry)}</span> — <span className="num font-medium text-ink">{pickAmount(product, s.amount)}</span>
          </p>
        ) : (
          <Badge key="short" tone="danger">
            Thiếu {pickAmount(product, s.amount)}
          </Badge>
        ),
      )}
    </div>
  )
}

export function SlotTag({ slot }) {
  if (!slot) return <span className="text-ink-subtle text-xs">—</span>
  return <Badge tone="neutral" dot={false} className="num">{slot}</Badge>
}
