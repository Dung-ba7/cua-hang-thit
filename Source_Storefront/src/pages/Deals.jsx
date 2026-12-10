// Hàng giá tốt (cận hạn): lọc theo danh mục (?dm=), chia nhóm hết hạn hôm nay / còn từ 1 ngày.
import { useSearchParams } from 'react-router-dom'
import { Flame, Check, Clock3, CalendarClock } from 'lucide-react'
import { Button, EmptyState, SectionTitle, clsx } from '@/components/ui'
import { DealCard } from '@/components/shop'
import { useDeals } from '@/lib/use-deals'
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
  const [params, setParams] = useSearchParams()
  const dm = params.get('dm') ?? ''
  const { data, error, loading, retry } = useDeals(dm)
  const dealCats = data?.categories ?? []
  const pick = (id) => setParams(id ? { dm: id } : {})
  const list = data?.offers ?? []
  const today = list.filter((d) => d.daysLeft <= 0)
  const later = list.filter((d) => d.daysLeft > 0)

  return (
    <div>
      <section className="border-b border-warning/20 bg-warning-soft">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 py-8 md:grid-cols-[1.4fr_1fr] md:items-center">
          <div>
            <p className="inline-flex items-center gap-1.5 rounded-full bg-warning px-3 py-1 text-xs font-bold text-white">
              <Flame className="size-3.5" /> Ưu đãi hàng cận hạn
            </p>
            <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">Hàng giá tốt hôm nay</h1>
            <p className="mt-2 max-w-xl text-ink-muted">
              “Hàng giá tốt” là thịt sắp tới hạn sử dụng — vẫn tươi ngon, đảm bảo chất lượng, được cửa hàng giảm giá để bán sớm.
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
        {loading ? <p role="status" className="py-8 text-center text-ink-muted">Đang tải hàng giá tốt…</p> : error ? (
          <EmptyState icon={Flame} title="Không tải được hàng giá tốt" description={error.message}
            action={<Button onClick={retry}>Thử lại</Button>} />
        ) : data.total === 0 ? (
          <EmptyState
            icon={Flame}
            title="Hôm nay chưa có hàng giá tốt"
            description="Hàng giá tốt được cập nhật mỗi sáng — bạn quay lại sau nhé. Trong lúc chờ, xem các sản phẩm tươi trong ngày."
            action={<Button to="/san-pham">Xem sản phẩm</Button>}
          />
        ) : (
          <div className="space-y-10">
            {(dealCats.length > 1 || dm) && (
              <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
                <Chip active={!dm} onClick={() => pick('')}>Tất cả <span className="num opacity-80">{data.total}</span></Chip>
                {dealCats.map((c) => (
                  <Chip key={c.code} active={dm === c.code} onClick={() => pick(c.code)}>
                    {c.name} <span className="num opacity-80">{c.offerCount}</span>
                  </Chip>
                ))}
              </div>
            )}

            {list.length === 0 && <EmptyState icon={Flame} title="Danh mục này chưa có hàng giá tốt"
              description="Chọn danh mục khác hoặc bỏ bộ lọc để xem ưu đãi còn lại."
              action={<Button onClick={() => pick('')}>Bỏ bộ lọc</Button>} />}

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
