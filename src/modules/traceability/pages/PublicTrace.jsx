import clsx from 'clsx'
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  AlertTriangle, Ban, Camera, CheckCircle2, ChevronRight, Clock, FileCheck2, Info, MapPin, MessageSquareWarning, Phone, Search, ShieldCheck, Snowflake, Thermometer, X,
} from 'lucide-react'
import { Button, Field, Input, Textarea, useToast } from '@/components/ui'
import { categories } from '@/mocks/data'
import { date, daysLeft, time, weight } from '@/lib/format'
import { SHOP, STORAGE_GUIDE, USAGE_GUIDE, buildTrace, recallStore, useOverrides, useRecalls } from '../mocks'

const ISSUE_TYPES = ['Chất lượng (mùi, màu lạ)', 'Sai trọng lượng', 'Hết hạn / hư hỏng bao bì', 'Thông tin trên tem không đúng', 'Khác']

export default function PublicTrace() {
  const { code: raw } = useParams()
  useOverrides()
  useRecalls()
  const trace = buildTrace(raw)
  const [sheet, setSheet] = useState(false)

  return (
    <div className="min-h-screen flex flex-col pb-24">
      <header className="sticky top-0 z-20 flex items-center justify-between gap-3 bg-surface/95 backdrop-blur border-b border-line px-4 h-14">
        <div className="flex items-center gap-2 min-w-0">
          <span className="size-8 rounded-lg bg-primary text-white flex items-center justify-center text-base">🥩</span>
          <div className="min-w-0">
            <p className="text-sm font-bold leading-tight truncate">{SHOP.name}</p>
            <p className="text-[11px] text-ink-muted leading-tight">Truy xuất nguồn gốc</p>
          </div>
        </div>
        <a href={`tel:${SHOP.phone.replace(/\s/g, '')}`} className="size-10 rounded-full bg-canvas flex items-center justify-center text-ink" aria-label="Gọi cửa hàng">
          <Phone className="size-4" />
        </a>
      </header>

      {trace ? <Found trace={trace} onFeedback={() => setSheet(true)} /> : <NotFound code={raw} />}

      <footer className="px-5 pt-6 pb-4 text-center text-[11px] text-ink-subtle leading-relaxed">
        <p className="flex items-center justify-center gap-1 font-medium text-ink-muted">
          <Info className="size-3.5" /> Lưu ý
        </p>
        <p className="mt-1">QR không phải cơ chế chống hàng giả — mã QR có thể bị sao chép. Nếu thông tin không khớp với sản phẩm bạn đang cầm, vui lòng báo cho cửa hàng.</p>
        <p className="mt-2">Thông tin do {SHOP.name} cung cấp · Trường chưa có dữ liệu được ghi rõ, không tự suy đoán.</p>
      </footer>

      {trace && (
        <div className="fixed bottom-0 inset-x-0 z-30 flex justify-center pointer-events-none">
          <div className="w-full max-w-[480px] px-4 pb-4 pt-3 bg-gradient-to-t from-surface-muted via-surface-muted/95 to-transparent pointer-events-auto">
            <Button size="lg" block variant="dark" icon={MessageSquareWarning} onClick={() => setSheet(true)}>
              Gửi phản ánh về sản phẩm
            </Button>
          </div>
        </div>
      )}

      {sheet && trace && <FeedbackSheet code={trace.code} onClose={() => setSheet(false)} />}
    </div>
  )
}

function NotFound({ code }) {
  const [v, setV] = useState('')
  const navigate = useNavigate()
  return (
    <main className="flex-1 px-5 py-12 text-center">
      <div className="mx-auto size-20 rounded-full bg-canvas flex items-center justify-center text-4xl">🔍</div>
      <h1 className="text-xl font-bold mt-5">Không tìm thấy mã</h1>
      <p className="num text-sm text-ink-muted mt-1 break-all">“{code}”</p>
      <p className="text-sm text-ink-muted mt-3 leading-relaxed">Mã có thể bị nhập sai hoặc tem không thuộc cửa hàng {SHOP.name}. Hãy kiểm tra lại mã in dưới QR trên tem.</p>
      <form
        className="flex gap-2 mt-6"
        onSubmit={(e) => {
          e.preventDefault()
          if (v.trim()) navigate(`/t/${v.trim().toUpperCase()}`)
        }}
      >
        <Input size="lg" className="flex-1" placeholder="VD: L-1203-01" value={v} onChange={(e) => setV(e.target.value)} />
        <Button size="lg" icon={Search} type="submit">
          Tra
        </Button>
      </form>
      <a href={`tel:${SHOP.phone.replace(/\s/g, '')}`} className="inline-flex items-center gap-1.5 mt-6 text-sm font-medium text-primary">
        <Phone className="size-4" /> Gọi cửa hàng {SHOP.phone}
      </a>
    </main>
  )
}

const NA = () => <span className="italic text-ink-subtle">Chưa có dữ liệu</span>

function Section({ title, icon: Icon, children, className }) {
  return (
    <section className={clsx('bg-surface rounded-2xl border border-line p-4', className)}>
      <h2 className="flex items-center gap-2 text-sm font-semibold mb-3">
        {Icon && <Icon className="size-4 text-ink-muted" />} {title}
      </h2>
      {children}
    </section>
  )
}

function StatusBanner({ trace }) {
  const { status, rootLots, lot, expiry } = trace
  const recall = recallStore.get().find((r) => r.status === 'active' && [lot.id, ...rootLots.map((l) => l.id)].includes(r.lotId))
  if (status === 'recalled')
    return (
      <div className="bg-danger text-white px-5 py-5">
        <p className="flex items-center gap-2 text-lg font-extrabold tracking-wide">
          <AlertTriangle className="size-6" /> SẢN PHẨM BỊ THU HỒI
        </p>
        <p className="text-sm mt-2 leading-relaxed">
          {recall?.publicWarning ? recall.publicMessage : 'Lô hàng này đã bị cửa hàng thu hồi. Vui lòng ngừng sử dụng và liên hệ cửa hàng.'}
        </p>
        <ol className="mt-3 space-y-1 text-sm list-decimal list-inside opacity-95">
          <li>Ngừng sử dụng, không cho trẻ em/người già dùng.</li>
          <li>Giữ lại sản phẩm hoặc tem / hóa đơn.</li>
          <li>Gọi cửa hàng để được hoàn tiền hoặc đổi hàng.</li>
        </ol>
        <a href={`tel:${SHOP.phone.replace(/\s/g, '')}`} className="mt-4 flex h-12 items-center justify-center gap-2 rounded-lg bg-white text-danger font-bold">
          <Phone className="size-4" /> Gọi ngay {SHOP.phone}
        </a>
      </div>
    )
  if (status === 'invalidated')
    return (
      <div className="bg-ink text-white px-5 py-4">
        <p className="flex items-center gap-2 font-bold">
          <Ban className="size-5" /> Mã đã vô hiệu hóa
        </p>
        <p className="text-sm mt-1 opacity-90 leading-relaxed">Cửa hàng đã hủy mã gói này (in sai thông tin hoặc đã đóng gói lại với tem mới). Nếu bạn đang giữ sản phẩm có tem này, vui lòng liên hệ cửa hàng để được kiểm tra.</p>
      </div>
    )
  if (status === 'expired')
    return (
      <div className="bg-danger-soft border-b border-danger/30 text-[#B42318] px-5 py-4">
        <p className="flex items-center gap-2 font-bold">
          <Clock className="size-5" /> Hết hạn sử dụng
        </p>
        <p className="text-sm mt-1 leading-relaxed">
          Sản phẩm đã quá hạn sử dụng ngày <b className="num">{date(expiry)}</b>. Không nên sử dụng.
        </p>
      </div>
    )
  if (status === 'suspended')
    return (
      <div className="bg-warning-soft border-b border-warning/30 text-[#B54708] px-5 py-4">
        <p className="flex items-center gap-2 font-bold">
          <AlertTriangle className="size-5" /> Tạm ngừng bán để kiểm tra
        </p>
        <p className="text-sm mt-1">Cửa hàng đang kiểm tra lô hàng này. Vui lòng liên hệ cửa hàng nếu bạn đã mua.</p>
      </div>
    )
  const d = daysLeft(expiry)
  return (
    <div className="bg-fresh-soft border-b border-fresh/25 text-[#067647] px-5 py-3.5 flex items-center gap-3">
      <ShieldCheck className="size-6 shrink-0" />
      <div>
        <p className="font-bold">Đang lưu hành</p>
        <p className="text-xs">{d === 0 ? 'Hạn sử dụng đến hết hôm nay — dùng ngay trong ngày.' : `Còn ${d} ngày sử dụng (HSD ${date(expiry)}).`}</p>
      </div>
    </div>
  )
}

function Found({ trace, onFeedback }) {
  const { kind, code, pack, product, roots, processed, procTrace, status } = trace
  const cat = categories.find((c) => c.id === product?.category)
  const blocked = ['recalled', 'invalidated', 'expired'].includes(status)
  const publicDocs = roots.flatMap((r) => r.trace.docs.filter((d) => d.public).map((d) => ({ ...d, lotId: r.lot.id })))

  const dates = [
    { label: 'Nhập hàng', value: roots.map((r) => date(r.lot.receivedAt)).filter((v, i, a) => a.indexOf(v) === i).join(' · ') },
    { label: 'Giết mổ / sản xuất', value: roots.map((r) => r.trace.slaughterAt).filter(Boolean).map(date).filter((v, i, a) => a.indexOf(v) === i).join(' · ') || null },
    { label: 'Sơ chế', value: processed ? `${procTrace.processedTime} ${date(processed.producedAt)}` : null },
    { label: 'Đóng gói', value: pack ? `${time(pack.packedAt)} ${date(pack.packedAt)}` : processed ? `${procTrace.packedTime} ${date(processed.producedAt)}` : null },
    { label: 'Hạn sử dụng', value: date(trace.expiry), strong: true },
  ]

  return (
    <main className="flex-1">
      <StatusBanner trace={trace} />

      <div className="px-4 pt-4 space-y-3">
        <div className="bg-surface rounded-2xl border border-line overflow-hidden">
          <div className={clsx('h-44 flex items-center justify-center text-[88px] relative', blocked ? 'bg-canvas grayscale' : 'bg-gradient-to-br from-primary-soft to-warning-soft')}>
            <span aria-hidden>{product?.image}</span>
            <span className="absolute top-3 left-3 rounded-full bg-surface/90 px-2.5 py-1 text-[11px] font-semibold">{cat?.icon} {cat?.name}</span>
          </div>
          <div className="p-4">
            <h1 className="text-xl font-bold leading-tight">{product?.name}</h1>
            <div className="flex flex-wrap items-center gap-2 mt-2">
              <span className={clsx('rounded-full px-2.5 py-0.5 text-[11px] font-semibold', kind === 'pack' ? 'bg-info-soft text-[#175CD3]' : 'bg-canvas text-ink-muted')}>
                {kind === 'pack' ? 'QR theo gói' : 'QR theo lô'}
              </span>
              <span className="num text-sm text-ink-muted">
                {kind === 'pack' ? 'Mã gói' : 'Mã lô'}: <b className="text-ink">{code}</b>
              </span>
            </div>
            {kind === 'pack' && (
              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-canvas p-3">
                  <p className="text-[11px] text-ink-muted">Trọng lượng gói</p>
                  <p className="num text-2xl font-bold">{weight(pack.weight)}</p>
                </div>
                <div className="rounded-xl bg-canvas p-3">
                  <p className="text-[11px] text-ink-muted">Hạn sử dụng</p>
                  <p className="num text-lg font-bold mt-1">{date(pack.expiry)}</p>
                </div>
              </div>
            )}
            {kind !== 'pack' && (
              <p className="text-xs text-ink-muted mt-3 leading-relaxed">Tem dùng chung cho cả lô — trọng lượng và giá in trên hóa đơn / tem cân tại quầy.</p>
            )}
          </div>
        </div>

        <Section title="Các mốc thời gian" icon={Clock}>
          <ol className="relative">
            {dates.map((d, i) => (
              <li key={d.label} className="relative pl-6 pb-4 last:pb-0">
                {i < dates.length - 1 && <span className="absolute left-[5px] top-3 bottom-0 w-px bg-line" />}
                <span className={clsx('absolute left-0 top-1.5 size-[11px] rounded-full ring-4 ring-surface', d.value ? (d.strong ? (blocked ? 'bg-danger' : 'bg-fresh') : 'bg-ink-subtle') : 'bg-line')} />
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-sm text-ink-muted">{d.label}</span>
                  <span className={clsx('text-sm text-right', d.strong && 'font-bold', d.value && 'num')}>{d.value || <NA />}</span>
                </div>
              </li>
            ))}
          </ol>
        </Section>

        <Section title="Nguồn gốc & nhà cung cấp" icon={MapPin}>
          {roots.length > 1 && (
            <p className="mb-3 rounded-lg bg-info-soft px-3 py-2 text-xs text-[#175CD3]">
              Sản phẩm được sơ chế từ <b>{roots.length} lô nguyên liệu</b>. Thông tin từng lô bên dưới.
            </p>
          )}
          <div className="space-y-3">
            {roots.map(({ lot, supplier, trace: t }) => (
              <div key={lot.id} className={clsx(roots.length > 1 && 'rounded-xl border border-line p-3')}>
                {roots.length > 1 && <p className="num text-xs font-semibold text-ink-muted mb-2">Lô {lot.id}</p>}
                <dl className="space-y-2 text-sm">
                  <Row k="Nhà cung cấp" v={supplier?.name} />
                  <Row k="Nguồn gốc" v={t.origin} />
                  <Row k="Cơ sở giết mổ" v={t.slaughterHouse} />
                  <Row k="Kiểm tra khi nhận" v={t.qc.result.startsWith('Đạt') ? 'Đạt yêu cầu cảm quan & nhiệt độ' : null} />
                </dl>
              </div>
            ))}
          </div>
          {processed && <p className="text-xs text-ink-muted mt-3">Sơ chế & đóng gói tại {SHOP.name}.</p>}
        </Section>

        <Section title="Chứng từ công khai" icon={FileCheck2}>
          {publicDocs.length === 0 ? (
            <p className="text-sm">
              <NA />
            </p>
          ) : (
            <ul className="space-y-2">
              {publicDocs.map((d) => (
                <li key={d.lotId + d.id} className="flex items-start gap-3 rounded-xl bg-canvas p-3">
                  <FileCheck2 className="size-5 text-fresh shrink-0 mt-0.5" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium leading-snug">{d.name}</p>
                    <p className="text-[11px] text-ink-muted mt-0.5">
                      Số <span className="num">{d.no}</span> · {d.issuer}
                    </p>
                  </div>
                  <ChevronRight className="size-4 text-ink-subtle shrink-0 mt-1" />
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section title="Bảo quản & sử dụng" icon={product?.storage === 'frozen' ? Snowflake : Thermometer}>
          <div className="space-y-3 text-sm leading-relaxed">
            <div className="flex gap-3">
              <span className={clsx('shrink-0 rounded-lg px-2 py-1 text-xs font-bold h-fit', product?.storage === 'frozen' ? 'bg-cold-soft text-[#026AA2]' : 'bg-info-soft text-[#175CD3]')}>
                {product?.storage === 'frozen' ? '≤ −18°C' : '0–4°C'}
              </span>
              <p>{STORAGE_GUIDE[product?.storage] ?? STORAGE_GUIDE.chilled}</p>
            </div>
            <p className="text-ink-muted">{USAGE_GUIDE[product?.category] ?? USAGE_GUIDE.khac}</p>
          </div>
        </Section>

        <Section title="Cửa hàng bán" icon={MapPin}>
          <p className="font-semibold">{SHOP.name}</p>
          <p className="text-sm text-ink-muted mt-0.5">{SHOP.address}</p>
          <p className="text-xs text-ink-muted mt-0.5">Giờ mở cửa: {SHOP.hours}</p>
          <div className="grid grid-cols-2 gap-2 mt-4">
            <a href={`tel:${SHOP.phone.replace(/\s/g, '')}`} className="flex h-11 items-center justify-center gap-2 rounded-lg bg-primary text-white text-sm font-semibold">
              <Phone className="size-4" /> Gọi cửa hàng
            </a>
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(SHOP.address)}`}
              target="_blank"
              rel="noreferrer"
              className="flex h-11 items-center justify-center gap-2 rounded-lg border border-line bg-surface text-sm font-semibold"
            >
              <MapPin className="size-4" /> Chỉ đường
            </a>
          </div>
          <button onClick={onFeedback} className="mt-3 w-full text-center text-sm font-medium text-primary">
            Có vấn đề với sản phẩm? Gửi phản ánh →
          </button>
        </Section>
      </div>
    </main>
  )
}

function Row({ k, v }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <dt className="text-ink-muted shrink-0">{k}</dt>
      <dd className="text-right">{v || <NA />}</dd>
    </div>
  )
}

function FeedbackSheet({ code, onClose }) {
  const toast = useToast()
  const [type, setType] = useState('')
  const [desc, setDesc] = useState('')
  const [phone, setPhone] = useState('')
  const [photos, setPhotos] = useState(0)
  const [touched, setTouched] = useState(false)
  const [done, setDone] = useState(null)
  const phoneOk = /^(0|\+84)\d{9,10}$/.test(phone.replace(/[\s.]/g, ''))
  const valid = type && phoneOk

  return (
    <div className="fixed inset-0 z-50 flex justify-center">
      <div className="absolute inset-0 bg-ink/50" onClick={onClose} />
      <div className="relative mt-auto w-full max-w-[480px] max-h-[92vh] overflow-y-auto rounded-t-3xl bg-surface shadow-modal">
        <div className="sticky top-0 bg-surface pt-2 pb-3 px-5 border-b border-line">
          <span className="block mx-auto h-1.5 w-10 rounded-full bg-line mb-3" />
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold">{done ? 'Đã gửi phản ánh' : 'Gửi phản ánh'}</h2>
            <button onClick={onClose} className="size-9 rounded-full bg-canvas flex items-center justify-center" aria-label="Đóng">
              <X className="size-4" />
            </button>
          </div>
        </div>

        {done ? (
          <div className="px-5 py-8 text-center">
            <div className="mx-auto size-16 rounded-full bg-fresh-soft flex items-center justify-center">
              <CheckCircle2 className="size-9 text-fresh" />
            </div>
            <p className="text-lg font-bold mt-4">Cảm ơn bạn đã phản ánh!</p>
            <p className="text-sm text-ink-muted mt-1">
              Mã phản ánh <b className="num text-ink">{done}</b>
            </p>
            <p className="text-sm text-ink-muted mt-3 leading-relaxed">Cửa hàng sẽ gọi lại số điện thoại bạn cung cấp trong vòng 2 giờ (giờ mở cửa {SHOP.hours}). Vui lòng giữ lại sản phẩm và tem.</p>
            <Button size="lg" block className="mt-6" variant="secondary" onClick={onClose}>
              Đóng
            </Button>
          </div>
        ) : (
          <form
            className="px-5 py-4 space-y-4"
            onSubmit={(e) => {
              e.preventDefault()
              setTouched(true)
              if (!valid) return
              const id = `FB-1203-${String(7 + Math.floor(Math.random() * 90)).padStart(2, '0')}`
              setDone(id)
              toast('Đã gửi phản ánh tới cửa hàng')
            }}
          >
            <Field label="Mã lô / mã gói">
              <Input value={code} readOnly className="num bg-canvas" />
            </Field>
            <div>
              <p className="text-xs font-medium text-ink-muted mb-1.5">
                Vấn đề gặp phải <span className="text-danger">*</span>
              </p>
              <div className="flex flex-wrap gap-2">
                {ISSUE_TYPES.map((t) => (
                  <button
                    type="button"
                    key={t}
                    onClick={() => setType(t)}
                    className={clsx('rounded-full border px-3 h-10 text-sm', type === t ? 'border-primary bg-primary-soft text-primary font-medium' : 'border-line')}
                  >
                    {t}
                  </button>
                ))}
              </div>
              {touched && !type && <p className="text-xs text-danger mt-1">Chọn loại vấn đề</p>}
            </div>
            <Field label="Mô tả (không bắt buộc)">
              <Textarea rows={3} value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="VD: mở gói thấy mùi lạ, màu thịt sẫm…" />
            </Field>
            <div>
              <p className="text-xs font-medium text-ink-muted mb-1.5">Ảnh sản phẩm / tem (tối đa 3)</p>
              <div className="flex gap-2">
                {Array.from({ length: photos }).map((_, i) => (
                  <div key={i} className="relative size-20 rounded-xl bg-gradient-to-br from-canvas to-line flex items-center justify-center text-2xl">
                    📷
                    <button type="button" onClick={() => setPhotos((n) => n - 1)} className="absolute -top-1.5 -right-1.5 size-6 rounded-full bg-ink text-white flex items-center justify-center" aria-label="Xóa ảnh">
                      <X className="size-3" />
                    </button>
                  </div>
                ))}
                {photos < 3 && (
                  <button type="button" onClick={() => setPhotos((n) => n + 1)} className="size-20 rounded-xl border-2 border-dashed border-line flex flex-col items-center justify-center text-ink-muted text-[11px] gap-1">
                    <Camera className="size-5" /> Thêm ảnh
                  </button>
                )}
              </div>
            </div>
            <Field label="Số điện thoại liên hệ" required error={touched && !phoneOk ? 'Số điện thoại chưa hợp lệ' : null} hint="Chỉ dùng để cửa hàng liên hệ xử lý phản ánh.">
              <Input type="tel" inputMode="tel" size="lg" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="09xx xxx xxx" />
            </Field>
            <Button type="submit" size="lg" block>
              Gửi phản ánh
            </Button>
          </form>
        )}
      </div>
    </div>
  )
}
