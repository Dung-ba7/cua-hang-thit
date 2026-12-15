import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import clsx from 'clsx'
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, Eye, EyeOff, FolderPlus, Layers, Pencil, Plus, Trash2 } from 'lucide-react'
import {
  Alert, Badge, Button, Card, CardHeader, ConfirmDialog, EmptyState, Field, FilterBar, IconButton, Input, Modal, PageHeader, Pagination, ProductThumb,
  Select, StatusBadge, useToast,
} from '@/components/ui'
import { saveCategoryIcon } from '@/lib/look'
import { useSession } from '@/lib/session'
import { useLoad } from '@/lib/useLoad'
import { categoriesApi, productsApi, toCategory } from '../api'
import { PRODUCT_STATUS } from '../mocks'
import { CategoryIcon, isEmojiIcon, ProductPrice } from '../components/ProductBits'

const ICONS = ['🐖', '🐄', '🐔', '🫀', '🔪', '🧂', '🦆', '🐟', '🍲', '📦']
const PAGE_SIZE = 10

export default function Categories() {
  const toast = useToast()
  const { can } = useSession()
  const canEdit = can('catalog.config')
  const cats = useLoad(() => categoriesApi.list(), [])
  const prods = useLoad(() => productsApi.list(), [])
  const tree = useMemo(() => cats.data ?? [], [cats.data])
  const products = prods.data ?? []
  const [collapsed, setCollapsed] = useState([])
  const [pickedId, setSelectedId] = useState(null)
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [modal, setModal] = useState(null) // { mode:'add'|'edit', data }
  const [toDelete, setToDelete] = useState(null)

  const roots = tree.filter((c) => !c.parentId)
  const childrenOf = (id) => tree.filter((c) => c.parentId === id)
  const q = search.trim().toLowerCase()
  const match = (c) => !q || c.name.toLowerCase().includes(q) || childrenOf(c.id).some((x) => x.name.toLowerCase().includes(q))
  const visibleRoots = roots.filter(match)
  const selectedId = pickedId ?? roots[0]?.id
  const selected = tree.find((c) => c.id === selectedId)
  const selectedProducts = !selected ? [] : selected.parentId ? products.filter((p) => p.categoryId === selected.id) : products.filter((p) => p.rootCategoryId === selected.id)

  const fail = (e) => toast(e.message, 'danger')
  const refresh = () => {
    cats.reload()
    prods.reload()
  }
  const toggle = (id) => setCollapsed((e) => (e.includes(id) ? e.filter((x) => x !== id) : [...e, id]))
  const move = async (c, dir) => {
    try {
      const list = await categoriesApi.move(c.id, dir)
      cats.setData(list.map(toCategory))
    } catch (e) {
      fail(e)
    }
  }
  const toggleActive = async (c) => {
    try {
      await categoriesApi.update(c.id, { active: !c.active })
      toast(c.active ? `Đã ẩn “${c.name}” — khách không thấy danh mục này trên website` : `Đã hiện lại “${c.name}”`)
      cats.reload()
    } catch (e) {
      fail(e)
    }
  }

  const askDelete = (c) => {
    if (c.productCount > 0) return toast(`“${c.name}” còn ${c.productCount} sản phẩm — chuyển sản phẩm sang danh mục khác trước khi xóa`, 'danger')
    if (childrenOf(c.id).length) return toast(`“${c.name}” còn danh mục con — xóa danh mục con trước`, 'danger')
    setToDelete(c)
  }

  const saveModal = async (data) => {
    const body = { name: data.name, parentId: data.parent ? Number(data.parent) : null }
    try {
      const saved = modal.mode === 'add' ? await categoriesApi.create(body) : await categoriesApi.update(modal.data.id, body)
      if (data.icon) saveCategoryIcon(saved.code, data.icon)
      if (modal.mode === 'add') {
        setSelectedId(saved.id)
        toast(`Đã thêm danh mục “${data.name}”`)
      } else toast('Đã cập nhật danh mục')
      setModal(null)
      cats.reload()
    } catch (e) {
      fail(e)
    }
  }

  const renderRow = ({ c, depth, siblings }) => {
    const kids = childrenOf(c.id)
    const open = !collapsed.includes(c.id)
    const i = siblings.indexOf(c)
    return (
      <div
        key={c.id}
        onClick={() => setSelectedId(c.id)}
        className={clsx(
          'group grid grid-cols-[1fr_90px_150px] items-center gap-3 px-4 py-2.5 border-b border-line last:border-b-0 cursor-pointer',
          selectedId === c.id ? 'bg-primary-soft/50' : 'hover:bg-surface-muted',
          !c.active && 'opacity-60',
        )}
      >
        <div className="flex items-center gap-2 min-w-0" style={{ paddingLeft: depth * 28 }}>
          {kids.length ? (
            <button
              type="button"
              className="size-6 inline-flex items-center justify-center rounded hover:bg-canvas text-ink-muted"
              onClick={(e) => {
                e.stopPropagation()
                toggle(c.id)
              }}
              aria-label={open ? 'Thu gọn' : 'Mở rộng'}
            >
              {open ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
            </button>
          ) : (
            <span className="size-6 inline-flex items-center justify-center text-line">{depth ? '└' : ''}</span>
          )}
          <CategoryIcon icon={c.icon} fallback={Layers} className="size-[18px] text-ink-muted shrink-0" />
          <span className={clsx('truncate', depth ? 'text-ink' : 'font-medium text-ink')}>{c.name}</span>
          {kids.length > 0 && <span className="text-xs text-ink-subtle">· {kids.length} nhóm con</span>}
          {!c.active && <Badge dot={false}>Đang ẩn</Badge>}
        </div>
        <span className="num text-right">{c.productCount}</span>
        {canEdit ? (
          <div className="flex justify-end gap-0.5 opacity-60 group-hover:opacity-100" onClick={(e) => e.stopPropagation()}>
            <IconButton size="sm" icon={ArrowUp} label="Lên" disabled={i === 0} onClick={() => move(c, 'up')} />
            <IconButton size="sm" icon={ArrowDown} label="Xuống" disabled={i === siblings.length - 1} onClick={() => move(c, 'down')} />
            {!depth && <IconButton size="sm" icon={FolderPlus} label="Thêm danh mục con" onClick={() => setModal({ mode: 'add', data: { name: '', icon: '', parent: String(c.id) } })} />}
            <IconButton size="sm" icon={c.active ? EyeOff : Eye} label={c.active ? 'Ẩn danh mục' : 'Hiện lại'} onClick={() => toggleActive(c)} />
            <IconButton size="sm" icon={Pencil} label="Sửa" onClick={() => setModal({ mode: 'edit', data: c })} />
            <IconButton size="sm" icon={Trash2} label="Xóa" onClick={() => askDelete(c)} />
          </div>
        ) : (
          <span className="text-right text-xs text-ink-subtle">—</span>
        )}
      </div>
    )
  }

  const flatRows = []
  const collectRows = (c, depth, siblings) => {
    flatRows.push({ c, depth, siblings })
    if (!collapsed.includes(c.id)) {
      const kids = childrenOf(c.id)
      kids.forEach((k) => collectRows(k, depth + 1, kids))
    }
  }
  visibleRoots.forEach((c) => collectRows(c, 0, roots))
  const totalPages = Math.max(1, Math.ceil(flatRows.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const pageRows = flatRows.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)

  return (
    <div>
      <PageHeader
        title="Danh mục"
        subtitle="Cây danh mục sản phẩm dùng cho cửa hàng online, đơn hàng và báo cáo."
        breadcrumbs={[{ label: 'Sản phẩm', to: '/app/products' }, { label: 'Danh mục' }]}
        actions={
          canEdit && (
            <Button icon={Plus} onClick={() => setModal({ mode: 'add', data: { name: '', icon: '📦', parent: '' } })}>
              Thêm danh mục
            </Button>
          )
        }
      />
      {!canEdit && (
        <Alert tone="info" className="mb-6">
          Chế độ chỉ xem — chỉ Quản trị hệ thống được sửa danh mục.
        </Alert>
      )}
      <div className="grid gap-6 lg:grid-cols-3 items-start">
        <Card padded={false} className="lg:col-span-2">
          <FilterBar search={search} onSearch={(v) => { setSearch(v); setPage(1) }} placeholder="Tìm danh mục…" actions={<span className="text-xs text-ink-muted">{roots.length} danh mục gốc · {tree.length - roots.length} danh mục con</span>} />
          <div className="grid grid-cols-[1fr_90px_150px] gap-3 px-4 py-2.5 bg-surface-muted border-b border-line text-xs font-medium text-ink-muted">
            <span>Tên danh mục</span>
            <span className="text-right">Sản phẩm</span>
            <span className="text-right">Thao tác</span>
          </div>
          {cats.error ? (
            <EmptyState icon={Layers} title="Không tải được danh mục" description={cats.error.message} action={<Button size="sm" variant="secondary" onClick={refresh}>Thử lại</Button>} />
          ) : cats.loading && !cats.data ? (
            <EmptyState icon={Layers} title="Đang tải…" />
          ) : flatRows.length === 0 ? (
            <EmptyState icon={Layers} title="Không tìm thấy danh mục" description={search ? `Không có danh mục nào khớp “${search}”.` : 'Chưa có danh mục.'} />
          ) : (
            <>
              <div>{pageRows.map(renderRow)}</div>
              {flatRows.length > PAGE_SIZE && (
                <Pagination page={safePage} total={totalPages} count={flatRows.length} onChange={setPage} />
              )}
            </>
          )}
        </Card>

        <Card>
          {selected ? (
            <>
              <CardHeader
                title={
                  <span className="flex items-center gap-2">
                    <CategoryIcon icon={selected.icon} className="size-5 text-ink-muted shrink-0" emojiClassName="text-xl leading-none" />
                    {selected.name}
                  </span>
                }
                subtitle={selected.parentId ? `Thuộc: ${tree.find((x) => x.id === selected.parentId)?.name}` : 'Danh mục gốc'}
                actions={canEdit && <IconButton size="sm" icon={Pencil} label="Sửa" onClick={() => setModal({ mode: 'edit', data: selected })} />}
              />
              <div className="flex gap-2 mb-4">
                <Badge dot={false}>{selectedProducts.length} sản phẩm</Badge>
                <span className="num text-xs text-ink-subtle self-center">Mã: {selected.code}</span>
                {!selected.active && <Badge tone="warning">Đang ẩn</Badge>}
              </div>
              {selectedProducts.length === 0 ? (
                <EmptyState className="!py-8" title="Chưa có sản phẩm" description="Gán sản phẩm vào danh mục này trong trang chi tiết sản phẩm." action={can('product.edit') && <Link to="/app/products/new"><Button size="sm" variant="secondary" icon={Plus}>Thêm sản phẩm</Button></Link>} />
              ) : (
                <ul className="divide-y divide-line -mx-5 border-t border-line">
                  {selectedProducts.map((p) => (
                    <li key={p.id}>
                      <Link to={`/app/products/${p.id}`} className="flex items-center gap-3 px-5 py-2.5 hover:bg-surface-muted">
                        <ProductThumb product={p} size="sm" />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium truncate">{p.name}</p>
                          <p className="text-xs text-ink-subtle">
                            <ProductPrice product={p} />
                          </p>
                        </div>
                        <StatusBadge map={PRODUCT_STATUS} value={p.status} />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </>
          ) : (
            <EmptyState title="Chọn một danh mục" description="Bấm vào danh mục bên trái để xem sản phẩm." />
          )}
        </Card>
      </div>

      {canEdit && modal && <CategoryModal key={modal.data.id ?? 'new'} modal={modal} roots={roots} hasKids={modal.data.id ? childrenOf(modal.data.id).length > 0 : false} onClose={() => setModal(null)} onSave={saveModal} />}
      <ConfirmDialog
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        danger
        title="Xóa danh mục?"
        description={toDelete ? `Danh mục “${toDelete.name}” sẽ bị xóa. Thao tác này không thể hoàn tác.` : ''}
        confirmLabel="Xóa danh mục"
        onConfirm={async () => {
          try {
            await categoriesApi.remove(toDelete.id)
            if (selectedId === toDelete.id) setSelectedId(null)
            toast(`Đã xóa danh mục “${toDelete.name}”`)
            cats.reload()
          } catch (e) {
            fail(e)
          }
          setToDelete(null)
        }}
      />
    </div>
  )
}

function CategoryModal({ modal, roots, hasKids, onClose, onSave }) {
  const [data, setData] = useState({ ...modal.data, parent: modal.data.parent ?? (modal.data.parentId ? String(modal.data.parentId) : '') })
  const [touched, setTouched] = useState(false)
  const isRootWithKids = modal.mode === 'edit' && !modal.data.parentId && hasKids
  return (
    <Modal
      open
      onClose={onClose}
      title={modal.mode === 'add' ? 'Thêm danh mục' : 'Sửa danh mục'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Hủy
          </Button>
          <Button
            onClick={() => {
              setTouched(true)
              if (data.name.trim()) onSave({ ...data, name: data.name.trim() })
            }}
          >
            {modal.mode === 'add' ? 'Thêm' : 'Lưu'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Tên danh mục" required error={touched && !data.name.trim() ? 'Nhập tên danh mục' : undefined}>
          <Input autoFocus value={data.name} onChange={(e) => setData({ ...data, name: e.target.value })} placeholder="VD: Bò nhập khẩu" />
        </Field>
        <Field label="Danh mục cha" hint={isRootWithKids ? 'Danh mục gốc không thể chuyển thành danh mục con' : 'Để trống nếu là danh mục gốc'}>
          <Select
            value={data.parent}
            disabled={isRootWithKids}
            onChange={(e) => setData({ ...data, parent: e.target.value })}
            placeholder="— Danh mục gốc —"
            options={roots.filter((r) => r.id !== modal.data.id).map((r) => ({ value: String(r.id), label: isEmojiIcon(r.icon) ? `${r.icon} ${r.name}` : r.name }))}
          />
        </Field>
        <div>
          <p className="text-xs font-medium text-ink-muted mb-1.5">Biểu tượng <span className="font-normal text-ink-subtle">· chỉ lưu trên trình duyệt này</span></p>
          <div className="flex flex-wrap gap-1.5">
            {ICONS.map((i) => (
              <button key={i} type="button" onClick={() => setData({ ...data, icon: i })} className={clsx('size-9 rounded-md text-lg border', data.icon === i ? 'border-primary bg-primary-soft' : 'border-line hover:bg-canvas')}>
                {i}
              </button>
            ))}
          </div>
        </div>
      </div>
    </Modal>
  )
}
