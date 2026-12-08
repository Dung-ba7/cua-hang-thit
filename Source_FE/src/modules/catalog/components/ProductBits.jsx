import { Badge, Money, unitLabel } from '@/components/ui'
import { minOptionPrice, PRODUCT_TYPES } from '../mocks'

/** Nhãn loại sản phẩm: Thịt cắt / Đóng sẵn / Set / combo */
export function TypeBadge({ type }) {
  const t = PRODUCT_TYPES[type]
  if (!t) return null
  return (
    <Badge tone={t.tone} dot={false}>
      {t.icon} {t.short}
    </Badge>
  )
}

/** Giá hiển thị: "từ 49.000 ₫" (thấp nhất trong các quy cách) cho hàng cắt, "89.000 ₫/khay" cho đóng sẵn / combo */
export function ProductPrice({ product, strong }) {
  if (product.type === 'cut')
    return (
      <span className="whitespace-nowrap">
        <span className="text-xs text-ink-subtle">từ </span>
        <Money value={minOptionPrice(product)} strong={strong} />
      </span>
    )
  return (
    <span className="whitespace-nowrap">
      <Money value={product.price} strong={strong} />
      <span className="text-xs text-ink-subtle">{unitLabel(product.unit)}</span>
    </span>
  )
}
