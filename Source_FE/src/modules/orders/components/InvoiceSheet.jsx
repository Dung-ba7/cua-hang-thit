// Nội dung hóa đơn bán hàng — dùng chung cho bản xem trước (PrintModal) và trang in (InvoicePrintPage).
// Khách, dòng hàng, tiền lấy từ đơn; số hóa đơn và ngày xuất lấy từ hóa đơn đã xuất (chưa xuất thì là bản xem trước).
import { Money } from '@/components/ui'
import { date, dateTime } from '@/lib/format'
import { lineAmount, orderTotal, productOf, unitPrice } from '@/mocks/data'
import { activeLines, FULFILLMENT, orderCustomer, paidAmount, PAY_METHODS } from '../mocks'

/** Tên một dòng trên hóa đơn: ưu tiên tên Backend trả về, thiếu thì tra dữ liệu mẫu */
const lineLabel = (line) =>
  [
    line.productName ?? productOf(line.productId)?.name ?? line.sku ?? line.productId,
    line.optionLabel,
    line.prep,
    line.deal && `Giá tốt −${line.deal.pct}%`,
  ]
    .filter(Boolean)
    .join(' · ')

export function InvoiceSheet({ order, store, invoice }) {
  const customer = order.customer?.name ? order.customer : orderCustomer(order)
  const lines = activeLines(order)
  const subtotal = order.subtotal ?? lines.reduce((sum, l) => sum + lineAmount(l), 0)
  const total = orderTotal(order)
  const paid = paidAmount(order)
  const balance = total - paid
  const voided = invoice?.status === 'voided'

  return (
    <div className="relative space-y-3 rounded-md border border-line bg-white p-5 text-xs font-mono">
      {voided && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
          <span className="-rotate-12 border-2 border-danger px-4 py-1 font-sans text-2xl font-bold tracking-widest text-danger">ĐÃ HỦY</span>
        </div>
      )}
      <div className="space-y-0.5 text-center">
        <p className="font-sans text-sm font-bold">{store?.name}</p>
        <p className="text-ink-muted">{store?.address}</p>
        {store?.phone && <p className="text-ink-muted">Điện thoại: {store.phone}</p>}
        <p className="pt-2 font-sans text-sm font-semibold">HÓA ĐƠN BÁN HÀNG</p>
        <p>
          Số hóa đơn: <span className="font-semibold">{invoice?.code ?? 'chưa xuất'}</span>
        </p>
        <p>Ngày xuất: {invoice ? dateTime(invoice.issuedAt) : '—'}</p>
        {invoice?.issuedBy && <p>Người xuất: {invoice.issuedBy}</p>}
        {voided && <p className="font-semibold text-danger">Đã vô hiệu lúc {dateTime(invoice.voidedAt)}</p>}
      </div>
      <div className="space-y-0.5 border-t border-dashed border-line pt-2">
        <p>Khách hàng: {customer.name}</p>
        <p>Số điện thoại: {customer.phone}</p>
        <p>
          Nhận hàng: {FULFILLMENT[order.fulfillment]}
          {order.date && ` · ${date(order.date)}`}
          {order.slot && ` · ${order.slot}`}
        </p>
        {order.address && <p>Địa chỉ: {order.address}</p>}
      </div>
      <table className="w-full border-t border-dashed border-line">
        <thead>
          <tr className="text-ink-muted">
            <th className="py-1 text-left font-normal">Sản phẩm</th>
            <th className="py-1 text-right font-normal">SL</th>
            <th className="py-1 pl-2 text-right font-normal">Đơn giá</th>
            <th className="py-1 pl-2 text-right font-normal">T.tiền</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((l, i) => (
            <tr key={l.orderItemId ?? i} className="align-top">
              <td className="py-1 pr-2">{lineLabel(l)}</td>
              <td className="whitespace-nowrap py-1 text-right">x{l.qty ?? 1}</td>
              <td className="whitespace-nowrap py-1 pl-2 text-right">
                <Money value={unitPrice(l)} />
              </td>
              <td className="whitespace-nowrap py-1 pl-2 text-right">
                <Money value={lineAmount(l)} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="space-y-0.5 border-t border-dashed border-line pt-2">
        <p className="flex justify-between">
          <span>Tạm tính</span>
          <Money value={subtotal} />
        </p>
        <p className="flex justify-between">
          <span>Phí giao hàng</span>
          <Money value={order.fee ?? 0} />
        </p>
        {(order.discount ?? 0) > 0 && (
          <p className="flex justify-between">
            <span>Giảm giá</span>
            <span>
              −<Money value={order.discount} />
            </span>
          </p>
        )}
        <p className="flex justify-between text-sm font-bold">
          <span>TỔNG CỘNG</span>
          <Money value={total} />
        </p>
        <p className="flex justify-between">
          <span>Đã thanh toán ({PAY_METHODS[order.payMethod]})</span>
          <Money value={paid} />
        </p>
        {balance !== 0 && (
          <p className="flex justify-between">
            <span>{balance > 0 ? 'Còn phải thu' : 'Còn phải hoàn khách'}</span>
            <Money value={Math.abs(balance)} />
          </p>
        )}
      </div>
      <p className="text-center font-sans text-ink-muted">Cảm ơn quý khách — FreshMeat</p>
    </div>
  )
}
