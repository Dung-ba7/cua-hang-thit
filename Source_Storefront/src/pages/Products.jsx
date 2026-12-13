// Danh sách sản phẩm (/san-pham) — nối trực tiếp Backend GET /api/shop/products.
// Trạng thái lọc nằm trên URL: dm (danh mục), loai (cut|pack|combo), q (tìm), sap (sắp xếp), con-hang=1.
import { Link, useSearchParams } from 'react-router-dom'
import { useEffect } from 'react'
import { Flame, SearchX, ArrowRight, X, RotateCw, AlertTriangle } from 'lucide-react'
import { Button, EmptyState, Notice, Select, clsx } from '@/components/ui'

import { ProductCard } from '@/components/shop'
import { useShopCatalog, useShopProducts, TYPE_LABEL } from '@/lib/catalog'

const SORTS = [
  { id: 'noi-bat', label: 'Nổi bật' },
  { id: 'gia-tang', label: 'Giá tăng dần' },
  { id: 'gia-giam', label: 'Giá giảm dần' },
]


function Chip({ active, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={clsx(
        'inline-flex shrink-0 items-center gap-1 rounded-full border px-3 py-1.5 text-sm font-medium transition-colors',
        active ? 'border-primary bg-primary text-white' : 'border-line bg-white text-ink-muted hover:border-ink-subtle hover:text-ink',
      )}
    >
      {children}
    </button>
  )
}

function SideItem({ active, onClick, children, count }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={clsx(
        'flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors',
        active ? 'bg-primary-soft font-semibold text-primary' : 'text-ink-muted hover:bg-canvas hover:text-ink',
      )}
    >
      <span className="truncate">{children}</span>
      {count != null && <span className="num text-xs text-ink-subtle">{count}</span>}
    </button>
  )
}

function ProductGridSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4" aria-busy="true" aria-label="Đang tải sản phẩm">
      {Array.from({ length: 8 }, (_, idx) => (
        <div key={idx} className="flex flex-col overflow-hidden rounded-xl border border-line bg-white shadow-card">
          <div className="aspect-[4/3] animate-pulse bg-canvas" />
          <div className="space-y-2.5 p-3">
            <div className="h-4 w-3/4 animate-pulse rounded bg-canvas" />
            <div className="h-3 w-1/2 animate-pulse rounded bg-canvas" />
            <div className="flex items-center justify-between pt-2">
              <div className="h-5 w-20 animate-pulse rounded bg-canvas" />
              <div className="h-8 w-16 animate-pulse rounded-lg bg-canvas" />
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}

export default function Products() {
  const { categories } = useShopCatalog()
  const [params, setParams] = useSearchParams()

  const rawDm = params.get('dm') ?? ''
  const loai = TYPE_LABEL[params.get('loai')] ? params.get('loai') : ''
  const q = (params.get('q') ?? '').trim()
  const sap = SORTS.some((s) => s.id === params.get('sap')) ? params.get('sap') : 'noi-bat'
  const inStock = params.get('con-hang') === '1'

  const { items: list, categoryCounts, typeCounts, categoryTypes, filters, categoryDeals: catDeals, loading, error, reload } = useShopProducts({
    dm: rawDm,
    loai,
    q,
    sap,
    inStock,
  })

  const dm = filters?.dm ?? rawDm
  const cat = categories.flatMap((category) => [category, ...(category.children ?? [])]).find((category) => category.id === dm) ?? null

  // Đồng bộ URL với bộ lọc API thực sự đã áp dụng cho liên kết cũ/xung đột.
  useEffect(() => {
    if (!filters || filters.dm === rawDm) return
    const next = new URLSearchParams(params)
    if (filters.dm) next.set('dm', filters.dm)
    else next.delete('dm')
    setParams(next, { replace: true })
  }, [filters, rawDm, params, setParams])

  const setParam = (key, value) => {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    // Ưu tiên lựa chọn vừa bấm, giữ tổ hợp cũ chỉ khi danh mục hỗ trợ loại hàng đó.
    if (key === 'loai' && value && dm && !categoryTypes?.[dm]?.includes(value)) next.delete('dm')
    if (key === 'dm' && value && loai && !categoryTypes?.[value]?.includes(loai)) next.delete('loai')
    setParams(next)
  }
  const selectAll = () => {
    const next = new URLSearchParams(params)
    next.delete('dm')
    next.delete('loai')
    setParams(next)
  }
  const selectCategory = (id) => {
    const next = new URLSearchParams(params)
    next.set('dm', id)
    next.delete('loai')
    setParams(next)
  }
  const selectCustomCut = () => {
    const next = new URLSearchParams(params)
    next.delete('dm')
    next.set('loai', 'cut')
    setParams(next)
  }
  const clearFilters = () => setParams({})

  const title = q ? `Kết quả cho "${q}"` : (cat?.name ?? TYPE_LABEL[loai] ?? 'Tất cả sản phẩm')
  const hasFilter = !!(dm || loai || q || inStock)

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:py-8">
      <nav className="mb-4 text-sm text-ink-subtle" aria-label="Đường dẫn">
        <Link to="/" className="hover:text-primary">Trang chủ</Link>
        <span className="mx-1.5">/</span>
        {cat ? (
          <>
            <button type="button" className="hover:text-primary" onClick={() => setParam('dm', '')}>Sản phẩm</button>
            <span className="mx-1.5">/</span>
            <span className="text-ink-muted">{cat.name}</span>
          </>
        ) : (
          <span className="text-ink-muted">Sản phẩm</span>
        )}
      </nav>

      <div className="lg:grid lg:grid-cols-[220px_1fr] lg:gap-8">
        {/* Thanh lọc — desktop */}
        <aside className="hidden lg:block">
          <div className="sticky top-32 space-y-6">
            <div>
              <p className="mb-2 px-3 text-xs font-semibold uppercase tracking-wide text-ink-subtle">Danh mục</p>
              <SideItem active={!dm && !loai} onClick={selectAll} count={categoryCounts?.all}>
                Tất cả
              </SideItem>
              <SideItem active={!dm && loai === 'cut'} onClick={selectCustomCut} count={typeCounts?.cut}>
                Cắt theo đơn
              </SideItem>
              {categories.map((c) => (
                <SideItem key={c.id} active={dm === c.id} onClick={() => selectCategory(c.id)} count={categoryCounts?.[c.id]}>
                  {c.name}
                </SideItem>
              ))}
            </div>
            <label className="flex cursor-pointer items-center gap-2.5 px-3 text-sm text-ink">
              <input
                type="checkbox"
                checked={inStock}
                onChange={(e) => setParam('con-hang', e.target.checked ? '1' : '')}
                className="size-4 accent-primary"
              />
              Chỉ hiện hàng còn bán
            </label>
          </div>
        </aside>

        <div className="min-w-0">
          {/* Thanh lọc — mobile */}
          <div className="-mx-4 mb-4 space-y-2 lg:hidden">
            <div className="no-scrollbar flex gap-2 overflow-x-auto px-4">
              <Chip active={!dm && !loai} onClick={selectAll}>Tất cả</Chip>
              <Chip active={!dm && loai === 'cut'} onClick={selectCustomCut}>Cắt theo đơn</Chip>
              {categories.map((c) => (
                <Chip key={c.id} active={dm === c.id} onClick={() => selectCategory(c.id)}>
                  {c.name}
                </Chip>
              ))}
            </div>
            <div className="no-scrollbar flex gap-2 overflow-x-auto px-4">
              <Chip active={inStock} onClick={() => setParam('con-hang', inStock ? '' : '1')}>
                Chỉ hiện hàng còn bán
              </Chip>
            </div>
          </div>

          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div className="min-w-0">
              <h1 className="truncate text-2xl font-bold text-ink">{title}</h1>
              <p className="mt-0.5 text-sm text-ink-muted">
                {loading ? 'Đang tải danh sách…' : `${list.length} sản phẩm`}
                {q && cat && <> trong {cat.name}</>}
                {loai && cat && <> · {TYPE_LABEL[loai]}</>}
                {inStock && <> · Chỉ hiện hàng còn bán</>}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {hasFilter && (
                <Button variant="ghost" size="sm" onClick={clearFilters}><X className="size-4" /> Xóa lọc</Button>
              )}
              <label className="flex items-center gap-2 text-sm text-ink-muted">
                <span className="hidden sm:inline">Sắp xếp</span>
                <Select
                  value={sap}
                  onChange={(e) => setParam('sap', e.target.value === 'noi-bat' ? '' : e.target.value)}
                  className="h-10 w-auto"
                  aria-label="Sắp xếp"
                >
                  {SORTS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                </Select>
              </label>
            </div>
          </div>

          {!error && cat && catDeals.length > 0 && (
            <Link
              to={`/gia-tot?dm=${dm}`}
              className="mb-4 flex items-center gap-3 rounded-xl border border-warning/30 bg-warning-soft px-4 py-3 text-sm transition hover:border-warning/60"
            >
              <Flame className="size-5 shrink-0 text-warning" />
              <span className="min-w-0 flex-1 text-ink">
                <span className="font-semibold">{cat.name} đang có {catDeals.length} suất giá tốt</span>
                <span className="text-ink-muted"> — giảm đến {Math.max(...catDeals.map((d) => d.pct))}%, hàng cận hạn nên dùng trong ngày.</span>
              </span>
              <ArrowRight className="size-4 shrink-0 text-warning" />
            </Link>
          )}

          {error ? (
            <div className="space-y-4">
              <Notice tone="danger" icon={AlertTriangle} title="Không tải được danh sách sản phẩm">
                {error}
              </Notice>
              <div>
                <Button variant="secondary" size="sm" onClick={reload}>
                  <RotateCw className="size-4" /> Thử lại
                </Button>
              </div>
            </div>
          ) : loading ? (
            <ProductGridSkeleton />
          ) : list.length > 0 ? (
            <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
              {list.map((p) => <ProductCard key={p.id} product={p} />)}
            </div>
          ) : (
            <EmptyState
              icon={SearchX}
              title="Không tìm thấy sản phẩm phù hợp"
              description={q ? `Không có sản phẩm nào khớp với "${q}". Thử từ khóa khác hoặc bỏ bớt bộ lọc.` : 'Thử bỏ bớt bộ lọc để xem thêm sản phẩm.'}
              action={<Button variant="secondary" onClick={clearFilters}>Xóa bộ lọc</Button>}
            />
          )}
        </div>
      </div>
    </div>
  )
}
