import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import clsx from 'clsx'
import { Download, Package, PackageX, PauseCircle, Plus, PlayCircle, RotateCcw, TrendingUp, Upload } from 'lucide-react'
import {
  Button, Can, Card, EmptyState, FilterBar, MaterialIcon, Money, PageHeader, Pagination, ProductThumb, Select, StatCard, StatusBadge,
  StorageTag, Table, Tabs, unitLabel, useToast, Weight,
} from '@/components/ui'
import { number } from '@/lib/format'
import { useSession } from '@/lib/session'
import { categories, comboAvailable, products as baseProducts } from '@/mocks/data'
import { formatStock, stockLevel, useStock, useStockSummary, useStorageTypes } from '@/modules/inventory/store'
import { PRODUCT_STATUS, PRODUCT_TYPES, UNIT_SHORT } from '../mocks'
import { ProductPrice, TypeBadge } from '../components/ProductBits'

const PAGE_SIZE = 10

const margin = (p) => (p.price ? ((p.price - p.cost) / p.price) * 100 : 0)

export default function ProductList() {
  const navigate = useNavigate()
  const toast = useToast()
  const { can } = useSession()
  const stock = useStock()
  const summary = useStockSummary()
  const storageTypes = useStorageTypes()
  const [items, setItems] = useState(baseProducts)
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
        (!storage || p.storage === storage) &&
        (!type || p.type === type) &&
        (!q || p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q)),
    )
  }, [items, cat, status, storage, type, search])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const pageRows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  const resetPage = (fn) => (v) => {
    fn(v)
    setPage(1)
  }

  const hasFilter = cat !== 'all' || Boolean(status || storage || type || search.trim())
  const clearFilters = () => {
    setCat('all')
    setStatus('')
    setStorage('')
    setType('')
    setSearch('')
    setPage(1)
  }

  const counts = useMemo(() => {
    const c = { all: items.length }
    categories.forEach((x) => (c[x.id] = items.filter((p) => p.category === x.id).length))
    return c
  }, [items])

  const avgMargin = items.reduce((s, p) => s + margin(p), 0) / items.length

  const bulkSet = (st) => {
    setItems((list) => list.map((p) => (selected.includes(p.id) ? { ...p, status: st } : p)))
    toast(`Đã chuyển ${selected.length} sản phẩm sang “${PRODUCT_STATUS[st].label}”`)
    setSelected([])
  }

  const columns = [
    {
      key: 'name',
      header: 'Sản phẩm',
      render: (p) => (
        <div className="flex items-center gap-2 min-w-0 max-w-[175px] xl:max-w-[235px]">
          <ProductThumb product={p} size="sm" />
          <div className="min-w-0">
            <p className="font-medium text-ink truncate" title={p.name}>{p.name}</p>
            <p className="num text-[11px] text-ink-subtle truncate">{p.sku}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'category',
      header: 'Danh mục',
      render: (p) => (
        <span className="text-xs text-ink-muted whitespace-nowrap">
          {categories.find((c) => c.id === p.category)?.name}
        </span>
      ),
    },
    {
      key: 'type',
      header: 'Loại',
      render: (p) => (
        <div className="whitespace-nowrap">
          <TypeBadge type={p.type} />
          <p className="text-[11px] text-ink-subtle mt-0.5">
            {p.type === 'cut' && `${p.options.length} quy cách`}
            {p.type === 'pack' && (
              <>
                Theo {UNIT_SHORT[p.unit]}
                {p.packWeight ? <> · <Weight grams={p.packWeight} /></> : null}
              </>
            )}
            {p.type === 'combo' && `${p.components.length} món · ${p.serves} người`}
          </p>
        </div>
      ),
    },
    {
      key: 'price',
      header: 'Giá bán',
      align: 'right',
      render: (p) => (
        <div className="whitespace-nowrap">
          <ProductPrice product={p} strong />
          {p.type === 'cut' && (
            <p className="num text-[11px] text-ink-subtle mt-0.5">{number(p.price)} ₫/kg</p>
          )}
        </div>
      ),
    },
    {
      key: 'cost',
      header: 'Giá vốn / LN',
      align: 'right',
      render: (p) => {
        const m = margin(p)
        return (
          <Can perm="cost.view" mode="mask">
            <div className="whitespace-nowrap">
              <div>
                <Money value={p.cost} muted />
                <span className="text-[11px] text-ink-subtle">{unitLabel(p.unit)}</span>
              </div>
              <p className={clsx('num text-[11px] font-medium mt-0.5', m < 25 ? 'text-warning' : 'text-fresh')}>
                Biên {number(m, 1)}%
              </p>
            </div>
          </Can>
        )
      },
    },
    {
      key: 'stock',
      header: 'Tồn kho',
      align: 'right',
      render: (p) => {
        // combo: số set còn bán được, tính từ tồn thành phần
        const q = p.type === 'combo' ? comboAvailable(p, stock) : (stock[p.id] ?? 0)
        const level = stockLevel(p, q)
        // hàng cắt / sơ chế sẵn: thêm phần giá tốt (cận hạn) và phần đã hết hạn chờ hủy
        const s = p.type === 'combo' ? null : summary[p.id]
        return (
          <div className="whitespace-nowrap">
            <Link
              to="/app/inventory"
              onClick={(e) => e.stopPropagation()}
              title={p.type === 'combo' ? 'Số set còn bán được (tồn theo thành phần)' : 'Tồn giá thường — xem tồn kho'}
              className={clsx('num hover:underline', level === 'out' ? 'text-danger font-medium' : level === 'low' ? 'text-warning font-medium' : 'text-ink')}
            >
              {level === 'out' ? 'Hết hàng' : formatStock(p, q)}
            </Link>
            {s?.deal > 0 && (
              <p className="text-[11px] text-warning">
                <span className="num">+{formatStock(p, s.deal)}</span> giá tốt
              </p>
            )}
            {s?.expired > 0 && (
              <p className="text-[11px] text-danger">
                <span className="num">{formatStock(p, s.expired)}</span> hết hạn
              </p>
            )}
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
        subtitle="Thịt cắt theo quy cách, hàng sơ chế sẵn và set / combo — giá bán, tồn kho, trạng thái."
        breadcrumbs={[{ label: 'Sản phẩm' }, { label: 'Danh sách sản phẩm' }]}
        actions={
          <>
            <Button variant="secondary" icon={Upload} onClick={() => toast('Đã mở trình nhập Excel (mô phỏng)')}>
              Nhập Excel
            </Button>
            <Button variant="secondary" icon={Download} onClick={() => toast(`Đã xuất ${filtered.length} sản phẩm ra Excel`)}>
              Xuất
            </Button>
            <Button icon={Plus} onClick={() => navigate('/app/products/new')}>
              Thêm sản phẩm
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard label="Tổng sản phẩm" value={items.length} icon={Package} hint={`${categories.length} danh mục`} />
        <StatCard label="Đang bán" value={items.filter((p) => p.status === 'selling').length} icon={PlayCircle} tone="fresh" />
        <StatCard label="Hết hàng / Tạm ngừng" value={items.filter((p) => p.status !== 'selling').length} icon={PackageX} tone="warning" />
        <StatCard
          label="Biên lợi nhuận TB"
          value={can('cost.view') ? `${number(avgMargin, 1)}%` : '••••'}
          icon={TrendingUp}
          tone="primary"
          hint={can('cost.view') ? 'theo giá niêm yết' : 'Cần quyền xem giá vốn'}
        />
      </div>

      <Card padded={false}>
        <div className="px-3 pt-1.5">
          <Tabs
            compact
            value={cat}
            onChange={resetPage(setCat)}
            tabs={[{ id: 'all', label: 'Tất cả', count: counts.all }, ...categories.map((c) => ({ id: c.id, label: <span className="inline-flex items-center gap-1"><MaterialIcon name={c.icon} className="size-4" />{c.name}</span>, count: counts[c.id] }))]}
          />
        </div>
        <FilterBar
          search={search}
          onSearch={resetPage(setSearch)}
          placeholder="Tìm theo tên hoặc mã SKU…"
          actions={
            selected.length > 0 && (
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
          <Select size="sm" className="w-36" value={status} onChange={(e) => resetPage(setStatus)(e.target.value)} placeholder="Mọi trạng thái" options={Object.entries(PRODUCT_STATUS).map(([value, s]) => ({ value, label: s.label }))} />
          <Select size="sm" className="w-44" value={type} onChange={(e) => resetPage(setType)(e.target.value)} placeholder="Mọi loại sản phẩm" options={Object.entries(PRODUCT_TYPES).map(([value, t]) => ({ value, label: t.label }))} />
          <Select
            size="sm"
            className="w-40"
            value={storage}
            onChange={(e) => resetPage(setStorage)(e.target.value)}
            placeholder="Mọi kiểu bảo quản"
            options={storageTypes.map((t) => ({ value: t.id, label: t.active ? t.name : `${t.name} (ngừng dùng)` }))}
          />
          {hasFilter && (
            <Button size="sm" variant="ghost" icon={RotateCcw} onClick={clearFilters}>
              Xóa lọc
            </Button>
          )}
        </FilterBar>
        <Table
          compact
          columns={columns}
          rows={pageRows}
          selectable
          selected={selected}
          onSelectedChange={setSelected}
          onRowClick={(p) => navigate(`/app/products/${p.id}`)}
          rowClassName={(p) => p.status === 'paused' && 'opacity-60'}
          empty={
            <EmptyState
              icon={Package}
              title="Không tìm thấy sản phẩm"
              description="Thử đổi danh mục, bộ lọc hoặc từ khóa tìm kiếm."
              action={
                <Button variant="secondary" size="sm" onClick={clearFilters}>
                  Xóa bộ lọc
                </Button>
              }
            />
          }
        />
        <Pagination page={page} total={totalPages} count={filtered.length} onChange={setPage} />
      </Card>
    </div>
  )
}
