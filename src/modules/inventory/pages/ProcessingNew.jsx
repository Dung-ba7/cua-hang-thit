import clsx from 'clsx'
import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { CheckCircle2, Factory, Plus, Scale, Trash2 } from 'lucide-react'
import {
  Alert, Badge, Button, Card, CardHeader, EmptyState, ExpiryTag, Field, IconButton, Input, LotChip, PageHeader, Progress, ProductThumb, Select, Textarea, Weight, useToast,
} from '@/components/ui'
import { date, number, weight } from '@/lib/format'
import { productOf, products, staff } from '@/mocks/data'
import { useSession } from '@/lib/session'
import { BLOCKED, BLOCK_REASON, LOCATIONS, allLots, findLot, isCountLot, unitName } from '../mocks'
import { LotPickerModal, Qty } from '../components/shared'

const LOSS_LIMIT = 8
// Gợi ý sản phẩm đầu ra theo sản phẩm đầu vào
const SUGGEST = { p01: 'p04', p02: 'p04', p05: 'p14', p06: 'p14', p03: 'p15' }
const BYPRODUCT_NAMES = ['Mỡ vụn', 'Xương vụn', 'Gân & mỡ bò', 'Da heo', 'Thịt vụn']

let seq = 0
const key = () => `k${++seq}`

export default function ProcessingNew() {
  const navigate = useNavigate()
  const toast = useToast()
  const { user } = useSession()
  const [params] = useSearchParams()
  const preLot = params.get('lot') ? findLot(params.get('lot')) : null
  const preBlocked = preLot && BLOCKED.includes(preLot.status)

  const [inputs, setInputs] = useState(() => (preLot && !preBlocked ? [{ lotId: preLot.id, qty: '' }] : []))
  const [outputs, setOutputs] = useState(() =>
    preLot && !preBlocked ? [{ key: key(), productId: SUGGEST[preLot.productId] ?? preLot.productId, count: '', weight: '', expiry: preLot.expiry, location: 'Tủ trưng bày 1' }] : [],
  )
  const [byproducts, setByproducts] = useState([])
  const [note, setNote] = useState('')
  const [staffId, setStaffId] = useState('u3')
  const [picker, setPicker] = useState(false)
  const [submitted, setSubmitted] = useState(false)

  const inputLots = inputs.map((i) => findLot(i.lotId))
  const earliestExpiry = inputLots.length ? inputLots.map((l) => l.expiry).sort()[0] : null

  const totals = useMemo(() => {
    const input = inputs.reduce((s, i) => s + (Number(i.qty) || 0), 0)
    const output = outputs.reduce((s, o) => s + (Number(o.weight) || 0), 0)
    const byproduct = byproducts.reduce((s, b) => s + (Number(b.weight) || 0), 0)
    const loss = input - output - byproduct
    return { input, output, byproduct, loss, lossPct: input ? (loss / input) * 100 : 0, yieldPct: input ? (output / input) * 100 : 0 }
  }, [inputs, outputs, byproducts])

  const errors = []
  inputs.forEach((i) => {
    const lot = findLot(i.lotId)
    const q = Number(i.qty) || 0
    if (!q) errors.push(`Nhập lượng dùng cho lô ${i.lotId}`)
    else if (q > lot.qty - lot.reserved) errors.push(`Lô ${i.lotId} chỉ còn ${weight(lot.qty - lot.reserved)} có thể dùng`)
  })
  if (!inputs.length) errors.push('Chọn ít nhất một lô đầu vào')
  if (!outputs.length) errors.push('Thêm ít nhất một sản phẩm đầu ra')
  outputs.forEach((o, idx) => {
    if (!Number(o.weight)) errors.push(`Nhập trọng lượng đầu ra dòng ${idx + 1}`)
    if (earliestExpiry && o.expiry > earliestExpiry) errors.push(`HSD đầu ra dòng ${idx + 1} vượt HSD lô đầu vào sớm nhất (${date(earliestExpiry)})`)
  })
  if (totals.input && totals.loss < 0) errors.push('Đầu ra + phụ phẩm lớn hơn tổng đầu vào — kiểm tra lại số cân')
  const overLimit = totals.input > 0 && totals.lossPct > LOSS_LIMIT
  if (overLimit && !note.trim()) errors.push(`Hao hụt vượt ${LOSS_LIMIT}% — bắt buộc ghi chú lý do`)

  const addInput = (lot) => {
    setInputs((s) => [...s, { lotId: lot.id, qty: '' }])
    if (!outputs.length) setOutputs([{ key: key(), productId: SUGGEST[lot.productId] ?? lot.productId, count: '', weight: '', expiry: lot.expiry, location: 'Tủ trưng bày 1' }])
    setPicker(false)
  }
  const updInput = (i, patch) => setInputs((s) => s.map((x, j) => (j === i ? { ...x, ...patch } : x)))
  const updOutput = (k, patch) =>
    setOutputs((s) =>
      s.map((o) => {
        if (o.key !== k) return o
        const next = { ...o, ...patch }
        const p = productOf(next.productId)
        // Hàng đóng gói: tự tính trọng lượng theo quy cách khi đổi số đơn vị
        if ('count' in patch && p?.packWeight) next.weight = String((Number(patch.count) || 0) * p.packWeight)
        return next
      }),
    )
  const updBp = (k, patch) => setByproducts((s) => s.map((b) => (b.key === k ? { ...b, ...patch } : b)))

  const outLotId = (idx) => `SC-1203-${String(4 + idx).padStart(2, '0')}`

  const submit = () => {
    setSubmitted(true)
    if (errors.length) {
      toast('Còn thông tin chưa hợp lệ — xem mục cần sửa', 'danger')
      return
    }
    toast(`Đã ghi nhận mẻ PB-1203-05 — tạo ${outputs.length} lô đầu ra, liên kết ${inputs.length} lô cha`)
    navigate('/app/processing')
  }

  const lossTone = totals.loss < 0 ? 'danger' : overLimit ? 'warning' : 'fresh'

  return (
    <div>
      <PageHeader
        title="Ghi nhận sơ chế"
        subtitle="Chọn lô đầu vào và lượng dùng, ghi nhận đầu ra và phụ phẩm. Hao hụt và hiệu suất được tính tự động."
        breadcrumbs={[{ label: 'Kho & lô' }, { label: 'Sơ chế / phân cắt', to: '/app/processing' }, { label: 'Ghi nhận' }]}
        actions={
          <>
            <Button variant="secondary" onClick={() => navigate('/app/processing')}>Hủy</Button>
            <Button icon={CheckCircle2} onClick={submit}>Lưu & tạo lô</Button>
          </>
        }
      />

      {preBlocked && (
        <Alert tone="danger" title={`Lô ${preLot.id}: ${BLOCK_REASON[preLot.status].toLowerCase()} — chọn lô khác`} className="mb-5">
          Lô hết hạn, bị khóa, thu hồi hoặc cách ly không được dùng làm đầu vào sơ chế.
        </Alert>
      )}

      <div className="grid lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-5">
          {/* Đầu vào */}
          <Card padded={false}>
            <div className="p-5 pb-0">
              <CardHeader
                title="1. Lô đầu vào"
                subtitle="Một mẻ có thể dùng nhiều lô — hệ thống lưu đầy đủ lô cha và lượng sử dụng."
                actions={<Button size="sm" variant="secondary" icon={Plus} onClick={() => setPicker(true)}>Thêm lô</Button>}
              />
            </div>
            {inputs.length === 0 ? (
              <EmptyState icon={Factory} title="Chưa chọn lô đầu vào" description="Danh sách lô được gợi ý theo FEFO; lô hết hạn/khóa/thu hồi bị chặn." action={<Button size="sm" icon={Plus} onClick={() => setPicker(true)}>Chọn lô</Button>} />
            ) : (
              <div className="divide-y divide-line border-t border-line">
                {inputs.map((i, idx) => {
                  const lot = findLot(i.lotId)
                  const avail = lot.qty - lot.reserved
                  const q = Number(i.qty) || 0
                  const over = q > avail
                  return (
                    <div key={i.lotId} className="flex flex-wrap items-center gap-4 px-5 py-3">
                      <ProductThumb product={productOf(lot.productId)} size="sm" />
                      <div className="flex-1 min-w-48">
                        <p className="font-medium">{productOf(lot.productId)?.name}</p>
                        <div className="flex items-center gap-2 mt-0.5">
                          <LotChip lot={lot} />
                          <ExpiryTag expiry={lot.expiry} />
                        </div>
                      </div>
                      <div className="text-xs text-ink-muted text-right">
                        Có thể dùng
                        <p className="text-sm text-ink"><Qty lot={lot} value={avail} /></p>
                      </div>
                      <div className="w-40">
                        <Input type="number" min={0} value={i.qty} onChange={(e) => updInput(idx, { qty: e.target.value })} suffix="g" placeholder="Lượng dùng" className={clsx(over && '[&_input]:border-danger')} />
                        <div className="flex justify-between mt-1">
                          <button type="button" className="text-[11px] text-primary hover:underline" onClick={() => updInput(idx, { qty: String(avail) })}>Dùng hết</button>
                          {over && <span className="text-[11px] text-danger">Vượt tồn</span>}
                        </div>
                      </div>
                      <IconButton icon={Trash2} label="Bỏ lô" size="sm" onClick={() => setInputs((s) => s.filter((_, j) => j !== idx))} />
                    </div>
                  )
                })}
                <div className="flex justify-between px-5 py-3 bg-surface-muted text-sm">
                  <span className="text-ink-muted">Tổng đầu vào ({inputs.length} lô)</span>
                  <Weight grams={totals.input} className="font-semibold" />
                </div>
              </div>
            )}
          </Card>

          {/* Đầu ra */}
          <Card padded={false}>
            <div className="p-5 pb-0">
              <CardHeader
                title="2. Sản phẩm / lô đầu ra"
                subtitle="Mỗi dòng tạo một lô con mới, HSD không vượt lô đầu vào sớm nhất."
                actions={
                  <Button size="sm" variant="secondary" icon={Plus} onClick={() => setOutputs((s) => [...s, { key: key(), productId: 'p04', count: '', weight: '', expiry: earliestExpiry ?? '2026-12-04', location: 'Tủ trưng bày 1' }])}>
                    Thêm đầu ra
                  </Button>
                }
              />
            </div>
            {outputs.length === 0 ? (
              <EmptyState title="Chưa có đầu ra" description="Thêm sản phẩm đầu ra (vd. thịt xay gói 300 g, bò thái lát khay 250 g)." />
            ) : (
              <div className="divide-y divide-line border-t border-line">
                {outputs.map((o, idx) => {
                  const p = productOf(o.productId)
                  const counted = p && p.unit !== 'kg'
                  const expBad = earliestExpiry && o.expiry > earliestExpiry
                  return (
                    <div key={o.key} className="px-5 py-4 space-y-3">
                      <div className="flex items-center gap-2">
                        <Badge tone="fresh" dot={false} className="num">{outLotId(idx)}</Badge>
                        <span className="text-xs text-ink-subtle">Mã lô đầu ra tự sinh</span>
                        <IconButton icon={Trash2} label="Xóa dòng" size="sm" className="ml-auto" onClick={() => setOutputs((s) => s.filter((x) => x.key !== o.key))} />
                      </div>
                      <div className="grid sm:grid-cols-12 gap-3">
                        <Field label="Sản phẩm" className="sm:col-span-4">
                          <Select value={o.productId} onChange={(e) => updOutput(o.key, { productId: e.target.value })} options={products.map((x) => ({ value: x.id, label: x.name }))} />
                        </Field>
                        <Field label={counted ? `Số ${unitName(p.unit)}` : 'Số đơn vị'} className="sm:col-span-2" hint={counted && p.packWeight ? `${weight(p.packWeight)}/${unitName(p.unit)}` : 'không bắt buộc'}>
                          <Input type="number" min={0} value={o.count} onChange={(e) => updOutput(o.key, { count: e.target.value })} />
                        </Field>
                        <Field label="Trọng lượng" required className="sm:col-span-2">
                          <Input type="number" min={0} value={o.weight} onChange={(e) => updOutput(o.key, { weight: e.target.value })} suffix="g" />
                        </Field>
                        <Field label="HSD" className="sm:col-span-2" error={expBad ? 'Vượt HSD lô vào' : null}>
                          <Input type="date" value={o.expiry} max={earliestExpiry ?? undefined} onChange={(e) => updOutput(o.key, { expiry: e.target.value })} />
                        </Field>
                        <Field label="Vị trí" className="sm:col-span-2">
                          <Select value={o.location} onChange={(e) => updOutput(o.key, { location: e.target.value })} options={LOCATIONS.filter((l) => l !== 'Khu cách ly')} />
                        </Field>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </Card>

          {/* Phụ phẩm */}
          <Card>
            <CardHeader
              title="3. Phụ phẩm"
              subtitle="Mỡ, xương, gân… tách khỏi hao hụt để tính đúng hiệu suất."
              actions={<Button size="sm" variant="secondary" icon={Plus} onClick={() => setByproducts((s) => [...s, { key: key(), name: BYPRODUCT_NAMES[s.length % BYPRODUCT_NAMES.length], weight: '', handling: 'Bán phụ phẩm' }])}>Thêm phụ phẩm</Button>}
            />
            {byproducts.length === 0 ? (
              <p className="text-sm text-ink-subtle italic">Không có phụ phẩm.</p>
            ) : (
              <div className="space-y-2">
                {byproducts.map((b) => (
                  <div key={b.key} className="grid grid-cols-12 gap-3 items-center">
                    <Input className="col-span-5" value={b.name} onChange={(e) => updBp(b.key, { name: e.target.value })} list="bp-names" />
                    <Input className="col-span-3" type="number" min={0} value={b.weight} onChange={(e) => updBp(b.key, { weight: e.target.value })} suffix="g" />
                    <Select className="col-span-3" value={b.handling} onChange={(e) => updBp(b.key, { handling: e.target.value })} options={['Bán phụ phẩm', 'Hủy', 'Dùng nội bộ']} />
                    <IconButton icon={Trash2} label="Xóa" size="sm" onClick={() => setByproducts((s) => s.filter((x) => x.key !== b.key))} />
                  </div>
                ))}
                <datalist id="bp-names">{BYPRODUCT_NAMES.map((n) => <option key={n} value={n} />)}</datalist>
              </div>
            )}
          </Card>

          <Card>
            <CardHeader title="4. Thông tin khác" />
            <div className="grid sm:grid-cols-2 gap-4">
              <Field label="Người thực hiện">
                <Select value={staffId} onChange={(e) => setStaffId(e.target.value)} options={staff.filter((s) => ['staff', 'owner'].includes(s.role) && s.status === 'active').map((s) => ({ value: s.id, label: s.name }))} />
              </Field>
              <Field label="Người tạo lệnh">
                <Input value={user.name} disabled />
              </Field>
              <Field label="Ghi chú" className="sm:col-span-2" required={overLimit} error={submitted && overLimit && !note.trim() ? 'Bắt buộc ghi lý do khi hao hụt vượt định mức' : null}>
                <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Quy cách cắt, lý do hao hụt cao…" />
              </Field>
            </div>
          </Card>
        </div>

        {/* Tóm tắt */}
        <div>
          <div className="lg:sticky lg:top-4 space-y-5">
            <Card>
              <CardHeader title="Cân bằng khối lượng" subtitle="Hao hụt = đầu vào − đầu ra − phụ phẩm" />
              <div className="space-y-2.5 text-sm">
                <Line label="Tổng đầu vào" value={<Weight grams={totals.input} className="font-semibold" />} />
                <Line label="Đầu ra" value={<Weight grams={totals.output} />} />
                <Line label="Phụ phẩm" value={<Weight grams={totals.byproduct} />} />
                <div className="border-t border-line pt-2.5">
                  <Line
                    label="Hao hụt"
                    value={
                      <span className={clsx('num font-semibold', lossTone === 'danger' ? 'text-danger' : lossTone === 'warning' ? 'text-warning' : 'text-ink')}>
                        {weight(totals.loss)} · {number(totals.lossPct, 1)}%
                      </span>
                    }
                  />
                </div>
              </div>
              <div className="mt-4">
                <div className="flex justify-between text-xs text-ink-muted mb-1">
                  <span>Hiệu suất</span>
                  <span className="num font-semibold text-ink">{number(totals.yieldPct, 1)}%</span>
                </div>
                <Progress value={Math.max(0, totals.yieldPct)} tone={lossTone === 'fresh' ? 'fresh' : lossTone} />
              </div>
              {overLimit && totals.loss >= 0 && (
                <Alert tone="warning" className="mt-4" title={`Hao hụt vượt định mức ${LOSS_LIMIT}%`}>
                  Ghi chú lý do trước khi hoàn tất.
                </Alert>
              )}
            </Card>
            <Card>
              <CardHeader title="Phả hệ sẽ tạo" />
              {inputs.length === 0 || outputs.length === 0 ? (
                <p className="text-sm text-ink-subtle italic">Chọn đầu vào và đầu ra để xem liên kết lô cha–con.</p>
              ) : (
                <div className="space-y-2 text-xs">
                  <div className="flex flex-wrap gap-1.5">{inputLots.map((l) => <LotChip key={l.id} lot={l} showExpiry={false} />)}</div>
                  <div className="flex items-center gap-2 text-ink-subtle pl-2">
                    <Scale className="size-3.5" /> Mẻ PB-1203-05
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {outputs.map((o, i) => (
                      <Badge key={o.key} tone="fresh" dot={false} className="num">{outLotId(i)} · {productOf(o.productId)?.name}</Badge>
                    ))}
                  </div>
                </div>
              )}
            </Card>
            {submitted && errors.length > 0 && (
              <Alert tone="danger" title="Cần sửa trước khi lưu">
                <ul className="list-disc pl-4 space-y-0.5">{errors.map((e) => <li key={e}>{e}</li>)}</ul>
              </Alert>
            )}
            <Button block size="lg" icon={CheckCircle2} onClick={submit}>Lưu & tạo lô</Button>
          </div>
        </div>
      </div>

      <LotPickerModal open={picker} onClose={() => setPicker(false)} onPick={addInput} exclude={inputs.map((i) => i.lotId)} title="Chọn lô đầu vào" lots={allLots.filter((l) => !isCountLot(l))} />
    </div>
  )
}

function Line({ label, value }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-ink-muted">{label}</span>
      {value}
    </div>
  )
}

