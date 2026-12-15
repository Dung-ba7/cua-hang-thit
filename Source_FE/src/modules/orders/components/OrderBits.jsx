import clsx from 'clsx'
import { Globe } from 'lucide-react'
import { Badge, Button, Modal, Money, StatusBadge, useToast } from '@/components/ui'
import { ORDER_STATUS, PAYMENT_STATUS, DELIVERY_STATUS, CHANNELS, lineAmount, lineLabel, orderTotal, productOf, unitPrice } from '@/mocks/data'
import { dateTime } from '@/lib/format'
import { useSession } from '@/lib/session'
import { formatStock, stockStore } from '@/modules/inventory/store'
import { useStore } from '../store'
import { activeLines, orderCustomer, orderPickLines, pickAmount, pickItems, pickSources, shortDate, PAY_METHODS, FULFILLMENT, paidAmount } from '../mocks'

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

/** Xem trước hóa đơn / phiếu soạn hàng */
export function PrintModal({ open, onClose, order, type }) {
  const toast = useToast()
  const { store } = useSession()
  const stockState = useStore(stockStore)
  if (!order) return null
  const cust = orderCustomer(order)
  const isInvoice = type === 'invoice'
  const lines = isInvoice ? activeLines(order) : orderPickLines(order, stockState)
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
          {isInvoice && (
            <thead>
              <tr className="text-ink-muted">
                <th className="py-1 text-left font-normal">Sản phẩm</th>
                <th className="py-1 text-right font-normal">SL</th>
                <th className="py-1 text-right font-normal pl-2">Đơn giá</th>
                <th className="py-1 text-right font-normal pl-2">T.tiền</th>
              </tr>
            </thead>
          )}
          <tbody>
            {lines.map((l, i) => {
              const p = productOf(l.productId)
              return (
                <tr key={i} className="align-top">
                  <td className="py-1 pr-2">
                    {!isInvoice && p?.type !== 'combo' && <Box />}
                    {lineLabel(l)}
                    {!isInvoice && p?.type !== 'combo' && <PickSources item={pickItems(l)[0]} compact />}
                    {!isInvoice &&
                      p?.type === 'combo' &&
                      pickItems(l).map((it, j) => (
                        <div key={j} className="pl-3">
                          <Box />
                          {it.label} — {formatStock(productOf(it.productId), it.amount)}
                          <PickSources item={it} compact />
                        </div>
                      ))}
                    {!isInvoice && p?.extras && <div className="pl-3 text-ink-muted">Kèm: {p.extras}</div>}
                  </td>
                  <td className="py-1 text-right whitespace-nowrap">x{l.qty ?? 1}</td>
                  {isInvoice && (
                    <>
                      <td className="py-1 text-right whitespace-nowrap pl-2">
                        <Money value={unitPrice(l)} />
                      </td>
                      <td className="py-1 text-right whitespace-nowrap pl-2">
                        <Money value={lineAmount(l)} />
                      </td>
                    </>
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
              <span>TỔNG</span>
              <Money value={orderTotal(order)} />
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

/**
 * Nguồn lấy hàng của một món soạn (từ pickItems): lần nhập · HSD · lượng; phần thiếu hiện badge đỏ.
 * compact = dạng một dòng cho phiếu in.
 */
export function PickSources({ item, compact }) {
  const sources = pickSources(item?.picks)
  if (!sources.length) return null
  const product = productOf(item.productId)
  if (compact)
    return (
      <div className="pl-[18px] text-ink-muted">
        {item.suggested ? 'Gợi ý lấy: ' : 'Lấy: '}
        {sources
          .map((s) => (s.batchId ? `${s.batchId} (HSD ${shortDate(s.expiry)}) ${pickAmount(product, s.amount)}` : `THIẾU ${pickAmount(product, s.amount)}`))
          .join(' + ')}
      </div>
    )
  return (
    <div className="mt-1 flex flex-col items-start gap-0.5 text-xs text-ink-muted">
      {sources.map((s) =>
        s.batchId ? (
          <p key={s.batchId}>
            {item.suggested && <span className="italic">Gợi ý: </span>}
            Lấy từ lần nhập <span className="num font-medium text-ink">{s.batchId}</span> · HSD <span className="num">{shortDate(s.expiry)}</span> — <span className="num font-medium text-ink">{pickAmount(product, s.amount)}</span>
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

const Box = () => <span className="inline-block size-3 border border-ink mr-1.5 align-middle" />

export function SlotTag({ slot }) {
  if (!slot) return <span className="text-ink-subtle text-xs">—</span>
  return <Badge tone="neutral" dot={false} className="num">{slot}</Badge>
}
