// Đặt hàng thành công: tải đơn thật từ SQL Server + hiển thị mã VietQR PayOS (hoặc QR giả lập khi dev) & đối soát thanh toán.
import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { QRCodeSVG } from 'qrcode.react'
import { CheckCircle2, Copy, ExternalLink, PackageSearch, RefreshCw, ShoppingBag, Banknote, QrCode, Info, User } from 'lucide-react'
import { Badge, Button, Card, EmptyState, Notice, useToast } from '@/components/ui'
import { MaterialIcon } from '@/components/MaterialIcon'
import { PaymentBadge, StatusBadge } from '@/components/shop'
import { api } from '@/lib/api'
import { useOrders, orderLineAmount, orderLineLabel, orderTotal, orderSubtotal, markPaid, upsertServerOrder } from '@/lib/orders'
import { useCustomer } from '@/lib/session'
import { money, dayMonth, normalizePhone } from '@/lib/format'
import { productOf } from '@/lib/catalog'
import { products, store as fallbackStore } from '@/mocks/catalog'
import { BANK, PAY_METHODS } from '@/mocks/shop'

const fmtPhone = (p) => normalizePhone(p).replace(/^(\d{4})(\d{3})(\d+)$/, '$1 $2 $3')
const fmtAccount = (s) => String(s ?? '').replace(/(\d{4})(?=\d)/g, '$1 ').trim()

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
  const location = useLocation()
  const localOrders = useOrders()
  const me = useCustomer()
  const toast = useToast()

  const [srvOrder, setSrvOrder] = useState(() => location.state?.initialOrder ?? null)
  const [paymentInfo, setPaymentInfo] = useState(() => location.state?.initialPayment ?? null)
  const [payosConfigured, setPayosConfigured] = useState(false)
  const [payosErr, setPayosErr] = useState(() => location.state?.payosError ?? '')
  const [loading, setLoading] = useState(() => !location.state?.initialOrder)
  const [syncing, setSyncing] = useState(false)
  const [refreshingQr, setRefreshingQr] = useState(false)

  const fetchOrder = useCallback(
    async (silent = false) => {
      if (!id) return null
      if (!silent) setLoading(true)
      try {
        const res = await api.get(`/storefront/orders/${encodeURIComponent(id)}`)
        setSrvOrder(res.order)
        setPayosConfigured(Boolean(res.payosConfigured))
        setPaymentInfo((prev) => (prev?.mode === 'payos' ? prev : res.fallbackBank))
        upsertServerOrder(res.order)
        return res
      } catch {
        return null
      } finally {
        if (!silent) setLoading(false)
      }
    },
    [id],
  )

  // Tải đơn thật từ SQL Server khi mở trang hoặc F5
  useEffect(() => {
    let cancelled = false
    fetchOrder(Boolean(location.state?.initialOrder)).then(async (res) => {
      if (cancelled || !res) return
      const o = res.order
      if (
        res.payosConfigured &&
        o.paymentMethod === 'vietqr' &&
        o.paymentStatus === 'unpaid' &&
        o.status !== 'cancelled' &&
        location.state?.initialPayment?.mode !== 'payos'
      ) {
        try {
          const linkRes = await api.post(`/storefront/orders/${encodeURIComponent(o.orderCode)}/payos-link`)
          if (!cancelled && linkRes.payment) setPaymentInfo(linkRes.payment)
        } catch (e) {
          if (!cancelled) setPayosErr(e.message)
        }
      }
    })
    return () => {
      cancelled = true
    }
  }, [fetchOrder, location.state])

  // Tự động polling mỗi 4 giây khi đang chờ webhook PayOS thật
  useEffect(() => {
    if (!srvOrder || !payosConfigured) return
    if (srvOrder.paymentMethod !== 'vietqr' || srvOrder.paymentStatus !== 'unpaid' || srvOrder.status === 'cancelled') return

    const timer = setInterval(async () => {
      const res = await fetchOrder(true)
      if (res?.order?.paymentStatus === 'paid') {
        toast({ title: 'Đã nhận thanh toán VietQR!', description: `Đơn ${res.order.orderCode} đã được đối soát tự động.` })
      }
    }, 4000)

    return () => clearInterval(timer)
  }, [srvOrder, payosConfigured, fetchOrder, toast])

  // Tương thích ngược với các đơn mẫu cũ chỉ nằm trong localStorage (VD: DH-24120315)
  const legacyOrder = !srvOrder ? localOrders.find((o) => o.id === id) : null

  if (loading && !srvOrder && !legacyOrder) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 text-center text-sm text-ink-muted">
        Đang tải thông tin đơn hàng…
      </div>
    )
  }

  if (!srvOrder && !legacyOrder) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-10">
        <Card>
          <EmptyState
            icon={PackageSearch}
            title="Không tìm thấy đơn hàng"
            description="Mã đơn không đúng hoặc đơn hàng không tồn tại trên hệ thống."
            action={<Button to="/tra-cuu-don">Tra cứu đơn</Button>}
          />
        </Card>
      </div>
    )
  }

  // Chuẩn hóa dữ liệu hiển thị cho cả đơn từ SQL Server lẫn đơn mẫu localStorage cũ
  const view = srvOrder
    ? {
      isServer: true,
      code: srvOrder.orderCode,
      status: srvOrder.status,
      payMethod: srvOrder.paymentMethod,
      paymentStatus: srvOrder.paymentStatus,
      fulfillment: srvOrder.fulfillment,
      date: srvOrder.slotDate,
      slot: srvOrder.slotLabel,
      subtotal: srvOrder.subtotal,
      fee: srvOrder.shippingFee,
      discount: srvOrder.discount,
      total: srvOrder.total,
      promo: srvOrder.couponCode,
      cancelReason: srvOrder.cancelReason,
      address: srvOrder.addressText,
      customerName: srvOrder.receiverName,
      phone: normalizePhone(srvOrder.receiverPhone),
      storeAddress: srvOrder.store?.address ?? fallbackStore.address,
      lines: srvOrder.lines.map((l) => ({
        key: l.id ?? l.lineNum,
        image: products.find((p) => p.sku === l.sku)?.image ?? '🥩',
        label: l.label,
        qty: l.qty,
        dealPct: l.dealPct,
        amount: l.lineTotal,
      })),
    }
    : {
      isServer: false,
      code: legacyOrder.id,
      status: legacyOrder.status,
      payMethod: legacyOrder.payMethod,
      paymentStatus: legacyOrder.payment,
      fulfillment: legacyOrder.fulfillment,
      date: legacyOrder.date,
      slot: legacyOrder.slot,
      subtotal: orderSubtotal(legacyOrder),
      fee: legacyOrder.fee ?? 0,
      discount: legacyOrder.discount ?? 0,
      total: orderTotal(legacyOrder),
      promo: legacyOrder.promo,
      cancelReason: legacyOrder.cancelReason,
      address: legacyOrder.address,
      customerName: legacyOrder.customer.name,
      phone: normalizePhone(legacyOrder.customer.phone),
      storeAddress: fallbackStore.address,
      lines: legacyOrder.lines.map((l, i) => ({
        key: i,
        image: productOf(l.productId)?.image,
        label: orderLineLabel(l),
        qty: l.qty,
        dealPct: l.deal?.pct ?? null,
        amount: orderLineAmount(l, legacyOrder.id),
      })),
    }

  const unpaid = view.paymentStatus === 'unpaid' && view.status !== 'cancelled'
  const pickup = view.fulfillment === 'pickup'

  const isLivePayos = paymentInfo?.mode === 'payos' && Boolean(paymentInfo.qrCode)
  const bankName = isLivePayos ? 'VietQR PayOS' : (paymentInfo?.bankName ?? BANK.bank)
  const bankAccountRaw = (isLivePayos ? paymentInfo.accountNumber : (paymentInfo?.bankAccount ?? BANK.account)) ?? ''
  const bankHolder = isLivePayos ? paymentInfo.accountName : (paymentInfo?.bankHolder ?? BANK.holder)
  const transferDesc = isLivePayos ? (paymentInfo.description || view.code) : view.code
  const qrPayload = isLivePayos
    ? paymentInfo.qrCode
    : (paymentInfo?.qrValue ?? `VIETQR|${BANK.bin}|${bankAccountRaw.replace(/\s/g, '')}|${view.total}|${view.code}`)

  const handleConfirmPayment = async () => {
    if (!view.isServer) {
      markPaid(view.code)
      toast({ title: 'Đã ghi nhận chuyển khoản', description: 'Cửa hàng sẽ đối soát và xác nhận đơn.' })
      return
    }
    setSyncing(true)
    try {
      const res = await api.post(`/storefront/orders/${encodeURIComponent(view.code)}/payos-sync`)
      if (res.order) {
        setSrvOrder(res.order)
        upsertServerOrder(res.order)
      }
      if (res.synced || res.alreadyPaid) {
        toast({
          title: res.simulated ? 'Đã ghi nhận chuyển khoản (mô phỏng)' : 'Đã xác nhận thanh toán!',
          description: `Đơn ${view.code} đã cập nhật trạng thái Đã thanh toán vào hệ thống.`,
        })
      } else {
        toast({
          title: 'Chưa nhận được giao dịch',
          description: 'PayOS chưa báo nhận được khoản chuyển. Vui lòng chờ vài giây sau khi chuyển rồi thử lại.',
          tone: 'warning',
        })
      }
    } catch (e) {
      toast({ title: 'Không thể kiểm tra thanh toán', description: e.message, tone: 'danger' })
    } finally {
      setSyncing(false)
    }
  }

  const handleRefreshQr = async () => {
    if (!view.isServer) return
    setRefreshingQr(true)
    setPayosErr('')
    try {
      const res = await api.post(`/storefront/orders/${encodeURIComponent(view.code)}/payos-link`)
      if (res.payment) setPaymentInfo(res.payment)
      if (res.alreadyPaid && res.order) {
        setSrvOrder(res.order)
        upsertServerOrder(res.order)
      }
    } catch (e) {
      setPayosErr(e.message)
    } finally {
      setRefreshingQr(false)
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5 px-4 py-6 sm:py-10">
      {/* Tiêu đề */}
      <Card className="overflow-hidden">
        <div className="flex flex-col items-center gap-2 bg-fresh-soft px-5 py-7 text-center">
          <CheckCircle2 className="size-14 text-fresh" />
          <h1 className="text-2xl font-bold">Đặt hàng thành công!</h1>
          <p className="flex items-center gap-1 text-ink-muted">
            Mã đơn <span className="num font-bold text-ink">{view.code}</span>
            <CopyButton text={view.code} what="mã đơn" />
          </p>
          <p className="max-w-md text-sm text-ink-muted">Cửa hàng sẽ xác nhận đơn trong ít phút. Bạn có thể theo dõi trạng thái đơn bất cứ lúc nào.</p>
        </div>
        <div className="grid grid-cols-2 gap-4 p-5 sm:grid-cols-4">
          <Info2 label="Hình thức">{pickup ? 'Nhận tại cửa hàng' : 'Giao tận nơi'}</Info2>
          <Info2 label={pickup ? 'Giờ nhận' : 'Giờ giao'}>
            <span className="num">{dayMonth(`${view.date}T12:00:00`)} · {view.slot}</span>
          </Info2>
          <Info2 label="Tổng thanh toán"><span className="num text-primary">{money(view.total)}</span></Info2>
          <Info2 label="Trạng thái"><StatusBadge status={view.status} /></Info2>
        </div>
      </Card>

      {/* Thanh toán */}
      {view.status === 'cancelled' ? (
        <Notice tone="neutral" title="Đơn đã hủy">{view.cancelReason}</Notice>
      ) : view.paymentStatus === 'paid' ? (
        <Notice tone="fresh" icon={CheckCircle2} title="Đã nhận thanh toán">
          Cảm ơn bạn! Đơn {view.code} đã được ghi nhận thanh toán {money(view.total)}.
        </Notice>
      ) : view.payMethod === 'vietqr' && unpaid ? (
        <Card className="p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-lg font-bold">
              <QrCode className="size-5 text-primary" /> Chuyển khoản VietQR
              {isLivePayos ? <Badge tone="fresh">PayOS</Badge> : <Badge tone="neutral">Mô phỏng</Badge>}
            </h2>
            <PaymentBadge payment={view.paymentStatus} />
          </div>

          {payosErr && (
            <Notice tone="warning" className="mb-4">
              {payosErr}{' '}
              {payosConfigured && (
                <button type="button" onClick={handleRefreshQr} disabled={refreshingQr} className="ml-1 inline-flex items-center gap-1 font-semibold underline">
                  <RefreshCw className="size-3.5" /> {refreshingQr ? 'Đang tạo lại…' : 'Tạo lại mã PayOS'}
                </button>
              )}
            </Notice>
          )}

          <div className="grid items-center gap-6 sm:grid-cols-[auto_1fr]">
            <div className="mx-auto rounded-xl border border-line bg-white p-3">
              <QRCodeSVG value={qrPayload} size={184} level="M" />
              <p className="mt-2 text-center text-xs text-ink-subtle">
                {isLivePayos ? 'Quét bằng app ngân hàng' : 'Mã QR giả lập (không chuyển tiền thật)'}
              </p>
            </div>
            <dl className="divide-y divide-line">
              <Row label="Ngân hàng" value={bankName} />
              <Row label="Số tài khoản" value={fmtAccount(bankAccountRaw)} copy={bankAccountRaw.replace(/\s/g, '')} what="số tài khoản" />
              <Row label="Chủ tài khoản" value={bankHolder} />
              <Row label="Số tiền" value={money(view.total)} copy={String(view.total)} what="số tiền" strong />
              <Row label="Nội dung" value={transferDesc} copy={transferDesc} what="nội dung chuyển khoản" />
            </dl>
          </div>

          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <Button block size="lg" variant="fresh" disabled={syncing} onClick={handleConfirmPayment}>
              {syncing ? 'Đang xác nhận…' : 'Xác nhận chuyển khoản'}
            </Button>
            {isLivePayos && paymentInfo.checkoutUrl && (
              <a
                href={paymentInfo.checkoutUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-12 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-line bg-white px-4 text-sm font-semibold text-ink hover:bg-canvas"
              >
                Mở cổng PayOS <ExternalLink className="size-4" />
              </a>
            )}
          </div>
        </Card>
      ) : (
        <Notice tone="info" icon={Banknote} title={PAY_METHODS[view.payMethod]?.label ?? 'Thanh toán khi nhận hàng'}>
          {pickup
            ? `Vui lòng thanh toán ${money(view.total)} tại quầy khi nhận hàng (tiền mặt hoặc chuyển khoản).`
            : `Vui lòng chuẩn bị ${money(view.total)} tiền mặt hoặc chuyển khoản cho shipper khi nhận hàng.`}
        </Notice>
      )}

      {/* Tóm tắt dòng hàng */}
      <Card className="p-5">
        <h2 className="mb-3 font-bold">Sản phẩm</h2>
        <ul className="space-y-2 text-sm">
          {view.lines.map((l) => (
            <li key={l.key} className="flex items-start justify-between gap-3">
              <span className="min-w-0">
                <MaterialIcon name={l.image ?? 'restaurant'} className="mr-0.5 size-4 align-[-0.2em]" />
                {l.label} <span className="num text-ink-muted">×{l.qty}</span>
                {l.dealPct && <span className="ml-1.5 text-xs font-semibold text-warning">Giá tốt −{l.dealPct}%</span>}
              </span>
              <span className="num shrink-0">{money(l.amount)}</span>
            </li>
          ))}
        </ul>
        <dl className="mt-3 space-y-1.5 border-t border-line pt-3 text-sm">
          <div className="flex justify-between"><dt className="text-ink-muted">Tạm tính</dt><dd className="num">{money(view.subtotal)}</dd></div>
          <div className="flex justify-between"><dt className="text-ink-muted">Phí giao</dt><dd className="num">{view.fee ? money(view.fee) : 'Miễn phí'}</dd></div>
          {view.discount > 0 && (
            <div className="flex justify-between text-fresh"><dt>Giảm giá{view.promo ? ` (${view.promo})` : ''}</dt><dd className="num">−{money(view.discount)}</dd></div>
          )}
          <div className="flex justify-between border-t border-line pt-2 font-bold"><dt>Tổng cộng</dt><dd className="num text-primary">{money(view.total)}</dd></div>
        </dl>
        <p className="mt-3 text-xs text-ink-subtle">
          {pickup ? `Nhận tại ${view.storeAddress}` : `Giao đến ${view.address}`} · {view.customerName} · {fmtPhone(view.phone)}
        </p>
      </Card>

      {!me && (
        <Notice tone="neutral" icon={User}>
          <Link to="/dang-nhap?next=/tai-khoan" className="font-semibold text-primary hover:underline">Đăng nhập</Link> bằng số <b className="num text-ink">{fmtPhone(view.phone)}</b> để xem lại tất cả đơn hàng và lưu địa chỉ cho lần sau.
        </Notice>
      )}

      <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
        <Button size="lg" to={`/don-hang/${view.code}?sdt=${view.phone}`}><PackageSearch className="size-5" /> Theo dõi đơn</Button>
        <Button size="lg" variant="secondary" to="/san-pham"><ShoppingBag className="size-5" /> Tiếp tục mua sắm</Button>
      </div>
      <p className="flex items-center justify-center gap-1.5 text-center text-xs text-ink-subtle">
        <Info className="size-3.5" /> Cần hỗ trợ? Gọi hotline <a href={`tel:${fallbackStore.hotline.replace(/\s/g, '')}`} className="font-semibold text-ink hover:text-primary">{fallbackStore.hotline}</a>
      </p>
    </div>
  )
}
