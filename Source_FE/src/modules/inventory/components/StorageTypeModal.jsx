import { useState } from 'react'
import { DEFAULT_CLEARANCE_TIERS } from '@freshmeat/clearance'
import clsx from 'clsx'
import { BadgePercent, Plus, Save, Trash2 } from 'lucide-react'
import { Button, Field, IconButton, Input, Modal, STORAGE_ICONS, StorageTag, Switch, Textarea, unitLabel } from '@/components/ui'
import { money } from '@/lib/format'
import { dealOptionPrice, dealPrice } from '@/mocks/data'
import { expiryText, productsUsing } from '../store'

const MAX_TIERS = 2
/** Màu nhãn (tone của Badge) — chấm màu để chọn */
const TONES = [
  { id: 'info', label: 'Xanh dương', dot: 'bg-info' },
  { id: 'cold', label: 'Xanh băng', dot: 'bg-cold' },
  { id: 'fresh', label: 'Xanh lá', dot: 'bg-fresh' },
  { id: 'warning', label: 'Cam', dot: 'bg-warning' },
  { id: 'danger', label: 'Đỏ', dot: 'bg-danger' },
  { id: 'primary', label: 'Đỏ đậm', dot: 'bg-primary' },
  { id: 'neutral', label: 'Xám', dot: 'bg-ink-subtle' },
]
const ICON_LABELS = { thermometer: 'Nhiệt kế', snowflake: 'Bông tuyết', package: 'Thùng hàng', droplets: 'Giọt nước' }
/** Ví dụ khi kiểu bảo quản chưa có sản phẩm nào */
const SAMPLE = { name: 'Sản phẩm mẫu', price: 10000, type: 'cut', unit: 'kg' }

const intOrBlank = (v) => (String(v).trim() === '' ? '' : parseInt(String(v).replace(/\D/g, ''), 10) || 0)

/** "Hàng mát" → "hang-mat" */
const slugOf = (name) =>
  name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

/** Mã mới không trùng: slug theo tên, trùng thì thêm -2, -3…; tên không ra slug thì st-<n> */
const newIdFor = (name, ids) => {
  const base = slugOf(name)
  if (!base) {
    let n = ids.length + 1
    while (ids.includes(`st-${n}`)) n++
    return `st-${n}`
  }
  let id = base
  for (let n = 2; ids.includes(id); n++) id = `${base}-${n}`
  return id
}

/** Lỗi từng mức giảm: { [index]: 'thông báo' } */
function tierErrors(tiers, shelfLifeDays) {
  const errs = {}
  tiers.forEach((t, i) => {
    if (t.days === '' || !(Number(t.days) >= 0)) errs[i] = 'Số ngày phải ≥ 0'
    else if (t.pct === '' || Number(t.pct) < 1 || Number(t.pct) > 90) errs[i] = 'Mức giảm từ 1 đến 90%'
    else if (tiers.findIndex((x) => Number(x.days) === Number(t.days)) !== i) errs[i] = 'Trùng số ngày với mức khác'
    else if (shelfLifeDays > 0 && Number(t.days) >= shelfLifeDays) errs[i] = `Số ngày phải nhỏ hơn hạn sử dụng gợi ý (${shelfLifeDays} ngày)`
  })
  return errs
}

/**
 * Thêm / sửa kiểu bảo quản. `type` = null → thêm mới.
 * onSave(type) nhận object đầy đủ { id, name, temp, shelfLifeDays, icon, tone, active, guide, tiers }.
 */
export default function StorageTypeModal({ type, types, onClose, onSave }) {
  const isNew = !type
  const [draft, setDraft] = useState(() => ({
    name: type?.name ?? '',
    temp: type?.temp ?? '',
    shelfLifeDays: type?.shelfLifeDays ?? 3,
    guide: type?.guide ?? '',
    icon: type?.icon ?? 'thermometer',
    tone: type?.tone ?? 'info',
    active: type?.active ?? true,
  }))
  const [discountOn, setDiscountOn] = useState(() => (type ? type.tiers.length > 0 : true))
  const [tiers, setTiers] = useState(() => (type?.tiers?.length ? [...type.tiers] : [...DEFAULT_CLEARANCE_TIERS]).sort((a, b) => b.days - a.days).map((t) => ({ ...t })))
  const [touched, setTouched] = useState(false)
  const set = (k) => (e) => setDraft((d) => ({ ...d, [k]: e?.target ? e.target.value : e }))

  const name = draft.name.trim()
  const shelf = Number(draft.shelfLifeDays) || 0
  const tierErrs = discountOn ? tierErrors(tiers, shelf) : {}
  const errors = {
    name: !name ? 'Nhập tên kiểu bảo quản' : types.some((t) => t.id !== type?.id && t.name.trim().toLowerCase() === name.toLowerCase()) ? 'Đã có kiểu bảo quản trùng tên' : undefined,
    shelfLifeDays: draft.shelfLifeDays === '' || shelf < 1 ? 'Hạn sử dụng gợi ý tối thiểu 1 ngày' : undefined,
    tiers: discountOn && !tiers.length ? 'Thêm ít nhất 1 mức giảm, hoặc chọn “Không áp dụng”' : undefined,
  }
  const invalid = errors.name || errors.shelfLifeDays || errors.tiers || Object.keys(tierErrs).length > 0
  const shown = (k) => (touched ? errors[k] : undefined)

  const updateTier = (i, p) => setTiers((ts) => ts.map((t, j) => (j === i ? { ...t, ...p } : t)))
  const addTier = () => {
    if (!tiers.length) return setTiers(DEFAULT_CLEARANCE_TIERS.map((tier) => ({ ...tier })))
    const minDays = Math.min(...tiers.map((t) => Number(t.days) || 0))
    const maxPct = Math.max(...tiers.map((t) => Number(t.pct) || 0))
    setTiers([...tiers, { days: Math.max(0, minDays - 1), pct: Math.min(90, maxPct + 15) }])
  }
  const toggleDiscount = (on) => {
    setDiscountOn(on)
    if (on && !tiers.length) setTiers(DEFAULT_CLEARANCE_TIERS.map((tier) => ({ ...tier })))
  }

  // Ví dụ giá: sản phẩm đầu tiên (không phải combo) đang dùng kiểu này, chưa có thì sản phẩm mẫu 10.000 ₫/100 g
  const sample = (type && productsUsing(type.id).find((p) => p.type !== 'combo')) || SAMPLE
  const priceUnit = sample.type === 'cut' ? '/100 g' : unitLabel(sample.unit)
  const validTiers = discountOn ? tiers.filter((_, i) => !tierErrs[i]).map((t) => ({ days: Number(t.days), pct: Number(t.pct) })).sort((a, b) => b.days - a.days) : []

  const save = () => {
    setTouched(true)
    if (invalid) return
    onSave({
      ...(type ?? {}),
      id: type?.id ?? newIdFor(name, types.map((t) => t.id)),
      name,
      temp: draft.temp.trim(),
      shelfLifeDays: shelf,
      guide: draft.guide.trim(),
      icon: draft.icon,
      tone: draft.tone,
      active: draft.active,
      tiers: discountOn ? tiers.map((t) => ({ days: Number(t.days), pct: Number(t.pct) })).sort((a, b) => b.days - a.days) : [],
    })
  }

  return (
    <Modal
      open
      size="lg"
      onClose={onClose}
      title={isNew ? 'Thêm kiểu bảo quản' : `Sửa kiểu bảo quản “${type.name}”`}
      subtitle="Áp dụng ngay cho mọi sản phẩm thuộc kiểu này."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Hủy
          </Button>
          <Button icon={Save} disabled={touched && !!invalid} onClick={save}>
            {isNew ? 'Thêm kiểu bảo quản' : 'Lưu thay đổi'}
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        <div className="flex items-center gap-3 rounded-lg bg-surface-muted border border-line px-4 py-3">
          <span className="text-xs text-ink-muted">Xem trước:</span>
          <StorageTag type={{ ...draft, name: name || 'Tên kiểu bảo quản' }} />
          {draft.temp.trim() && <span className="text-xs text-ink-subtle num">{draft.temp}</span>}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Tên kiểu bảo quản" required error={shown('name')} className="sm:col-span-2">
            <Input autoFocus value={draft.name} onChange={set('name')} placeholder="VD: Hàng mát, Ướp đá…" />
          </Field>
          <Field label="Nhiệt độ bảo quản" hint="Hiển thị kèm tên, VD “0–2°C”">
            <Input value={draft.temp} onChange={set('temp')} placeholder="0–2°C" className="num" />
          </Field>
          <Field label="Hạn sử dụng gợi ý khi nhập" required error={shown('shelfLifeDays')} hint="Điền sẵn hạn sử dụng khi nhập hàng (vẫn sửa được)">
            <Input value={draft.shelfLifeDays} onChange={(e) => set('shelfLifeDays')(intOrBlank(e.target.value))} suffix="ngày" className="num" inputMode="numeric" />
          </Field>
          <Field label="Hướng dẫn bảo quản cho khách" hint="Điền sẵn cho sản phẩm mới thuộc kiểu này" className="sm:col-span-2">
            <Textarea rows={2} value={draft.guide} onChange={set('guide')} placeholder="VD: Bảo quản 0–4°C, dùng trong 2–3 ngày kể từ ngày mua." />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <p className="text-xs font-medium text-ink-muted mb-1.5">Biểu tượng</p>
            <div className="flex flex-wrap gap-1.5">
              {Object.entries(STORAGE_ICONS).map(([key, Icon]) => (
                <button
                  key={key}
                  type="button"
                  title={ICON_LABELS[key] ?? key}
                  aria-label={ICON_LABELS[key] ?? key}
                  aria-pressed={draft.icon === key}
                  onClick={() => set('icon')(key)}
                  className={clsx('size-9 rounded-md border inline-flex items-center justify-center', draft.icon === key ? 'border-primary bg-primary-soft text-primary' : 'border-line text-ink-muted hover:bg-canvas')}
                >
                  <Icon className="size-4" />
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="text-xs font-medium text-ink-muted mb-1.5">Màu nhãn</p>
            <div className="flex flex-wrap gap-1.5">
              {TONES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  title={t.label}
                  aria-label={t.label}
                  aria-pressed={draft.tone === t.id}
                  onClick={() => set('tone')(t.id)}
                  className={clsx('size-9 rounded-md border inline-flex items-center justify-center', draft.tone === t.id ? 'border-primary ring-2 ring-primary/15' : 'border-line hover:bg-canvas')}
                >
                  <span className={clsx('size-4 rounded-full', t.dot)} />
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="rounded-lg border border-line p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className="size-8 rounded-md bg-warning-soft flex items-center justify-center shrink-0"><BadgePercent className="size-4 text-warning" /></span>
              <div>
                <p className="text-sm font-semibold text-ink">Quy tắc giảm giá cận hạn</p>
                <p className="text-xs text-ink-muted">Lần nhập sắp tới hạn được bán “giá tốt”. Áp mức có số ngày nhỏ nhất mà lần nhập thỏa.</p>
              </div>
            </div>
            <Switch checked={discountOn} onChange={toggleDiscount} label={discountOn ? 'Áp dụng' : 'Không áp dụng'} />
          </div>
          {!discountOn ? (
            <p className="mt-3 text-xs text-ink-subtle">Không áp dụng — hàng bán giá thường tới khi hết hạn.</p>
          ) : (
            <div className="mt-3 space-y-2">
              {tiers.map((t, i) => (
                <div key={i}>
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="text-ink-muted">Còn ≤</span>
                    <Input size="sm" value={t.days} onChange={(e) => updateTier(i, { days: intOrBlank(e.target.value) })} suffix="ngày" className={clsx('num w-28', tierErrs[i] && 'ring-1 ring-danger rounded-md')} aria-label="Số ngày còn tới hạn" />
                    <span className="text-ink-muted">→ giảm</span>
                    <Input size="sm" value={t.pct} onChange={(e) => updateTier(i, { pct: intOrBlank(e.target.value) })} suffix="%" className={clsx('num w-24', tierErrs[i] && 'ring-1 ring-danger rounded-md')} aria-label="Phần trăm giảm" />
                    <IconButton size="sm" icon={Trash2} label="Xóa mức giảm" onClick={() => setTiers(tiers.filter((_, j) => j !== i))} />
                  </div>
                  {tierErrs[i] && <p className="text-xs text-danger mt-1">{tierErrs[i]}</p>}
                </div>
              ))}
              {tiers.length < MAX_TIERS && (
                <Button size="xs" variant="ghost" icon={Plus} onClick={addTier}>
                  Thêm mức giảm
                </Button>
              )}
              {shown('tiers') && <p className="text-xs text-danger">{errors.tiers}</p>}
              {validTiers.length > 0 && (
                <p className="text-xs text-ink-muted pt-1">
                  Ví dụ: {sample.name} <span className="num">{money(sample.price)}{priceUnit}</span>
                  {validTiers.map((t, i) => (
                    <span key={t.days}>
                      {i ? ' · ' : ' → '}
                      {expiryText(t.days)}: <span className="num font-medium text-warning">{money(sample.type === 'cut' ? dealOptionPrice(sample.price, 100, t.pct) : dealPrice(sample.price, t.pct))}{priceUnit}</span>
                    </span>
                  ))}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </Modal>
  )
}
