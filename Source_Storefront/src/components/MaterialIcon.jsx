// Component icon Google Material Symbols (outlined, weight 400) — path data nằm ở lib/icons.js.
// `name` = tên symbol (vd: 'soup_kitchen'); kích thước qua className 'size-N' (mặc định size-5), màu kế thừa currentColor; tên lạ → null.
import clsx from 'clsx'
import { MATERIAL_ICON_PATHS } from '@/lib/icons'

export function MaterialIcon({ name, className, ...rest }) {
  const d = MATERIAL_ICON_PATHS[name]
  if (!d) return null
  return (
    <svg viewBox="0 -960 960 960" fill="currentColor" aria-hidden="true" className={clsx('inline-block size-5 shrink-0', className)} {...rest}>
      <path d={d} />
    </svg>
  )
}
