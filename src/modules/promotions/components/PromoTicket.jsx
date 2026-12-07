import clsx from 'clsx'
import { Scissors } from 'lucide-react'
import { date, time } from '@/lib/format'
import { PROMO_TYPES, valueText, conditionText } from '../mocks'

/** Thẻ xem trước dạng "vé coupon" — cách khách nhìn thấy ưu đãi */
export default function PromoTicket({ promo, className }) {
  const t = PROMO_TYPES[promo.type]
  const accent = {
    coupon: 'from-primary to-[#D92D20]',
    combo: 'from-info to-[#0B4FB3]',
    order_value: 'from-fresh to-[#067647]',
    shipping: 'from-cold to-[#026AA2]',
    wholesale: 'from-ink to-[#44403C]',
    near_expiry: 'from-warning to-[#B54708]',
  }[promo.type]
  return (
    <div className={clsx('relative flex rounded-xl overflow-hidden shadow-pop bg-surface border border-line', className)}>
      <div className={clsx('w-28 shrink-0 bg-gradient-to-br text-white flex flex-col items-center justify-center p-3 text-center', accent)}>
        <span className="text-3xl leading-none">{t?.icon}</span>
        <span className="num text-lg font-bold mt-2 leading-tight break-words">{valueText(promo)}</span>
      </div>
      <div className="relative w-0 border-l-2 border-dashed border-line">
        <span className="absolute -top-2 -left-[9px] size-4 rounded-full bg-canvas border border-line" />
        <span className="absolute -bottom-2 -left-[9px] size-4 rounded-full bg-canvas border border-line" />
      </div>
      <div className="flex-1 min-w-0 p-4">
        <p className="text-[11px] uppercase tracking-wide text-ink-subtle font-medium">{t?.label}</p>
        <p className="font-semibold text-ink mt-0.5 truncate">{promo.name || 'Tên chương trình'}</p>
        <p className="text-xs text-ink-muted mt-1 line-clamp-2">{conditionText(promo)}</p>
        {promo.maxDiscount ? <p className="text-xs text-ink-muted mt-0.5">Giảm tối đa <span className="num">{new Intl.NumberFormat('vi-VN').format(promo.maxDiscount)} ₫</span></p> : null}
        <div className="flex items-center justify-between gap-2 mt-3">
          {promo.code ? (
            <span className="inline-flex items-center gap-1.5 rounded-md border border-dashed border-primary/50 bg-primary-soft px-2 py-1 text-xs font-semibold text-primary num">
              <Scissors className="size-3" /> {promo.code}
            </span>
          ) : (
            <span className="text-xs text-ink-subtle">Tự động áp dụng</span>
          )}
          <span className="text-[11px] text-ink-subtle num whitespace-nowrap">
            HSD {promo.end ? `${time(promo.end)} ${date(promo.end)}` : '—'}
          </span>
        </div>
      </div>
    </div>
  )
}
