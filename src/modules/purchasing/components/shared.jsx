import clsx from 'clsx'
import { Star } from 'lucide-react'
import { StatusBadge, Progress } from '@/components/ui'
import { number, weight } from '@/lib/format'
import { productOf } from '@/mocks/data'
import { PO_STATUS, isWeighed } from '../mocks'

const UNIT_NAME = { tray: 'khay', pack: 'gói', portion: 'phần' }

/** Tên đơn vị nhập: kg cho hàng cân, còn lại khay/gói/phần */
export const unitName = (productId) => (isWeighed(productId) ? 'kg' : UNIT_NAME[productOf(productId)?.unit] ?? 'đv')

/** Hiển thị lượng: gram → "1,25 kg"; đơn vị → "40 khay" */
export function Qty({ productId, value, className }) {
  if (value == null) return <span className={clsx('num text-ink-subtle', className)}>—</span>
  return <span className={clsx('num whitespace-nowrap', className)}>{isWeighed(productId) ? weight(value) : `${number(value)} ${unitName(productId)}`}</span>
}

/** Chuỗi lượng dạng text (dùng trong toast/ghi chú) */
export const qtyText = (productId, value) => (isWeighed(productId) ? weight(value) : `${number(value)} ${unitName(productId)}`)

/** Chuyển giá trị nhập (kg hoặc đơn vị) → gram/đơn vị; null nếu rỗng */
export const parseQty = (productId, str) => {
  if (str === '' || str == null) return null
  const n = Number(String(str).replace(',', '.'))
  if (Number.isNaN(n)) return null
  return isWeighed(productId) ? Math.round(n * 1000) : Math.round(n)
}

/** Ngược lại: gram/đơn vị → chuỗi hiển thị trong ô nhập */
export const qtyInput = (productId, v) => (v == null ? '' : isWeighed(productId) ? String(v / 1000) : String(v))

export function Rating({ value, className }) {
  return (
    <span className={clsx('inline-flex items-center gap-1', className)} title={`${number(value, 1)} / 5`}>
      <Star className="size-3.5 fill-warning text-warning" />
      <span className="num text-sm font-medium">{number(value, 1)}</span>
    </span>
  )
}

export const PoStatusBadge = ({ status }) => <StatusBadge map={PO_STATUS} value={status} />

/** Tiến độ nhận theo số dòng đã nhận */
export function PoProgress({ po }) {
  if (po.status === 'draft' || po.status === 'cancelled') return <span className="text-xs text-ink-subtle">—</span>
  const done = po.lines.filter((l) => l.received != null).length
  const tone = done === po.lines.length ? 'fresh' : done ? 'warning' : 'info'
  return (
    <div className="w-28">
      <div className="flex justify-between text-[11px] text-ink-muted mb-1">
        <span>Đã nhận</span>
        <span className="num">
          {done}/{po.lines.length}
        </span>
      </div>
      <Progress value={done} max={po.lines.length} tone={tone} />
    </div>
  )
}
