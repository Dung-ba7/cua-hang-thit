import { Badge, MaterialIcon, Money, unitLabel } from '@/components/ui'
import { minOptionPrice, PRODUCT_TYPES } from '../mocks'

/** Nhãn loại sản phẩm: Thịt cắt / Sơ chế sẵn / Set / combo */
export function TypeBadge({ type }) {
  const t = PRODUCT_TYPES[type]
  if (!t) return null
  return (
    <Badge tone={t.tone} dot={false}>
      <MaterialIcon name={t.icon} className="size-3.5" /> {t.short}
    </Badge>
  )
}

/** Giá hiển thị: "từ 49.000 ₫" (thấp nhất trong các quy cách) cho hàng cắt, "89.000 ₫/khay" cho sơ chế sẵn / combo */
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
