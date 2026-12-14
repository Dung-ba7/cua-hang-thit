// Giỏ hàng: dòng hàng (giá thường / giá tốt), kiểm tra tồn, tạm tính & tiến độ miễn phí giao.
// Giá và tồn kho do BE tính (POST /api/storefront/cart/quote — xem lib/useCartQuote.js). Trong lúc chờ BE trả kết quả mới
// (vừa đổi số lượng) màn hình tạm tính bằng dữ liệu catalog để phản hồi ngay; nút đặt hàng chỉ mở khi BE xác nhận đủ hàng.
import { Link } from 'react-router-dom'
import { ShoppingBag, Trash2, Flame, Clock3, Truck, ArrowRight, Tag } from 'lucide-react'
import { Badge, Button, Card, EmptyState, Notice, Price, ProductImage, QtyStepper, SectionTitle, clsx } from '@/components/ui'
import { StorageTag } from '@/components/shop'
import { useCart, setQty, removeLine, cartTotals, cartCount } from '@/lib/cart'
import { useCartQuote } from '@/lib/useCartQuote'
import { useCustomer } from '@/lib/session'
import { daysLeft } from '@/lib/clock'
import { money, expiryLabel } from '@/lib/format'
import { productOf, lineLabel, unitPrice, lineAmount, lineBaseAmount } from '@/lib/catalog'
import { FREE_SHIP_FROM } from '@/mocks/shop'

const productLink = (line) => `/san-pham/${line.productId}${line.deal ? `?gia-tot=${line.deal.pct}` : ''}`

/** Tên ngắn của dòng thiếu hàng để nêu trong thông báo */
const shortageName = (s) => {
  const name = s.productName ?? s.sku
  if (!s.dealPct) return name
  return s.status === 'ok' ? name : s.maxQty <= 0 ? `${name} (giá tốt −${s.dealPct}% — đã hết suất)` : `${name} (giá tốt −${s.dealPct}%)`
}

/** ql = dòng kết quả BE (nếu có); fresh = kết quả BE khớp giỏ hiện tại */
function CartLine({ line, ql, fresh }) {
  const p = productOf(line.productId)
  const max = ql ? ql.maxQty : 99
  const bad = fresh && ql && ql.status !== 'ok'
  const unit = fresh && ql ? ql.unitPrice : unitPrice(line)
  const amount = fresh && ql ? ql.lineAmount : lineAmount(line)
  const baseAmount = fresh && ql ? ql.lineBaseAmount : lineBaseAmount(line)
  const base = line.deal ? (fresh && ql ? ql.basePrice : unitPrice({ ...line, deal: undefined })) : undefined
  // hạn của suất giá tốt: ưu tiên số liệu DB (BE); chưa có BE thì tạm tính theo đồng hồ catalog/mock
  const left = ql ? ql.dealDaysLeft : line.deal ? (line.deal.daysLeft ?? daysLeft(line.deal.expiry)) : null
  const expiry = ql?.dealExpiry ?? line.deal?.expiry
  const label = p ? lineLabel(line) : [ql?.productName, ql?.optionLabel, line.prep].filter(Boolean).join(' · ') || line.productId

  return (
    <li className="flex gap-3 py-4 sm:gap-4">
      <Link to={productLink(line)} className="shrink-0">
        <ProductImage product={p} className="size-20 rounded-lg sm:size-24" iconClass="size-9" />
      </Link>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex items-start justify-between gap-2">
          <Link to={productLink(line)} className="font-semibold leading-snug text-ink hover:text-primary">{label}</Link>
          <button
            type="button"
            onClick={() => removeLine(line.key)}
            aria-label={`Xóa ${p?.name ?? ql?.productName ?? 'sản phẩm'} khỏi giỏ`}
            className="-mr-1 shrink-0 rounded-md p-1.5 text-ink-subtle hover:bg-danger-soft hover:text-danger"
          >
            <Trash2 className="size-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {line.deal && <Badge tone="deal"><Flame className="size-3" /> Giá tốt −{line.deal.pct}%</Badge>}
          {line.deal && left != null && (
            <span className={clsx('inline-flex items-center gap-1 text-xs font-medium', left <= 0 ? 'text-danger' : 'text-warning')}>
              <Clock3 className="size-3.5" /> {left < 0 ? 'Đã quá hạn bán' : expiryLabel(expiry, left)}
            </span>
          )}
          {!line.deal && p && <StorageTag storage={p.storage} />}
        </div>

        <Price amount={unit} base={base} size="sm" />

        <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
          <QtyStepper size="sm" value={line.qty} max={max} onChange={(q) => setQty(line.key, q)} />
          <div className="text-right">
            <p className="num font-bold text-ink">{money(amount)}</p>
            {line.deal && <p className="num text-xs text-ink-subtle line-through">{money(baseAmount)}</p>}
          </div>
        </div>

        {bad && <p className="text-xs font-medium text-danger">{ql.message}</p>}
      </div>
    </li>
  )
}

export default function Cart() {
  const lines = useCart()
  const { quote, loading, error } = useCartQuote(lines)
  const me = useCustomer()

  if (!lines.length) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10">
        <SectionTitle title="Giỏ hàng" />
        <Card>
          <EmptyState
            icon={ShoppingBag}
            title="Giỏ hàng đang trống"
            description="Chọn thịt tươi cắt theo yêu cầu hoặc săn hàng giá tốt hôm nay nhé."
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Button to="/san-pham">Xem sản phẩm</Button>
                <Button to="/gia-tot" variant="soft"><Flame className="size-4" /> Giá tốt hôm nay</Button>
              </div>
            }
          />
        </Card>
      </div>
    )
  }

  const fresh = !!quote && !loading && !error
  const byKey = new Map((quote?.lines ?? []).map((l) => [l.key, l]))
  const shortages = fresh ? quote.shortages : []
  const names = [...new Set(shortages.map(shortageName))]
  const local = cartTotals(lines)
  const subtotal = fresh ? quote.totals.subtotal : local.subtotal
  const saving = fresh ? quote.totals.saving : local.saving
  const freeShipFrom = quote?.totals.freeShipFrom || FREE_SHIP_FROM
  const gap = Math.max(0, freeShipFrom - subtotal)
  const progress = Math.min(100, Math.round((subtotal / freeShipFrom) * 100))
  const canCheckout = fresh && quote.canCheckout

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:py-10">
      <SectionTitle title="Giỏ hàng" subtitle={`${cartCount(lines)} sản phẩm`} />

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-4">
          {error && (
            <Notice tone="danger" title="Chưa kiểm tra được tồn kho">
              {error}. Giá hiển thị chỉ là tạm tính — bạn chưa thể đặt hàng cho tới khi kiểm tra lại được.
            </Notice>
          )}
          {shortages.length > 0 && (
            <Notice tone="danger" title="Một số sản phẩm không đủ hàng">
              {names.join(', ')}. Vui lòng giảm số lượng hoặc xóa khỏi giỏ để tiếp tục đặt hàng.
            </Notice>
          )}
          <Card className="px-4 sm:px-5">
            <ul className="divide-y divide-line">
              {lines.map((l) => <CartLine key={l.key} line={l} ql={byKey.get(l.key)} fresh={fresh} />)}
            </ul>
          </Card>
          <Link to="/san-pham" className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
            ← Tiếp tục mua sắm
          </Link>
        </div>

        <Card className="space-y-4 p-4 sm:p-5 lg:sticky lg:top-40">
          <h2 className="text-lg font-bold">Tóm tắt đơn hàng</h2>
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-ink-muted">Tạm tính</dt>
              <dd className="num font-semibold">{money(subtotal)}</dd>
            </div>
            {saving > 0 && (
              <div className="-mt-1 flex items-center gap-1 text-xs text-fresh">
                <Tag className="size-3.5 shrink-0" /> Tạm tính đã gồm giảm giá tốt {money(saving)}
              </div>
            )}
          </dl>

          <div className="rounded-lg bg-cream p-3">
            {gap > 0 ? (
              <p className="flex items-start gap-2 text-sm text-ink">
                <Truck className="mt-0.5 size-4 shrink-0 text-primary" />
                <span>Mua thêm <b className="num">{money(gap)}</b> để được miễn phí giao</span>
              </p>
            ) : (
              <p className="flex items-start gap-2 text-sm font-medium text-fresh">
                <Truck className="mt-0.5 size-4 shrink-0" /> Đơn của bạn được miễn phí giao hàng
              </p>
            )}
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-white">
              <div className={clsx('h-full rounded-full transition-all', gap > 0 ? 'bg-primary' : 'bg-fresh')} style={{ width: `${progress}%` }} />
            </div>
          </div>

          <p className="text-xs text-ink-subtle">
            Phí giao tính ở bước đặt hàng theo khu vực (miễn phí khi nhận tại cửa hàng). Mã giảm giá nhập ở bước tiếp theo.
          </p>

          {canCheckout ? (
            <Button block size="lg" to={me ? '/thanh-toan' : '/dang-nhap?next=/thanh-toan'}>
              Tiến hành đặt hàng <ArrowRight className="size-4" />
            </Button>
          ) : (
            <Button block size="lg" disabled>{loading ? 'Đang kiểm tra tồn kho…' : 'Tiến hành đặt hàng'}</Button>
          )}
        </Card>
      </div>
    </div>
  )
}
