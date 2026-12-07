import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import clsx from 'clsx'
import { QRCodeSVG } from 'qrcode.react'
import {
  CircleCheck, CircleX, ClipboardCheck, FileText, Globe, Lock, PackageCheck, Paperclip, Printer, Save, Scale, ShieldAlert, Thermometer, Trash2, Upload,
} from 'lucide-react'
import {
  Alert, Badge, Button, Can, Card, CardHeader, Divider, EmptyState, Field, IconButton, Input, Modal, Money, PageHeader, ProductThumb, Select, Steps,
  StorageTag, Switch, Textarea, WeightDiff, useToast,
} from '@/components/ui'
import { date, money, weight } from '@/lib/format'
import { useSession } from '@/lib/session'
import { productOf, supplierOf } from '@/mocks/data'
import {
  QC_ITEMS, RETURN_REASONS, STORAGE_LOCATIONS, addDays, defaultShelfDays, isWeighed, lineValue, nextLotCode, poOf,
} from '../mocks'
import { PoStatusBadge, Qty, parseQty, qtyText, unitName } from '../components/shared'

const DOC_TYPES = ['Giấy chứng nhận kiểm dịch', 'Phiếu xuất kho / giao hàng NCC', 'Hóa đơn GTGT', 'Kết quả xét nghiệm', 'Giấy chứng nhận xuất xứ (C/O)', 'Ảnh hàng khi nhận']
const PRIVATE_TYPES = ['Hóa đơn GTGT', 'Phiếu xuất kho / giao hàng NCC'] // có giá nhập → không nên công khai

const defaultLocation = (storage) => (storage === 'frozen' ? 'Kho đông C1' : 'Kho mát A1')

function initLines(po) {
  let idx = 0
  return po.lines
    .map((l, i) => ({ ...l, index: i }))
    .filter((l) => l.received == null)
    .map((l) => {
      const p = productOf(l.productId)
      const produced = p.storage === 'frozen' ? '2026-11-15' : '2026-12-02'
      return {
        ...l,
        actualStr: '',
        defectStr: '',
        defectReason: 'Hàng lỗi / cảm quan không đạt',
        defectAction: 'return',
        shortAction: 'short',
        supplierLot: '',
        producedAt: produced,
        expiry: addDays(produced, defaultShelfDays(p.storage)),
        location: defaultLocation(p.storage),
        lotCode: nextLotCode(idx++),
      }
    })
}

const INIT_DOCS = [
  { id: 1, name: 'kiem-dich-1203.pdf', type: 'Giấy chứng nhận kiểm dịch', size: '412 KB', public: true },
  { id: 2, name: 'phieu-giao-hang-ncc.jpg', type: 'Phiếu xuất kho / giao hàng NCC', size: '1,2 MB', public: false },
]

export default function Receiving() {
  const { id } = useParams()
  return <ReceivingForm key={id} id={id} />
}

function ReceivingForm({ id }) {
  const navigate = useNavigate()
  const toast = useToast()
  const { user } = useSession()
  const po = poOf(id)

  const [lines, setLines] = useState(() => (po ? initLines(po) : []))
  const [qc, setQc] = useState({ temp: null, sensory: null, packaging: null, docs: null })
  const [temperature, setTemperature] = useState('')
  const [qcNote, setQcNote] = useState('')
  const [docs, setDocs] = useState(INIT_DOCS)
  const [docModal, setDocModal] = useState(false)
  const [newDoc, setNewDoc] = useState({ type: DOC_TYPES[0], name: '', public: true })
  const [touched, setTouched] = useState(false)
  const [done, setDone] = useState(null)

  const calc = useMemo(
    () =>
      lines.map((l) => {
        const actual = parseQty(l.productId, l.actualStr)
        const defect = parseQty(l.productId, l.defectStr) ?? 0
        const accepted = actual == null ? null : Math.max(0, actual - defect)
        const shortage = actual == null ? 0 : Math.max(0, l.ordered - actual)
        const errors = {}
        if (actual == null) errors.actual = 'Nhập lượng thực nhận'
        if (defect > (actual ?? 0)) errors.defect = 'Lớn hơn lượng thực nhận'
        if (accepted > 0) {
          if (!l.supplierLot.trim()) errors.supplierLot = 'Bắt buộc'
          if (!l.producedAt) errors.producedAt = 'Bắt buộc'
          if (!l.expiry) errors.expiry = 'Bắt buộc'
          else if (l.expiry <= l.producedAt) errors.expiry = 'HSD phải sau ngày SX'
          else if (l.expiry < '2026-12-03') errors.expiry = 'Đã hết hạn — không nhập kho'
        }
        return { ...l, actual, defect, accepted, shortage, errors }
      }),
    [lines],
  )

  if (!po)
    return (
      <Card>
        <EmptyState icon={FileText} title="Không tìm thấy đơn đặt hàng" description={`Không có đơn “${id}” để nhận hàng.`} action={<Button onClick={() => navigate('/app/purchase-orders')}>Về danh sách đơn</Button>} />
      </Card>
    )

  const supplier = supplierOf(po.supplierId)
  const update = (key, patch) => setLines((ls) => ls.map((l) => (l.lotCode === key ? { ...l, ...patch } : l)))
  const readScale = (l) => {
    const factor = 0.94 + Math.random() * 0.09
    const v = isWeighed(l.productId) ? Math.round((l.ordered * factor) / 10) * 10 : Math.max(0, l.ordered - (Math.random() < 0.3 ? 1 : 0))
    update(l.lotCode, { actualStr: isWeighed(l.productId) ? String(v / 1000) : String(v) })
    toast(`Đọc cân ${productOf(l.productId).name}: ${qtyText(l.productId, v)}`)
  }

  // QC
  const tempNum = temperature === '' ? null : Number(String(temperature).replace(',', '.'))
  const frozenOnly = calc.every((l) => productOf(l.productId).storage === 'frozen')
  const tempLimit = frozenOnly ? -18 : 4
  const tempAuto = tempNum == null ? null : tempNum <= tempLimit ? 'pass' : 'fail'
  const qcState = { ...qc, temp: qc.temp ?? tempAuto }
  const qcAnswered = QC_ITEMS.every((it) => qcState[it.id])
  const qcFailed = QC_ITEMS.filter((it) => qcState[it.id] === 'fail')

  // Thiếu / lỗi
  const issues = calc.flatMap((l) => [
    l.shortage > 0 && { key: `${l.lotCode}-s`, kind: 'short', line: l, qty: l.shortage, value: lineValue(l.productId, l.shortage, l.unitCost) },
    l.defect > 0 && { key: `${l.lotCode}-d`, kind: 'defect', line: l, qty: l.defect, value: lineValue(l.productId, l.defect, l.unitCost) },
  ]).filter(Boolean)
  const returnValue = issues.filter((i) => i.kind === 'defect' && i.line.defectAction === 'return').reduce((s, i) => s + i.value, 0)

  // Tổng
  const orderedValue = calc.reduce((s, l) => s + lineValue(l.productId, l.ordered, l.unitCost), 0)
  const acceptedValue = calc.reduce((s, l) => s + lineValue(l.productId, l.accepted ?? 0, l.unitCost), 0)
  const weighedDone = calc.filter((l) => l.actual != null).length
  const lotErrors = calc.filter((l) => Object.keys(l.errors).some((k) => k !== 'actual' && k !== 'defect')).length
  const blockers = [
    weighedDone < calc.length && `Còn ${calc.length - weighedDone} dòng chưa nhập lượng thực nhận`,
    calc.some((l) => l.errors.defect) && 'Lượng lỗi lớn hơn lượng thực nhận',
    !qcAnswered && 'Chưa hoàn tất checklist kiểm tra chất lượng',
    lotErrors > 0 && `${lotErrors} lô thiếu thông tin (mã lô NCC / ngày SX / HSD)`,
    docs.length === 0 && 'Chưa đính kèm chứng từ',
  ].filter(Boolean)
  const stepCurrent = weighedDone < calc.length ? 0 : !qcAnswered ? 1 : lotErrors ? 2 : docs.length === 0 ? 3 : 4

  const closed = ['completed', 'cancelled', 'draft'].includes(po.status)

  const finish = () => {
    setTouched(true)
    if (blockers.length) {
      toast('Chưa thể hoàn tất — kiểm tra các mục còn thiếu', 'danger')
      return
    }
    const quarantine = qcFailed.length > 0
    const created = calc.filter((l) => l.accepted > 0).map((l) => ({ ...l, status: quarantine ? 'quarantine' : 'active', location: quarantine ? 'Khu cách ly' : l.location }))
    // Đồng bộ mock trong phiên demo
    calc.forEach((l) => {
      const target = po.lines[l.index]
      target.received = l.accepted ?? 0
      if (l.accepted > 0) target.lotId = l.lotCode
    })
    po.status = po.lines.every((x) => x.received != null) ? 'completed' : 'receiving'
    po.receivedAt = '2026-12-03T09:30:00'
    setDone({ created, quarantine })
  }

  const addDoc = () => {
    setDocs((d) => [...d, { id: Date.now(), name: newDoc.name || `${newDoc.type.toLowerCase().replace(/[^a-z0-9]+/gi, '-')}.pdf`, type: newDoc.type, size: '320 KB', public: newDoc.public && !PRIVATE_TYPES.includes(newDoc.type) }])
    setDocModal(false)
    setNewDoc({ type: DOC_TYPES[0], name: '', public: true })
    toast('Đã đính kèm chứng từ')
  }

  const alreadyReceived = po.lines.filter((l) => l.received != null)

  return (
    <div>
      <PageHeader
        title="Nhận hàng & tạo lô"
        badge={<PoStatusBadge status={po.status} />}
        subtitle={
          <>
            Đơn{' '}
            <Link to={`/app/purchase-orders/${po.id}`} className="num text-info hover:underline">
              {po.id}
            </Link>{' '}
            · {supplier?.name} · nhận bởi {user.name}
          </>
        }
        breadcrumbs={[{ label: 'Nhập hàng' }, { label: 'Đơn đặt hàng', to: '/app/purchase-orders' }, { label: po.id, to: `/app/purchase-orders/${po.id}` }, { label: 'Nhận hàng' }]}
        actions={
          <Button variant="secondary" icon={Save} disabled={closed} onClick={() => toast('Đã lưu tạm phiếu nhận hàng')}>
            Lưu tạm
          </Button>
        }
      />

      {closed ? (
        <Alert tone="info" title={po.status === 'completed' ? 'Đơn đã nhận đủ và nhập kho' : po.status === 'draft' ? 'Đơn chưa gửi nhà cung cấp' : 'Đơn đã hủy'} action={<Button size="sm" variant="secondary" onClick={() => navigate(`/app/purchase-orders/${po.id}`)}>Xem đơn</Button>}>
          Không thể nhận hàng cho đơn ở trạng thái này.
        </Alert>
      ) : calc.length === 0 ? (
        <Card>
          <EmptyState icon={PackageCheck} title="Tất cả dòng đã được nhận" action={<Button onClick={() => navigate(`/app/purchase-orders/${po.id}`)}>Xem đơn</Button>} />
        </Card>
      ) : (
        <>
          <Card className="mb-6 py-4">
            <Steps steps={['Cân & đối chiếu', 'Kiểm tra chất lượng', 'Thông tin lô', 'Chứng từ', 'Hoàn tất']} current={stepCurrent} />
          </Card>

          <div className="grid lg:grid-cols-3 gap-6 items-start">
            <div className="lg:col-span-2 space-y-6 min-w-0">
              {/* 1. Đối chiếu */}
              <Card padded={false}>
                <div className="px-5 pt-5">
                  <CardHeader title="1. Đối chiếu lượng thực nhận" subtitle="Cân từng dòng; chênh lệch so với đặt vượt ±5% được tô cam" />
                </div>
                {alreadyReceived.length > 0 && (
                  <div className="mx-5 mb-3 rounded-md bg-surface-muted border border-line px-3 py-2 text-xs text-ink-muted">
                    Đã nhận trước đó: {alreadyReceived.map((l) => `${productOf(l.productId).name} (${qtyText(l.productId, l.received)})`).join(' · ')}
                  </div>
                )}
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-y border-line bg-surface-muted text-left text-xs font-medium text-ink-muted">
                        <th className="px-4 py-2.5">Sản phẩm</th>
                        <th className="px-4 py-2.5 text-right">Đặt</th>
                        <th className="px-4 py-2.5 w-52">Thực nhận</th>
                        <th className="px-4 py-2.5">Chênh lệch</th>
                        <th className="px-4 py-2.5 w-36">Lỗi / loại bỏ</th>
                        <th className="px-4 py-2.5 text-right">Nhập kho</th>
                      </tr>
                    </thead>
                    <tbody>
                      {calc.map((l) => {
                        const p = productOf(l.productId)
                        return (
                          <tr key={l.lotCode} className="border-b border-line last:border-0 align-top">
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-3">
                                <ProductThumb product={p} size="sm" />
                                <div>
                                  <p className="font-medium">{p.name}</p>
                                  <StorageTag storage={p.storage} />
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-3 text-right">
                              <Qty productId={l.productId} value={l.ordered} />
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex gap-1.5">
                                <Input size="sm" type="number" min="0" step={isWeighed(l.productId) ? '0.01' : '1'} value={l.actualStr} onChange={(e) => update(l.lotCode, { actualStr: e.target.value })} suffix={unitName(l.productId)} className={clsx('flex-1', touched && l.errors.actual && '[&_input]:border-danger')} placeholder="0" />
                                <IconButton size="sm" icon={Scale} label="Đọc cân" className="border border-line" onClick={() => readScale(l)} />
                              </div>
                              {touched && l.errors.actual && <p className="text-xs text-danger mt-1">{l.errors.actual}</p>}
                            </td>
                            <td className="px-4 py-3">
                              {isWeighed(l.productId) ? (
                                <WeightDiff ordered={l.ordered} actual={l.actual} />
                              ) : l.actual == null ? (
                                <span className="text-xs italic text-ink-muted">chưa đếm</span>
                              ) : (
                                <span className={clsx('num text-xs', l.actual < l.ordered ? 'text-warning font-semibold' : 'text-ink-subtle')}>{l.actual - l.ordered === 0 ? 'Đủ' : `${l.actual - l.ordered > 0 ? '+' : ''}${l.actual - l.ordered} ${unitName(l.productId)}`}</span>
                              )}
                              {l.shortage > 0 && <p className="text-xs text-danger mt-1">Thiếu {qtyText(l.productId, l.shortage)}</p>}
                            </td>
                            <td className="px-4 py-3">
                              <Input size="sm" type="number" min="0" step={isWeighed(l.productId) ? '0.01' : '1'} value={l.defectStr} onChange={(e) => update(l.lotCode, { defectStr: e.target.value })} suffix={unitName(l.productId)} placeholder="0" />
                              {l.errors.defect && <p className="text-xs text-danger mt-1">{l.errors.defect}</p>}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <Qty productId={l.productId} value={l.accepted} className="font-semibold" />
                              <p className="text-xs text-ink-muted mt-0.5">
                                <Can perm="cost.view" mode="mask">
                                  <Money value={lineValue(l.productId, l.accepted ?? 0, l.unitCost)} />
                                </Can>
                              </p>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </Card>

              {/* 2. QC */}
              <Card>
                <CardHeader title="2. Kiểm tra chất lượng (QC)" subtitle="Bắt buộc trước khi nhập kho. Không đạt → lô được tạo ở trạng thái Cách ly." actions={qcAnswered && (qcFailed.length ? <Badge tone="danger">{qcFailed.length} mục không đạt</Badge> : <Badge tone="fresh">Đạt</Badge>)} />
                <div className="grid sm:grid-cols-[220px_1fr] gap-4 items-start mb-4">
                  <Field label={`Nhiệt độ đo khi nhận (giới hạn ${tempLimit}°C)`}>
                    <Input icon={Thermometer} type="number" step="0.1" value={temperature} onChange={(e) => { setTemperature(e.target.value); setQc((q) => ({ ...q, temp: null })) }} suffix="°C" placeholder="VD: 2,5" />
                  </Field>
                  {tempAuto === 'fail' && (
                    <Alert tone="danger" title="Nhiệt độ vượt ngưỡng" className="sm:mt-5">
                      {tempNum}°C &gt; {tempLimit}°C — hàng có nguy cơ mất an toàn, cân nhắc từ chối nhận.
                    </Alert>
                  )}
                </div>
                <div className="divide-y divide-line border border-line rounded-lg">
                  {QC_ITEMS.map((it) => (
                    <div key={it.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                      <div>
                        <p className="text-sm font-medium">{it.label}</p>
                        <p className="text-xs text-ink-muted">{it.hint}</p>
                      </div>
                      <div className="flex gap-2">
                        <Button size="sm" variant={qcState[it.id] === 'pass' ? 'fresh' : 'secondary'} icon={CircleCheck} onClick={() => setQc((q) => ({ ...q, [it.id]: 'pass' }))}>
                          Đạt
                        </Button>
                        <Button size="sm" variant={qcState[it.id] === 'fail' ? 'danger-solid' : 'secondary'} icon={CircleX} onClick={() => setQc((q) => ({ ...q, [it.id]: 'fail' }))}>
                          Không đạt
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
                {touched && !qcAnswered && <p className="text-xs text-danger mt-2">Đánh giá đủ 4 mục kiểm tra.</p>}
                {qcFailed.length > 0 && (
                  <Alert tone="warning" className="mt-4" title="Lô sẽ nhập vào Khu cách ly">
                    Không đạt: {qcFailed.map((x) => x.label.toLowerCase()).join(', ')}. Lô bị chặn bán cho tới khi Chủ tiệm mở khóa.
                  </Alert>
                )}
                <Field label="Ghi chú QC" className="mt-4">
                  <Textarea rows={2} value={qcNote} onChange={(e) => setQcNote(e.target.value)} placeholder="Mô tả tình trạng hàng, ảnh chụp…" />
                </Field>
              </Card>

              {/* 3. Lô */}
              <Card>
                <CardHeader title="3. Tạo lô nhập" subtitle="Mã lô nội bộ tự sinh; thông tin này hiển thị trên tem và trang truy xuất QR" />
                <div className="space-y-4">
                  {calc.map((l) => {
                    const p = productOf(l.productId)
                    const skip = l.accepted === 0
                    const err = touched ? l.errors : {}
                    return (
                      <div key={l.lotCode} className={clsx('rounded-lg border p-4', skip ? 'border-line bg-surface-muted opacity-60' : 'border-line')}>
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                          <div className="flex items-center gap-2">
                            <span className="num inline-flex items-center gap-1 rounded-sm border border-line bg-surface-muted px-1.5 py-0.5 text-xs font-semibold">{l.lotCode}</span>
                            <span className="font-medium">{p.name}</span>
                            <StorageTag storage={p.storage} />
                          </div>
                          <span className="text-xs text-ink-muted">
                            {skip ? 'Không nhập kho (0)' : <>Nhập kho <Qty productId={l.productId} value={l.accepted} className="font-semibold text-ink" /></>}
                          </span>
                        </div>
                        <div className="grid sm:grid-cols-4 gap-3">
                          <Field label="Mã lô NCC" required error={err.supplierLot}>
                            <Input size="sm" value={l.supplierLot} disabled={skip} onChange={(e) => update(l.lotCode, { supplierLot: e.target.value })} placeholder={`${supplier?.code.split('-')[1]}-…`} />
                          </Field>
                          <Field label={p.category === 'ga' || p.category === 'heo' || p.category === 'bo' ? 'Ngày giết mổ / SX' : 'Ngày sản xuất'} required error={err.producedAt}>
                            <Input size="sm" type="date" value={l.producedAt} disabled={skip} max="2026-12-03" onChange={(e) => update(l.lotCode, { producedAt: e.target.value, expiry: addDays(e.target.value, defaultShelfDays(p.storage)) })} />
                          </Field>
                          <Field label="Hạn sử dụng" required error={err.expiry} hint={!err.expiry ? `Gợi ý ${defaultShelfDays(p.storage)} ngày` : undefined}>
                            <Input size="sm" type="date" value={l.expiry} disabled={skip} onChange={(e) => update(l.lotCode, { expiry: e.target.value })} />
                          </Field>
                          <Field label="Vị trí bảo quản">
                            <Select size="sm" value={qcFailed.length ? 'Khu cách ly' : l.location} disabled={skip || qcFailed.length > 0} onChange={(e) => update(l.lotCode, { location: e.target.value })} options={STORAGE_LOCATIONS} />
                          </Field>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </Card>

              {/* 4. Chứng từ */}
              <Card>
                <CardHeader
                  title="4. Chứng từ nguồn gốc & kiểm tra"
                  subtitle="Chọn rõ tài liệu được công khai trên trang QR cho khách"
                  actions={
                    <Button size="sm" variant="secondary" icon={Upload} onClick={() => setDocModal(true)}>
                      Đính kèm
                    </Button>
                  }
                />
                {docs.length === 0 ? (
                  <EmptyState icon={Paperclip} title="Chưa có chứng từ" description="Đính kèm giấy kiểm dịch, phiếu giao hàng hoặc kết quả xét nghiệm." className="py-6" />
                ) : (
                  <ul className="divide-y divide-line border border-line rounded-lg">
                    {docs.map((d) => {
                      const priv = PRIVATE_TYPES.includes(d.type)
                      return (
                        <li key={d.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                          <span className="size-9 rounded-md bg-canvas flex items-center justify-center">
                            <FileText className="size-4 text-ink-muted" />
                          </span>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium truncate">{d.type}</p>
                            <p className="text-xs text-ink-muted">
                              {d.name} · {d.size}
                            </p>
                          </div>
                          <div className="flex items-center gap-2" title={priv ? 'Chứng từ có giá nhập — không được công khai' : undefined}>
                            {d.public ? <Globe className="size-4 text-fresh" /> : <Lock className="size-4 text-ink-subtle" />}
                            <Switch checked={d.public} disabled={priv} onChange={(v) => setDocs((ds) => ds.map((x) => (x.id === d.id ? { ...x, public: v } : x)))} label="Công khai trên trang QR" />
                          </div>
                          <IconButton size="sm" icon={Trash2} label="Gỡ chứng từ" onClick={() => setDocs((ds) => ds.filter((x) => x.id !== d.id))} />
                        </li>
                      )
                    })}
                  </ul>
                )}
                <p className="text-xs text-ink-muted mt-2">
                  {docs.filter((d) => d.public).length} tài liệu công khai · Hóa đơn và phiếu giao hàng có giá nhập luôn ở chế độ nội bộ.
                </p>
              </Card>

              {/* 5. Thiếu / lỗi */}
              <Card>
                <CardHeader title="5. Hàng thiếu / lỗi → xử lý với NCC" subtitle="Tự động lập từ phần thiếu và lượng lỗi ở bước 1" />
                {issues.length === 0 ? (
                  <EmptyState icon={ClipboardCheck} title="Không có hàng thiếu hoặc lỗi" description="Nhập lượng lỗi ở bước 1 nếu có hàng không đạt." className="py-6" />
                ) : (
                  <div className="space-y-2">
                    {issues.map((i) => (
                      <div key={i.key} className="grid sm:grid-cols-[1fr_200px_200px_120px] gap-3 items-center rounded-lg border border-line px-4 py-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <Badge tone={i.kind === 'short' ? 'warning' : 'danger'}>{i.kind === 'short' ? 'Thiếu' : 'Lỗi'}</Badge>
                            <span className="font-medium text-sm">{productOf(i.line.productId).name}</span>
                          </div>
                          <p className="text-xs text-ink-muted mt-1">
                            <Qty productId={i.line.productId} value={i.qty} /> · lô {i.line.lotCode}
                          </p>
                        </div>
                        {i.kind === 'defect' ? (
                          <Select size="sm" value={i.line.defectReason} onChange={(e) => update(i.line.lotCode, { defectReason: e.target.value })} options={RETURN_REASONS} />
                        ) : (
                          <span className="text-xs text-ink-muted">Thiếu trọng lượng so với đặt</span>
                        )}
                        {i.kind === 'defect' ? (
                          <Select size="sm" value={i.line.defectAction} onChange={(e) => update(i.line.lotCode, { defectAction: e.target.value })} options={[{ value: 'return', label: 'Không nhận, trả lại ngay' }, { value: 'dispose', label: 'Hủy tại cửa hàng' }]} />
                        ) : (
                          <Select size="sm" value={i.line.shortAction} onChange={(e) => update(i.line.lotCode, { shortAction: e.target.value })} options={[{ value: 'short', label: 'Không tính tiền phần thiếu' }, { value: 'redeliver', label: 'NCC giao bù' }]} />
                        )}
                        <div className="text-right">
                          <Can perm="cost.view" mode="mask">
                            <Money value={i.value} className="text-sm" />
                          </Can>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </div>

            {/* Tóm tắt */}
            <div className="lg:sticky lg:top-4 space-y-4">
              <Card>
                <CardHeader title="Tóm tắt nhập hàng" />
                <div className="space-y-2.5 text-sm">
                  <Row label="Nhà cung cấp" value={supplier?.name} />
                  <Row label="Dòng đã cân" value={<span className="num">{weighedDone}/{calc.length}</span>} />
                  <Row label="Tổng đặt (hàng cân)" value={<span className="num">{weight(calc.filter((l) => isWeighed(l.productId)).reduce((s, l) => s + l.ordered, 0))}</span>} />
                  <Row label="Tổng nhập kho (hàng cân)" value={<span className="num font-semibold">{weight(calc.filter((l) => isWeighed(l.productId)).reduce((s, l) => s + (l.accepted ?? 0), 0))}</span>} />
                  <Row label="Kiểm tra chất lượng" value={!qcAnswered ? <Badge>Chưa xong</Badge> : qcFailed.length ? <Badge tone="danger">Cách ly</Badge> : <Badge tone="fresh">Đạt</Badge>} />
                  <Row label="Lô sẽ tạo" value={<span className="num">{calc.filter((l) => l.accepted > 0).length}</span>} />
                  <Row label="Chứng từ (công khai)" value={<span className="num">{docs.length} ({docs.filter((d) => d.public).length})</span>} />
                </div>
                <Divider className="my-4" />
                <div className="space-y-2 text-sm">
                  <Row label="Giá trị đặt" value={<Can perm="cost.view" mode="mask"><Money value={orderedValue} muted /></Can>} />
                  <Row label="Không nhận (trả lại)" value={<Can perm="cost.view" mode="mask"><Money value={-returnValue} className={returnValue ? 'text-danger' : ''} /></Can>} />
                  <div className="flex items-baseline justify-between pt-1">
                    <span className="font-medium">Giá trị nhập kho</span>
                    <Can perm="cost.view" mode="mask">
                      <span className="num text-2xl font-bold">{money(acceptedValue)}</span>
                    </Can>
                  </div>
                  <p className="text-xs text-ink-muted">Ghi tăng công nợ {supplier?.code} theo giá trị nhập kho.</p>
                </div>
                {touched && blockers.length > 0 && (
                  <Alert tone="danger" className="mt-4" title="Chưa thể hoàn tất">
                    <ul className="list-disc pl-4 space-y-0.5">
                      {blockers.map((b) => (
                        <li key={b}>{b}</li>
                      ))}
                    </ul>
                  </Alert>
                )}
                {!touched && blockers.length > 0 && <p className="text-xs text-ink-muted mt-4">Còn {blockers.length} mục cần hoàn thành.</p>}
                <Button block size="lg" className="mt-4" icon={Printer} onClick={finish}>
                  Hoàn tất nhập & in tem lô
                </Button>
              </Card>
              {qcFailed.length > 0 && (
                <Alert tone="warning" title="Có mục QC không đạt">
                  <span className="inline-flex items-center gap-1">
                    <ShieldAlert className="size-3.5" /> Lô nhập ở trạng thái Cách ly.
                  </span>
                </Alert>
              )}
            </div>
          </div>
        </>
      )}

      <Modal
        open={docModal}
        onClose={() => setDocModal(false)}
        size="sm"
        title="Đính kèm chứng từ"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDocModal(false)}>
              Hủy
            </Button>
            <Button onClick={addDoc}>Đính kèm</Button>
          </>
        }
      >
        <div className="space-y-3">
          <button type="button" className="w-full rounded-lg border-2 border-dashed border-line py-6 flex flex-col items-center gap-1 text-ink-muted hover:bg-surface-muted" onClick={() => setNewDoc((d) => ({ ...d, name: d.name || 'chung-tu-scan-0312.pdf' }))}>
            <Upload className="size-5" />
            <span className="text-sm">Chọn tệp hoặc chụp ảnh</span>
            <span className="text-xs text-ink-subtle">PDF, JPG, PNG · tối đa 10 MB</span>
          </button>
          <Field label="Loại chứng từ">
            <Select value={newDoc.type} onChange={(e) => setNewDoc((d) => ({ ...d, type: e.target.value }))} options={DOC_TYPES} />
          </Field>
          <Field label="Tên tệp">
            <Input value={newDoc.name} onChange={(e) => setNewDoc((d) => ({ ...d, name: e.target.value }))} placeholder="Tự đặt tên nếu bỏ trống" />
          </Field>
          <Switch checked={newDoc.public && !PRIVATE_TYPES.includes(newDoc.type)} disabled={PRIVATE_TYPES.includes(newDoc.type)} onChange={(v) => setNewDoc((d) => ({ ...d, public: v }))} label="Công khai trên trang QR" />
          {PRIVATE_TYPES.includes(newDoc.type) && <p className="text-xs text-warning">Chứng từ này chứa giá nhập — chỉ lưu nội bộ.</p>}
        </div>
      </Modal>

      <Modal
        open={!!done}
        onClose={() => navigate(`/app/purchase-orders/${po.id}`)}
        size="lg"
        title="Đã nhập kho thành công"
        subtitle={done && `${done.created.length} lô mới`}
        footer={
          <>
            <Button variant="secondary" onClick={() => navigate(`/app/purchase-orders/${po.id}`)}>
              Về đơn đặt hàng
            </Button>
            <Button variant="secondary" onClick={() => navigate('/app/inventory')}>
              Xem tồn kho
            </Button>
            <Button
              icon={Printer}
              onClick={() => {
                toast(`Đã gửi ${done.created.length} tem lô tới máy in`)
                navigate(`/app/purchase-orders/${po.id}`)
              }}
            >
              In {done?.created.length} tem lô
            </Button>
          </>
        }
      >
        {done && (
          <>
            {done.quarantine && (
              <Alert tone="warning" className="mb-4" title="Lô ở trạng thái Cách ly">
                QC không đạt — lô bị chặn bán cho tới khi Chủ tiệm xử lý.
              </Alert>
            )}
            <div className="grid sm:grid-cols-2 gap-3">
              {done.created.map((l) => {
                const p = productOf(l.productId)
                return (
                  <div key={l.lotCode} className="rounded-lg border border-dashed border-ink-subtle p-3 flex gap-3 bg-surface">
                    <QRCodeSVG value={`https://freshmeat.vn/t/${l.lotCode}`} size={76} />
                    <div className="min-w-0 text-xs space-y-0.5">
                      <p className="text-sm font-semibold truncate">{p.name}</p>
                      <p className="num font-semibold">{l.lotCode}</p>
                      <p className="text-ink-muted">Lô NCC: {l.supplierLot}</p>
                      <p className="text-ink-muted">NSX: {date(l.producedAt)} · HSD: <span className="font-semibold text-ink">{date(l.expiry)}</span></p>
                      <p className="text-ink-muted">
                        {qtyText(l.productId, l.accepted)} · {l.location}
                      </p>
                    </div>
                  </div>
                )
              })}
            </div>
          </>
        )}
      </Modal>
    </div>
  )
}

function Row({ label, value }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-ink-muted">{label}</span>
      <span className="text-right">{value}</span>
    </div>
  )
}

