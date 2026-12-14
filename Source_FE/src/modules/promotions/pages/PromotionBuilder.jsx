import clsx from 'clsx'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CircleAlert, CircleCheck, Save, Shuffle, Zap } from 'lucide-react'
import {
  Alert, Badge, Button, Card, CardHeader, Divider, Field, Input, MaterialIcon, Money, PageHeader, Select, useToast,
} from '@/components/ui'
import { api } from '@/lib/api'
import { useSession } from '@/lib/session'
import { money } from '@/lib/format'
import { lineLabel, productOf } from '@/mocks/data'
import { CUSTOMER_GROUPS, PROMO_CHANNELS, PROMO_TYPES, SAMPLE_SHIP_FEE, STACK_RULES, sampleCart } from '../mocks'
import PromoTicket from '../components/PromoTicket'

const VALUE_TYPES = {
  default: [
    { value: 'percent', label: 'Giảm theo %' },
    { value: 'fixed', label: 'Giảm số tiền (₫)' },
  ],
  shipping: [
    { value: 'freeship', label: 'Miễn phí ship' },
  ],
}

const initial = {
  type: 'coupon',
  name: '',
  code: '',
  valueType: 'percent',
  value: 10,
  maxDiscount: 50000,
  minOrder: 200000,
  applyCategoryId: null,
  requiresCombo: false,
  channels: ['web', 'phone', 'social'],
  customerGroup: null,
  start: '2026-12-11T00:00',
  end: '2026-12-31T23:59',
  usageLimit: 300,
  perCustomer: 1,
  stack: 'shipping',
  priority: 2,
}

const genCode = () => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  return 'FM' + Array.from({ length: 6 }, () => chars[Math.floor(Math.random() * chars.length)]).join('')
}

function validate(f) {
  const e = {}
  if (!f.name.trim()) e.name = 'Nhập tên chương trình'
  if (f.type === 'coupon') {
    if (!f.code.trim()) e.code = 'Nhập hoặc tạo mã giảm giá'
    else if (!/^[A-Z0-9]{4,12}$/.test(f.code)) e.code = 'Mã gồm 4–12 ký tự chữ in hoa hoặc số'
  }
  if (f.valueType !== 'freeship') {
    if (!(f.value > 0)) e.value = 'Giá trị phải lớn hơn 0'
    else if (f.valueType === 'percent' && f.value > 100) e.value = 'Phần trăm không vượt quá 100%'
  }
  if (!f.start || !f.end) e.period = 'Chọn thời gian bắt đầu và kết thúc'
  else if (f.end <= f.start) e.period = 'Thời gian kết thúc phải sau thời gian bắt đầu'
  if (!f.channels.length) e.channels = 'Chọn ít nhất một kênh bán'
  if (f.usageLimit && f.perCustomer && Number(f.perCustomer) > Number(f.usageLimit)) e.perCustomer = 'Giới hạn mỗi khách không vượt giới hạn tổng'
  return e
}

/** Tính thử trên đơn mẫu */
function simulate(f, categories) {
  const lines = sampleCart.map((l) => ({ ...l, product: productOf(l.productId) }))
  const subtotal = lines.reduce((s, l) => s + l.amount, 0)
  let ship = SAMPLE_SHIP_FEE
  let discount = 0
  let note = ''
  const selectedCat = categories.find((c) => c.id === f.applyCategoryId)
  const eligibleLine = (l) => !selectedCat || l.product?.category === selectedCat.code
  const eligible = lines.filter(eligibleLine).reduce((s, l) => s + l.amount, 0)
  const meetsMin = subtotal >= (Number(f.minOrder) || 0)

  if (!meetsMin) {
    note = `Đơn mẫu chưa đạt tối thiểu ${money(f.minOrder)} — không áp dụng`
  } else if (f.type === 'shipping') {
    const sd = ship
    discount = f.maxDiscount ? Math.min(sd, f.maxDiscount) : sd
    ship = ship - discount
    return { lines, subtotal, discount: 0, shipDiscount: discount, ship, total: subtotal + ship, note }
  } else {
    discount = f.valueType === 'percent' ? Math.round((eligible * (f.value || 0)) / 100) : Math.min(eligible, f.value || 0)
    if (f.maxDiscount && f.valueType === 'percent') discount = Math.min(discount, f.maxDiscount)
    if (eligible < subtotal) note = 'Chỉ tính trên danh mục thỏa điều kiện'
  }
  return { lines, subtotal, discount, ship, total: subtotal - discount + ship, note }
}

function Chip({ active, disabled, onClick, children }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={clsx(
        'inline-flex items-center gap-1.5 rounded-full border px-3 h-8 text-xs font-medium transition-colors disabled:opacity-40',
        active ? 'border-primary bg-primary-soft text-primary' : 'border-line bg-surface text-ink-muted hover:border-ink-subtle',
      )}
    >
      {children}
    </button>
  )
}

const toggleIn = (arr, v) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v])

export default function PromotionBuilder() {
  const navigate = useNavigate()
  const toast = useToast()
  const { can } = useSession()
  const canEdit = can('promo.edit')
  const [f, setF] = useState(initial)
  const [categories, setCategories] = useState([])
  const [submitted, setSubmitted] = useState(false)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let cancelled = false
    api
      .get('/promotions')
      .then((res) => {
        if (!cancelled) setCategories(res.categories ?? [])
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])

  const set = (patch) => setF((s) => ({ ...s, ...patch }))
  const errors = useMemo(() => validate(f), [f])
  const err = (k) => (submitted ? errors[k] : undefined)
  const sim = useMemo(() => simulate(f, categories), [f, categories])
  const errorCount = Object.keys(errors).length

  const setType = (type) => {
    const patch = { type }
    if (type === 'shipping') Object.assign(patch, { valueType: 'freeship', value: 0, maxDiscount: 20000, stack: 'all' })
    else if (f.valueType === 'freeship') Object.assign(patch, { valueType: 'percent', value: 10 })
    if (type === 'order_value') Object.assign(patch, { minOrder: f.minOrder || 500000 })
    if (type !== 'coupon') patch.code = f.type === 'coupon' ? '' : f.code
    setF((s) => ({ ...s, ...patch }))
  }

  const save = async (activate) => {
    setSubmitted(true)
    if (errorCount) {
      toast(`Còn ${errorCount} lỗi cần sửa trước khi lưu`, 'danger')
      return
    }
    setSaving(true)
    try {
      const created = await api.post('/promotions', {
        name: f.name.trim(),
        type: f.type,
        code: f.type === 'coupon' ? f.code.trim() : null,
        valueType: f.valueType,
        value: f.valueType === 'freeship' ? 0 : Number(f.value) || 0,
        maxDiscount: f.maxDiscount ? Number(f.maxDiscount) : null,
        minOrder: Number(f.minOrder) || 0,
        applyCategoryId: f.type === 'shipping' ? null : f.applyCategoryId,
        requiresCombo: f.type === 'shipping' ? false : f.requiresCombo,
        channels: f.channels,
        customerGroup: f.customerGroup,
        start: f.start,
        end: f.end,
        usageLimit: f.usageLimit ? Number(f.usageLimit) : null,
        perCustomer: f.perCustomer ? Number(f.perCustomer) : null,
        stack: f.stack,
        priority: Number(f.priority),
        activate,
      })
      toast(
        activate
          ? `Đã kích hoạt ${created.id} — ${created.status === 'running' ? 'đang chạy' : 'lên lịch'}`
          : `Đã lưu nháp ${created.id}`,
      )
      navigate('/app/promotions')
    } catch (e) {
      toast(e.message || 'Không lưu được chương trình khuyến mãi', 'danger')
    } finally {
      setSaving(false)
    }
  }

  const valueOpts = f.type === 'shipping' ? VALUE_TYPES.shipping : VALUE_TYPES.default
  const isPct = f.valueType === 'percent'
  const selectedCategoryName = categories.find((c) => c.id === f.applyCategoryId)?.name ?? null

  return (
    <>
      <PageHeader
        title="Tạo khuyến mãi"
        breadcrumbs={[{ label: 'Khách hàng' }, { label: 'Khuyến mãi', to: '/app/promotions' }, { label: 'Tạo mới' }]}
        actions={
          <>
            <Button variant="ghost" onClick={() => navigate('/app/promotions')}>Hủy</Button>
            <Button variant="secondary" icon={Save} onClick={() => save(false)} disabled={!canEdit || saving} loading={saving}>Lưu nháp</Button>
            <Button icon={Zap} onClick={() => save(true)} disabled={!canEdit || saving} loading={saving} title={canEdit ? undefined : 'Cần quyền giảm giá / cấu hình cửa hàng'}>
              Kích hoạt
            </Button>
          </>
        }
      />

      {!canEdit && (
        <Alert tone="warning" title="Chỉ xem" className="mb-4">
          Vai trò hiện tại không có quyền tạo khuyến mãi. Liên hệ Chủ tiệm.
        </Alert>
      )}

      <div className="grid lg:grid-cols-3 gap-6 items-start">
        <div className="lg:col-span-2 space-y-6">
          {/* Loại */}
          <Card>
            <CardHeader title="1. Loại khuyến mãi" />
            <div className="grid sm:grid-cols-3 gap-3">
              {Object.entries(PROMO_TYPES).map(([id, t]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setType(id)}
                  className={clsx(
                    'text-left rounded-lg border p-3 transition-colors',
                    f.type === id ? 'border-primary bg-primary-soft/50 ring-2 ring-primary/15' : 'border-line hover:border-ink-subtle',
                  )}
                >
                  <div className="flex items-center gap-2">
                    <MaterialIcon name={t.icon} className="size-6" />
                    <span className={clsx('font-medium text-sm', f.type === id ? 'text-primary' : 'text-ink')}>{t.label}</span>
                  </div>
                  <p className="text-xs text-ink-muted mt-1">{t.desc}</p>
                </button>
              ))}
            </div>
          </Card>

          {/* Thông tin & giá trị */}
          <Card>
            <CardHeader title="2. Thông tin & giá trị ưu đãi" />
            <div className="grid sm:grid-cols-2 gap-4">
              <Field label="Tên chương trình" required error={err('name')} className="sm:col-span-2">
                <Input value={f.name} onChange={(e) => set({ name: e.target.value })} placeholder="VD: Giảm 10% cho khách mới" />
              </Field>
              {f.type === 'coupon' && (
                <Field label="Mã giảm giá" required error={err('code')} hint="Khách nhập mã khi đặt trên website hoặc nhắn khi đặt qua điện thoại / Zalo / Facebook">
                  <div className="flex gap-2">
                    <Input className="flex-1 num uppercase" value={f.code} onChange={(e) => set({ code: e.target.value.toUpperCase().replace(/\s/g, '') })} placeholder="VD: CHAO10" />
                    <Button variant="secondary" icon={Shuffle} onClick={() => set({ code: genCode() })}>Tạo mã</Button>
                  </div>
                </Field>
              )}
              <Field label="Hình thức giảm">
                <Select value={f.valueType} onChange={(e) => set({ valueType: e.target.value })} options={valueOpts} />
              </Field>
              {f.valueType !== 'freeship' && (
                <Field label="Giá trị" required error={err('value')}>
                  <Input type="number" min={0} className="num" value={f.value ?? ''} onChange={(e) => set({ value: e.target.value === '' ? '' : Number(e.target.value) })} suffix={isPct ? '%' : '₫'} />
                </Field>
              )}
              {(isPct || f.valueType === 'freeship') && (
                <Field label="Giảm tối đa" hint="Để trống nếu không giới hạn">
                  <Input type="number" min={0} className="num" value={f.maxDiscount ?? ''} onChange={(e) => set({ maxDiscount: e.target.value === '' ? null : Number(e.target.value) })} suffix="₫" />
                </Field>
              )}
            </div>
          </Card>

          {/* Điều kiện */}
          <Card>
            <CardHeader title="3. Điều kiện áp dụng" />
            <div className="space-y-5">
              <Field label="Giá trị đơn tối thiểu" hint={f.type === 'order_value' ? 'Bắt buộc với ưu đãi theo giá trị đơn' : 'Để 0 nếu không yêu cầu'} className="max-w-xs">
                <Input type="number" min={0} className="num" value={f.minOrder ?? 0} onChange={(e) => set({ minOrder: Number(e.target.value) })} suffix="₫" />
              </Field>
              {f.type !== 'shipping' && (
                <>
                  <div>
                    <p className="text-xs font-medium text-ink-muted mb-2">Danh mục áp dụng <span className="font-normal text-ink-subtle">(bỏ trống = tất cả)</span></p>
                    <div className="flex flex-wrap gap-2">
                      {categories.map((c) => (
                        <Chip key={c.id} active={f.applyCategoryId === c.id} onClick={() => set({ applyCategoryId: f.applyCategoryId === c.id ? null : c.id })}>
                          {c.name}
                        </Chip>
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-ink-muted mb-2">Điều kiện Set / Combo</p>
                    <Chip active={f.requiresCombo} onClick={() => set({ requiresCombo: !f.requiresCombo })}>
                      Chỉ áp dụng khi đơn có Set / Combo
                    </Chip>
                  </div>
                </>
              )}
              <div>
                <p className="text-xs font-medium text-ink-muted mb-2">Kênh bán <span className="text-danger">*</span></p>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(PROMO_CHANNELS).map(([id, label]) => (
                    <Chip key={id} active={f.channels.includes(id)} onClick={() => set({ channels: toggleIn(f.channels, id) })}>{label}</Chip>
                  ))}
                </div>
                {err('channels') && <p className="text-xs text-danger mt-1">{err('channels')}</p>}
              </div>
              <div>
                <p className="text-xs font-medium text-ink-muted mb-2">Nhóm khách <span className="font-normal text-ink-subtle">(bỏ trống = tất cả khách)</span></p>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(CUSTOMER_GROUPS).map(([id, label]) => (
                    <Chip key={id} active={f.customerGroup === id} onClick={() => set({ customerGroup: f.customerGroup === id ? null : id })}>{label}</Chip>
                  ))}
                </div>
              </div>
            </div>
          </Card>

          {/* Thời gian & giới hạn */}
          <Card>
            <CardHeader title="4. Thời gian & giới hạn sử dụng" />
            <div className="grid sm:grid-cols-2 gap-4">
              <Field label="Bắt đầu" required error={err('period')}>
                <Input type="datetime-local" className="num" value={f.start} onChange={(e) => set({ start: e.target.value })} />
              </Field>
              <Field label="Kết thúc" required>
                <Input type="datetime-local" className="num" value={f.end} onChange={(e) => set({ end: e.target.value })} />
              </Field>
              <Field label="Giới hạn tổng lượt dùng" hint="Để trống = không giới hạn">
                <Input type="number" min={0} className="num" value={f.usageLimit ?? ''} onChange={(e) => set({ usageLimit: e.target.value === '' ? null : Number(e.target.value) })} suffix="lượt" />
              </Field>
              <Field label="Giới hạn mỗi khách" error={err('perCustomer')} hint="Theo SĐT khách">
                <Input type="number" min={0} className="num" value={f.perCustomer ?? ''} onChange={(e) => set({ perCustomer: e.target.value === '' ? null : Number(e.target.value) })} suffix="lượt" />
              </Field>
            </div>
          </Card>

          {/* Kết hợp */}
          <Card>
            <CardHeader title="5. Quy tắc kết hợp ưu đãi" subtitle="Khi đơn thỏa nhiều chương trình, hệ thống áp theo độ ưu tiên (1 = cao nhất)" />
            <div className="grid sm:grid-cols-3 gap-3">
              {Object.entries(STACK_RULES).map(([id, label]) => (
                <label key={id} className={clsx('flex items-start gap-2.5 rounded-lg border p-3 cursor-pointer', f.stack === id ? 'border-primary bg-primary-soft/40' : 'border-line hover:border-ink-subtle')}>
                  <input type="radio" name="stack" className="mt-0.5 accent-primary" checked={f.stack === id} onChange={() => set({ stack: id })} />
                  <span>
                    <span className="block text-sm font-medium">{label}</span>
                    <span className="block text-xs text-ink-muted mt-0.5">
                      {id === 'none' && 'Chỉ áp một ưu đãi tốt nhất cho đơn'}
                      {id === 'shipping' && 'Cho phép cộng thêm ưu đãi phí giao hàng'}
                      {id === 'all' && 'Cộng dồn với mọi chương trình khác'}
                    </span>
                  </span>
                </label>
              ))}
            </div>
            <div className="flex items-end gap-4 mt-4">
              <Field label="Độ ưu tiên" className="w-40">
                <Select value={String(f.priority)} onChange={(e) => set({ priority: Number(e.target.value) })} options={[1, 2, 3, 4, 5].map((n) => ({ value: String(n), label: `Mức ${n}` }))} />
              </Field>
            </div>
          </Card>
        </div>

        {/* Cột phải: xem trước */}
        <div className="space-y-4 lg:sticky lg:top-4">
          <Card>
            <CardHeader title="Khách sẽ thấy" subtitle="Xem trước phiếu hiển thị trên website / gửi khách qua Zalo" />
            <div className="bg-canvas -mx-5 -mb-5 p-5 rounded-b-lg">
              <PromoTicket promo={{ ...f, code: f.type === 'coupon' ? f.code : null, applyCategoryName: selectedCategoryName }} />
            </div>
          </Card>

          <Card>
            <CardHeader title="Tính thử trên đơn mẫu" />
            <ul className="space-y-1.5 text-sm">
              {sim.lines.map((l, i) => (
                <li key={i} className="flex justify-between gap-2">
                  <span className="truncate text-ink-muted">
                    <MaterialIcon name={l.product?.image} className="mr-0.5 size-4 align-[-0.2em]" /> {lineLabel(l)}
                    {l.qty > 1 && <span className="num text-xs"> · x{l.qty}</span>}
                  </span>
                  <Money value={l.amount} />
                </li>
              ))}
            </ul>
            <Divider className="my-3" />
            <dl className="space-y-1.5 text-sm">
              <div className="flex justify-between"><dt className="text-ink-muted">Tạm tính</dt><dd><Money value={sim.subtotal} /></dd></div>
              <div className="flex justify-between"><dt className="text-ink-muted">Giảm giá</dt><dd className={clsx(sim.discount > 0 && 'text-fresh')}><span className="num">{sim.discount > 0 ? `−${money(sim.discount)}` : money(0)}</span></dd></div>
              <div className="flex justify-between">
                <dt className="text-ink-muted">Phí giao hàng</dt>
                <dd>
                  {sim.shipDiscount ? <span className="num text-xs text-ink-subtle line-through mr-1.5">{money(SAMPLE_SHIP_FEE)}</span> : null}
                  <Money value={sim.ship} />
                </dd>
              </div>
              <div className="flex justify-between pt-2 border-t border-line text-base font-bold"><dt>Tổng</dt><dd><Money value={sim.total} /></dd></div>
            </dl>
            {sim.note && <p className="text-xs text-ink-muted mt-2 italic">{sim.note}</p>}
          </Card>

          <Card>
            <CardHeader title="Kiểm tra cấu hình" actions={errorCount ? <Badge tone="danger">{errorCount} lỗi</Badge> : <Badge tone="fresh">Hợp lệ</Badge>} />
            {errorCount ? (
              <ul className="space-y-1.5">
                {Object.values(errors).map((m) => (
                  <li key={m} className="flex items-start gap-2 text-xs text-danger">
                    <CircleAlert className="size-3.5 shrink-0 mt-px" /> {m}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="flex items-center gap-2 text-xs text-fresh"><CircleCheck className="size-4" /> Sẵn sàng kích hoạt</p>
            )}
            <Button block className="mt-4" icon={Zap} onClick={() => save(true)} disabled={!canEdit || saving} loading={saving}>Kích hoạt</Button>
          </Card>
        </div>
      </div>
    </>
  )
}
