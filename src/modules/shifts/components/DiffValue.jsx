import clsx from 'clsx'
import { money } from '@/lib/format'

/** Chênh lệch tiền: xanh = khớp, đỏ = thiếu, cam = thừa (kèm chữ cho trình đọc màn hình) */
export default function DiffValue({ value, className }) {
  if (value == null) return <span className={clsx('text-ink-subtle', className)}>—</span>
  return (
    <span className={clsx('num font-semibold whitespace-nowrap', value === 0 ? 'text-fresh' : value < 0 ? 'text-danger' : 'text-warning', className)}>
      {value > 0 ? '+' : ''}
      {money(value)}
      <span className="sr-only">{value === 0 ? ' khớp' : value < 0 ? ' thiếu' : ' thừa'}</span>
    </span>
  )
}
