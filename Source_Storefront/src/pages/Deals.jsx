// Hàng giá tốt (cận hạn): lọc theo danh mục (?dm=), chia nhóm hết hạn hôm nay / còn từ 1 ngày.
import { useSearchParams } from 'react-router-dom'
import { Flame, Check, Clock3, CalendarClock } from 'lucide-react'
import { Button, EmptyState, SectionTitle, clsx } from '@/components/ui'
import { MaterialIcon } from '@/components/MaterialIcon'
import { DealCard } from '@/components/shop'
import { useAvailability } from '@/lib/availability'
import { useShopCatalog, productOf } from '@/lib/catalog'
import { POLICIES } from '@/mocks/shop'

const policy = POLICIES.find((x) => x.id === 'gia-tot')

function Chip({ active, onClick, children }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active}
      className={clsx('inline-flex shrink-0 items-center gap-1 rounded-full border px-3 py-1.5 text-sm font-medium transition-colors',
        active ? 'border-warning bg-warning text-white' : 'border-line bg-white text-ink-muted hover:border-ink-subtle hover:text-ink')}>
      {children}
    </button>
  )
}

function DealGrid({ deals }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
      {deals.map((d) => <DealCard key={`${d.productId}@${d.pct}@${d.expiry}`} deal={d} />)}
    </div>
  )
}

export default function Deals() {
  const { categories } = useShopCatalog()
  const av = useAvailability()
  const [params, setParams] = useSearchParams()

  const catOfDeal = (d) => productOf(d.productId)?.category
  const dealCats = categories.filter((c) => av.deals.some((d) => catOfDeal(d) === c.id))
  const dm = dealCats.some((c) => c.id === params.get('dm')) ? params.get('dm') : ''
  const pick = (id) => setParams(id ? { dm: id } : {})

  const list = av.deals
    .filter((d) => !dm || catOfDeal(d) === dm)
    .sort((a, b) => a.daysLeft - b.daysLeft || b.pct - a.pct)
  const today = list.filter((d) => d.daysLeft <= 0)
  const later = list.filter((d) => d.daysLeft > 0)

  return (
    <div>
      <section className="border-b border-warning/20 bg-warning-soft">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 py-8 md:grid-cols-[1.4fr_1fr] md:items-center">
          <div>
            <p className="inline-flex items-center gap-1.5 rounded-full bg-warning px-3 py-1 text-xs font-bold text-white">
              <Flame className="size-3.5" /> Giảm 25–40%
            </p>
            <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">Hàng giá tốt hôm nay</h1>
            <p className="mt-2 max-w-xl text-ink-muted">
              “Hàng giá tốt” là hàng cận hạn vẫn đảm bảo chất lượng: còn 1–2 ngày giảm 25%, hết hạn cuối hôm nay giảm 40%. Hàng đã quá hạn không được bán.
              Số lượng có hạn, hết là thôi.
            </p>
          </div>
          {policy && (
            <ul className="space-y-2 rounded-xl bg-white p-4 text-sm shadow-card">
              {policy.items.map((t) => (
                <li key={t} className="flex gap-2 text-ink-muted"><Check className="mt-0.5 size-4 shrink-0 text-fresh" /> {t}</li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4 py-8">
        {av.deals.length === 0 ? (
          <EmptyState
            icon={Flame}
            title="Hôm nay chưa có hàng giá tốt"
            description="Hàng giá tốt được cập nhật mỗi sáng — bạn quay lại sau nhé. Trong lúc chờ, xem các sản phẩm tươi trong ngày."
            action={<Button to="/san-pham">Xem sản phẩm</Button>}
          />
        ) : (
          <div className="space-y-10">
            {dealCats.length > 1 && (
              <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
                <Chip active={!dm} onClick={() => pick('')}>Tất cả <span className="num opacity-80">{av.deals.length}</span></Chip>
                {dealCats.map((c) => (
                  <Chip key={c.id} active={dm === c.id} onClick={() => pick(c.id)}>
                    <MaterialIcon name={c.icon} className="size-4" /> {c.name} <span className="num opacity-80">{av.deals.filter((d) => catOfDeal(d) === c.id).length}</span>
                  </Chip>
                ))}
              </div>
            )}

            {today.length > 0 && (
              <section>
                <SectionTitle
                  title={<span className="inline-flex items-center gap-2"><Clock3 className="size-6 text-danger" /> Hết hạn trong hôm nay</span>}
                  subtitle="Giảm sâu nhất — mua và chế biến ngay trong ngày"
                />
                <DealGrid deals={today} />
              </section>
            )}

            {later.length > 0 && (
              <section>
                <SectionTitle
                  title={<span className="inline-flex items-center gap-2"><CalendarClock className="size-6 text-warning" /> Còn 1 ngày trở lên</span>}
                  subtitle="Hạn sử dụng ghi rõ trên từng sản phẩm"
                />
                <DealGrid deals={later} />
              </section>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
