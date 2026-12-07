import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import clsx from 'clsx'
import { Download, Package, PackageX, PauseCircle, Plus, PlayCircle, TrendingUp, Upload } from 'lucide-react'
import {
  Button, Can, Card, EmptyState, FilterBar, Money, PageHeader, Pagination, ProductThumb, Select, StatCard, StatusBadge,
  StorageTag, Table, Tabs, unitLabel, useToast, Weight,
} from '@/components/ui'
import { categories, products as baseProducts, lots } from '@/mocks/data'
import { number } from '@/lib/format'
import { useSession } from '@/lib/session'
import { PRODUCT_STATUS, UNIT_SHORT } from '../mocks'

const PAGE_SIZE = 10

const margin = (p) => (p.price ? ((p.price - p.cost) / p.price) * 100 : 0)
const stockOf = (pid) => lots.filter((l) => l.productId === pid && ['active', 'near_expiry'].includes(l.status)).reduce((s, l) => s + (l.qty - l.reserved), 0)

export default function ProductList() {
  const navigate = useNavigate()
  const toast = useToast()
  const { can } = useSession()
  const [items, setItems] = useState(baseProducts)
  const [cat, setCat] = useState('all')
  const [status, setStatus] = useState('')
  const [storage, setStorage] = useState('')
  const [unit, setUnit] = useState('')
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
        (!unit || p.unit === unit) &&
        (!q || p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q)),
    )
  }, [items, cat, status, storage, unit, search])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const pageRows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  const resetPage = (fn) => (v) => {
    fn(v)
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
        <div className="flex items-center gap-3 min-w-56">
          <ProductThumb product={p} />
          <div className="min-w-0">
            <p className="font-medium text-ink truncate">{p.name}</p>
            <p className="num text-xs text-ink-subtle">{p.sku}</p>
          </div>
        </div>
      ),
    },
    { key: 'category', header: 'Danh mục', render: (p) => <span className="text-ink-muted whitespace-nowrap">{categories.find((c) => c.id === p.category)?.name}</span> },
    {
      key: 'unit',
      header: 'Đơn vị',
      render: (p) => (
        <div className="whitespace-nowrap">
          <span className="text-ink">{UNIT_SHORT[p.unit]}</span>
          {p.packWeight && (
            <span className="text-xs text-ink-subtle">
              {' '}
              · <Weight grams={p.packWeight} />
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'price',
      header: 'Giá bán',
      align: 'right',
      render: (p) => (
        <span className="whitespace-nowrap">
          <Money value={p.price} strong />
          <span className="text-xs text-ink-subtle">{unitLabel(p.unit)}</span>
        </span>
      ),
    },
    {
      key: 'cost',
      header: 'Giá vốn',
      align: 'right',
      render: (p) => (
        <Can perm="cost.view" mode="mask">
          <Money value={p.cost} muted />
        </Can>
      ),
    },
    {
      key: 'margin',
      header: 'Biên LN',
      align: 'right',
      render: (p) => {
        const m = margin(p)
        return (
          <Can perm="cost.view" mode="mask">
            <span className={clsx('num font-medium', m < 25 ? 'text-warning' : 'text-fresh')}>{number(m, 1)}%</span>
          </Can>
        )
      },
    },
    {
      key: 'stock',
      header: 'Có thể bán',
      align: 'right',
      render: (p) => {
        const s = stockOf(p.id)
        if (!s) return <span className="text-ink-subtle">—</span>
        return p.unit === 'kg' ? <Weight grams={s} /> : <span className="num">{s} {UNIT_SHORT[p.unit]}</span>
      },
    },
    { key: 'storage', header: 'Bảo quản', render: (p) => <StorageTag storage={p.storage} /> },
    { key: 'status', header: 'Trạng thái', render: (p) => <StatusBadge map={PRODUCT_STATUS} value={p.status} /> },
  ]

  return (
    <div>
      <PageHeader
        title="Sản phẩm"
        subtitle="Danh mục hàng bán, đơn vị, quy cách và giá bán theo kênh, nhóm khách."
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
        <div className="px-4 pt-3">
          <Tabs
            value={cat}
            onChange={resetPage(setCat)}
            tabs={[{ id: 'all', label: 'Tất cả', count: counts.all }, ...categories.map((c) => ({ id: c.id, label: `${c.icon} ${c.name}`, count: counts[c.id] }))]}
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
          <Select size="sm" className="w-40" value={status} onChange={(e) => resetPage(setStatus)(e.target.value)} placeholder="Mọi trạng thái" options={Object.entries(PRODUCT_STATUS).map(([value, s]) => ({ value, label: s.label }))} />
          <Select size="sm" className="w-36" value={unit} onChange={(e) => resetPage(setUnit)(e.target.value)} placeholder="Mọi đơn vị" options={Object.entries(UNIT_SHORT).filter(([k]) => k !== 'g').map(([value, label]) => ({ value, label: `Theo ${label}` }))} />
          <Select
            size="sm"
            className="w-40"
            value={storage}
            onChange={(e) => resetPage(setStorage)(e.target.value)}
            placeholder="Mọi kiểu bảo quản"
            options={[
              { value: 'chilled', label: 'Mát 0–4°C' },
              { value: 'frozen', label: 'Đông lạnh' },
              { value: 'ambient', label: 'Thường' },
            ]}
          />
        </FilterBar>
        <Table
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
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setCat('all')
                    setStatus('')
                    setStorage('')
                    setUnit('')
                    setSearch('')
                  }}
                >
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
