import clsx from 'clsx'
import { money, number } from '@/lib/format'

/** Bảng màu biểu đồ theo DESIGN.md — màu mang nghĩa, không trang trí. */
export const C = {
  primary: '#B42318',
  fresh: '#0E9F6E',
  warning: '#DC6803',
  danger: '#D92D20',
  info: '#1570EF',
  cold: '#0BA5EC',
  neutral: '#A8A29E',
  grid: '#E7E5E4',
  ink: '#57534E',
}

/** 12500000 -> "12,5tr"; 1200000000 -> "1,2 tỷ"; 850000 -> "850k" */
export const vndShort = (v) => {
  if (v == null) return ''
  const a = Math.abs(v)
  if (a >= 1e9) return `${number(v / 1e9, 1)} tỷ`
  if (a >= 1e6) return `${number(v / 1e6, a >= 1e7 ? 0 : 1)}tr`
  if (a >= 1e3) return `${number(v / 1e3)}k`
  return number(v)
}

export const axis = { tick: { fontSize: 11, fill: C.ink }, tickLine: false, axisLine: false }
export const xAxis = { ...axis, axisLine: { stroke: C.grid } }
export const grid = { stroke: C.grid, vertical: false }
export const yLabel = (value) => ({ value, angle: -90, position: 'insideLeft', offset: 14, style: { fontSize: 11, fill: '#A8A29E', textAnchor: 'middle' } })
export const xLabel = (value) => ({ value, position: 'insideBottom', offset: -2, style: { fontSize: 11, fill: '#A8A29E' } })

/** Tooltip gọn: format = 'money' | 'number' | 'pct' | fn */
export function ChartTooltip({ active, payload, label, format = 'money', labelPrefix = '' }) {
  if (!active || !payload?.length) return null
  const fmt = typeof format === 'function' ? format : format === 'pct' ? (v) => `${number(v, 1)}%` : format === 'number' ? (v) => number(v) : money
  return (
    <div className="rounded-md border border-line bg-surface px-3 py-2 shadow-pop text-xs">
      {label != null && <p className="font-medium text-ink mb-1">{labelPrefix}{label}</p>}
      {payload.map((p) => (
        <div key={p.dataKey} className="flex items-center gap-2 py-0.5">
          <span className="size-2 rounded-full" style={{ background: p.payload?.color ?? p.color ?? p.payload?.fill }} />
          <span className="text-ink-muted">{p.name}</span>
          <span className="num ml-auto pl-4 font-medium text-ink">{fmt(p.value, p)}</span>
        </div>
      ))}
    </div>
  )
}

/** Chú giải tự dựng (gọn hơn Legend mặc định) */
export function LegendRow({ items, className }) {
  return (
    <div className={clsx('flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-muted', className)}>
      {items.map((it) => (
        <span key={it.label} className="inline-flex items-center gap-1.5">
          <span className={clsx(it.line ? 'h-0.5 w-4' : 'size-2.5 rounded-sm')} style={{ background: it.color, borderTop: it.dashed ? `2px dashed ${it.color}` : undefined, height: it.dashed ? 0 : undefined }} />
          {it.label}
        </span>
      ))}
    </div>
  )
}

/** Thanh tỷ trọng ngang trong bảng */
export function ShareBar({ value, max, color = C.primary, className }) {
  return (
    <div className={clsx('h-1.5 w-full rounded-full bg-canvas overflow-hidden', className)}>
      <div className="h-full rounded-full" style={{ width: `${max ? Math.min(100, (value / max) * 100) : 0}%`, background: color }} />
    </div>
  )
}

/** Bản đồ nhiệt đơn giản (hàng × cột) */
export function Heatmap({ rows, cols, values, color = C.primary, format = (v) => number(v), legendLabel = 'Số đơn' }) {
  const max = Math.max(...values.flat())
  return (
    <div className="overflow-x-auto scrollbar-thin">
      <table className="w-full text-[11px] border-separate border-spacing-[3px]">
        <thead>
          <tr>
            <th />
            {cols.map((c) => (
              <th key={c} className="num font-normal text-ink-subtle px-0.5 min-w-6">{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r}>
              <td className="pr-2 text-ink-muted whitespace-nowrap">{r}</td>
              {values[i].map((v, j) => {
                const t = max ? v / max : 0
                return (
                  <td
                    key={j}
                    title={`${r}, ${cols[j]}: ${format(v)}`}
                    className={clsx('h-7 rounded-[4px] text-center num', t > 0.55 ? 'text-white' : 'text-ink-muted')}
                    style={{ background: v ? `${color}${Math.round(12 + t * 230).toString(16).padStart(2, '0')}` : '#F5F5F4' }}
                  >
                    {t > 0.7 ? format(v) : ''}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="flex items-center gap-2 mt-3 text-[11px] text-ink-subtle">
        <span>{legendLabel}: thấp</span>
        <span className="h-2 w-28 rounded-full" style={{ background: `linear-gradient(90deg, ${color}14, ${color})` }} />
        <span>cao</span>
      </div>
    </div>
  )
}
