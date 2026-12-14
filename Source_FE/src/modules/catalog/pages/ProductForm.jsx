import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import clsx from 'clsx'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { BadgePercent, Calculator, CalendarClock, ImagePlus, Lock, PackageSearch, Plus, Save, Shapes, Trash2, X } from 'lucide-react'
import {
  Alert, Badge, Button, Can, Card, CardHeader, EmptyState, Field, IconButton, Input, KeyValue, Money, PageHeader, ProductThumb, Select,
  StatusBadge, StorageTag, Switch, Table, Tabs, Textarea, unitLabel, useToast,
} from '@/components/ui'
import { date, dateTime, diffPct, money, number, pct, weight } from '@/lib/format'
import { saveProductEmoji } from '@/lib/look'
import { useSession } from '@/lib/session'
import { useLoad } from '@/lib/useLoad'
import { dealPrice, productOf } from '@/mocks/data'
import { storageTypesApi } from '@/modules/inventory/api'
import { expiryText, formatStock, STOCK_LEVEL, stockLevel } from '@/modules/inventory/store'
import { categoriesApi, productsApi } from '../api'
import {
  minOptionPrice, optionLabel, optionPrice, PACK_UNITS, PREP_SUGGESTIONS, priceHistoryOf, PRODUCT_STATUS, PRODUCT_TYPES, UNIT_SHORT,
} from '../mocks'

const EMOJIS = ['🥩', '🥓', '🍖', '🍗', '🐓', '🫀', '🧊', '🍲', '🍱', '🧂', '🔥']
const LOCK_TITLE = 'Chỉ Chủ tiệm được sửa sản phẩm và giá bán'
const SPEC_LABEL = { cut: 'Giá & quy cách', pack: 'Quy cách & giá', combo: 'Thành phần & giá' }

const blankForm = {
  type: '', name: '', sku: '', category: '', subCategory: '', image: '🥩', imageUrl: '', description: '', origin: '', storage: '', status: 'selling',
  unit: '', price: '', cost: '', options: [], prep: [], packWeight: '', components: [], serves: 2, extras: '',
}

/** Giá trị mặc định khi chọn loại cho sản phẩm mới */
const TYPE_DEFAULTS = {
  cut: { unit: 'kg', image: '🥩', options: [300, 500, 1000].map((g) => ({ id: `new-${g}`, label: optionLabel(g), grams: g, price: '', active: true })) },
  pack: { unit: 'tray', image: '🍱', packWeight: 300 },
  combo: { unit: 'set', image: '🍲', serves: 2 },
}

/** Sản phẩm từ API → dữ liệu form (id danh mục / kiểu bảo quản để dạng chuỗi cho <Select>) */
function fromProduct(p) {
  return {
    ...blankForm,
    type: p.type,
    name: p.name,
    sku: p.sku,
    category: String(p.rootCategoryId),
    subCategory: p.subCategory ? String(p.subCategory) : '',
    image: p.image,
    imageUrl: p.imageUrl ?? '',
    description: p.description ?? '',
    origin: p.origin ?? '',
    storage: String(p.storageTypeId),
    status: p.status,
    unit: p.unit,
    price: p.price,
    cost: p.cost ?? '',
    options: p.options.map((o) => ({ ...o })),
    prep: [...p.prep],
    packWeight: p.packWeight ?? '',
    components: p.components.map((c) => ({ ...c })),
    serves: p.serves ?? blankForm.serves,
  }
}

/* Giảm giá cận hạn: mode 'store' (theo quy tắc chung) | 'custom' (riêng) | 'none' (không giảm) */
const CLEARANCE_MODES = [
  { id: 'store', label: 'Theo quy tắc chung' },
  { id: 'custom', label: 'Riêng cho sản phẩm này' },
  { id: 'none', label: 'Không giảm' },
]
const MAX_TIERS = 2
const clearanceFrom = (rule) =>
  rule?.mode === 'custom' ? { mode: 'custom', tiers: rule.tiers.map((t) => ({ ...t })) } : { mode: rule?.mode === 'none' ? 'none' : 'store', tiers: [] }

/** Lỗi từng mức giảm: { [index]: 'thông báo' } */
function tierErrors(tiers) {
  const errs = {}
  tiers.forEach((t, i) => {
    if (t.days === '' || !(Number(t.days) >= 0)) errs[i] = 'Số ngày phải ≥ 0'
    else if (t.pct === '' || Number(t.pct) < 1 || Number(t.pct) > 90) errs[i] = 'Mức giảm từ 1 đến 90%'
    else if (tiers.findIndex((x) => Number(x.days) === Number(t.days)) !== i) errs[i] = 'Trùng số ngày với mức khác'
  })
  return errs
}
const cleanTiers = (tiers) => tiers.map((t) => ({ days: Number(t.days), pct: Number(t.pct) })).sort((a, b) => b.days - a.days)

/** Lượng của thành phần combo: gram (hàng cắt) hoặc số lượng (đóng sẵn) */
const amountOf = (c) => Number(c.grams ?? c.qty) || 0
const byId = (list, id) => list.find((p) => p.id === Number(id))

/** Giá lẻ của một thành phần combo: hàng cắt = giá/kg × gram, đóng sẵn = giá × số lượng */
const componentRetail = (c, products) => {
  const p = byId(products, c.productId)
  if (!p) return 0
  return p.type === 'cut' ? Math.round((p.price * (Number(c.grams) || 0)) / 1000) : p.price * (Number(c.qty) || 0)
}
/** Số set ghép được từ tồn giá thường của thành phần */
const comboSetsOf = (components, products) =>
  components.length ? Math.min(...components.map((c) => Math.floor((byId(products, c.productId)?.stock.sellable ?? 0) / amountOf(c)))) : 0

export default function ProductForm() {
  const { id } = useParams()
  const isNew = !id
  const navigate = useNavigate()
  // Link cũ từ dữ liệu mẫu ở trang khác (p01…) → tra theo SKU
  const key = isNew ? null : /^\d+$/.test(id) ? id : (productOf(id)?.sku ?? id)
  const prod = useLoad(() => (key ? productsApi.get(key) : Promise.resolve(null)), [key])
  const all = useLoad(() => productsApi.list(), [])
  const cats = useLoad(() => categoriesApi.list(), [])
  const sts = useLoad(() => storageTypesApi.list(), [])

  if (prod.error?.status === 404)
    return (
      <Card>
        <EmptyState
          icon={PackageSearch}
          title="Không tìm thấy sản phẩm"
          description={`Mã “${id}” không tồn tại hoặc đã bị xóa.`}
          action={<Button onClick={() => navigate('/app/products')}>Về danh sách sản phẩm</Button>}
        />
      </Card>
    )
  const failed = [prod, all, cats, sts].find((x) => x.error)
  if (failed)
    return (
      <Card>
        <EmptyState icon={PackageSearch} title="Không tải được dữ liệu sản phẩm" description={failed.error.message} action={<Button variant="secondary" onClick={failed.reload}>Thử lại</Button>} />
      </Card>
    )
  if ((key && !prod.data) || !all.data || !cats.data || !sts.data)
    return (
      <Card>
        <EmptyState icon={PackageSearch} title="Đang tải…" />
      </Card>
    )
  return <ProductFormInner key={id ?? 'new'} product={prod.data} products={all.data} categories={cats.data} storageTypes={sts.data} onSaved={all.reload} />
}

function ProductFormInner({ product: loaded, products, categories, storageTypes, onSaved }) {
  const isNew = !loaded
  const navigate = useNavigate()
  const toast = useToast()
  const { can } = useSession()
  const lock = !can('product.edit')
  const [product, setProduct] = useState(loaded)
  const [clearance, setClearanceState] = useState(() => clearanceFrom(loaded?.clearance))
  const setClearance = (c) => {
    setClearanceState(c)
    setDirty(true)
    setErrors((e) => ({ ...e, clearance: undefined }))
  }

  const defaultStorage = storageTypes.find((t) => t.code === 'chilled' && t.active) ?? storageTypes.find((t) => t.active)
  const [tab, setTab] = useState('general')
  const [form, setForm] = useState(() => (loaded ? fromProduct(loaded) : { ...blankForm, storage: defaultStorage ? String(defaultStorage.id) : '' }))
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const history = useMemo(() => priceHistoryOf(loaded), [loaded])
  const [dirty, setDirty] = useState(false)
  const patch = (p) => {
    setForm((f) => ({ ...f, ...p }))
    setDirty(true)
    setErrors((e) => {
      const next = { ...e }
      Object.keys(p).forEach((k) => delete next[k])
      return next
    })
  }
  const set = (k) => (v) => patch({ [k]: v?.target ? v.target.value : v })

  const comboCategory = categories.find((c) => c.code === 'combo' && !c.parentId)
  // Kiểu bảo quản: cho chọn kiểu đang dùng + kiểu hiện tại của sản phẩm (kể cả đã ngừng dùng)
  const storageType = storageTypes.find((t) => String(t.id) === form.storage)
  const storageOptions = storageTypes
    .filter((t) => t.active || String(t.id) === form.storage || t.id === product?.storageTypeId)
    .map((t) => ({ value: String(t.id), label: `${t.name}${t.temp ? ` (${t.temp})` : ''}${t.active ? '' : ' — ngừng dùng'}` }))

  const pickType = (type) => {
    if (!isNew || type === form.type) return
    const combo = comboCategory ? String(comboCategory.id) : ''
    patch({
      ...blankForm,
      ...TYPE_DEFAULTS[type],
      type,
      // giữ thông tin chung đã nhập
      name: form.name, sku: form.sku, description: form.description, origin: form.origin, storage: form.storage, imageUrl: form.imageUrl,
      category: type === 'combo' ? combo : form.category === combo ? '' : form.category,
    })
    if (type === 'combo') setClearanceState({ mode: 'store', tiers: [] })
    setTab('general')
  }

  const price = Number(form.price) || 0
  const cost = Number(form.cost) || 0
  const marginPct = price ? ((price - cost) / price) * 100 : 0
  const validComponents = form.components.filter((c) => c.productId && amountOf(c) > 0)
  const comboSets = comboSetsOf(validComponents, products)
  const stockQty = form.type === 'combo' ? comboSets : (product?.stock.sellable ?? 0)

  const toBody = () => {
    const cut = form.type === 'cut'
    const body = {
      sku: form.sku.trim(),
      name: form.name.trim(),
      categoryId: Number(form.subCategory || form.category),
      storageTypeId: Number(form.storage),
      unit: form.unit,
      price,
      packWeight: form.type === 'pack' && Number(form.packWeight) ? Number(form.packWeight) : null,
      serves: form.type === 'combo' ? Number(form.serves) || 2 : null,
      prep: cut ? form.prep : [],
      origin: form.origin,
      description: form.description,
      imageUrl: form.imageUrl.trim(),
      status: form.status,
      clearance:
        form.type === 'combo' || clearance.mode === 'store'
          ? { mode: 'default', tiers: [] }
          : clearance.mode === 'none'
            ? { mode: 'none', tiers: [] }
            : { mode: 'custom', tiers: cleanTiers(clearance.tiers) },
      options: cut
        ? form.options.map((o) => ({
            id: typeof o.id === 'number' ? o.id : undefined,
            grams: Number(o.grams),
            label: String(o.label).trim(),
            price: Number(o.price),
            active: o.active !== false,
          }))
        : [],
      components:
        form.type === 'combo'
          ? validComponents.map((c) => {
              const isCut = byId(products, c.productId)?.type === 'cut'
              return { productId: Number(c.productId), grams: isCut ? Number(c.grams) : null, qty: isCut ? null : Number(c.qty) }
            })
          : [],
    }
    if (can('cost.view')) body.cost = form.cost === '' ? null : Number(form.cost)
    if (isNew) body.type = form.type
    return body
  }

  const save = async () => {
    if (!form.type) return toast('Chọn loại sản phẩm trước', 'danger')
    const e = {}
    if (!form.name.trim()) e.name = 'Nhập tên sản phẩm'
    if (!form.sku.trim()) e.sku = 'Nhập mã SKU'
    if (!form.category) e.category = 'Chọn danh mục'
    if (!form.storage) e.storage = 'Chọn kiểu bảo quản'
    if (!price) e.price = form.type === 'cut' ? 'Nhập giá tham chiếu theo kg' : 'Nhập giá bán'
    if (form.type === 'cut') {
      const grams = form.options.map((o) => Number(o.grams))
      if (!form.options.length) e.options = 'Cần ít nhất 1 quy cách'
      else if (form.options.some((o) => !(Number(o.grams) > 0) || !(Number(o.price) > 0) || !String(o.label).trim())) e.options = 'Mỗi quy cách cần tên, trọng lượng và giá > 0'
      else if (form.options.some((o) => Number(o.grams) < 50 || Number(o.grams) > 10000)) e.options = 'Trọng lượng quy cách từ 50g đến 10kg'
      else if (new Set(grams).size !== grams.length) e.options = 'Hai quy cách trùng trọng lượng'
      else if (!form.options.some((o) => o.active !== false)) e.options = 'Cần ít nhất 1 quy cách đang bán'
    }
    if (form.type !== 'combo' && clearance.mode === 'custom') {
      if (!clearance.tiers.length) e.clearance = 'Thêm ít nhất 1 mức giảm, hoặc chọn “Không giảm”'
      else if (Object.keys(tierErrors(clearance.tiers)).length) e.clearance = 'Kiểm tra lại các mức giảm cận hạn'
    }
    if (form.type === 'combo') {
      if (!validComponents.length) e.components = 'Thêm ít nhất 1 thành phần'
      else if (validComponents.length !== form.components.length) e.components = 'Chọn sản phẩm và nhập lượng cho mọi dòng thành phần'
    }
    setErrors(e)
    if (Object.keys(e).length) {
      toast('Vui lòng kiểm tra các trường còn thiếu', 'danger')
      setTab(e.name || e.sku || e.category || e.storage ? 'general' : 'spec')
      return
    }
    setSaving(true)
    try {
      const saved = isNew ? await productsApi.create(toBody()) : await productsApi.update(product.id, toBody())
      saveProductEmoji(saved.sku, form.image)
      setDirty(false)
      onSaved()
      if (isNew) {
        toast(`Đã tạo sản phẩm “${saved.name}”`)
        navigate(`/app/products/${saved.id}`)
      } else {
        setProduct(saved)
        setForm({ ...fromProduct(saved), image: form.image, extras: form.extras })
        setClearanceState(clearanceFrom(saved.clearance))
        toast('Đã lưu thay đổi sản phẩm')
      }
    } catch (err) {
      if (err.status === 409 && /SKU/.test(err.message)) {
        setErrors({ sku: err.message })
        setTab('general')
      }
      toast(err.message, 'danger')
    } finally {
      setSaving(false)
    }
  }

  const clearanceCard = (
    <ClearanceCard form={form} clearance={clearance} onChange={setClearance} storageType={storageType} error={errors.clearance} lock={lock} />
  )
  const specProps = { form, set, patch, errors, lock, clearanceCard }
  const tabs = form.type
    ? [
        {
          id: 'general',
          label: 'Thông tin chung',
          content: (
            <fieldset disabled={lock} className="contents">
              <GeneralTab form={form} set={set} patch={patch} errors={errors} categories={categories} storageOptions={storageOptions} storageType={storageType} current={product} />
            </fieldset>
          ),
        },
        {
          id: 'spec',
          label: SPEC_LABEL[form.type],
          content: (
            <fieldset disabled={lock} className="contents">
            {form.type === 'cut' ? (
              <CutTab {...specProps} />
            ) : form.type === 'pack' ? (
              <PackTab {...specProps} />
            ) : (
              <ComboTab {...specProps} products={products.filter((p) => p.id !== product?.id)} validComponents={validComponents} comboSets={comboSets} />
            )}
            </fieldset>
          ),
        },
        ...(isNew ? [] : [{ id: 'history', label: 'Lịch sử giá', count: history.length || undefined, content: <HistoryTab history={history} unit={form.unit} /> }]),
      ]
    : []

  const typeFacts = {
    cut: [
      [
        'Quy cách',
        form.options.length
          ? `${form.options.filter((o) => o.active !== false).length} quy cách · từ ${money(minOptionPrice({ options: form.options.map((o) => ({ price: Number(o.price) || 0, active: o.active })) }))}`
          : '—',
      ],
      ['Cách sơ chế', form.prep.length ? form.prep.join(', ') : 'Không sơ chế'],
    ],
    pack: [['Quy cách', Number(form.packWeight) ? `1 ${UNIT_SHORT[form.unit]} = ${weight(Number(form.packWeight))}` : `Theo ${UNIT_SHORT[form.unit]}`]],
    combo: [
      ['Thành phần', `${validComponents.length} sản phẩm`],
      ['Phục vụ', `${number(Number(form.serves) || 0)} người`],
    ],
  }[form.type] ?? []

  return (
    <div>
      <PageHeader
        title={isNew ? 'Thêm sản phẩm' : form.name || product.name}
        subtitle={isNew ? 'Chọn loại sản phẩm, rồi khai báo thông tin, quy cách và giá bán.' : <span className="num">{product.sku}</span>}
        badge={!isNew && <StatusBadge map={PRODUCT_STATUS} value={form.status} />}
        breadcrumbs={[{ label: 'Sản phẩm', to: '/app/products' }, { label: isNew ? 'Thêm mới' : product.name }]}
        actions={
          <>
            {dirty && <Badge tone="warning">Chưa lưu</Badge>}
            <Button variant="secondary" onClick={() => navigate('/app/products')}>
              {lock ? 'Quay lại' : 'Hủy'}
            </Button>
            {!lock && (
              <Button icon={Save} onClick={save} disabled={!form.type || saving} title={form.type ? undefined : 'Chọn loại sản phẩm trước'}>
                {saving ? 'Đang lưu…' : isNew ? 'Tạo sản phẩm' : 'Lưu thay đổi'}
              </Button>
            )}
          </>
        }
      />
      {lock && (
        <Alert tone="info" className="mb-6">
          Chế độ chỉ xem — chỉ Chủ tiệm được thêm / sửa sản phẩm và giá bán.
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-3 items-start">
        <div className="lg:col-span-2 space-y-6">
          <TypePicker value={form.type} locked={!isNew} onPick={pickType} />
          <Card>
            {form.type ? (
              <Tabs tabs={tabs} value={tab} onChange={setTab} />
            ) : (
              <EmptyState icon={Shapes} title="Chọn loại sản phẩm để tiếp tục" description="Thông tin cần khai báo (quy cách, giá, thành phần) tùy theo loại sản phẩm." />
            )}
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <div className="flex items-center gap-4">
              <ProductThumb product={{ image: form.image, imageUrl: form.imageUrl.trim() }} size="lg" />
              <div className="min-w-0">
                <p className="font-semibold text-ink truncate">{form.name || 'Sản phẩm mới'}</p>
                <p className="num text-xs text-ink-subtle">{form.sku || 'Chưa có SKU'}</p>
                <div className="mt-1.5">
                  <StorageTag type={storageType} />
                </div>
              </div>
            </div>
            <div className="mt-4">
              <p className="text-xs font-medium text-ink-muted mb-1.5">Trạng thái bán</p>
              <div className="grid grid-cols-3 gap-1 bg-canvas p-1 rounded-lg">
                {Object.entries(PRODUCT_STATUS).map(([k, s]) => (
                  <button
                    key={k}
                    type="button"
                    disabled={lock}
                    onClick={() => set('status')(k)}
                    className={clsx('rounded-md px-2 py-1.5 text-xs font-medium disabled:cursor-not-allowed', form.status === k ? 'bg-surface shadow-sm text-ink' : 'text-ink-muted hover:text-ink')}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>
            <KeyValue
              className="mt-5 pt-4 border-t border-line"
              cols={2}
              items={[
                ['Loại', PRODUCT_TYPES[form.type]?.label ?? '—'],
                [
                  form.type === 'cut' ? 'Giá tham chiếu' : 'Giá bán',
                  price ? <span key="price"><Money value={price} strong /><span className="text-xs text-ink-subtle">{unitLabel(form.unit)}</span></span> : '—',
                ],
                ['Giá vốn', <Can key="cost" perm="cost.view" mode="mask"><Money value={cost || null} muted /></Can>],
                [
                  'Biên lợi nhuận',
                  <Can key="margin" perm="cost.view" mode="mask">
                    <span className={clsx('num font-semibold', marginPct < 25 ? 'text-warning' : 'text-fresh')}>{price ? `${number(marginPct, 1)}%` : '—'}</span>
                  </Can>,
                ],
                ...typeFacts,
              ]}
            />
          </Card>

          {!isNew && (
            <Card>
              <CardHeader
                title={form.type === 'combo' ? 'Còn bán được' : 'Tồn kho'}
                subtitle={form.type === 'combo' ? 'Tồn theo thành phần — không nhập kho riêng' : 'Số lượng hiện có để bán online'}
                actions={<Link to="/app/inventory" className="text-xs text-primary hover:underline">Xem kho</Link>}
              />
              <div className="flex items-center justify-between gap-3">
                <span className="num text-2xl font-semibold">{form.type === 'combo' ? `${number(stockQty)} set` : formatStock(product, stockQty)}</span>
                <StatusBadge map={STOCK_LEVEL} value={stockLevel(product, stockQty)} />
              </div>
              {form.type !== 'combo' && (
                <p className="text-xs text-ink-muted mt-2">
                  Giá thường <span className="num text-ink">{formatStock(product, product.stock.sellable)}</span>
                  {' · '}Giá tốt <span className={clsx('num', product.stock.deal > 0 ? 'text-warning font-medium' : 'text-ink')}>{formatStock(product, product.stock.deal)}</span>
                  {' · '}Hết hạn <span className={clsx('num', product.stock.expired > 0 ? 'text-danger font-medium' : 'text-ink')}>{formatStock(product, product.stock.expired)}</span>
                </p>
              )}
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}

/* ---------------- Chọn loại sản phẩm ---------------- */
function TypePicker({ value, locked, onPick }) {
  return (
    <Card>
      <CardHeader
        title="Loại sản phẩm"
        subtitle={locked ? 'Loại sản phẩm cố định sau khi tạo.' : 'Mỗi loại có cách khai báo quy cách, giá và tồn kho khác nhau. Không đổi được sau khi tạo.'}
      />
      <div className="grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Loại sản phẩm">
        {Object.entries(PRODUCT_TYPES).map(([id, t]) => {
          const active = value === id
          return (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={active}
              aria-label={t.label}
              disabled={locked && !active}
              onClick={() => onPick(id)}
              className={clsx(
                'text-left rounded-lg border p-3 transition',
                active ? 'border-primary bg-primary-soft/50 ring-1 ring-primary' : 'border-line',
                !locked && !active && 'hover:bg-surface-muted',
                locked && (active ? 'cursor-default' : 'opacity-40 cursor-not-allowed'),
              )}
            >
              <div className="flex items-center gap-2">
                <span className="text-xl">{t.icon}</span>
                <span className={clsx('font-medium text-sm', active ? 'text-primary' : 'text-ink')}>{t.label}</span>
                {locked && active && <Lock className="size-3 text-ink-subtle ml-auto" />}
              </div>
              <p className="text-xs text-ink-muted mt-1">{t.desc}</p>
            </button>
          )
        })}
      </div>
    </Card>
  )
}

/* ---------------- Tab: Thông tin chung ---------------- */
function GeneralTab({ form, set, patch, errors, categories, storageOptions, storageType, current }) {
  // Danh mục đang ẩn chỉ hiện nếu sản phẩm đang dùng nó
  const usable = (c) => c.active || c.id === current?.categoryId || c.id === current?.rootCategoryId
  const roots = categories.filter((c) => !c.parentId && usable(c))
  const subs = categories.filter((c) => c.parentId && String(c.parentId) === form.category && usable(c))
  return (
    <div className="space-y-5">
      <div className="flex gap-5">
        <div className="shrink-0">
          <p className="text-xs font-medium text-ink-muted mb-1.5">Ảnh sản phẩm</p>
          <div className="size-32 rounded-lg border-2 border-dashed border-line bg-surface-muted flex flex-col items-center justify-center gap-1 overflow-hidden">
            {form.imageUrl.trim() ? (
              <ProductThumb product={{ imageUrl: form.imageUrl.trim() }} size="xl" className="!size-full !rounded-none" />
            ) : (
              <>
                <span className="text-5xl">{form.image}</span>
                <span className="text-[11px] text-ink-subtle inline-flex items-center gap-1">
                  <ImagePlus className="size-3" /> Chưa có ảnh
                </span>
              </>
            )}
          </div>
          <div className="flex flex-wrap gap-1 mt-2 w-32" title="Biểu tượng khi chưa có ảnh — chỉ lưu trên trình duyệt này">
            {EMOJIS.map((e) => (
              <button key={e} type="button" onClick={() => set('image')(e)} className={clsx('size-6 rounded text-sm', form.image === e ? 'bg-primary-soft ring-1 ring-primary' : 'hover:bg-canvas')}>
                {e}
              </button>
            ))}
          </div>
        </div>
        <div className="flex-1 grid gap-4 sm:grid-cols-2 content-start">
          <Field label="Tên sản phẩm" required error={errors.name} className="sm:col-span-2">
            <Input value={form.name} onChange={set('name')} placeholder={form.type === 'combo' ? 'VD: Set lẩu bò 2 người' : 'VD: Ba chỉ heo'} />
          </Field>
          <Field label="Mã SKU" required error={errors.sku} hint="Mã nội bộ, duy nhất — chữ không dấu, số, dấu gạch">
            <Input value={form.sku} onChange={(e) => set('sku')(e.target.value.toUpperCase().replace(/\s/g, ''))} placeholder={form.type === 'combo' ? 'SET-LAUBO2' : 'HEO-BACHI'} className="num" />
          </Field>
          <Field label="Kiểu bảo quản" required error={errors.storage}>
            <Select value={form.storage} onChange={set('storage')} placeholder="Chọn kiểu bảo quản" options={storageOptions} />
          </Field>
          <Field label="Danh mục" required error={errors.category}>
            <Select
              value={form.category}
              onChange={(e) => patch({ category: e.target.value, subCategory: '' })}
              placeholder="Chọn danh mục"
              options={roots.map((c) => ({ value: String(c.id), label: `${c.icon ?? ''} ${c.name}${c.active ? '' : ' — đang ẩn'}`.trim() }))}
            />
          </Field>
          <Field label="Danh mục con">
            <Select
              value={form.subCategory}
              onChange={set('subCategory')}
              placeholder={subs.length ? 'Không chọn' : 'Không có danh mục con'}
              disabled={!subs.length}
              options={subs.map((s) => ({ value: String(s.id), label: s.name }))}
            />
          </Field>
          <Field label="Đường dẫn ảnh" hint="URL ảnh (https://…) — để trống thì hiện biểu tượng" className="sm:col-span-2">
            <Input value={form.imageUrl} onChange={set('imageUrl')} placeholder="https://…/ba-chi-heo.jpg" />
          </Field>
        </div>
      </div>
      <Field label="Mô tả" hint="Ghi chú nội bộ, gợi ý tư vấn khách (tối đa 500 ký tự)">
        <Textarea value={form.description} onChange={set('description')} maxLength={500} placeholder="Đặc điểm, gợi ý món ăn…" />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nguồn gốc" hint="Trang trại / nhà cung cấp / nước nhập khẩu">
          <Input value={form.origin} onChange={set('origin')} maxLength={120} placeholder="VD: Trang trại Đồng Nai" />
        </Field>
        <Field label="Hướng dẫn bảo quản" hint="Theo kiểu bảo quản — sửa ở trang Kiểu bảo quản">
          <div className="min-h-10 rounded-md border border-line bg-surface-muted px-3 py-2 text-sm text-ink-muted">{storageType?.guide || '—'}</div>
        </Field>
      </div>
    </div>
  )
}

/* ---------------- Giá bán + giá vốn (dùng chung 3 loại) ---------------- */
function PriceFields({ form, set, errors, lock, priceLabel, costLabel }) {
  const price = Number(form.price) || 0
  const cost = Number(form.cost) || 0
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <Field label={priceLabel} required error={errors.price}>
        <Input type="number" min={0} value={form.price} onChange={set('price')} disabled={lock} title={lock ? LOCK_TITLE : undefined} suffix="₫" className="num" />
      </Field>
      <Field label={costLabel} hint="Dùng để tính biên lợi nhuận">
        <Can perm="cost.view" mode="mask">
          <Input type="number" min={0} value={form.cost} onChange={set('cost')} suffix="₫" className="num" />
        </Can>
      </Field>
      <Field label="Biên lợi nhuận">
        <div className="h-10 flex items-center">
          <Can perm="cost.view" mode="mask">
            <span className="num text-lg font-semibold">{price ? `${number(((price - cost) / price) * 100, 1)}%` : '—'}</span>
          </Can>
        </div>
      </Field>
    </div>
  )
}

function LockNote({ lock }) {
  if (!lock) return null
  return (
    <p className="text-xs text-ink-subtle inline-flex items-center gap-1">
      <Lock className="size-3" /> Vai trò hiện tại chỉ được xem — chỉ Chủ tiệm sửa được sản phẩm và giá bán.
    </p>
  )
}

/* ---------------- Tab: Thịt cắt theo quy cách ---------------- */
function CutTab({ form, set, patch, errors, lock, clearanceCard }) {
  const toast = useToast()
  const perKg = Number(form.price) || 0
  const updateOpt = (i, p) => patch({ options: form.options.map((o, j) => (j === i ? { ...o, ...p } : o)) })
  const changeGrams = (i, v) => {
    const o = form.options[i]
    const grams = v === '' ? '' : Number(v)
    // tên đang để trống hoặc theo mặc định → tự đổi theo trọng lượng mới
    const autoLabel = !String(o.label).trim() || o.label === optionLabel(o.grams)
    updateOpt(i, { grams, ...(autoLabel && grams > 0 ? { label: optionLabel(grams) } : {}) })
  }
  const fillPrices = () => {
    if (!perKg) return toast('Nhập giá theo kg trước', 'danger')
    patch({ options: form.options.map((o) => (Number(o.grams) > 0 ? { ...o, price: optionPrice(perKg, Number(o.grams)) } : o)) })
    toast('Đã tính giá quy cách từ giá/kg (làm tròn 1.000 ₫)')
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-semibold text-ink mb-3">Giá tham chiếu theo kg</p>
        <PriceFields form={form} set={set} errors={errors} lock={lock} priceLabel="Giá bán / kg" costLabel="Giá vốn / kg" />
      </div>

      <div>
        <div className="flex flex-wrap items-center gap-2 mb-2">
          <div className="mr-auto">
            <p className="text-sm font-semibold text-ink">Quy cách bán</p>
            <p className="text-xs text-ink-muted">Khách chọn một quy cách khi đặt; giá cố định, không cân lại. Tồn trừ theo trọng lượng quy cách.</p>
          </div>
          <Button size="sm" variant="secondary" icon={Calculator} disabled={lock || !perKg} title={lock ? LOCK_TITLE : !perKg ? 'Nhập giá / kg trước' : undefined} onClick={fillPrices}>
            Tính giá từ giá/kg
          </Button>
        </div>
        <div className="border border-line rounded-lg divide-y divide-line">
          <div className="grid grid-cols-[1fr_110px_140px_110px_70px_40px] gap-3 px-4 py-2 bg-surface-muted text-xs font-medium text-ink-muted rounded-t-lg">
            <span>Tên quy cách</span>
            <span>Trọng lượng</span>
            <span className="text-right">Giá bán</span>
            <span className="text-right">Quy đổi / kg</span>
            <span>Đang bán</span>
            <span />
          </div>
          {form.options.length === 0 && <p className="px-4 py-4 text-sm text-ink-subtle">Chưa có quy cách nào.</p>}
          {form.options.map((o, i) => {
            const g = Number(o.grams)
            const pr = Number(o.price)
            const kg = g > 0 && pr > 0 ? (pr * 1000) / g : null
            return (
              <div key={o.id} className={clsx('grid grid-cols-[1fr_110px_140px_110px_70px_40px] gap-3 px-4 py-2 items-center', o.active === false && 'bg-surface-muted/60')}>
                <Input size="sm" value={o.label} onChange={(e) => updateOpt(i, { label: e.target.value })} placeholder="VD: 500g" />
                <Input size="sm" type="number" min={0} value={o.grams} onChange={(e) => changeGrams(i, e.target.value)} suffix="g" className="num" />
                <Input
                  size="sm"
                  type="number"
                  min={0}
                  value={o.price}
                  disabled={lock}
                  title={lock ? LOCK_TITLE : undefined}
                  onChange={(e) => updateOpt(i, { price: e.target.value === '' ? '' : Number(e.target.value) })}
                  suffix="₫"
                  className="num text-right"
                />
                <span className="text-right text-xs">
                  {kg ? (
                    <>
                      <Money value={kg} muted />
                      {perKg > 0 && <span className={clsx('num block', Math.abs(diffPct(perKg, kg)) < 0.5 ? 'text-ink-subtle' : 'text-info')}>{pct(diffPct(perKg, kg))}</span>}
                    </>
                  ) : (
                    '—'
                  )}
                </span>
                <Switch checked={o.active !== false} onChange={(v) => updateOpt(i, { active: v })} />
                <IconButton
                  size="sm"
                  icon={Trash2}
                  label={typeof o.id === 'number' ? 'Xóa quy cách (đã có trong đơn thì chỉ tắt)' : 'Xóa quy cách'}
                  onClick={() => patch({ options: form.options.filter((_, j) => j !== i) })}
                />
              </div>
            )
          })}
        </div>
        {errors.options && <p className="text-xs text-danger mt-1">{errors.options}</p>}
        <Button
          variant="secondary"
          size="sm"
          icon={Plus}
          className="mt-3"
          onClick={() => patch({ options: [...form.options, { id: `new-${Date.now()}`, label: '', grams: '', price: '', active: true }] })}
        >
          Thêm quy cách
        </Button>
      </div>

      <PrepEditor prep={form.prep} onChange={(prep) => patch({ prep })} />
      {clearanceCard}
      <LockNote lock={lock} />
    </div>
  )
}

function PrepEditor({ prep, onChange }) {
  const [text, setText] = useState('')
  const add = (name) => {
    const n = name.trim()
    if (n && !prep.includes(n)) onChange([...prep, n])
    setText('')
  }
  const missing = PREP_SUGGESTIONS.filter((s) => !prep.includes(s))
  return (
    <div>
      <p className="text-sm font-semibold text-ink">Cách sơ chế</p>
      <p className="text-xs text-ink-muted mb-3">Khách chọn một cách khi đặt hàng, không tính thêm phí. Để trống nếu bán nguyên trạng.</p>
      <div className="flex flex-wrap gap-2 mb-3">
        {prep.length === 0 && <span className="text-sm text-ink-subtle">Chưa có cách sơ chế.</span>}
        {prep.map((p) => (
          <span key={p} className="inline-flex items-center gap-1 rounded-full border border-primary/40 bg-primary-soft pl-3 pr-1 h-7 text-xs font-medium text-primary">
            {p}
            <button type="button" aria-label={`Xóa ${p}`} className="size-5 inline-flex items-center justify-center rounded-full hover:bg-primary/10" onClick={() => onChange(prep.filter((x) => x !== p))}>
              <X className="size-3" />
            </button>
          </span>
        ))}
      </div>
      <div className="flex gap-2 max-w-md">
        <Input
          size="sm"
          className="flex-1"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              add(text)
            }
          }}
          placeholder="VD: Thái mỏng 2mm"
        />
        <Button size="sm" variant="secondary" icon={Plus} disabled={!text.trim()} onClick={() => add(text)}>
          Thêm
        </Button>
      </div>
      {missing.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 mt-3">
          <span className="text-xs text-ink-muted">Thêm nhanh:</span>
          {missing.map((m) => (
            <button key={m} type="button" onClick={() => add(m)} className="inline-flex items-center gap-1 rounded-full border border-line px-3 py-1 text-xs hover:bg-surface-muted">
              <Plus className="size-3" /> {m}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/* ---------------- Tab: Hàng đóng sẵn ---------------- */
function PackTab({ form, set, errors, lock, clearanceCard }) {
  const unit = UNIT_SHORT[form.unit]
  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-semibold text-ink mb-3">Quy cách đóng gói</p>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Đơn vị bán">
            <Select value={form.unit} onChange={set('unit')} options={PACK_UNITS} />
          </Field>
          <Field label={`Trọng lượng 1 ${unit}`} hint="Trọng lượng danh nghĩa; để trống nếu không áp dụng">
            <Input type="number" min={0} value={form.packWeight} onChange={set('packWeight')} suffix="g" className="num" />
          </Field>
          <div className="rounded-lg bg-surface-muted border border-line p-3 text-xs text-ink-muted self-end">
            Tồn kho đếm theo <span className="font-medium text-ink">{unit}</span>
            {Number(form.packWeight) > 0 && (
              <>
                <br />1 {unit} = <span className="num font-medium text-ink">{weight(Number(form.packWeight))}</span>
              </>
            )}
          </div>
        </div>
      </div>
      <div>
        <p className="text-sm font-semibold text-ink mb-3">Giá bán</p>
        <PriceFields form={form} set={set} errors={errors} lock={lock} priceLabel={`Giá bán / ${unit}`} costLabel={`Giá vốn / ${unit}`} />
      </div>
      {clearanceCard}
      <LockNote lock={lock} />
    </div>
  )
}

/* ---------------- Giảm giá cận hạn (hàng cắt / đóng sẵn) ---------------- */
function ClearanceCard({ form, clearance, onChange, storageType, error, lock }) {
  const storeTiers = storageType?.tiers ?? []
  const { can } = useSession()
  const seeCost = can('cost.view')
  const { mode, tiers } = clearance
  const errs = mode === 'custom' ? tierErrors(tiers) : {}
  const effective =
    mode === 'store' ? [...storeTiers].sort((a, b) => b.days - a.days) : mode === 'custom' ? cleanTiers(tiers.filter((_, i) => !errs[i])) : []
  const setTiers = (next) => onChange({ ...clearance, tiers: next })
  const update = (i, p) => setTiers(tiers.map((t, j) => (j === i ? { ...t, ...p } : t)))
  const pick = (m) => {
    if (lock || m === mode) return
    // chuyển sang "Riêng": gợi ý bắt đầu từ quy tắc chung (hoặc 1 mức mặc định)
    const seed = tiers.length ? tiers : storeTiers.length ? storeTiers.map((t) => ({ ...t })) : [{ days: 1, pct: 20 }]
    onChange({ mode: m, tiers: m === 'custom' ? seed : tiers })
  }
  const addTier = () => {
    const minDays = Math.min(...tiers.map((t) => Number(t.days) || 0))
    const maxPct = Math.max(...tiers.map((t) => Number(t.pct) || 0))
    setTiers([...tiers, { days: Math.max(0, minDays - 1), pct: Math.min(90, maxPct + 15) }])
  }
  const num = (v) => (v === '' ? '' : parseInt(String(v).replace(/\D/g, ''), 10) || 0)

  // Dòng giá để so với giá vốn: hàng cắt = giá/kg + từng quy cách; đóng sẵn = giá bán
  const perUnitCost = Number(form.cost) || 0
  const rows =
    form.type === 'cut'
      ? [
          { key: 'kg', label: 'Giá / kg', price: Number(form.price) || 0, cost: perUnitCost },
          ...form.options.filter((o) => Number(o.grams) > 0).map((o) => ({ key: o.id, label: o.label || optionLabel(Number(o.grams)), price: Number(o.price) || 0, cost: (perUnitCost * Number(o.grams)) / 1000 })),
        ]
      : [{ key: 'unit', label: `Giá / ${UNIT_SHORT[form.unit] ?? 'đơn vị'}`, price: Number(form.price) || 0, cost: perUnitCost }]
  const belowCost = seeCost && perUnitCost > 0 && rows.some((r) => r.price > 0 && effective.some((t) => dealPrice(r.price, t.pct) < r.cost))

  return (
    <div className="rounded-lg border border-line p-4">
      <div className="flex items-start gap-3 mb-3">
        <span className="size-8 rounded-md bg-warning-soft flex items-center justify-center shrink-0"><BadgePercent className="size-4 text-warning" /></span>
        <div>
          <p className="text-sm font-semibold text-ink">Giảm giá cận hạn</p>
          <p className="text-xs text-ink-muted">Lần nhập sắp tới hạn sử dụng được bán “giá tốt”. Hàng quá hạn luôn ngừng bán. Set / combo không dùng hàng giá tốt.</p>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-1 bg-canvas p-1 rounded-lg" role="radiogroup" aria-label="Giảm giá cận hạn">
        {CLEARANCE_MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            role="radio"
            aria-checked={mode === m.id}
            disabled={lock}
            title={lock ? LOCK_TITLE : undefined}
            onClick={() => pick(m.id)}
            className={clsx('rounded-md px-2 py-1.5 text-xs font-medium disabled:cursor-not-allowed', mode === m.id ? 'bg-surface shadow-sm text-ink' : 'text-ink-muted hover:text-ink')}
          >
            {m.label}
          </button>
        ))}
      </div>

      <div className="mt-3">
        {mode === 'store' && (
          <p className="text-xs text-ink-muted">
            {storageType?.name ?? 'Kiểu bảo quản'}:{' '}
            {storeTiers.length ? (
              [...storeTiers].sort((a, b) => b.days - a.days).map((t, i) => (
                <span key={t.days}>
                  {i ? ' · ' : ''}còn ≤ <span className="num">{t.days}</span> ngày giảm <span className="num font-medium text-ink">{t.pct}%</span>
                </span>
              ))
            ) : (
              <span>không áp dụng giảm giá</span>
            )}
            {' — do Quản trị hệ thống cấu hình ở '}
            <Link to="/app/storage-types" className="text-primary hover:underline">Kiểu bảo quản</Link>
          </p>
        )}
        {mode === 'none' && <p className="text-xs text-ink-muted">Sản phẩm này luôn bán giá thường tới khi hết hạn.</p>}
        {mode === 'custom' && (
          <div className="space-y-2">
            {tiers.map((t, i) => (
              <div key={i}>
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="text-ink-muted">Còn ≤</span>
                  <Input size="sm" value={t.days} disabled={lock} onChange={(e) => update(i, { days: num(e.target.value) })} suffix="ngày" className="num w-28" aria-label="Số ngày còn tới hạn" />
                  <span className="text-ink-muted">→ giảm</span>
                  <Input size="sm" value={t.pct} disabled={lock} onChange={(e) => update(i, { pct: num(e.target.value) })} suffix="%" className="num w-24" aria-label="Phần trăm giảm" />
                  {!lock && <IconButton size="sm" icon={Trash2} label="Xóa mức giảm" onClick={() => setTiers(tiers.filter((_, j) => j !== i))} />}
                </div>
                {errs[i] && <p className="text-xs text-danger mt-1">{errs[i]}</p>}
              </div>
            ))}
            {!lock && tiers.length < MAX_TIERS && (
              <Button size="xs" variant="ghost" icon={Plus} onClick={() => (tiers.length ? addTier() : setTiers([{ days: 1, pct: 20 }]))}>
                Thêm mức giảm
              </Button>
            )}
          </div>
        )}
        {error && <p className="text-xs text-danger mt-1">{error}</p>}
      </div>

      {effective.length > 0 && rows.some((r) => r.price > 0) && (
        <div className="mt-4 border border-line rounded-lg overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-surface-muted text-ink-muted">
              <tr>
                <th className="text-left font-medium px-3 py-2">Giá</th>
                <th className="text-right font-medium px-3 py-2 whitespace-nowrap">Giá thường</th>
                {effective.map((t) => (
                  <th key={t.days} className="text-right font-medium px-3 py-2 whitespace-nowrap">
                    −{t.pct}%<span className="block font-normal text-[11px] text-ink-subtle">{expiryText(t.days)}</span>
                  </th>
                ))}
                <th className="text-right font-medium px-3 py-2 whitespace-nowrap">Giá vốn</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.filter((r) => r.price > 0).map((r) => (
                <tr key={r.key}>
                  <td className="px-3 py-2 text-ink whitespace-nowrap">{r.label}</td>
                  <td className="px-3 py-2 text-right"><Money value={r.price} muted /></td>
                  {effective.map((t) => {
                    const dp = dealPrice(r.price, t.pct)
                    const under = seeCost && r.cost > 0 && dp < r.cost
                    return (
                      <td key={t.days} className="px-3 py-2 text-right">
                        <Money value={dp} className={under ? 'text-danger font-semibold' : 'text-warning font-medium'} />
                        {under && <span className="block text-[11px] text-danger whitespace-nowrap">Dưới giá vốn</span>}
                      </td>
                    )
                  })}
                  <td className="px-3 py-2 text-right">
                    <Can perm="cost.view" mode="mask"><Money value={r.cost || null} muted /></Can>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {belowCost && <p className="text-xs text-danger mt-2">Có mức giảm làm giá bán thấp hơn giá vốn — cân nhắc giảm ít hơn để không lỗ.</p>}
    </div>
  )
}

/* ---------------- Tab: Set / combo ---------------- */
function ComboTab({ form, set, patch, errors, lock, products, validComponents, comboSets }) {
  const price = Number(form.price) || 0
  // Thành phần chỉ lấy từ hàng cắt / đóng sẵn (không lồng combo trong combo)
  const choices = products.filter((p) => p.type !== 'combo')
  const retail = validComponents.reduce((s, c) => s + componentRetail(c, products), 0)
  const saving = retail - price
  const update = (i, c) => patch({ components: form.components.map((x, j) => (j === i ? c : x)) })
  const used = (i) => form.components.filter((_, j) => j !== i).map((c) => Number(c.productId))

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-semibold text-ink">Thành phần</p>
        <p className="text-xs text-ink-muted mb-3">Lấy từ thịt cắt (theo gram) hoặc hàng đóng sẵn (theo số lượng). Bán 1 set sẽ trừ tồn từng thành phần.</p>
        <div className="border border-line rounded-lg divide-y divide-line">
          <div className="grid grid-cols-[1fr_120px_110px_40px] gap-3 px-4 py-2 bg-surface-muted text-xs font-medium text-ink-muted rounded-t-lg">
            <span>Sản phẩm</span>
            <span>Lượng / set</span>
            <span className="text-right">Giá lẻ</span>
            <span />
          </div>
          {form.components.length === 0 && <p className="px-4 py-4 text-sm text-ink-subtle">Chưa có thành phần.</p>}
          {form.components.map((c, i) => {
            const cp = byId(products, c.productId)
            const isCut = cp?.type === 'cut'
            const have = cp?.stock.sellable ?? 0
            const need = amountOf(c)
            return (
              <div key={i} className="grid grid-cols-[1fr_120px_110px_40px] gap-3 px-4 py-2 items-start">
                <div className="min-w-0">
                  <Select
                    size="sm"
                    value={c.productId ? String(c.productId) : ''}
                    placeholder="Chọn sản phẩm"
                    onChange={(e) => {
                      const np = byId(products, e.target.value)
                      if (np) update(i, np.type === 'cut' ? { productId: np.id, grams: 300 } : { productId: np.id, qty: 1 })
                    }}
                    options={choices
                      .filter((p) => !used(i).includes(p.id) && (p.status !== 'paused' || p.id === Number(c.productId)))
                      .map((p) => ({
                        value: String(p.id),
                        label: `${p.image} ${p.name} · ${p.type === 'cut' ? 'cắt theo gram' : UNIT_SHORT[p.unit]}`,
                      }))}
                  />
                  {cp && (
                    <p className={clsx('text-[11px] mt-1', need > 0 && have < need ? 'text-danger' : 'text-ink-subtle')}>
                      Tồn {formatStock(cp, have)}
                      {need > 0 && <> · đủ cho <span className="num">{number(Math.floor(have / need))}</span> set</>}
                    </p>
                  )}
                </div>
                <Input
                  size="sm"
                  type="number"
                  min={0}
                  disabled={!cp}
                  value={(isCut ? c.grams : c.qty) ?? ''}
                  onChange={(e) => {
                    const v = e.target.value === '' ? '' : Number(e.target.value)
                    update(i, isCut ? { productId: c.productId, grams: v } : { productId: c.productId, qty: v })
                  }}
                  suffix={cp ? (isCut ? 'g' : UNIT_SHORT[cp.unit]) : undefined}
                  className="num"
                />
                <span className="text-right text-sm pt-1.5">{cp ? <Money value={componentRetail(c, products)} muted /> : '—'}</span>
                <IconButton size="sm" icon={Trash2} label="Xóa thành phần" onClick={() => patch({ components: form.components.filter((_, j) => j !== i) })} />
              </div>
            )
          })}
        </div>
        {errors.components && <p className="text-xs text-danger mt-1">{errors.components}</p>}
        <Button variant="secondary" size="sm" icon={Plus} className="mt-3" onClick={() => patch({ components: [...form.components, { productId: '' }] })}>
          Thêm thành phần
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Số người dùng">
          <Input type="number" min={1} value={form.serves} onChange={set('serves')} suffix="người" className="num" />
        </Field>
        <Field label="Đồ kèm" hint="Rau, nấm, nước lẩu… — không theo dõi tồn. Dữ liệu mẫu: hệ thống chưa lưu đồ kèm." className="sm:col-span-2">
          <Input value={form.extras} onChange={set('extras')} placeholder="VD: Rau, nấm, nước lẩu" />
        </Field>
      </div>

      <div>
        <p className="text-sm font-semibold text-ink mb-3">Giá set</p>
        <PriceFields form={form} set={set} errors={errors} lock={lock} priceLabel="Giá bán / set" costLabel="Giá vốn / set" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-lg bg-surface-muted border border-line p-3 text-sm space-y-1">
          <div className="flex justify-between">
            <span className="text-ink-muted">Tổng giá mua lẻ</span>
            <Money value={retail} />
          </div>
          <div className="flex justify-between">
            <span className="text-ink-muted">Giá set</span>
            <Money value={price || null} />
          </div>
          <div className="flex justify-between pt-1 border-t border-line">
            <span className="text-ink-muted">{saving >= 0 ? 'Khách tiết kiệm' : 'Cao hơn giá lẻ'}</span>
            {price && retail ? (
              <span className={clsx('num font-semibold', saving >= 0 ? 'text-fresh' : 'text-warning')}>
                {money(Math.abs(saving))} ({pct(diffPct(retail, price))})
              </span>
            ) : (
              <span className="text-ink-subtle">—</span>
            )}
          </div>
        </div>
        <div className="rounded-lg bg-surface-muted border border-line p-3 text-sm">
          <p className="text-ink-muted">Còn bán được</p>
          <p className="num text-2xl font-semibold mt-0.5">{number(comboSets)} set</p>
          <p className="text-xs text-ink-subtle mt-1">Tồn theo thành phần — lấy số set nhỏ nhất mà mỗi thành phần đáp ứng được.</p>
        </div>
      </div>
      {price > 0 && retail > 0 && saving < 0 && (
        <Alert tone="info" title="Giá set cao hơn tổng giá lẻ các thành phần">
          {form.extras.trim() ? `Phần chênh lệch cần bù cho đồ kèm (${form.extras.trim()}) — đồ kèm không tính vào giá lẻ.` : 'Khách mua lẻ từng thành phần sẽ rẻ hơn mua set.'}
        </Alert>
      )}
      <LockNote lock={lock} />
    </div>
  )
}

/* ---------------- Tab: Lịch sử giá ---------------- */
function HistoryTab({ history, unit }) {
  const chart = useMemo(
    () =>
      [...history]
        .filter((h) => h.scope === 'Mọi kênh' || h.scope === 'Website')
        .sort((a, b) => a.at.localeCompare(b.at))
        .map((h) => ({ d: date(h.at).slice(0, 5), price: h.newPrice })),
    [history],
  )
  if (!history.length) return <EmptyState icon={CalendarClock} title="Chưa có lịch sử giá" description="Lịch sử sẽ được ghi lại mỗi khi giá bán thay đổi." />
  return (
    <div className="space-y-5">
      <Alert tone="info">Lịch sử giá đang là dữ liệu mẫu — hệ thống chưa lưu lịch sử đổi giá.</Alert>
      {chart.length > 1 && (
        <div className="h-48 -ml-3">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chart}>
              <CartesianGrid stroke="#E7E5E4" vertical={false} />
              <XAxis dataKey="d" tick={{ fontSize: 11, fill: '#57534E' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: '#57534E' }} axisLine={false} tickLine={false} width={70} tickFormatter={(v) => number(v / 1000) + 'k'} domain={['dataMin - 5000', 'dataMax + 5000']} />
              <Tooltip formatter={(v) => [money(v), 'Giá bán']} />
              <Line type="stepAfter" dataKey="price" stroke="#B42318" strokeWidth={2} dot={{ r: 3 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
      <Table
        dense
        rows={history}
        columns={[
          {
            key: 'at',
            header: 'Thời điểm áp dụng',
            render: (h) => (
              <div className="whitespace-nowrap">
                <span className="num text-xs">{dateTime(h.at)}</span>
                {h.scheduled && (
                  <Badge tone="info" className="ml-2">
                    Sắp áp dụng
                  </Badge>
                )}
              </div>
            ),
          },
          { key: 'scope', header: 'Phạm vi', render: (h) => <span className="text-xs text-ink-muted">{h.scope}</span> },
          {
            key: 'change',
            header: `Giá ${unitLabel(unit)}`,
            align: 'right',
            render: (h) => (
              <span className="whitespace-nowrap">
                {h.oldPrice != null && (
                  <>
                    <Money value={h.oldPrice} muted /> →{' '}
                  </>
                )}
                <Money value={h.newPrice} strong />
              </span>
            ),
          },
          {
            key: 'pct',
            header: '±',
            align: 'right',
            render: (h) => {
              if (h.oldPrice == null) return <span className="text-xs text-ink-subtle">Mới</span>
              const d = diffPct(h.oldPrice, h.newPrice)
              return <span className={clsx('num text-xs font-medium', d > 0 ? 'text-warning' : 'text-fresh')}>{pct(d)}</span>
            },
          },
          { key: 'by', header: 'Người sửa', render: (h) => <span className="whitespace-nowrap">{h.by}</span> },
          { key: 'reason', header: 'Lý do', render: (h) => <span className="text-xs text-ink-muted">{h.reason}</span> },
        ]}
      />
    </div>
  )
}
