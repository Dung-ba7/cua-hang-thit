import clsx from 'clsx'
import { useState } from 'react'
import { ChevronLeft, ChevronRight, Inbox, Search, TrendingDown, TrendingUp } from 'lucide-react'
import { Input } from './primitives'

/**
 * Bảng dữ liệu đơn giản.
 * columns: [{ key, header, render?(row), align?: 'right'|'center', className?, width? }]
 * onRowClick?(row), selectable + selected/onSelectedChange (mảng id)
 */
export function Table({ columns, rows, rowKey = 'id', onRowClick, selectable, selected = [], onSelectedChange, empty, dense, compact, className, rowClassName }) {
  const allChecked = selectable && rows.length > 0 && rows.every((r) => selected.includes(r[rowKey]))
  const toggleAll = () => onSelectedChange?.(allChecked ? [] : rows.map((r) => r[rowKey]))
  const toggle = (id) => onSelectedChange?.(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id])
  const cellPx = compact ? 'px-2 first:pl-3 last:pr-3' : 'px-4'
  const checkCell = compact ? 'w-8 pl-3 pr-1' : 'w-10 px-4'
  return (
    <div className={clsx('overflow-x-auto scrollbar-thin', className)}>
      <table className={clsx('w-full', compact ? 'text-[13px]' : 'text-sm')}>
        <thead>
          <tr className="border-b border-line bg-surface-muted text-left text-xs font-medium text-ink-muted">
            {selectable && (
              <th className={clsx(checkCell, 'py-2.5')}>
                <input type="checkbox" className="size-4 accent-primary" checked={allChecked} onChange={toggleAll} />
              </th>
            )}
            {columns.map((c) => (
              <th key={c.key} style={{ width: c.width }} className={clsx(cellPx, 'py-2.5 whitespace-nowrap', c.align === 'right' && 'text-right', c.align === 'center' && 'text-center', c.headerClassName)}>
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && (
            <tr>
              <td colSpan={columns.length + (selectable ? 1 : 0)}>{empty ?? <EmptyState title="Không có dữ liệu" />}</td>
            </tr>
          )}
          {rows.map((r) => (
            <tr
              key={r[rowKey]}
              onClick={onRowClick ? () => onRowClick(r) : undefined}
              className={clsx('border-b border-line last:border-0 transition-colors', onRowClick && 'cursor-pointer hover:bg-surface-muted', selected.includes(r[rowKey]) && 'bg-primary-soft/40', rowClassName?.(r))}
            >
              {selectable && (
                <td className={checkCell} onClick={(e) => e.stopPropagation()}>
                  <input type="checkbox" className="size-4 accent-primary" checked={selected.includes(r[rowKey])} onChange={() => toggle(r[rowKey])} />
                </td>
              )}
              {columns.map((c) => (
                <td key={c.key} className={clsx(cellPx, dense ? 'py-2' : compact ? 'py-2.5' : 'py-3', c.align === 'right' && 'text-right', c.align === 'center' && 'text-center', c.className)}>
                  {c.render ? c.render(r) : r[c.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function Pagination({ page = 1, total = 1, count, onChange }) {
  return (
    <div className="flex items-center justify-between px-4 py-3 border-t border-line text-xs text-ink-muted">
      <span>{count != null ? `${count} bản ghi` : ''}</span>
      <div className="flex items-center gap-1">
        <button className="size-8 inline-flex items-center justify-center rounded-md hover:bg-canvas disabled:opacity-40" disabled={page <= 1} onClick={() => onChange?.(page - 1)} aria-label="Trang trước">
          <ChevronLeft className="size-4" />
        </button>
        <span className="num px-2">
          {page} / {total}
        </span>
        <button className="size-8 inline-flex items-center justify-center rounded-md hover:bg-canvas disabled:opacity-40" disabled={page >= total} onClick={() => onChange?.(page + 1)} aria-label="Trang sau">
          <ChevronRight className="size-4" />
        </button>
      </div>
    </div>
  )
}

/** Thanh lọc phía trên bảng: ô tìm kiếm + children (select, date...) + actions bên phải */
export function FilterBar({ search, onSearch, placeholder = 'Tìm kiếm…', searchClassName = 'w-60', children, actions, className }) {
  return (
    <div className={clsx('flex flex-wrap items-center gap-2 px-4 py-3 border-b border-line', className)}>
      {onSearch && <Input icon={Search} value={search} onChange={(e) => onSearch(e.target.value)} placeholder={placeholder} className={searchClassName} size="sm" />}
      {children}
      {actions && <div className="ml-auto flex items-center gap-2">{actions}</div>}
    </div>
  )
}

export function EmptyState({ icon: Icon = Inbox, title, description, action, className }) {
  return (
    <div className={clsx('flex flex-col items-center justify-center text-center py-12 px-6', className)}>
      <div className="size-12 rounded-full bg-canvas flex items-center justify-center mb-3">
        <Icon className="size-6 text-ink-subtle" />
      </div>
      <p className="font-medium text-ink">{title}</p>
      {description && <p className="text-xs text-ink-muted mt-1 max-w-sm">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

/** Thẻ KPI. delta: số % (dương = tốt trừ khi invert) */
export function StatCard({ label, value, delta, hint, icon: Icon, tone = 'neutral', invert, className }) {
  const good = delta == null ? null : invert ? delta < 0 : delta >= 0
  const iconTone = { neutral: 'bg-canvas text-ink-muted', primary: 'bg-primary-soft text-primary', fresh: 'bg-fresh-soft text-fresh', warning: 'bg-warning-soft text-warning', danger: 'bg-danger-soft text-danger', info: 'bg-info-soft text-info', cold: 'bg-cold-soft text-cold' }[tone]
  return (
    <div className={clsx('bg-surface border border-line rounded-lg p-4', className)}>
      <div className="flex items-start justify-between">
        <span className="text-xs font-medium text-ink-muted">{label}</span>
        {Icon && (
          <span className={clsx('size-8 rounded-md flex items-center justify-center', iconTone)}>
            <Icon className="size-4" />
          </span>
        )}
      </div>
      <div className="num text-2xl font-bold text-ink mt-1.5">{value}</div>
      <div className="flex items-center gap-2 mt-1 text-xs">
        {delta != null && (
          <span className={clsx('inline-flex items-center gap-0.5 font-medium', good ? 'text-fresh' : 'text-danger')}>
            {delta >= 0 ? <TrendingUp className="size-3.5" /> : <TrendingDown className="size-3.5" />}
            {delta > 0 ? '+' : ''}
            {delta}%
          </span>
        )}
        {hint && <span className="text-ink-subtle">{hint}</span>}
      </div>
    </div>
  )
}

/** Danh sách nhãn – giá trị */
export function KeyValue({ items, cols = 1, className }) {
  return (
    <dl className={clsx('grid gap-x-6 gap-y-3', cols === 2 && 'sm:grid-cols-2', cols === 3 && 'sm:grid-cols-3', className)}>
      {items.filter(Boolean).map(([k, v]) => (
        <div key={k}>
          <dt className="text-xs text-ink-muted">{k}</dt>
          <dd className="text-sm text-ink mt-0.5">{v ?? <span className="text-ink-subtle italic">Chưa có dữ liệu</span>}</dd>
        </div>
      ))}
    </dl>
  )
}

/** Dòng thời gian. items: [{ title, time, description?, tone?, icon? }] */
export function Timeline({ items, className }) {
  const dot = { neutral: 'bg-ink-subtle', fresh: 'bg-fresh', warning: 'bg-warning', danger: 'bg-danger', info: 'bg-info', primary: 'bg-primary' }
  return (
    <ol className={clsx('relative', className)}>
      {items.map((it, i) => (
        <li key={i} className="relative pl-6 pb-5 last:pb-0">
          {i < items.length - 1 && <span className="absolute left-[5px] top-3 bottom-0 w-px bg-line" />}
          <span className={clsx('absolute left-0 top-1.5 size-[11px] rounded-full ring-4 ring-surface', dot[it.tone ?? 'neutral'])} />
          <div className="flex items-baseline justify-between gap-3">
            <p className="text-sm font-medium text-ink">{it.title}</p>
            {it.time && <span className="num text-xs text-ink-subtle whitespace-nowrap">{it.time}</span>}
          </div>
          {it.description && <p className="text-xs text-ink-muted mt-0.5">{it.description}</p>}
        </li>
      ))}
    </ol>
  )
}

/**
 * Tabs có điều khiển hoặc tự quản lý.
 * tabs: [{ id, label, count?, content? }]
 */
export function Tabs({ tabs, value, onChange, className, variant = 'line', compact }) {
  const [inner, setInner] = useState(tabs[0]?.id)
  const active = value ?? inner
  const set = (id) => (onChange ? onChange(id) : setInner(id))
  const current = tabs.find((t) => t.id === active)
  return (
    <div className={className}>
      <div className={clsx('flex overflow-x-auto overflow-y-hidden scrollbar-thin', compact ? 'gap-0.5' : 'gap-1', variant === 'line' ? 'border-b border-line' : 'bg-canvas p-1 rounded-lg w-fit')}>
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => set(t.id)}
            className={clsx(
              'relative shrink-0 whitespace-nowrap font-medium transition-colors inline-flex items-center',
              compact ? 'text-[13px] gap-1' : 'text-sm gap-1.5',
              variant === 'line'
                ? clsx(
                    compact ? 'px-2 py-2' : 'px-2.5 py-2.5',
                    active === t.id
                      ? 'text-primary after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-primary'
                      : 'text-ink-muted hover:text-ink',
                  )
                : clsx('px-3 py-1.5 rounded-md', active === t.id ? 'bg-surface text-ink shadow-sm' : 'text-ink-muted hover:text-ink'),
            )}
          >
            {t.label}
            {t.count != null && <span className={clsx('num rounded-full', compact ? 'text-[10px] px-1.5 py-px' : 'text-[11px] px-1.5', active === t.id ? 'bg-primary-soft text-primary' : 'bg-canvas text-ink-muted')}>{t.count}</span>}
          </button>
        ))}
      </div>
      {current?.content && <div className="pt-5">{current.content}</div>}
    </div>
  )
}

/** Các bước tiến trình (stepper ngang). steps: [label], current: index */
export function Steps({ steps, current, className }) {
  return (
    <ol className={clsx('flex items-center gap-2', className)}>
      {steps.map((s, i) => (
        <li key={s} className="flex items-center gap-2 min-w-0">
          <span className={clsx('size-6 shrink-0 rounded-full text-xs font-semibold flex items-center justify-center', i < current ? 'bg-fresh text-white' : i === current ? 'bg-primary text-white' : 'bg-canvas text-ink-subtle')}>{i + 1}</span>
          <span className={clsx('text-xs whitespace-nowrap', i === current ? 'text-ink font-medium' : 'text-ink-muted')}>{s}</span>
          {i < steps.length - 1 && <span className="w-6 h-px bg-line shrink-0" />}
        </li>
      ))}
    </ol>
  )
}

/** Thanh tiến độ */
export function Progress({ value, max = 100, tone = 'primary', className }) {
  const color = { primary: 'bg-primary', fresh: 'bg-fresh', warning: 'bg-warning', danger: 'bg-danger', info: 'bg-info' }[tone]
  return (
    <div className={clsx('h-1.5 w-full rounded-full bg-canvas overflow-hidden', className)}>
      <div className={clsx('h-full rounded-full', color)} style={{ width: `${Math.min(100, (value / max) * 100)}%` }} />
    </div>
  )
}
