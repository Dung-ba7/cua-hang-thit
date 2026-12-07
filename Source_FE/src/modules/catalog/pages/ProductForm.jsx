import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import clsx from 'clsx'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { CalendarClock, ImagePlus, Lock, PackageSearch, Plus, Save, Trash2, X } from 'lucide-react'
import {
  Alert, Badge, Button, Can, Card, CardHeader, ConfirmDialog, EmptyState, Field, IconButton, Input, KeyValue, LotChip, Modal, Money,
  PageHeader, ProductThumb, ReasonModal, Select, StatusBadge, StorageTag, Switch, Table, Tabs, Textarea, unitLabel, useToast, Weight,
} from '@/components/ui'
import { categories, lots, productOf, TODAY } from '@/mocks/data'
import { date, dateTime, diffPct, money, number, pct, weight } from '@/lib/format'
import { useSession } from '@/lib/session'
import {
  CHANNEL_OPTIONS, channelLabel, GROUP_OPTIONS, groupLabel, PREP_CATALOG, prepOptionsOf, priceHistoryOf, priceMatrixOf, PRICE_REASONS,
  PRODUCT_STATUS, productExtras, ROUNDING_OPTIONS, SUB_CATEGORIES, subCategoryOf, UNIT_OPTIONS, UNIT_SHORT,
} from '../mocks'

const WEIGHED = ['kg', 'g']
const EMOJIS = ['🥩', '🥓', '🍖', '🍗', '🐓', '🫀', '🧊', '🍲', '🍱', '🧂']

const blankForm = {
  name: '', sku: '', category: '', subCategory: '', image: '🥩', description: '', origin: '', storageGuide: '', storage: 'chilled', status: 'selling',
  unit: 'kg', refWeight: 500, minWeight: 200, step: 50, packWeight: 300, rounding: '10g', priceRounding: '100d', tolerance: 5, price: '', cost: '',
}

function fromProduct(p) {
  const ex = productExtras(p)
  return {
    ...blankForm,
    ...p,
    subCategory: subCategoryOf(p.id) ?? '',
    description: ex.description,
    storageGuide: ex.storageGuide,
    refWeight: p.refWeight ?? blankForm.refWeight,
    minWeight: p.minWeight ?? blankForm.minWeight,
    step: p.step ?? blankForm.step,
    packWeight: p.packWeight ?? blankForm.packWeight,
  }
}

export default function ProductForm() {
  const { id } = useParams()
  const isNew = !id
  const product = isNew ? null : productOf(id)
  const navigate = useNavigate()

  if (!isNew && !product)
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
  return <ProductFormInner key={id ?? 'new'} product={product} />
}

function ProductFormInner({ product }) {
  const isNew = !product
  const navigate = useNavigate()
  const toast = useToast()
  const { can, user } = useSession()
  const canPrice = can('price.edit')

  const [tab, setTab] = useState('general')
  const [form, setForm] = useState(() => (product ? fromProduct(product) : blankForm))
  const [errors, setErrors] = useState({})
  const [preps, setPreps] = useState(() => prepOptionsOf(product))
  const [prices, setPrices] = useState(() => priceMatrixOf(product))
  const [history, setHistory] = useState(() => priceHistoryOf(product))
  const [dirty, setDirty] = useState(false)
  const set = (k) => (v) => {
    setForm((f) => ({ ...f, [k]: v?.target ? v.target.value : v }))
    setDirty(true)
    if (errors[k]) setErrors((e) => ({ ...e, [k]: undefined }))
  }

  const weighed = WEIGHED.includes(form.unit)
  const price = Number(form.price) || 0
  const cost = Number(form.cost) || 0
  const marginPct = price ? ((price - cost) / price) * 100 : 0
  const productLots = product ? lots.filter((l) => l.productId === product.id) : []
  const sellable = productLots.filter((l) => ['active', 'near_expiry'].includes(l.status)).reduce((s, l) => s + l.qty - l.reserved, 0)

  const save = () => {
    const e = {}
    if (!form.name.trim()) e.name = 'Nhập tên sản phẩm'
    if (!form.sku.trim()) e.sku = 'Nhập mã SKU'
    if (!form.category) e.category = 'Chọn danh mục'
    if (!price) e.price = 'Nhập giá bán cơ sở'
    if (weighed && Number(form.minWeight) < Number(form.step)) e.minWeight = 'Trọng lượng tối thiểu phải ≥ bước tăng'
    setErrors(e)
    if (Object.keys(e).length) {
      toast('Vui lòng kiểm tra các trường còn thiếu', 'danger')
      if (e.name || e.sku || e.category) setTab('general')
      else if (e.minWeight) setTab('units')
      else if (e.price) setTab('pricing')
      return
    }
    setDirty(false)
    if (isNew) {
      toast(`Đã tạo sản phẩm “${form.name}”`)
      navigate('/app/products')
    } else toast('Đã lưu thay đổi sản phẩm')
  }

  const tabs = [
    { id: 'general', label: 'Thông tin chung', content: <GeneralTab form={form} set={set} errors={errors} /> },
    { id: 'units', label: 'Đơn vị & quy cách', content: <UnitsTab form={form} set={set} errors={errors} weighed={weighed} /> },
    { id: 'prep', label: 'Tùy chọn sơ chế', count: preps.length, content: <PrepTab preps={preps} setPreps={(fn) => (setPreps(fn), setDirty(true))} /> },
    {
      id: 'pricing',
      label: 'Giá bán',
      content: <PricingTab form={form} set={set} errors={errors} prices={prices} setPrices={setPrices} setHistory={setHistory} canPrice={canPrice} user={user} isNew={isNew} />,
    },
    { id: 'history', label: 'Lịch sử giá', count: history.length || undefined, content: <HistoryTab history={history} unit={form.unit} /> },
  ]

  return (
    <div>
      <PageHeader
        title={isNew ? 'Thêm sản phẩm' : form.name || product.name}
        subtitle={isNew ? 'Khai báo thông tin, quy cách bán, sơ chế và giá bán.' : <span className="num">{product.sku}</span>}
        badge={!isNew && <StatusBadge map={PRODUCT_STATUS} value={form.status} />}
        breadcrumbs={[{ label: 'Sản phẩm', to: '/app/products' }, { label: isNew ? 'Thêm mới' : product.name }]}
        actions={
          <>
            {dirty && <Badge tone="warning">Chưa lưu</Badge>}
            <Button variant="secondary" onClick={() => navigate('/app/products')}>
              Hủy
            </Button>
            <Button icon={Save} onClick={save}>
              {isNew ? 'Tạo sản phẩm' : 'Lưu thay đổi'}
            </Button>
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3 items-start">
        <Card className="lg:col-span-2">
          <Tabs tabs={tabs} value={tab} onChange={setTab} />
        </Card>

        <div className="space-y-6">
          <Card>
            <div className="flex items-center gap-4">
              <ProductThumb product={{ image: form.image }} size="lg" />
              <div className="min-w-0">
                <p className="font-semibold text-ink truncate">{form.name || 'Sản phẩm mới'}</p>
                <p className="num text-xs text-ink-subtle">{form.sku || 'Chưa có SKU'}</p>
                <div className="mt-1.5">
                  <StorageTag storage={form.storage} />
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
                    onClick={() => {
                      set('status')(k)
                      toast(`Trạng thái: ${s.label}`)
                    }}
                    className={clsx('rounded-md px-2 py-1.5 text-xs font-medium', form.status === k ? 'bg-surface shadow-sm text-ink' : 'text-ink-muted hover:text-ink')}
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
                [`Giá bán cơ sở`, price ? <span><Money value={price} strong /><span className="text-xs text-ink-subtle">{unitLabel(form.unit === 'g' ? 'kg' : form.unit)}</span></span> : '—'],
                ['Giá vốn', <Can perm="cost.view" mode="mask"><Money value={cost || null} muted /></Can>],
                [
                  'Biên lợi nhuận',
                  <Can perm="cost.view" mode="mask">
                    <span className={clsx('num font-semibold', marginPct < 25 ? 'text-warning' : 'text-fresh')}>{price ? `${number(marginPct, 1)}%` : '—'}</span>
                  </Can>,
                ],
                ['Đơn vị bán', UNIT_SHORT[form.unit]],
                !isNew && ['Có thể bán', product.unit === 'kg' ? <Weight grams={sellable} /> : <span className="num">{sellable} {UNIT_SHORT[product.unit]}</span>],
                ['Tùy chọn sơ chế', `${preps.filter((p) => p.active).length} đang bật`],
              ]}
            />
          </Card>

          {!isNew && (
            <Card>
              <CardHeader title="Lô đang tồn" subtitle="Theo thứ tự hết hạn trước (FEFO)" actions={<Link to="/app/inventory" className="text-xs text-primary hover:underline">Xem kho</Link>} />
              {productLots.length === 0 ? (
                <EmptyState className="!py-6" title="Chưa có lô nào" description="Sản phẩm này chưa được nhập kho." />
              ) : (
                <ul className="space-y-2">
                  {[...productLots]
                    .sort((a, b) => a.expiry.localeCompare(b.expiry))
                    .map((l) => (
                      <li key={l.id} className="flex items-center justify-between gap-2">
                        <LotChip lot={l} to={`/app/lots/${l.id}`} />
                        <span className="text-xs text-ink-muted">{l.unitCount ? <span className="num">{l.qty} {UNIT_SHORT[product.unit]}</span> : <Weight grams={l.qty} />}</span>
                      </li>
                    ))}
                </ul>
              )}
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}

/* ---------------- Tab: Thông tin chung ---------------- */
function GeneralTab({ form, set, errors }) {
  const subs = SUB_CATEGORIES.filter((s) => s.parent === form.category)
  return (
    <div className="space-y-5">
      <div className="flex gap-5">
        <div className="shrink-0">
          <p className="text-xs font-medium text-ink-muted mb-1.5">Ảnh sản phẩm</p>
          <div className="size-32 rounded-lg border-2 border-dashed border-line bg-surface-muted flex flex-col items-center justify-center gap-1">
            <span className="text-5xl">{form.image}</span>
            <span className="text-[11px] text-ink-subtle inline-flex items-center gap-1">
              <ImagePlus className="size-3" /> Kéo thả ảnh
            </span>
          </div>
          <div className="flex flex-wrap gap-1 mt-2 w-32">
            {EMOJIS.map((e) => (
              <button key={e} type="button" onClick={() => set('image')(e)} className={clsx('size-6 rounded text-sm', form.image === e ? 'bg-primary-soft ring-1 ring-primary' : 'hover:bg-canvas')}>
                {e}
              </button>
            ))}
          </div>
        </div>
        <div className="flex-1 grid gap-4 sm:grid-cols-2 content-start">
          <Field label="Tên sản phẩm" required error={errors.name} className="sm:col-span-2">
            <Input value={form.name} onChange={set('name')} placeholder="VD: Ba chỉ heo" />
          </Field>
          <Field label="Mã SKU" required error={errors.sku} hint="Dùng cho mã vạch & tem lô">
            <Input value={form.sku} onChange={(e) => set('sku')(e.target.value.toUpperCase())} placeholder="HEO-BACHI" className="num" />
          </Field>
          <Field label="Kiểu bảo quản">
            <Select
              value={form.storage}
              onChange={set('storage')}
              options={[
                { value: 'chilled', label: 'Mát 0–4°C (hàng tươi)' },
                { value: 'frozen', label: 'Đông lạnh ≤ -18°C' },
                { value: 'ambient', label: 'Nhiệt độ thường' },
              ]}
            />
          </Field>
          <Field label="Danh mục" required error={errors.category}>
            <Select
              value={form.category}
              onChange={(e) => {
                set('category')(e.target.value)
                set('subCategory')('')
              }}
              placeholder="Chọn danh mục"
              options={categories.map((c) => ({ value: c.id, label: `${c.icon} ${c.name}` }))}
            />
          </Field>
          <Field label="Danh mục con">
            <Select value={form.subCategory} onChange={set('subCategory')} placeholder={subs.length ? 'Không chọn' : 'Không có danh mục con'} disabled={!subs.length} options={subs.map((s) => ({ value: s.id, label: s.name }))} />
          </Field>
        </div>
      </div>
      <Field label="Mô tả" hint="Ghi chú nội bộ, gợi ý tư vấn khách">
        <Textarea value={form.description} onChange={set('description')} placeholder="Đặc điểm, gợi ý món ăn…" />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nguồn gốc" hint="Trang trại / nhà cung cấp / nước nhập khẩu">
          <Input value={form.origin} onChange={set('origin')} placeholder="VD: Trang trại Đồng Nai" />
        </Field>
        <Field label="Hướng dẫn bảo quản" hint="In trên tem & trang QR">
          <Textarea rows={2} value={form.storageGuide} onChange={set('storageGuide')} placeholder="Bảo quản 0–4°C…" />
        </Field>
      </div>
    </div>
  )
}

/* ---------------- Tab: Đơn vị & quy cách ---------------- */
function UnitsTab({ form, set, errors, weighed }) {
  const min = Number(form.minWeight) || 0
  const step = Number(form.step) || 0
  const preview = step > 0 ? Array.from({ length: 6 }, (_, i) => min + i * step) : []
  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-ink-muted mb-2">Đơn vị bán</p>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {UNIT_OPTIONS.map((u) => (
            <button
              key={u.value}
              type="button"
              onClick={() => set('unit')(u.value)}
              className={clsx('rounded-lg border p-3 text-left transition', form.unit === u.value ? 'border-primary bg-primary-soft/50 ring-1 ring-primary' : 'border-line hover:bg-surface-muted')}
            >
              <p className="font-semibold text-ink">{UNIT_SHORT[u.value]}</p>
              <p className="text-[11px] text-ink-muted mt-0.5">{WEIGHED.includes(u.value) ? 'Theo cân' : 'Quy cách cố định'}</p>
            </button>
          ))}
        </div>
      </div>

      {weighed ? (
        <div>
          <p className="text-sm font-semibold text-ink mb-3">Trọng lượng khi đặt hàng</p>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Trọng lượng tham khảo" hint="Gợi ý mặc định khi khách chọn">
              <Input type="number" value={form.refWeight} onChange={set('refWeight')} suffix="g" className="num" />
            </Field>
            <Field label="Trọng lượng tối thiểu" error={errors.minWeight}>
              <Input type="number" value={form.minWeight} onChange={set('minWeight')} suffix="g" className="num" />
            </Field>
            <Field label="Bước tăng">
              <Input type="number" value={form.step} onChange={set('step')} suffix="g" className="num" />
            </Field>
          </div>
          <div className="mt-3 rounded-lg bg-surface-muted border border-line p-3">
            <p className="text-xs text-ink-muted mb-2">Gợi ý trọng lượng khi nhận đơn:</p>
            <div className="flex flex-wrap gap-1.5">
              {preview.map((w) => (
                <span key={w} className={clsx('num rounded-full border px-2.5 py-0.5 text-xs', w === Number(form.refWeight) ? 'border-primary bg-primary-soft text-primary' : 'border-line bg-surface')}>
                  {weight(w)}
                </span>
              ))}
              <span className="text-xs text-ink-subtle self-center">…</span>
            </div>
          </div>
        </div>
      ) : (
        <div>
          <p className="text-sm font-semibold text-ink mb-3">Quy cách đóng gói</p>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label={`Trọng lượng 1 ${UNIT_SHORT[form.unit]}`} hint="Trọng lượng danh nghĩa in trên tem">
              <Input type="number" value={form.packWeight} onChange={set('packWeight')} suffix="g" className="num" />
            </Field>
            <Field label="Dung sai cho phép" hint="Lệch ± so với quy cách">
              <Input type="number" value={form.tolerance} onChange={set('tolerance')} suffix="%" className="num" />
            </Field>
            <div className="rounded-lg bg-surface-muted border border-line p-3 text-xs text-ink-muted self-end">
              Quy đổi: <span className="num font-medium text-ink">1 {UNIT_SHORT[form.unit]} = {weight(Number(form.packWeight) || 0)}</span>
              <br />≈ <span className="num">{number(1000 / (Number(form.packWeight) || 1), 2)}</span> {UNIT_SHORT[form.unit]}/kg
            </div>
          </div>
        </div>
      )}

      <div>
        <p className="text-sm font-semibold text-ink mb-3">Quy đổi & làm tròn</p>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Làm tròn trọng lượng" hint="Áp dụng khi cân thực tế">
            <Select value={form.rounding} onChange={set('rounding')} options={ROUNDING_OPTIONS.filter((o) => !o.value.endsWith('d'))} />
          </Field>
          <Field label="Làm tròn thành tiền">
            <Select value={form.priceRounding} onChange={set('priceRounding')} options={ROUNDING_OPTIONS.filter((o) => o.value === 'none' || o.value.endsWith('d'))} />
          </Field>
          {weighed && (
            <Field label="Ngưỡng chênh lệch cân" hint="Vượt ngưỡng → chờ khách xác nhận">
              <Input type="number" value={form.tolerance} onChange={set('tolerance')} suffix="%" className="num" />
            </Field>
          )}
        </div>
        {weighed && (
          <p className="text-xs text-ink-subtle mt-3">
            1 kg = 1.000 g. Giá niêm yết theo kg; đơn vị “g” chỉ đổi cách hiển thị trên đơn đặt.
          </p>
        )}
      </div>
    </div>
  )
}

/* ---------------- Tab: Tùy chọn sơ chế ---------------- */
function PrepTab({ preps, setPreps }) {
  const toast = useToast()
  const missing = PREP_CATALOG.filter((c) => !preps.some((p) => p.name === c.name))
  const add = (tpl = { name: '', surcharge: 0 }) => setPreps((l) => [...l, { id: `new-${Date.now()}-${Math.random()}`, ...tpl, active: true }])
  const update = (id, patch) => setPreps((l) => l.map((p) => (p.id === id ? { ...p, ...patch } : p)))
  return (
    <div>
      <p className="text-sm text-ink-muted mb-4">Khách và nhân viên chọn cách sơ chế khi đặt hàng. Phụ phí (nếu có) cộng vào mỗi dòng hàng.</p>
      {preps.length === 0 ? (
        <EmptyState className="border border-dashed border-line rounded-lg" title="Chưa có tùy chọn sơ chế" description="Sản phẩm bán nguyên trạng. Thêm tùy chọn như thái lát, xay, chặt… nếu cửa hàng hỗ trợ." action={<Button size="sm" icon={Plus} onClick={() => add()}>Thêm tùy chọn</Button>} />
      ) : (
        <div className="border border-line rounded-lg divide-y divide-line">
          <div className="grid grid-cols-[1fr_160px_90px_40px] gap-3 px-4 py-2 bg-surface-muted text-xs font-medium text-ink-muted rounded-t-lg">
            <span>Tên tùy chọn</span>
            <span className="text-right">Phụ phí</span>
            <span>Bật</span>
            <span />
          </div>
          {preps.map((p) => (
            <div key={p.id} className="grid grid-cols-[1fr_160px_90px_40px] gap-3 px-4 py-2 items-center">
              <Input size="sm" value={p.name} onChange={(e) => update(p.id, { name: e.target.value })} placeholder="VD: Thái mỏng 2mm" />
              <Input size="sm" type="number" value={p.surcharge} onChange={(e) => update(p.id, { surcharge: Number(e.target.value) })} suffix="VNĐ" className="num text-right" />
              <Switch checked={p.active} onChange={(v) => update(p.id, { active: v })} />
              <IconButton
                size="sm"
                icon={Trash2}
                label="Xóa tùy chọn"
                onClick={() => {
                  setPreps((l) => l.filter((x) => x.id !== p.id))
                  toast(`Đã xóa tùy chọn “${p.name || 'chưa đặt tên'}”`)
                }}
              />
            </div>
          ))}
        </div>
      )}
      {preps.length > 0 && (
        <Button variant="secondary" size="sm" icon={Plus} className="mt-3" onClick={() => add()}>
          Thêm tùy chọn
        </Button>
      )}
      {missing.length > 0 && (
        <div className="mt-5">
          <p className="text-xs text-ink-muted mb-2">Thêm nhanh:</p>
          <div className="flex flex-wrap gap-2">
            {missing.map((m) => (
              <button key={m.name} type="button" onClick={() => add(m)} className="inline-flex items-center gap-1 rounded-full border border-line px-3 py-1 text-xs hover:bg-surface-muted">
                <Plus className="size-3" /> {m.name}
                {m.surcharge > 0 && <span className="num text-ink-subtle">+{money(m.surcharge)}</span>}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

/* ---------------- Tab: Giá bán ---------------- */
function PricingTab({ form, set, errors, prices, setPrices, setHistory, canPrice, user, isNew }) {
  const toast = useToast()
  const [draft, setDraft] = useState({})
  const [effective, setEffective] = useState(TODAY)
  const [reasonOpen, setReasonOpen] = useState(false)
  const [addOpen, setAddOpen] = useState(false)
  const [cancelRow, setCancelRow] = useState(null)
  const lockTitle = canPrice ? undefined : 'Bạn không có quyền sửa giá bán (price.edit)'
  const unitSuffix = unitLabel(form.unit === 'g' ? 'kg' : form.unit)
  const changed = Object.entries(draft).filter(([rid, v]) => prices.find((p) => p.id === rid)?.price !== Number(v) && Number(v) > 0)

  const commit = ({ reason, note }) => {
    const future = effective > TODAY
    const stamp = Date.now()
    let next = [...prices]
    const entries = changed.map(([rid, v]) => {
      const row = prices.find((p) => p.id === rid)
      if (future) next.push({ ...row, id: `${rid}-sch-${stamp}`, price: Number(v), effectiveFrom: effective, status: 'scheduled' })
      else next = next.map((p) => (p.id === rid ? { ...p, price: Number(v), effectiveFrom: effective } : p))
      return {
        id: `h-${rid}-${stamp}`,
        at: future ? `${effective}T00:00:00` : '2026-12-03T09:00:00',
        scope: `${channelLabel(row.channel)} · ${groupLabel(row.group)}`,
        oldPrice: row.price,
        newPrice: Number(v),
        by: user.name,
        reason: note ? `${reason} — ${note}` : reason,
        scheduled: future,
      }
    })
    setPrices(next)
    setHistory((h) => [...entries, ...h])
    toast(future ? `Đã lên lịch ${changed.length} giá mới từ ${date(effective)}` : `Đã cập nhật ${changed.length} mức giá`)
    setDraft({})
    setReasonOpen(false)
  }

  const generate = () => {
    if (!Number(form.price)) return toast('Nhập giá bán cơ sở trước', 'danger')
    const p = { id: 'new', price: Number(form.price), unit: form.unit === 'g' ? 'kg' : form.unit }
    setPrices(priceMatrixOf(p).filter((r) => r.status === 'active'))
    toast('Đã tạo giá cho các kênh / nhóm khách từ giá cơ sở')
  }

  return (
    <div className="space-y-5">
      {!canPrice && (
        <Alert tone="warning" title="Chỉ xem">
          Vai trò hiện tại không có quyền <span className="font-medium">Sửa giá bán</span>. Liên hệ Manager để thay đổi giá.
        </Alert>
      )}
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Giá bán cơ sở" required error={errors.price} hint={`Giá niêm yết ${unitSuffix}`}>
          <Input type="number" value={form.price} onChange={set('price')} disabled={!canPrice && !isNew} title={lockTitle} suffix="VNĐ" className="num" />
        </Field>
        <Field label="Giá vốn tham chiếu" hint="Cập nhật tự động từ phiếu nhập">
          <Can perm="cost.view" mode="mask">
            <Input type="number" value={form.cost} onChange={set('cost')} suffix="VNĐ" className="num" />
          </Can>
        </Field>
        <Field label="Biên lợi nhuận">
          <div className="h-10 flex items-center">
            <Can perm="cost.view" mode="mask">
              <span className="num text-lg font-semibold">{Number(form.price) ? `${number(((form.price - form.cost) / form.price) * 100, 1)}%` : '—'}</span>
            </Can>
          </div>
        </Field>
      </div>

      <div className="border border-line rounded-lg">
        <div className="flex flex-wrap items-center gap-2 p-3 border-b border-line">
          <p className="font-semibold text-sm mr-auto">Giá theo kênh · nhóm khách</p>
          <Button size="sm" variant="secondary" icon={Plus} disabled={!canPrice} title={lockTitle} onClick={() => setAddOpen(true)}>
            Thêm mức giá
          </Button>
        </div>
        <Table
          dense
          rows={prices}
          columns={[
            { key: 'channel', header: 'Kênh', render: (r) => <Badge tone={r.channel === 'order' ? 'info' : 'neutral'} dot={false}>{channelLabel(r.channel)}</Badge> },
            { key: 'group', header: 'Nhóm khách', render: (r) => groupLabel(r.group) },
            {
              key: 'price',
              header: `Giá ${unitSuffix} (VNĐ)`,
              align: 'right',
              className: 'min-w-48',
              render: (r) =>
                canPrice && r.status === 'active' ? (
                  <Input
                    size="sm"
                    type="number"
                    className={clsx('money-input num min-w-40 text-right', draft[r.id] != null && Number(draft[r.id]) !== r.price && 'border-warning bg-warning-soft')}
                    value={draft[r.id] ?? r.price}
                    onChange={(e) => setDraft((d) => ({ ...d, [r.id]: e.target.value }))}
                  />
                ) : (
                  <Money value={r.price} strong />
                ),
            },
            {
              key: 'diff',
              header: 'So với cơ sở',
              align: 'right',
              render: (r) => {
                const d = diffPct(Number(form.price), Number(draft[r.id] ?? r.price))
                return <span className={clsx('num text-xs', d === 0 ? 'text-ink-subtle' : d > 0 ? 'text-ink' : 'text-info')}>{Number(form.price) ? pct(d) : '—'}</span>
              },
            },
            { key: 'eff', header: 'Hiệu lực từ', render: (r) => <span className="num text-xs">{date(r.effectiveFrom)}</span> },
            {
              key: 'status',
              header: '',
              render: (r) =>
                r.status === 'scheduled' ? (
                  <div className="flex items-center gap-1">
                    <Badge tone="info" icon={CalendarClock}>Đã lên lịch</Badge>
                    {canPrice && <IconButton size="sm" icon={X} label="Hủy giá đã lên lịch" onClick={() => setCancelRow(r)} />}
                  </div>
                ) : (
                  <Badge tone="fresh">Đang áp dụng</Badge>
                ),
            },
          ]}
          empty={
            <EmptyState
              title="Chưa có giá theo kênh · nhóm khách"
              description="Hệ thống dùng giá cơ sở cho mọi kênh và nhóm khách. Có thể tạo nhanh từ giá cơ sở rồi chỉnh từng mức."
              action={<Button size="sm" variant="secondary" disabled={!canPrice && !isNew} onClick={generate}>Tạo từ giá cơ sở</Button>}
            />
          }
        />
        {canPrice && changed.length > 0 && (
          <div className="flex flex-wrap items-end gap-3 p-3 border-t border-line bg-warning-soft/50">
            <p className="text-sm mr-auto">
              <span className="font-semibold">{changed.length}</span> mức giá đã thay đổi
            </p>
            <Field label="Áp dụng từ ngày">
              <Input size="sm" type="date" min={TODAY} value={effective} onChange={(e) => setEffective(e.target.value)} className="w-40" />
            </Field>
            <Button size="sm" variant="ghost" onClick={() => setDraft({})}>
              Bỏ thay đổi
            </Button>
            <Button size="sm" icon={Save} onClick={() => setReasonOpen(true)}>
              {effective > TODAY ? 'Lên lịch giá mới' : 'Lưu giá'}
            </Button>
          </div>
        )}
      </div>
      {!canPrice && (
        <p className="text-xs text-ink-subtle inline-flex items-center gap-1">
          <Lock className="size-3" /> Các ô giá bị khóa theo quyền.
        </p>
      )}

      <ReasonModal
        open={reasonOpen}
        onClose={() => setReasonOpen(false)}
        onConfirm={commit}
        title="Xác nhận thay đổi giá"
        description={`${changed.length} mức giá sẽ ${effective > TODAY ? `áp dụng từ ${date(effective)}` : 'áp dụng ngay'}. Lịch sử giá sẽ ghi nhận người sửa và lý do.`}
        reasons={PRICE_REASONS}
        confirmLabel="Lưu giá"
      />
      <AddPriceModal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        basePrice={Number(form.price)}
        onAdd={(row) => {
          const scheduled = row.effectiveFrom > TODAY
          setPrices((l) => [...l, { ...row, id: `add-${Date.now()}`, status: scheduled ? 'scheduled' : 'active' }])
          setHistory((h) => [
            { id: `h-add-${Date.now()}`, at: `${row.effectiveFrom}T00:00:00`, scope: `${channelLabel(row.channel)} · ${groupLabel(row.group)}`, oldPrice: null, newPrice: row.price, by: user.name, reason: 'Thêm mức giá mới', scheduled },
            ...h,
          ])
          toast(scheduled ? `Đã lên lịch mức giá mới từ ${date(row.effectiveFrom)}` : 'Đã thêm mức giá')
          setAddOpen(false)
        }}
      />
      <ConfirmDialog
        open={!!cancelRow}
        onClose={() => setCancelRow(null)}
        danger
        title="Hủy giá đã lên lịch?"
        description={cancelRow ? `Mức giá ${money(cancelRow.price)} dự kiến áp dụng từ ${date(cancelRow.effectiveFrom)} sẽ bị hủy.` : ''}
        confirmLabel="Hủy giá"
        onConfirm={() => {
          setPrices((l) => l.filter((p) => p.id !== cancelRow.id))
          toast('Đã hủy giá đã lên lịch')
          setCancelRow(null)
        }}
      />
    </div>
  )
}

function AddPriceModal({ open, onClose, onAdd, basePrice }) {
  const [row, setRow] = useState({ channel: 'order', group: 'retail', price: '', effectiveFrom: TODAY })
  const s = (k) => (e) => setRow((r) => ({ ...r, [k]: e.target.value }))
  const valid = Number(row.price) > 0 && row.effectiveFrom
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Thêm mức giá"
      subtitle="Giá riêng cho kênh bán hoặc nhóm khách"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Hủy
          </Button>
          <Button disabled={!valid} onClick={() => onAdd({ ...row, price: Number(row.price) })}>
            Thêm giá
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Kênh bán">
          <Select value={row.channel} onChange={s('channel')} options={CHANNEL_OPTIONS} />
        </Field>
        <Field label="Nhóm khách">
          <Select value={row.group} onChange={s('group')} options={GROUP_OPTIONS} />
        </Field>
        <Field label="Giá bán" required hint={basePrice && Number(row.price) ? `So với giá cơ sở: ${pct(diffPct(basePrice, Number(row.price)))}` : undefined}>
          <Input type="number" value={row.price} onChange={s('price')} suffix="VNĐ" className="num" placeholder={basePrice ? String(basePrice) : ''} />
        </Field>
        <Field label="Áp dụng từ" hint={row.effectiveFrom > TODAY ? 'Giá sẽ tự động áp dụng vào ngày này' : 'Áp dụng ngay'}>
          <Input type="date" min={TODAY} value={row.effectiveFrom} onChange={s('effectiveFrom')} />
        </Field>
      </div>
    </Modal>
  )
}

/* ---------------- Tab: Lịch sử giá ---------------- */
function HistoryTab({ history, unit }) {
  const chart = useMemo(
    () =>
      [...history]
        .filter((h) => h.scope === 'Mọi kênh' || (h.scope.startsWith('Đơn đặt') && h.scope.includes('Khách lẻ')))
        .sort((a, b) => a.at.localeCompare(b.at))
        .map((h) => ({ d: date(h.at).slice(0, 5), price: h.newPrice })),
    [history],
  )
  if (!history.length) return <EmptyState icon={CalendarClock} title="Chưa có lịch sử giá" description="Lịch sử sẽ được ghi lại mỗi khi giá bán thay đổi." />
  return (
    <div className="space-y-5">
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
            header: `Giá ${unitLabel(unit === 'g' ? 'kg' : unit)}`,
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
