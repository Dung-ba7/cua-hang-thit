import clsx from 'clsx'
import { Globe, Printer } from 'lucide-react'
import { Badge, Button, Modal, Money, StatusBadge } from '@/components/ui'
import { ORDER_STATUS, PAYMENT_STATUS, DELIVERY_STATUS, CHANNELS, orderTotal, productOf } from '@/mocks/data'
import { useSession } from '@/lib/session'
import { pickAmount, pickSources, shortDate } from '../mocks'
import { InvoiceSheet } from './InvoiceSheet'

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

/**
 * Xem trước hóa đơn. Chưa xuất: bấm "Xuất và in" để Backend cấp số rồi mở trang in.
 * Đã xuất: hiện số hóa đơn và cho in lại (in lại không cấp số mới).
 */
export function PrintModal({ open, onClose, order, invoice, busy, onPrint }) {
  const { store } = useSession()
  if (!order) return null
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={invoice ? 'Hóa đơn đã xuất' : 'Xem trước hóa đơn'}
      subtitle={invoice ? 'Đã có số hóa đơn — in lại không cấp số mới.' : 'Đơn này chưa xuất hóa đơn. Bấm "Xuất và in" để cấp số hóa đơn.'}
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Đóng
          </Button>
          <Button icon={Printer} loading={busy} disabled={busy} onClick={onPrint}>
            {invoice ? 'In lại' : 'Xuất và in'}
          </Button>
        </>
      }
    >
      <InvoiceSheet order={order} store={store} invoice={invoice} />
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
