import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import clsx from 'clsx'
import { Download, Package, PackageX, PauseCircle, Plus, PlayCircle, TrendingUp, Upload } from 'lucide-react'
import {
  Button, Card, EmptyState, FilterBar, Money, PageHeader, Pagination, ProductThumb, Select, StatCard, StatusBadge,
  StorageTag, Table, Tabs, unitLabel, useToast, Weight,
} from '@/components/ui'
import { number } from '@/lib/format'
import { useSession } from '@/lib/session'
import { useLoad } from '@/lib/useLoad'
import { storageTypesApi } from '@/modules/inventory/api'
import { formatStock, stockLevel } from '@/modules/inventory/store'
import { categoriesApi, productsApi } from '../api'
import { PRODUCT_STATUS, PRODUCT_TYPES, UNIT_SHORT } from '../mocks'
import { CategoryIcon, ProductPrice, TypeBadge } from '../components/ProductBits'

const PAGE_SIZE = 10

const margin = (p) => (p.price && p.cost != null ? ((p.price - (p.type === 'cut' ? p.cost / 10 : p.cost)) / p.price) * 100 : 0)

export default function ProductList() {
  const navigate = useNavigate()
  const toast = useToast()
  const { can } = useSession()
  const canEdit = can('product.edit')
  const prods = useLoad(() => productsApi.list(), [])
  const cats = useLoad(() => categoriesApi.list(), [])
  const sts = useLoad(() => storageTypesApi.list(), [])
  const items = useMemo(() => prods.data ?? [], [prods.data])
  const categories = (cats.data ?? []).filter((c) => !c.parentId)
  const storageTypes = sts.data ?? []
  const [cat, setCat] = useState('all')
  const [status, setStatus] = useState('')
  const [storage, setStorage] = useState('')
  const [type, setType] = useState('')
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState([])
  const [page, setPage] = useState(1)

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return items.filter(
      (p) =>
        (cat === 'all' || p.category === cat) &&
        (!status || p.status === status) &&
        (!storage || p.storage === Number(storage)) &&
        (!type || p.type === type) &&
        (!q || p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q)),
    )
  }, [items, cat, status, storage, type, search])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const pageRows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)
  const resetPage = (fn) => (v) => {
    fn(v)
    setPage(1)
  }

  const counts = { all: items.length }
  categories.forEach((x) => (counts[x.id] = items.filter((p) => p.category === x.id).length))

  const withCost = items.filter((p) => p.cost != null)
  const avgMargin = withCost.length ? withCost.reduce((s, p) => s + margin(p), 0) / withCost.length : 0

  const bulkSet = async (st) => {
    try {
      await productsApi.setStatus(selected, st)
      toast(`Đã chuyển ${selected.length} sản phẩm sang “${PRODUCT_STATUS[st].label}”`)
      setSelected([])
      prods.reload()
    } catch (e) {
      toast(e.message, 'danger')
    }
  }

  const columns = [
    {
      key: 'name',
      header: 'Sản phẩm',
      render: (p) => (
        <div className="flex items-center gap-3 min-w-56">
          <ProductThumb product={p} />
          <div className="min-w-0">
            <p className="font-medium text-ink truncate">{p.name}</p>
            <p className="num text-xs text-ink-subtle">{p.sku}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'category',
      header: 'Danh mục',
      render: (p) => (
        <div className="text-ink-muted whitespace-nowrap">
          {categories.find((c) => c.id === p.category)?.name}
          {p.subCategory && <p className="text-xs text-ink-subtle">{cats.data?.find((c) => c.id === p.subCategory)?.name}</p>}
        </div>
      ),
    },
    {
      key: 'type',
      header: 'Loại',
      render: (p) => (
        <div className="whitespace-nowrap">
          <TypeBadge type={p.type} />
          <p className="text-xs text-ink-subtle mt-0.5">
            {p.type === 'cut' && `${p.activeOptions.length} quy cách · ${number(p.price)} ₫/100 g`}
            {p.type === 'pack' && (
              <>
                Theo {UNIT_SHORT[p.unit]}
                {p.packWeight ? <> · <Weight grams={p.packWeight} /></> : null}
              </>
            )}
            {p.type === 'combo' && `${p.components.length} thành phần · ${p.serves} người`}
          </p>
        </div>
      ),
    },
    { key: 'price', header: 'Giá bán', align: 'right', render: (p) => <ProductPrice product={p} strong /> },
    ...(can('cost.view')
      ? [
          {
            key: 'cost',
            header: 'Giá vốn',
            align: 'right',
            render: (p) => (
              <span className="whitespace-nowrap">
                <Money value={p.cost} muted />
                <span className="text-xs text-ink-subtle">{unitLabel(p.unit)}</span>
              </span>
            ),
          },
          {
            key: 'margin',
            header: 'Biên LN',
            align: 'right',
            render: (p) => {
              const m = margin(p)
              return <span className={clsx('num font-medium', m < 25 ? 'text-warning' : 'text-fresh')}>{number(m, 1)}%</span>
            },
          },
        ]
      : []),
    {
      key: 'stock',
      header: 'Tồn kho',
      align: 'right',
      render: (p) => {
        // combo: số set còn bán được, tính từ tồn giá thường của thành phần
        const q = p.stock.sellable
        const level = stockLevel(p, q)
        // hàng cắt / đóng sẵn: thêm phần giá tốt (cận hạn) và phần đã hết hạn chờ hủy
        const s = p.type === 'combo' ? null : p.stock
        return (
          <div className="whitespace-nowrap">
            <Link
              to="/app/inventory"
              onClick={(e) => e.stopPropagation()}
              title={p.type === 'combo' ? 'Số set còn bán được (tồn theo thành phần)' : 'Tồn giá thường — xem tồn kho'}
              className={clsx('num hover:underline', level === 'out' ? 'text-danger font-medium' : level === 'low' ? 'text-warning font-medium' : 'text-ink')}
            >
              {level === 'out' ? 'Hết hàng' : p.type === 'combo' ? `${number(q)} set` : formatStock(p, q)}
            </Link>
            {s?.deal > 0 && <p className="num text-[11px] text-warning">+ {formatStock(p, s.deal)} giá tốt</p>}
            {s?.expired > 0 && <p className="num text-[11px] text-danger">{formatStock(p, s.expired)} hết hạn</p>}
          </div>
        )
      },
    },
    { key: 'storage', header: 'Bảo quản', render: (p) => <StorageTag storage={p.storage} type={storageTypes.find((t) => t.id === p.storage)} /> },
    { key: 'status', header: 'Trạng thái', render: (p) => <StatusBadge map={PRODUCT_STATUS} value={p.status} /> },
  ]

  return (
    <div>
      <PageHeader
        title="Sản phẩm"
        subtitle="Thịt cắt theo quy cách, hàng đóng sẵn và set / combo — giá bán, tồn kho, trạng thái."
        breadcrumbs={[{ label: 'Sản phẩm' }, { label: 'Danh sách sản phẩm' }]}
        actions={
          <>
            <Button variant="secondary" icon={Upload} onClick={() => toast('Đã mở trình nhập Excel (mô phỏng)')}>
              Nhập Excel
            </Button>
            <Button variant="secondary" icon={Download} onClick={() => toast(`Đã xuất ${filtered.length} sản phẩm ra Excel`)}>
              Xuất
            </Button>
            {canEdit && (
              <Button icon={Plus} onClick={() => navigate('/app/products/new')}>
                Thêm sản phẩm
              </Button>
            )}
          </>
        }
      />

      <div className={clsx('grid gap-4 mb-6', can('cost.view') ? 'grid-cols-2 lg:grid-cols-4' : 'grid-cols-1 sm:grid-cols-3')}>
        <StatCard label="Tổng sản phẩm" value={items.length} icon={Package} hint={`${categories.length} danh mục gốc`} />
        <StatCard label="Đang bán" value={items.filter((p) => p.status === 'selling').length} icon={PlayCircle} tone="fresh" />
        <StatCard label="Hết hàng / Tạm ngừng" value={items.filter((p) => p.status !== 'selling').length} icon={PackageX} tone="warning" />
        {can('cost.view') && (
          <StatCard
            label="Biên lợi nhuận TB"
            value={`${number(avgMargin, 1)}%`}
            icon={TrendingUp}
            tone="primary"
            hint="theo giá niêm yết"
          />
        )}
      </div>

      <Card padded={false}>
        <div className="px-4 pt-3">
          <Tabs
            value={cat}
            onChange={resetPage(setCat)}
            tabs={[
              { id: 'all', label: 'Tất cả', count: counts.all },
              ...categories.map((c) => ({
                id: c.id,
                label: (
                  <span className="inline-flex items-center gap-1.5">
                    <CategoryIcon icon={c.icon} className="size-4 shrink-0" emojiClassName="text-sm leading-none" />
                    <span>{c.name}</span>
                  </span>
                ),
                count: counts[c.id],
              })),
            ]}
          />
        </div>
        <FilterBar
          search={search}
          onSearch={resetPage(setSearch)}
          placeholder="Tìm theo tên hoặc mã SKU…"
          actions={
            canEdit && selected.length > 0 && (
              <>
                <span className="text-xs text-ink-muted">Đã chọn {selected.length}</span>
                <Button size="sm" variant="secondary" icon={PlayCircle} onClick={() => bulkSet('selling')}>
                  Mở bán
                </Button>
                <Button size="sm" variant="secondary" icon={PauseCircle} onClick={() => bulkSet('paused')}>
                  Tạm ngừng
                </Button>
              </>
            )
          }
        >
          <Select size="sm" className="w-40" value={status} onChange={(e) => resetPage(setStatus)(e.target.value)} placeholder="Mọi trạng thái" options={Object.entries(PRODUCT_STATUS).map(([value, s]) => ({ value, label: s.label }))} />
          <Select size="sm" className="w-44" value={type} onChange={(e) => resetPage(setType)(e.target.value)} placeholder="Mọi loại sản phẩm" options={Object.entries(PRODUCT_TYPES).map(([value, t]) => ({ value, label: t.label }))} />
          <Select
            size="sm"
            className="w-40"
            value={storage}
            onChange={(e) => resetPage(setStorage)(e.target.value)}
            placeholder="Mọi kiểu bảo quản"
            options={storageTypes.map((t) => ({ value: String(t.id), label: t.active ? t.name : `${t.name} (ngừng dùng)` }))}
          />
        </FilterBar>
        <Table
          columns={columns}
          rows={pageRows}
          selectable={canEdit}
          selected={selected}
          onSelectedChange={setSelected}
          onRowClick={(p) => navigate(`/app/products/${p.id}`)}
          rowClassName={(p) => p.status === 'paused' && 'opacity-60'}
          empty={
            prods.error ? (
              <EmptyState icon={Package} title="Không tải được sản phẩm" description={prods.error.message} action={<Button size="sm" variant="secondary" onClick={prods.reload}>Thử lại</Button>} />
            ) : prods.loading && !prods.data ? (
              <EmptyState icon={Package} title="Đang tải…" />
            ) : (
            <EmptyState
              icon={Package}
              title="Không tìm thấy sản phẩm"
              description="Thử đổi danh mục, bộ lọc hoặc từ khóa tìm kiếm."
              action={
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setCat('all')
                    setStatus('')
                    setStorage('')
                    setType('')
                    setSearch('')
                    setPage(1)
                  }}
                >
                  Xóa bộ lọc
                </Button>
              }
            />
            )
          }
        />
        <Pagination page={safePage} total={totalPages} count={filtered.length} onChange={setPage} />
      </Card>
    </div>
  )
}
