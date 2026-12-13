import { Fragment, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import clsx from 'clsx'
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, FolderPlus, Layers, Pencil, Plus, Trash2 } from 'lucide-react'
import {
  Alert, Badge, Button, Card, CardHeader, ConfirmDialog, EmptyState, Field, FilterBar, IconButton, Input, MaterialIcon, Modal, PageHeader, ProductThumb,
  Select, StatusBadge, useToast,
} from '@/components/ui'
import { useSession } from '@/lib/session'
import { products } from '@/mocks/data'
import { initialCategoryTree, PRODUCT_STATUS, productCountOf, subCategoryOf } from '../mocks'
import { ProductPrice } from '../components/ProductBits'

// Tên icon Google Material Symbols dùng cho biểu tượng danh mục
const ICONS = ['kebab_dining', 'outdoor_grill', 'rice_bowl', 'cardiology', 'content_cut', 'grocery', 'egg', 'set_meal', 'soup_kitchen', 'inventory_2']

export default function Categories() {
  const toast = useToast()
  const { can } = useSession()
  const canEdit = can('catalog.config')
  const [tree, setTree] = useState(initialCategoryTree)
  const [expanded, setExpanded] = useState(() => tree.filter((c) => !c.parent).map((c) => c.id))
  const [selectedId, setSelectedId] = useState('heo')
  const [search, setSearch] = useState('')
  const [modal, setModal] = useState(null) // { mode:'add'|'edit', data }
  const [toDelete, setToDelete] = useState(null)

  const roots = tree.filter((c) => !c.parent).sort((a, b) => a.order - b.order)
  const childrenOf = (id) => tree.filter((c) => c.parent === id).sort((a, b) => a.order - b.order)
  const count = (id) => productCountOf(id, tree)
  const q = search.trim().toLowerCase()
  const match = (c) => !q || c.name.toLowerCase().includes(q) || childrenOf(c.id).some((x) => x.name.toLowerCase().includes(q))
  const visibleRoots = roots.filter(match)

  const selected = tree.find((c) => c.id === selectedId)
  const selectedProducts = useMemo(() => {
    if (!selected) return []
    return selected.parent ? products.filter((p) => subCategoryOf(p.id) === selected.id) : products.filter((p) => p.category === selected.id)
  }, [selected])

  const toggle = (id) => setExpanded((e) => (e.includes(id) ? e.filter((x) => x !== id) : [...e, id]))
  const patch = (id, p) => setTree((t) => t.map((c) => (c.id === id ? { ...c, ...p } : c)))
  const move = (c, dir) => {
    const siblings = tree.filter((x) => x.parent === c.parent).sort((a, b) => a.order - b.order)
    const i = siblings.findIndex((x) => x.id === c.id)
    const other = siblings[i + dir]
    if (!other) return
    setTree((t) => t.map((x) => (x.id === c.id ? { ...x, order: other.order } : x.id === other.id ? { ...x, order: c.order } : x)))
  }

  const askDelete = (c) => {
    if (count(c.id) > 0) return toast(`“${c.name}” còn ${count(c.id)} sản phẩm — chuyển sản phẩm sang danh mục khác trước khi xóa`, 'danger')
    if (childrenOf(c.id).length) return toast(`“${c.name}” còn danh mục con — xóa danh mục con trước`, 'danger')
    setToDelete(c)
  }

  const saveModal = (data) => {
    if (modal.mode === 'add') {
      const id = `cat-${Date.now()}`
      const siblings = tree.filter((x) => x.parent === (data.parent || null))
      setTree((t) => [...t, { ...data, id, parent: data.parent || null, order: siblings.length + 1 }])
      if (data.parent) setExpanded((e) => [...new Set([...e, data.parent])])
      setSelectedId(id)
      toast(`Đã thêm danh mục “${data.name}”`)
    } else {
      patch(modal.data.id, { ...data, parent: data.parent || null })
      toast('Đã cập nhật danh mục')
    }
    setModal(null)
  }

  const renderRow = (c, depth) => {
    const kids = childrenOf(c.id)
    const open = expanded.includes(c.id)
    return (
      <Fragment key={c.id}>
        <div
          onClick={() => setSelectedId(c.id)}
          className={clsx('group grid grid-cols-[1fr_90px_120px] items-center gap-3 px-4 py-2.5 border-b border-line cursor-pointer', selectedId === c.id ? 'bg-primary-soft/50' : 'hover:bg-surface-muted')}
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
            {c.icon ? <MaterialIcon name={c.icon} className="size-5 text-ink-muted" /> : <Layers className="size-4 text-ink-subtle" />}
            <span className={clsx('truncate', depth ? 'text-ink' : 'font-medium text-ink')}>{c.name}</span>
            {kids.length > 0 && <span className="text-xs text-ink-subtle">· {kids.length} nhóm con</span>}
          </div>
          <span className="num text-right">{count(c.id)}</span>
          {canEdit ? (
            <div className="flex justify-end gap-0.5 opacity-60 group-hover:opacity-100" onClick={(e) => e.stopPropagation()}>
              <IconButton size="sm" icon={ArrowUp} label="Lên" onClick={() => move(c, -1)} />
              <IconButton size="sm" icon={ArrowDown} label="Xuống" onClick={() => move(c, 1)} />
              {!depth && <IconButton size="sm" icon={FolderPlus} label="Thêm danh mục con" onClick={() => setModal({ mode: 'add', data: { name: '', icon: '', parent: c.id } })} />}
              <IconButton size="sm" icon={Pencil} label="Sửa" onClick={() => setModal({ mode: 'edit', data: c })} />
              <IconButton size="sm" icon={Trash2} label="Xóa" onClick={() => askDelete(c)} />
            </div>
          ) : (
            <span className="text-right text-xs text-ink-subtle">—</span>
          )}
        </div>
        {open && kids.map((k) => renderRow(k, depth + 1))}
      </Fragment>
    )
  }

  return (
    <div>
      <PageHeader
        title="Danh mục"
        subtitle="Cây danh mục sản phẩm dùng cho cửa hàng online, đơn hàng và báo cáo."
        breadcrumbs={[{ label: 'Sản phẩm', to: '/app/products' }, { label: 'Danh mục' }]}
        actions={
          canEdit && (
            <Button icon={Plus} onClick={() => setModal({ mode: 'add', data: { name: '', icon: 'inventory_2', parent: '' } })}>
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
          <FilterBar search={search} onSearch={setSearch} placeholder="Tìm danh mục…" actions={<span className="text-xs text-ink-muted">{roots.length} danh mục gốc · {tree.length - roots.length} danh mục con</span>} />
          <div className="grid grid-cols-[1fr_90px_120px] gap-3 px-4 py-2.5 bg-surface-muted border-b border-line text-xs font-medium text-ink-muted">
            <span>Tên danh mục</span>
            <span className="text-right">Sản phẩm</span>
            <span className="text-right">Thao tác</span>
          </div>
          {visibleRoots.length === 0 ? (
            <EmptyState icon={Layers} title="Không tìm thấy danh mục" description={`Không có danh mục nào khớp “${search}”.`} />
          ) : (
            visibleRoots.map((c) => renderRow(c, 0))
          )}
        </Card>

        <Card>
          {selected ? (
            <>
              <CardHeader
                title={
                  <span className="flex items-center gap-2">
                    {selected.icon && <MaterialIcon name={selected.icon} className="size-6 text-primary" />}
                    {selected.name}
                  </span>
                }
                subtitle={selected.parent ? `Thuộc: ${tree.find((x) => x.id === selected.parent)?.name}` : 'Danh mục gốc'}
                actions={canEdit && <IconButton size="sm" icon={Pencil} label="Sửa" onClick={() => setModal({ mode: 'edit', data: selected })} />}
              />
              <div className="flex gap-2 mb-4">
                <Badge dot={false}>{selectedProducts.length} sản phẩm</Badge>
              </div>
              {selectedProducts.length === 0 ? (
                <EmptyState className="!py-8" title="Chưa có sản phẩm" description="Gán sản phẩm vào danh mục này trong trang chi tiết sản phẩm." action={<Link to="/app/products/new"><Button size="sm" variant="secondary" icon={Plus}>Thêm sản phẩm</Button></Link>} />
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

      {canEdit && modal && <CategoryModal key={modal.data.id ?? 'new'} modal={modal} roots={roots} onClose={() => setModal(null)} onSave={saveModal} />}
      <ConfirmDialog
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        danger
        title="Xóa danh mục?"
        description={toDelete ? `Danh mục “${toDelete.name}” sẽ bị xóa. Thao tác này không thể hoàn tác.` : ''}
        confirmLabel="Xóa danh mục"
        onConfirm={() => {
          setTree((t) => t.filter((c) => c.id !== toDelete.id))
          if (selectedId === toDelete.id) setSelectedId(null)
          toast(`Đã xóa danh mục “${toDelete.name}”`)
          setToDelete(null)
        }}
      />
    </div>
  )
}

function CategoryModal({ modal, roots, onClose, onSave }) {
  const [data, setData] = useState({ ...modal.data, parent: modal.data.parent ?? '' })
  const [touched, setTouched] = useState(false)
  const isRootWithKids = modal.mode === 'edit' && !modal.data.parent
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
            options={roots.filter((r) => r.id !== modal.data.id).map((r) => ({ value: r.id, label: r.name }))}
          />
        </Field>
        <div>
          <p className="text-xs font-medium text-ink-muted mb-1.5">Biểu tượng</p>
          <div className="flex flex-wrap gap-1.5">
            {ICONS.map((i) => (
              <button key={i} type="button" onClick={() => setData({ ...data, icon: i })} className={clsx('size-9 rounded-md border grid place-items-center', data.icon === i ? 'border-primary bg-primary-soft text-primary' : 'border-line text-ink-muted hover:bg-canvas')}>
                <MaterialIcon name={i} className="size-5" />
              </button>
            ))}
          </div>
        </div>
      </div>
    </Modal>
  )
}
