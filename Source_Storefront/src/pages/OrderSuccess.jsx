// Trang sau khi đặt hàng:
// - Đơn COD hoặc VietQR đã thanh toán: hiển thị trạng thái "Đặt hàng thành công!".
// - Đơn VietQR đang chờ thanh toán ('pay_pending'): hiển thị trạng thái "Đơn hàng đang chờ thanh toán" cùng mã VietQR PayOS hoặc QR giả lập (TTL 5 phút, tự đổi mã khi hết hạn, tự hủy đơn sau 20 phút nếu chưa thanh toán).
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { QRCodeSVG } from 'qrcode.react'
import {
  AlertTriangle,
  Banknote,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Info,
  PackageSearch,
  QrCode,
  RefreshCw,
  ShoppingBag,
  User,
  XCircle,
} from 'lucide-react'
import { Badge, Button, Card, EmptyState, Notice, useToast } from '@/components/ui'
import { MaterialIcon } from '@/components/MaterialIcon'
import { PaymentBadge, StatusBadge } from '@/components/shop'
import { api } from '@/lib/api'
import { useOrders, orderLineAmount, orderLineLabel, orderTotal, orderSubtotal, markPaid, upsertServerOrder, cancelOrder } from '@/lib/orders'
import { useCustomer } from '@/lib/session'
import { money, dayMonth, normalizePhone } from '@/lib/format'
import { productOf } from '@/lib/catalog'
import { products, store as fallbackStore } from '@/mocks/catalog'
import { BANK, PAY_METHODS } from '@/mocks/shop'

const fmtPhone = (p) => normalizePhone(p).replace(/^(\d{4})(\d{3})(\d+)$/, '$1 $2 $3')
const fmtAccount = (s) => String(s ?? '').replace(/(\d{4})(?=\d)/g, '$1 ').trim()
const fmtCountdown = (sec) => {
  const s = Math.max(0, Math.floor(Number(sec) || 0))
  const m = Math.floor(s / 60)
  const r = s % 60
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`
}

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
  const [failingQr, setFailingQr] = useState(false)
  const [cancellingOrder, setCancellingOrder] = useState(false)

  // Mốc thời gian đếm ngược tính theo đồng hồ máy khách bù trừ từ remainingSeconds của SQL Server
  const [deadlines, setDeadlines] = useState({ qrAt: null, orderAt: null })
  const [nowMs, setNowMs] = useState(() => Date.now())
  const autoRotatingRef = useRef(false)
  const autoExpiringOrderRef = useRef(false)

  const syncPaymentFromResponse = useCallback((nextPayment) => {
    if (!nextPayment) return
    setPaymentInfo((prev) => {
      if (prev?.mode === 'payos' && nextPayment?.mode !== 'payos') return prev
      return nextPayment
    })
    if (nextPayment.mode === 'mock_qr' || nextPayment.mode === 'mock_qr_failed') {
      const base = Date.now()
      setDeadlines({
        qrAt: nextPayment.remainingSeconds != null ? base + Number(nextPayment.remainingSeconds) * 1000 : null,
        orderAt: nextPayment.orderRemainingSeconds != null ? base + Number(nextPayment.orderRemainingSeconds) * 1000 : null,
      })
      setNowMs(base)
      autoRotatingRef.current = false
    }
  }, [])

  // Khởi tạo deadline nếu đi từ Checkout sang qua location.state
  useEffect(() => {
    const initPay = location.state?.initialPayment
    if (initPay) syncPaymentFromResponse(initPay)
  }, [location.state, syncPaymentFromResponse])

  const fetchOrder = useCallback(
    async (silent = false) => {
      if (!id) return null
      if (!silent) setLoading(true)
      try {
        const res = await api.get(`/storefront/orders/${encodeURIComponent(id)}`)
        setSrvOrder(res.order)
        setPayosConfigured(Boolean(res.payosConfigured))
        syncPaymentFromResponse(res.payment ?? res.fallbackBank)
        upsertServerOrder(res.order)
        return res
      } catch {
        return null
      } finally {
        if (!silent) setLoading(false)
      }
    },
    [id, syncPaymentFromResponse],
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
          if (!cancelled && linkRes.payment) syncPaymentFromResponse(linkRes.payment)
        } catch (e) {
          if (!cancelled) setPayosErr(e.message)
        }
      }
    })
    return () => {
      cancelled = true
    }
  }, [fetchOrder, location.state, syncPaymentFromResponse])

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

  // Đồng hồ đếm ngược 1 giây cho QR giả lập (5 phút) & thời hạn giữ đơn (20 phút)
  const isMockWait =
    !payosConfigured &&
    srvOrder?.paymentMethod === 'vietqr' &&
    srvOrder?.status === 'pay_pending' &&
    srvOrder?.paymentStatus === 'unpaid'

  useEffect(() => {
    if (!isMockWait || (!deadlines.qrAt && !deadlines.orderAt)) return
    const timer = setInterval(() => {
      setNowMs(Date.now())
    }, 1000)
    return () => clearInterval(timer)
  }, [isMockWait, deadlines.qrAt, deadlines.orderAt])

  const qrLeftSec = deadlines.qrAt ? Math.max(0, Math.ceil((deadlines.qrAt - nowMs) / 1000)) : null
  const orderLeftSec = deadlines.orderAt ? Math.max(0, Math.ceil((deadlines.orderAt - nowMs) / 1000)) : null

  // Tự hủy đơn trên UI khi hết thời hạn giữ đơn (20 phút)
  useEffect(() => {
    if (!isMockWait || orderLeftSec === null || orderLeftSec > 0 || autoExpiringOrderRef.current) return
    autoExpiringOrderRef.current = true
    fetchOrder(true).then((res) => {
      if (res?.order?.status === 'cancelled') {
        toast({
          title: 'Đơn hàng đã tự hủy',
          description: 'Đã quá thời hạn thanh toán VietQR.',
          tone: 'danger',
        })
      }
      autoExpiringOrderRef.current = false
    })
  }, [isMockWait, orderLeftSec, fetchOrder, toast])

  // Tự động đổi sang mã QR mới khi mã QR hiện tại hết hạn 5 phút (và đơn vẫn còn hạn)
  useEffect(() => {
    if (
      !isMockWait ||
      paymentInfo?.mode !== 'mock_qr' ||
      qrLeftSec === null ||
      qrLeftSec > 0 ||
      (orderLeftSec !== null && orderLeftSec <= 0) ||
      autoRotatingRef.current ||
      refreshingQr
    ) {
      return
    }
    autoRotatingRef.current = true
    api
      .post(`/storefront/orders/${encodeURIComponent(srvOrder.orderCode)}/qr/refresh`)
      .then((res) => {
        if (res.order) {
          setSrvOrder(res.order)
          upsertServerOrder(res.order)
        }
        if (res.orderExpired) {
          toast({ title: 'Đơn hàng đã tự hủy', description: 'Đã quá thời hạn thanh toán VietQR.', tone: 'danger' })
        } else if (res.payment) {
          syncPaymentFromResponse(res.payment)
          toast({
            title: 'Mã QR cũ đã hết hạn (5 phút)',
            description: `Hệ thống đã tự động tạo mã QR mới (lần #${res.payment.attemptNo}).`,
          })
        }
      })
      .catch(() => {
        autoRotatingRef.current = false
      })
  }, [isMockWait, paymentInfo?.mode, qrLeftSec, orderLeftSec, refreshingQr, srvOrder?.orderCode, syncPaymentFromResponse, toast])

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
  const awaitingPayment = view.payMethod === 'vietqr' && view.status === 'pay_pending' && unpaid
  const pickup = view.fulfillment === 'pickup'

  const isLivePayos = paymentInfo?.mode === 'payos' && Boolean(paymentInfo.qrCode)
  const isMockQr = paymentInfo?.mode === 'mock_qr' && Boolean(paymentInfo.qrCode)
  const isMockFailed = paymentInfo?.mode === 'mock_qr_failed'
  const bankName = isLivePayos ? 'VietQR PayOS' : (paymentInfo?.bankName ?? BANK.bank)
  const bankAccountRaw = (isLivePayos ? paymentInfo.accountNumber : (paymentInfo?.bankAccount ?? BANK.account)) ?? ''
  const bankHolder = isLivePayos ? paymentInfo.accountName : (paymentInfo?.bankHolder ?? BANK.holder)
  const transferDesc = isLivePayos ? (paymentInfo.description || view.code) : (paymentInfo?.description || view.code)
  const qrPayload = isLivePayos
    ? paymentInfo.qrCode
    : (paymentInfo?.qrCode ?? paymentInfo?.qrValue ?? `VIETQR|${BANK.bin}|${bankAccountRaw.replace(/\s/g, '')}|${view.total}|${view.code}`)

  const handleConfirmPayment = async () => {
    if (!view.isServer) {
      markPaid(view.code)
      toast({ title: 'Đã ghi nhận chuyển khoản', description: 'Cửa hàng sẽ đối soát và xác nhận đơn.' })
      return
    }
    setSyncing(true)
    try {
      const payload = isMockQr ? { sessionId: paymentInfo.sessionId, qrPayload } : {}
      const res = await api.post(`/storefront/orders/${encodeURIComponent(view.code)}/payos-sync`, payload)
      if (res.order) {
        setSrvOrder(res.order)
        upsertServerOrder(res.order)
      }
      if (res.orderExpired) {
        toast({
          title: 'Đơn hàng đã tự hủy do quá hạn',
          description: res.message || 'Vui lòng đặt lại đơn mới.',
          tone: 'danger',
        })
      } else if (res.qrExpired) {
        if (res.payment) syncPaymentFromResponse(res.payment)
        toast({
          title: 'Mã QR vừa hết hạn',
          description: res.message || 'Hệ thống đã tạo mã QR mới, vui lòng xác nhận lại.',
          tone: 'warning',
        })
      } else if (res.synced || res.alreadyPaid) {
        toast({
          title: res.simulated ? 'Thanh toán VietQR thành công!' : 'Đã xác nhận thanh toán!',
          description: `Đơn ${view.code} đã chuyển sang trạng thái Đặt hàng thành công.`,
        })
      } else {
        toast({
          title: 'Chưa nhận được giao dịch',
          description: 'PayOS chưa báo nhận được khoản chuyển. Vui lòng chờ vài giây sau khi chuyển rồi thử lại.',
          tone: 'warning',
        })
      }
    } catch (e) {
      toast({ title: 'Không thể xác nhận thanh toán', description: e.message, tone: 'danger' })
      fetchOrder(true)
    } finally {
      setSyncing(false)
    }
  }

  const handleRefreshQr = async () => {
    if (!view.isServer) return
    setRefreshingQr(true)
    setPayosErr('')
    try {
      const endpoint = payosConfigured
        ? `/storefront/orders/${encodeURIComponent(view.code)}/payos-link`
        : `/storefront/orders/${encodeURIComponent(view.code)}/qr/refresh`
      const res = await api.post(endpoint)
      if (res.order) {
        setSrvOrder(res.order)
        upsertServerOrder(res.order)
      }
      if (res.orderExpired) {
        toast({ title: 'Đơn hàng đã quá hạn thanh toán', description: 'Đơn đã tự động hủy và hoàn kho.', tone: 'danger' })
      } else if (res.payment) {
        syncPaymentFromResponse(res.payment)
        if (!payosConfigured) {
          toast({ title: 'Đã đổi mã QR mới', description: `Mã QR lần #${res.payment.attemptNo} có hiệu lực 5 phút.` })
        }
      }
    } catch (e) {
      setPayosErr(e.message)
      toast({ title: 'Không đổi được mã QR', description: e.message, tone: 'danger' })
    } finally {
      setRefreshingQr(false)
    }
  }

  const handleSimulateFail = async () => {
    if (!view.isServer || !isMockQr) return
    setFailingQr(true)
    try {
      const res = await api.post(`/storefront/orders/${encodeURIComponent(view.code)}/qr/fail`, {
        sessionId: paymentInfo.sessionId,
        reason: 'Giao dịch thanh toán thất bại (mô phỏng ngân hàng từ chối)',
      })
      if (res.order) {
        setSrvOrder(res.order)
        upsertServerOrder(res.order)
      }
      if (res.payment) syncPaymentFromResponse(res.payment)
      toast({
        title: 'Thanh toán thất bại (mô phỏng)',
        description: 'Bạn có thể tạo mã QR mới để thử lại hoặc hủy đơn.',
        tone: 'danger',
      })
    } catch (e) {
      toast({ title: 'Không thể giả lập thất bại', description: e.message, tone: 'danger' })
    } finally {
      setFailingQr(false)
    }
  }

  const handleCancelUnpaid = async () => {
    if (!view.isServer) return
    setCancellingOrder(true)
    try {
      await cancelOrder(view.code, 'Đổi ý', 'Khách hủy khi chờ thanh toán VietQR')
      await fetchOrder(true)
      toast({ title: 'Đã hủy đơn hàng', description: `Đơn ${view.code} đã được hủy và hoàn tồn kho.` })
    } catch (e) {
      toast({ title: 'Không hủy được đơn', description: e.message, tone: 'danger' })
    } finally {
      setCancellingOrder(false)
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5 px-4 py-6 sm:py-10">
      {/* Tiêu đề theo trạng thái thực tế của đơn */}
      <Card className="overflow-hidden">
        {view.status === 'cancelled' ? (
          <div className="flex flex-col items-center gap-2 bg-danger-soft px-5 py-7 text-center">
            <XCircle className="size-14 text-danger" />
            <h1 className="text-2xl font-bold">Đơn hàng đã bị hủy</h1>
            <p className="flex items-center gap-1 text-ink-muted">
              Mã đơn <span className="num font-bold text-ink">{view.code}</span>
              <CopyButton text={view.code} what="mã đơn" />
            </p>
            <p className="max-w-md text-sm text-danger">{view.cancelReason || 'Đơn hàng đã hủy — tồn kho đã được hoàn lại.'}</p>
          </div>
        ) : awaitingPayment ? (
          <div className="flex flex-col items-center gap-2 bg-warning-soft px-5 py-7 text-center">
            <Clock className="size-14 text-warning" />
            <h1 className="text-2xl font-bold">Đơn hàng đang chờ thanh toán</h1>
            <p className="flex items-center gap-1 text-ink-muted">
              Mã đơn <span className="num font-bold text-ink">{view.code}</span>
              <CopyButton text={view.code} what="mã đơn" />
            </p>
            <p className="max-w-md text-sm text-ink-muted">
              Vui lòng quét mã VietQR bên dưới và nhấn <b>Xác nhận chuyển khoản</b> để hoàn tất đặt hàng.
              {orderLeftSec != null && (
                <span className="mt-1 block font-medium text-warning">
                  Đơn sẽ tự động hủy nếu chưa thanh toán sau <span className="num font-bold">{fmtCountdown(orderLeftSec)}</span>
                </span>
              )}
            </p>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2 bg-fresh-soft px-5 py-7 text-center">
            <CheckCircle2 className="size-14 text-fresh" />
            <h1 className="text-2xl font-bold">Đặt hàng thành công!</h1>
            <p className="flex items-center gap-1 text-ink-muted">
              Mã đơn <span className="num font-bold text-ink">{view.code}</span>
              <CopyButton text={view.code} what="mã đơn" />
            </p>
            <p className="max-w-md text-sm text-ink-muted">Cửa hàng sẽ xác nhận đơn trong ít phút. Bạn có thể theo dõi trạng thái đơn bất cứ lúc nào.</p>
          </div>
        )}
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
        <Notice tone="danger" icon={XCircle} title="Đơn đã hủy">
          {view.cancelReason || 'Đơn hàng đã bị hủy.'} Bạn có thể đặt lại đơn hàng mới bất cứ lúc nào.
        </Notice>
      ) : view.paymentStatus === 'paid' ? (
        <Notice tone="fresh" icon={CheckCircle2} title="Đã nhận thanh toán">
          Cảm ơn bạn! Đơn {view.code} đã được ghi nhận thanh toán {money(view.total)}.
        </Notice>
      ) : view.payMethod === 'vietqr' && unpaid ? (
        isMockFailed ? (
          <Card className="space-y-4 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-lg font-bold text-danger">
                <AlertTriangle className="size-5" /> Thanh toán VietQR thất bại
              </h2>
              <PaymentBadge payment={view.paymentStatus} />
            </div>
            <Notice tone="danger" title="Giao dịch chưa thành công">
              {paymentInfo.lastError || 'Giao dịch bị từ chối.'} Đơn hàng {view.code} vẫn đang được giữ trong{' '}
              <span className="num font-semibold">{orderLeftSec != null ? fmtCountdown(orderLeftSec) : 'thời hạn chờ'}</span> để bạn thử lại.
            </Notice>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button block size="lg" variant="primary" disabled={refreshingQr} onClick={handleRefreshQr}>
                <RefreshCw className="size-4" /> {refreshingQr ? 'Đang tạo mã mới…' : 'Tạo mã QR mới để thử lại'}
              </Button>
              <Button block size="lg" variant="danger" disabled={cancellingOrder} onClick={handleCancelUnpaid}>
                <XCircle className="size-4" /> {cancellingOrder ? 'Đang hủy đơn…' : 'Hủy đơn hàng'}
              </Button>
            </div>
          </Card>
        ) : (
          <Card className="p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex flex-wrap items-center gap-2 text-lg font-bold">
                <QrCode className="size-5 text-primary" /> Chuyển khoản VietQR
                {isLivePayos ? (
                  <Badge tone="fresh">PayOS</Badge>
                ) : (
                  <Badge tone="warning">QR giả lập{paymentInfo?.attemptNo ? ` · Lần #${paymentInfo.attemptNo}` : ''}</Badge>
                )}
              </h2>
              <div className="flex items-center gap-2">
                {isMockQr && qrLeftSec != null && (
                  <Badge tone={qrLeftSec <= 60 ? 'deal' : 'info'}>
                    <Clock className="size-3.5" /> Đổi mã sau <span className="num font-bold">{fmtCountdown(qrLeftSec)}</span>
                  </Badge>
                )}
                <PaymentBadge payment={view.paymentStatus} />
              </div>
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
                <QRCodeSVG value={qrPayload} size={200} level="M" />
                <p className="mt-2 max-w-[200px] text-center text-xs text-ink-subtle">
                  {isLivePayos
                    ? 'Quét bằng app ngân hàng'
                    : 'Mã QR giả lập chứa thông tin đơn hàng (hết hạn mỗi 5 phút)'}
                </p>
              </div>
              <dl className="divide-y divide-line">
                <Row label="Ngân hàng" value={bankName} />
                <Row label="Số tài khoản" value={fmtAccount(bankAccountRaw)} copy={bankAccountRaw.replace(/\s/g, '')} what="số tài khoản" />
                <Row label="Chủ tài khoản" value={bankHolder} />
                <Row label="Số tiền" value={money(view.total)} copy={String(view.total)} what="số tiền" strong />
                <Row label="Nội dung CK" value={transferDesc} copy={transferDesc} what="nội dung chuyển khoản" />
                {isMockQr && paymentInfo?.sessionId && (
                  <Row label="Mã phiên QR" value={paymentInfo.sessionId} copy={paymentInfo.sessionId} what="mã phiên QR" />
                )}
              </dl>
            </div>

            {isMockQr && paymentInfo?.qrData && (
              <details className="mt-4 rounded-lg border border-line bg-canvas p-3 text-xs">
                <summary className="cursor-pointer font-semibold text-ink">
                  Xem dữ liệu đơn hàng nhúng trong mã QR (đã ký HMAC-SHA256)
                </summary>
                <pre className="mt-2 overflow-x-auto whitespace-pre-wrap break-all font-mono text-[11px] text-ink-muted">
                  {JSON.stringify(paymentInfo.qrData, null, 2)}
                </pre>
              </details>
            )}

            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              <Button block size="lg" variant="fresh" disabled={syncing || refreshingQr || failingQr} onClick={handleConfirmPayment}>
                {syncing ? 'Đang xác nhận…' : 'Xác nhận chuyển khoản'}
              </Button>
              {isMockQr && (
                <Button size="lg" variant="secondary" disabled={syncing || refreshingQr || failingQr} onClick={handleRefreshQr}>
                  <RefreshCw className="size-4" /> {refreshingQr ? 'Đang đổi…' : 'Đổi mã QR mới'}
                </Button>
              )}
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

            {isMockQr && (
              <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                <Button block size="md" variant="danger" disabled={syncing || refreshingQr || failingQr} onClick={handleSimulateFail}>
                  <AlertTriangle className="size-4" /> {failingQr ? 'Đang giả lập…' : 'Giả lập thanh toán thất bại'}
                </Button>
                <Button size="md" variant="secondary" disabled={cancellingOrder || syncing} onClick={handleCancelUnpaid}>
                  <XCircle className="size-4" /> {cancellingOrder ? 'Đang hủy…' : 'Hủy đơn'}
                </Button>
              </div>
            )}
          </Card>
        )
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
          <Link to="/dang-nhap?next=/tai-khoan" className="font-semibold text-primary hover:underline">Đăng nhập</Link> bằng Gmail của tài khoản có số <b className="num text-ink">{fmtPhone(view.phone)}</b> để xem lại đơn hàng và lưu địa chỉ cho lần sau.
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
