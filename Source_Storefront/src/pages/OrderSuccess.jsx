// Đặt hàng thành công: tóm tắt đơn + hướng dẫn thanh toán (VietQR mô phỏng / COD).
import { useEffect } from 'react'
import { Link, useParams } from 'react-router-dom'
import { QRCodeSVG } from 'qrcode.react'
import { CheckCircle2, Copy, PackageSearch, ShoppingBag, Banknote, QrCode, Info, User } from 'lucide-react'
import { Button, Card, EmptyState, Notice, useToast } from '@/components/ui'
import { MaterialIcon } from '@/components/MaterialIcon'
import { PaymentBadge, StatusBadge } from '@/components/shop'
import { useOrders, orderTotal, orderSubtotal, markPaid, fetchOrderByCode } from '@/lib/orders'
import { useCustomer } from '@/lib/session'
import { money, dayMonth, normalizePhone } from '@/lib/format'
import { lineLabel, lineAmount, productOf } from '@/lib/catalog'
import { store } from '@/mocks/catalog'
import { BANK, PAY_METHODS } from '@/mocks/shop'

const fmtPhone = (p) => normalizePhone(p).replace(/^(\d{4})(\d{3})(\d+)$/, '$1 $2 $3')

function CopyButton({ text, what }) {
  const toast = useToast()
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      toast({ title: `Đã sao chép ${what}`, description: text })
    } catch {
      toast({ title: 'Không sao chép được', description: 'Vui lòng chép thủ công.', tone: 'danger' })
    }
  }
  return (
    <button type="button" onClick={copy} aria-label={`Sao chép ${what}`} className="rounded-md p-1.5 text-ink-subtle hover:bg-canvas hover:text-primary">
      <Copy className="size-4" />
    </button>
  )
}

function Row({ label, value, copy, what, strong }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2">
      <dt className="text-sm text-ink-muted">{label}</dt>
      <dd className="flex items-center gap-1 text-right">
        <span className={strong ? 'num font-bold text-primary' : 'num font-semibold'}>{value}</span>
        {copy && <CopyButton text={copy} what={what} />}
      </dd>
    </div>
  )
}

function Info2({ label, children }) {
  return (
    <div>
      <p className="text-xs text-ink-subtle">{label}</p>
      <div className="mt-0.5 font-semibold text-ink">{children}</div>
    </div>
  )
}

export default function OrderSuccess() {
  const { id } = useParams()
  const orders = useOrders()
  const me = useCustomer()
  const toast = useToast()
  const order = orders.find((o) => o.id === id)

  useEffect(() => {
    if (id) fetchOrderByCode(id)
  }, [id])

  if (!order) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-10">
        <Card>
          <EmptyState
            icon={PackageSearch}
            title="Không tìm thấy đơn hàng"
            description="Mã đơn không đúng hoặc đơn đã bị xóa khỏi trình duyệt này."
            action={<Button to="/tra-cuu-don">Tra cứu đơn</Button>}
          />
        </Card>
      </div>
    )
  }

  const total = orderTotal(order)
  const phone = normalizePhone(order.customer.phone)
  const unpaid = order.payment === 'unpaid' && order.status !== 'cancelled'
  const pickup = order.fulfillment === 'pickup'

  return (
    <div className="mx-auto max-w-3xl space-y-5 px-4 py-6 sm:py-10">
      {/* Tiêu đề */}
      <Card className="overflow-hidden">
        <div className="flex flex-col items-center gap-2 bg-fresh-soft px-5 py-7 text-center">
          <CheckCircle2 className="size-14 text-fresh" />
          <h1 className="text-2xl font-bold">Đặt hàng thành công!</h1>
          <p className="flex items-center gap-1 text-ink-muted">
            Mã đơn <span className="num font-bold text-ink">{order.id}</span>
            <CopyButton text={order.id} what="mã đơn" />
          </p>
          <p className="max-w-md text-sm text-ink-muted">Cửa hàng sẽ xác nhận đơn trong ít phút. Bạn có thể theo dõi trạng thái đơn bất cứ lúc nào.</p>
        </div>
        <div className="grid grid-cols-2 gap-4 p-5 sm:grid-cols-4">
          <Info2 label="Hình thức">{pickup ? 'Nhận tại cửa hàng' : 'Giao tận nơi'}</Info2>
          <Info2 label={pickup ? 'Giờ nhận' : 'Giờ giao'}>
            <span className="num">{dayMonth(`${order.date}T12:00:00`)} · {order.slot}</span>
          </Info2>
          <Info2 label="Tổng thanh toán"><span className="num text-primary">{money(total)}</span></Info2>
          <Info2 label="Trạng thái"><StatusBadge status={order.status} /></Info2>
        </div>
      </Card>

      {/* Thanh toán */}
      {order.status === 'cancelled' ? (
        <Notice tone="neutral" title="Đơn đã hủy">{order.cancelReason}</Notice>
      ) : order.payment === 'paid' ? (
        <Notice tone="fresh" icon={CheckCircle2} title="Đã nhận thanh toán">
          Cảm ơn bạn! Đơn {order.id} đã được ghi nhận thanh toán {money(total)}.
        </Notice>
      ) : order.payMethod === 'vietqr' && unpaid ? (
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 text-lg font-bold"><QrCode className="size-5 text-primary" /> Chuyển khoản VietQR</h2>
            <PaymentBadge payment={order.payment} />
          </div>
          <div className="grid items-center gap-6 sm:grid-cols-[auto_1fr]">
            <div className="mx-auto rounded-xl border border-line bg-white p-3">
              <QRCodeSVG value={`VIETQR|${BANK.bin}|${BANK.account.replace(/\s/g, '')}|${total}|${order.id}`} size={184} level="M" />
              <p className="mt-2 text-center text-xs text-ink-subtle">Quét bằng app ngân hàng</p>
            </div>
            <dl className="divide-y divide-line">
              <Row label="Ngân hàng" value={BANK.bank} />
              <Row label="Số tài khoản" value={BANK.account} copy={BANK.account.replace(/\s/g, '')} what="số tài khoản" />
              <Row label="Chủ tài khoản" value={BANK.holder} />
              <Row label="Số tiền" value={money(total)} copy={String(total)} what="số tiền" strong />
              <Row label="Nội dung" value={order.id} copy={order.id} what="nội dung chuyển khoản" />
            </dl>
          </div>
          <Notice tone="info" className="mt-4">Ghi đúng nội dung <b className="num text-ink">{order.id}</b> để đơn được xác nhận tự động. Đơn chỉ được chuẩn bị sau khi cửa hàng nhận tiền.</Notice>
          <Button block size="lg" variant="fresh" className="mt-4" onClick={() => {
            markPaid(order.id)
            toast({ title: 'Đã ghi nhận chuyển khoản', description: 'Cửa hàng sẽ đối soát và xác nhận đơn.' })
          }}>
            Tôi đã chuyển khoản
          </Button>
        </Card>
      ) : (
        <Notice tone="info" icon={Banknote} title={PAY_METHODS[order.payMethod]?.label ?? 'Thanh toán khi nhận hàng'}>
          {pickup
            ? `Vui lòng thanh toán ${money(total)} tại quầy khi nhận hàng (tiền mặt hoặc chuyển khoản).`
            : `Vui lòng chuẩn bị ${money(total)} tiền mặt hoặc chuyển khoản cho shipper khi nhận hàng.`}
        </Notice>
      )}

      {/* Tóm tắt dòng hàng */}
      <Card className="p-5">
        <h2 className="mb-3 font-bold">Sản phẩm</h2>
        <ul className="space-y-2 text-sm">
          {order.lines.map((l, i) => (
            <li key={i} className="flex items-start justify-between gap-3">
              <span className="min-w-0">
                <MaterialIcon name={productOf(l.productId)?.image ?? 'restaurant'} className="mr-0.5 size-4 align-[-0.2em]" />
                {lineLabel(l)} <span className="num text-ink-muted">×{l.qty}</span>
                {l.deal && <span className="ml-1.5 text-xs font-semibold text-warning">Giá tốt −{l.deal.pct}%</span>}
              </span>
              <span className="num shrink-0">{money(lineAmount(l))}</span>
            </li>
          ))}
        </ul>
        <dl className="mt-3 space-y-1.5 border-t border-line pt-3 text-sm">
          <div className="flex justify-between"><dt className="text-ink-muted">Tạm tính</dt><dd className="num">{money(orderSubtotal(order))}</dd></div>
          <div className="flex justify-between"><dt className="text-ink-muted">Phí giao</dt><dd className="num">{order.fee ? money(order.fee) : 'Miễn phí'}</dd></div>
          {order.discount > 0 && (
            <div className="flex justify-between text-fresh"><dt>Giảm giá{order.promo ? ` (${order.promo})` : ''}</dt><dd className="num">−{money(order.discount)}</dd></div>
          )}
          <div className="flex justify-between border-t border-line pt-2 font-bold"><dt>Tổng cộng</dt><dd className="num text-primary">{money(total)}</dd></div>
        </dl>
        <p className="mt-3 text-xs text-ink-subtle">
          {pickup ? `Nhận tại ${store.address}` : `Giao đến ${order.address}`} · {order.customer.name} · {fmtPhone(phone)}
        </p>
      </Card>

      {!me && (
        <Notice tone="neutral" icon={User}>
          <Link to="/dang-nhap?next=/tai-khoan" className="font-semibold text-primary hover:underline">Đăng nhập</Link> bằng số <b className="num text-ink">{fmtPhone(phone)}</b> để xem lại tất cả đơn hàng và lưu địa chỉ cho lần sau.
        </Notice>
      )}

      <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
        <Button size="lg" to={`/don-hang/${order.id}?sdt=${phone}`}><PackageSearch className="size-5" /> Theo dõi đơn</Button>
        <Button size="lg" variant="secondary" to="/san-pham"><ShoppingBag className="size-5" /> Tiếp tục mua sắm</Button>
      </div>
      <p className="flex items-center justify-center gap-1.5 text-center text-xs text-ink-subtle">
        <Info className="size-3.5" /> Cần hỗ trợ? Gọi hotline <a href={`tel:${store.hotline.replace(/\s/g, '')}`} className="font-semibold text-ink hover:text-primary">{store.hotline}</a>
      </p>
    </div>
  )
}
