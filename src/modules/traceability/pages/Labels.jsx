import clsx from 'clsx'
import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Ban, CheckCircle2, Printer, RotateCcw, Scale, ScanLine, XCircle } from 'lucide-react'
import {
  Alert, Badge, Button, Card, CardHeader, Checkbox, EmptyState, Field, FilterBar, Input, PageHeader, Phase2Badge, ReasonModal, Select, Table, useToast,
} from '@/components/ui'
import { LOT_STATUS, lots as allLots, productOf, products, staff } from '@/mocks/data'
import { date, dateTime, daysLeft, number, weight } from '@/lib/format'
import { useSession } from '@/lib/session'
import LabelPreview from '../components/LabelPreview'
import { PackChip } from '../components/shared'
import { PACKS, STAFF_NAME, TEMPLATES, findLot, findPack, nowIso, traceUrl, overridesStore, printStore, useOverrides } from '../mocks'
import { useStore } from '../components/store'

const BLOCKED = ['expired', 'locked', 'recalled']
const blockedReason = (l) => (BLOCKED.includes(l.status) ? LOT_STATUS[l.status].label : daysLeft(l.expiry) < 0 ? 'Quá HSD' : null)

const staffIdOf = (name) => staff.find((s) => s.name === name)?.id ?? 'u2'

export default function Labels() {
  const [params] = useSearchParams()
  const toast = useToast()
  const { user, can } = useSession()
  useOverrides()
  const history = useStore(printStore)

  const initLot = params.get('lot') ? findLot(params.get('lot')) : null
  const [mode, setMode] = useState(params.get('pack') ? 'pack' : 'lot')
  const [productId, setProductId] = useState(initLot?.productId ?? 'p04')
  const [lotId, setLotId] = useState(initLot?.id ?? 'SC-1203-01')
  const [count, setCount] = useState(params.get('pack') ? 1 : 20)
  const [templateId, setTemplateId] = useState('50x30')
  const [fields, setFields] = useState({ packedAt: true, expiry: true, storage: true, weight: true, unitPrice: true, amount: true })
  const [packWeight, setPackWeight] = useState(312)
  const [lastJob, setLastJob] = useState(null)
  const [reprint, setReprint] = useState(null)
  const [invalidate, setInvalidate] = useState(null)
  const [invalidPick, setInvalidPick] = useState('')
  const [hSearch, setHSearch] = useState('')
  const [hMode, setHMode] = useState('')

  const product = productOf(productId)
  const lotOptions = allLots
    .filter((l) => l.productId === productId)
    .map((l) => findLot(l.id))
    .sort((a, b) => a.expiry.localeCompare(b.expiry))
  const lot = lotOptions.find((l) => l.id === lotId) ?? null
  const blocked = lot ? blockedReason(lot) : null
  const template = TEMPLATES.find((t) => t.id === templateId)

  // Mã gói kế tiếp
  const nextSeq = useMemo(() => {
    const today = PACKS.filter((p) => p.id.startsWith('PK-1203-')).map((p) => Number(p.id.slice(-4)))
    const printed = history.flatMap((h) => h.codes ?? []).filter((c) => c.startsWith('PK-1203-')).map((c) => Number(c.slice(-4)))
    return Math.max(0, ...today, ...printed) + 1
  }, [history])
  const packCode = (i = 0) => `PK-1203-${String(nextSeq + i).padStart(4, '0')}`

  const unitPrice = product ? (product.unit === 'kg' ? product.price : product.packWeight ? Math.round((product.price / product.packWeight) * 1000) : product.price) : 0
  const data = {
    mode,
    code: lot ? (mode === 'pack' ? packCode(0) : lot.id) : null,
    product,
    packedAt: mode === 'pack' ? '2026-12-03T09:00:00' : lot?.parent ? lot.producedAt : lot?.receivedAt,
    expiry: lot?.expiry,
    storage: product?.storage,
    weight: packWeight,
    unitPrice,
  }
  const effFields = mode === 'pack' ? fields : { ...fields, weight: false, unitPrice: false, amount: false }

  const doPrint = () => {
    const n = Math.max(1, Number(count) || 1)
    const codes = mode === 'pack' ? Array.from({ length: n }, (_, i) => packCode(i)) : undefined
    const job = {
      id: `IN-0${319 + history.length - 5}`,
      at: nowIso(),
      by: staffIdOf(user.name),
      mode,
      code: mode === 'pack' ? (n > 1 ? `${codes[0]} → ${codes[n - 1].slice(-4)}` : codes[0]) : lot.id,
      codes,
      lotId: lot.id,
      productId,
      count: n,
      template: templateId,
      reprint: false,
      reason: '',
      scan: null,
    }
    printStore.set((s) => [job, ...s])
    setLastJob(job.id)
    toast(`Đã gửi ${n} tem tới máy in tem (Xprinter XP-365B)`)
  }

  const setScan = (id, scan) => {
    printStore.set((s) => s.map((h) => (h.id === id ? { ...h, scan } : h)))
    toast(scan === 'ok' ? 'Đã ghi nhận: tem quét được' : 'Đã ghi nhận lỗi quét — hãy in lại với khổ lớn hơn', scan === 'ok' ? 'fresh' : 'danger')
    if (id === lastJob) setLastJob(null)
  }

  const activePacks = PACKS.map((p) => findPack(p.id)).filter((p) => p.status !== 'invalidated')
  const hRows = history.filter((h) => (!hMode || h.mode === hMode) && (!hSearch || `${h.code} ${h.lotId} ${productOf(h.productId)?.name}`.toLowerCase().includes(hSearch.toLowerCase())))

  return (
    <>
      <PageHeader
        title="In tem QR"
        subtitle="Tạo tem truy xuất theo lô hoặc theo từng gói. QR chỉ chứa đường dẫn trang công khai — không chứa giá vốn hay dữ liệu khách."
        breadcrumbs={[{ label: 'Truy xuất' }, { label: 'In tem QR' }]}
      />

      <div className="grid gap-5 lg:grid-cols-5">
        <Card className="lg:col-span-2 space-y-5">
          <div>
            <p className="text-xs font-medium text-ink-muted mb-1.5">Cách cấp mã</p>
            <div className="grid grid-cols-2 gap-2">
              {[
                { id: 'lot', title: 'QR theo lô', desc: 'Dùng chung một mã cho cả lô, in hàng loạt' },
                { id: 'pack', title: 'QR theo gói', desc: 'Mỗi gói một mã, kèm trọng lượng & giá', p2: true },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setMode(m.id)
                    setCount(m.id === 'pack' ? 1 : 20)
                  }}
                  className={clsx('rounded-lg border p-3 text-left transition-colors', mode === m.id ? 'border-primary bg-primary-soft/50 ring-1 ring-primary' : 'border-line hover:bg-surface-muted')}
                >
                  <span className="flex items-center gap-2 text-sm font-semibold">
                    {m.title} {m.p2 && <Phase2Badge />}
                  </span>
                  <span className="block text-xs text-ink-muted mt-0.5">{m.desc}</span>
                </button>
              ))}
            </div>
          </div>

          <Field label="Sản phẩm" required>
            <Select
              value={productId}
              onChange={(e) => {
                setProductId(e.target.value)
                const first = allLots.filter((l) => l.productId === e.target.value).map((l) => findLot(l.id)).find((l) => !blockedReason(l))
                setLotId(first?.id ?? '')
                const p = productOf(e.target.value)
                setPackWeight(p?.packWeight ?? p?.refWeight ?? 500)
              }}
              options={products.filter((p) => allLots.some((l) => l.productId === p.id)).map((p) => ({ value: p.id, label: `${p.name} (${p.sku})` }))}
            />
          </Field>

          <Field label="Lô" required hint="Sắp theo HSD tăng dần (FEFO). Lô bị khóa / thu hồi / hết hạn không được in tem.">
            <Select
              value={lotId}
              onChange={(e) => setLotId(e.target.value)}
              placeholder="Chọn lô"
              options={lotOptions.map((l) => {
                const r = blockedReason(l)
                return { value: l.id, label: `${l.id} · HSD ${date(l.expiry)} · tồn ${l.unitCount ? `${l.qty} đv` : weight(l.qty)}${r ? ` — ${r}` : ''}`, disabled: !!r }
              })}
            />
          </Field>
          {lot && blocked && (
            <Alert tone="danger" title={`Lô ${lot.id}: ${blocked}`}>
              Không thể in tem cho lô này. {lot.lockReason ?? ''}
            </Alert>
          )}

          {mode === 'pack' && (
            <Field label="Trọng lượng gói (đọc từ cân)" hint="Mỗi gói lấy trọng lượng thực tế khi in; ô này dùng để xem trước.">
              <div className="flex gap-2">
                <Input type="number" min={1} value={packWeight} onChange={(e) => setPackWeight(Number(e.target.value))} suffix="g" className="flex-1" />
                <Button
                  variant="secondary"
                  icon={Scale}
                  onClick={() => {
                    const base = product?.packWeight ?? product?.refWeight ?? 500
                    setPackWeight(base + Math.round((Math.random() - 0.3) * base * 0.06))
                  }}
                >
                  Đọc cân
                </Button>
              </div>
            </Field>
          )}

          <div className="grid grid-cols-2 gap-3">
            <Field label="Số lượng tem" required>
              <Input type="number" min={1} max={500} value={count} onChange={(e) => setCount(e.target.value)} suffix="tem" />
            </Field>
            <Field label="Khổ tem">
              <Select value={templateId} onChange={(e) => setTemplateId(e.target.value)} options={TEMPLATES.map((t) => ({ value: t.id, label: `${t.label} — ${t.hint}` }))} />
            </Field>
          </div>

          <div>
            <p className="text-xs font-medium text-ink-muted mb-2">Nội dung trên tem</p>
            <div className="grid grid-cols-2 gap-y-2 gap-x-3">
              <Checkbox label="Ngày đóng gói" checked={fields.packedAt} onChange={(e) => setFields({ ...fields, packedAt: e.target.checked })} />
              <Checkbox label="Hạn sử dụng" checked={fields.expiry} onChange={(e) => setFields({ ...fields, expiry: e.target.checked })} />
              <Checkbox label="Điều kiện bảo quản" checked={fields.storage} onChange={(e) => setFields({ ...fields, storage: e.target.checked })} />
              {['weight', 'unitPrice', 'amount'].map((k) => (
                <span key={k} title={mode === 'lot' ? 'Tem theo lô không mang trọng lượng/giá riêng của từng gói' : undefined}>
                  <Checkbox
                    label={{ weight: 'Trọng lượng', unitPrice: 'Đơn giá', amount: 'Thành tiền' }[k]}
                    checked={mode === 'pack' && fields[k]}
                    disabled={mode === 'lot'}
                    className={mode === 'lot' ? 'opacity-50 cursor-not-allowed' : undefined}
                    onChange={(e) => setFields({ ...fields, [k]: e.target.checked })}
                  />
                </span>
              ))}
            </div>
            {mode === 'lot' && <p className="text-xs text-ink-subtle mt-2">Trọng lượng, đơn giá, thành tiền chỉ in được với QR theo gói.</p>}
          </div>
        </Card>

        <div className="lg:col-span-3 space-y-5">
          <Card>
            <CardHeader
              title="Xem trước tem"
              subtitle={`${template.label} · ${mode === 'pack' ? 'QR theo gói' : 'QR theo lô'} · tỉ lệ gần đúng`}
              actions={<Badge tone="neutral" dot={false}>×{number(Number(count) || 0)} tem</Badge>}
            />
            <div className="rounded-lg bg-[repeating-linear-gradient(45deg,var(--color-canvas)_0_10px,var(--color-surface-muted)_10px_20px)] border border-line p-8 flex flex-col items-center justify-center gap-4 min-h-[300px]">
              {lot ? (
                <>
                  <LabelPreview template={template} data={data} fields={effFields} invalid={blocked ? 'KHÔNG ĐƯỢC IN' : null} />
                  {mode === 'pack' && Number(count) > 1 && (
                    <p className="text-xs text-ink-muted">
                      Sẽ tạo {count} mã gói: <span className="num">{packCode(0)}</span> → <span className="num">{packCode(Number(count) - 1)}</span>
                    </p>
                  )}
                  {mode === 'lot' && <p className="text-xs text-ink-muted">Tất cả {count} tem dùng chung mã <span className="num font-medium">{lot.id}</span> và cùng đường dẫn truy xuất.</p>}
                </>
              ) : (
                <EmptyState icon={Printer} title="Chọn lô để xem trước tem" />
              )}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 mt-4">
              <p className="text-xs text-ink-muted">
                Đường dẫn QR: <span className="num">{lot ? traceUrl(data.code) : "—"}</span>
              </p>
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  icon={Printer}
                  disabled={!lot || !!blocked}
                  onClick={() => {
                    toast('Đã in 1 tem thử')
                  }}
                >
                  In thử 1 tem
                </Button>
                <Button icon={Printer} disabled={!lot || !!blocked || !(Number(count) > 0)} title={blocked ? `Lô ${blocked.toLowerCase()} — không được in` : undefined} onClick={doPrint}>
                  In {number(Number(count) || 0)} tem
                </Button>
              </div>
            </div>
          </Card>

          {lastJob && (
            <Alert
              tone="info"
              title="Kiểm tra quét sau khi in"
              action={
                <div className="flex gap-2">
                  <Button size="sm" variant="fresh" icon={CheckCircle2} onClick={() => setScan(lastJob, 'ok')}>
                    Quét được
                  </Button>
                  <Button size="sm" variant="danger" icon={XCircle} onClick={() => setScan(lastJob, 'fail')}>
                    Không quét được
                  </Button>
                </div>
              }
            >
              Dùng điện thoại quét thử 1 tem trong lô vừa in ({lastJob}) để chắc QR rõ nét và mở đúng trang truy xuất.
            </Alert>
          )}

          <Card>
            <CardHeader title="Vô hiệu hóa mã gói" subtitle="Dùng khi in sai, đóng gói lại hoặc gói bị hủy. Trang tra cứu vẫn báo “Mã đã vô hiệu hóa” thay vì mất dấu vết." />
            <div className="flex flex-col sm:flex-row gap-2">
              <Select
                className="flex-1"
                value={invalidPick}
                onChange={(e) => setInvalidPick(e.target.value)}
                placeholder="Chọn mã gói"
                options={activePacks.map((p) => ({ value: p.id, label: `${p.id} · ${productOf(p.productId)?.name} · ${p.weight} g` }))}
              />
              <Button
                variant="danger"
                icon={Ban}
                disabled={!invalidPick || !can('trace.edit')}
                title={!can('trace.edit') ? 'Cần quyền Sửa nguồn gốc / HSD' : undefined}
                onClick={() => setInvalidate(invalidPick)}
              >
                Vô hiệu hóa
              </Button>
            </div>
          </Card>
        </div>
      </div>

      <Card padded={false} className="mt-5">
        <div className="px-5 pt-5">
          <CardHeader title="Lịch sử in tem" subtitle="Ghi nhận người in, thời gian, lý do in lại và kết quả quét thử" className="mb-0" />
        </div>
        <FilterBar search={hSearch} onSearch={setHSearch} placeholder="Tìm mã lô, mã gói, sản phẩm…">
          <Select size="sm" className="w-40" value={hMode} onChange={(e) => setHMode(e.target.value)} placeholder="Tất cả loại" options={[{ value: 'lot', label: 'QR theo lô' }, { value: 'pack', label: 'QR theo gói' }]} />
        </FilterBar>
        <Table
          rows={hRows}
          empty={<EmptyState icon={Printer} title="Chưa có lần in nào" description="Lịch sử sẽ xuất hiện sau khi bạn in tem." />}
          columns={[
            { key: 'id', header: 'Lần in', render: (h) => <span className="num font-medium">{h.id}</span> },
            { key: 'at', header: 'Thời gian', render: (h) => <span className="num text-ink-muted">{dateTime(h.at)}</span> },
            { key: 'by', header: 'Người in', render: (h) => STAFF_NAME(h.by) },
            { key: 'mode', header: 'Loại', render: (h) => <Badge tone={h.mode === 'pack' ? 'info' : 'neutral'} dot={false}>{h.mode === 'pack' ? 'Theo gói' : 'Theo lô'}</Badge> },
            {
              key: 'code',
              header: 'Mã',
              render: (h) =>
                h.mode === 'pack' && h.codes?.length === 1 ? (
                  <PackChip pack={findPack(h.codes[0]) ?? { id: h.codes[0], status: 'in_stock' }} to={`/app/trace?q=${h.codes[0]}`} />
                ) : (
                  <Link to={`/app/trace?q=${h.mode === 'pack' ? h.codes?.[0] : h.lotId}`} className="num text-xs font-medium hover:text-primary">
                    {h.code}
                  </Link>
                ),
            },
            { key: 'product', header: 'Sản phẩm', render: (h) => productOf(h.productId)?.name },
            { key: 'count', header: 'Số tem', align: 'right', render: (h) => <span className="num">{h.count}</span> },
            { key: 'template', header: 'Khổ', render: (h) => <span className="num text-xs">{h.template.replace('x', '×')}</span> },
            { key: 'reason', header: 'In lại', render: (h) => (h.reprint ? <span className="text-xs"><Badge tone="warning">In lại</Badge> <span className="text-ink-muted">{h.reason}</span></span> : <span className="text-ink-subtle">—</span>) },
            { key: 'scan', header: 'Quét thử', render: (h) => (h.scan === 'ok' ? <Badge tone="fresh" icon={ScanLine}>Đạt</Badge> : h.scan === 'fail' ? <Badge tone="danger">Lỗi quét</Badge> : <Badge>Chưa kiểm</Badge>) },
            {
              key: 'act',
              header: '',
              align: 'right',
              render: (h) => (
                <div className="flex justify-end gap-1">
                  <Button size="xs" variant="ghost" icon={RotateCcw} disabled={!!blockedReason(findLot(h.lotId) ?? {})} title={blockedReason(findLot(h.lotId) ?? {}) ? 'Lô không còn được bán' : undefined} onClick={() => setReprint(h)}>
                    In lại
                  </Button>
                  {h.mode === 'pack' && h.codes?.length === 1 && findPack(h.codes[0])?.status !== 'invalidated' && findPack(h.codes[0]) && (
                    <Button size="xs" variant="ghost" icon={Ban} disabled={!can('trace.edit')} onClick={() => setInvalidate(h.codes[0])}>
                      Vô hiệu
                    </Button>
                  )}
                </div>
              ),
            },
          ]}
        />
      </Card>

      <ReasonModal
        open={!!reprint}
        onClose={() => setReprint(null)}
        title={`In lại tem ${reprint?.code ?? ''}`}
        description="Lý do in lại sẽ được lưu vào lịch sử in. Với tem theo gói, mã gói giữ nguyên."
        reasons={['Tem bị nhòe / rách', 'Tem không quét được', 'Đổi khổ tem', 'Đóng gói lại (cùng trọng lượng)']}
        confirmLabel="In lại"
        onConfirm={({ reason, note }) => {
          const r = reprint
          printStore.set((s) => [{ ...r, id: `IN-0${319 + s.length - 5}`, at: nowIso(), by: staffIdOf(user.name), reprint: true, reason: note ? `${reason} — ${note}` : reason, scan: null }, ...s])
          setReprint(null)
          toast(`Đã in lại ${r.count} tem ${r.code}`)
        }}
      />
      <ReasonModal
        open={!!invalidate}
        onClose={() => setInvalidate(null)}
        danger
        title={`Vô hiệu hóa mã ${invalidate ?? ''}`}
        description="Mã sẽ không còn lưu hành. Khách quét tem cũ sẽ thấy “Mã đã vô hiệu hóa” kèm lý do."
        reasons={['In sai trọng lượng / giá', 'In sai hạn sử dụng', 'Đóng gói lại — thay mã mới', 'Gói bị hủy / hư hỏng']}
        confirmLabel="Vô hiệu hóa"
        onConfirm={({ reason, note }) => {
          const id = invalidate
          overridesStore.set((s) => ({ ...s, packs: { ...s.packs, [id]: { status: 'invalidated', invalidReason: note ? `${reason} — ${note}` : reason, invalidAt: nowIso(), invalidBy: staffIdOf(user.name) } } }))
          setInvalidate(null)
          setInvalidPick('')
          toast(`Đã vô hiệu hóa ${id}`)
        }}
      />
    </>
  )
}
