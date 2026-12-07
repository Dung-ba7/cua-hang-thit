import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { AlertTriangle, CheckCircle2, ExternalLink, MessageSquare, Phone, PackageSearch, ShieldAlert, ShieldCheck, Undo2 } from 'lucide-react'
import {
  Alert, Badge, Button, Card, CardHeader, EmptyState, Field, Input, KeyValue, LotChip, LotStatusBadge, Modal, Money, PageHeader, Progress, ProductThumb,
  ReasonModal, Select, StatCard, StatusBadge, Switch, Table, Tabs, Textarea, Timeline, useToast,
} from '@/components/ui'
import { CHANNELS, customerOf, productOf } from '@/mocks/data'
import { date, dateTime, number, weight } from '@/lib/format'
import { useSession } from '@/lib/session'
import { PackChip } from '../components/shared'
import { CONTACT_STATUS, SHOP, STAFF_NAME, findLot, impactOf, nowIso, recallProgress, recallStore, useOverrides, useRecalls } from '../mocks'

const SEVERITY = { high: { label: 'Mức độ cao', tone: 'danger' }, medium: { label: 'Trung bình', tone: 'warning' }, low: { label: 'Phòng ngừa', tone: 'info' } }
const OUTCOMES = ['Thu hồi hoàn tất', 'Thu hồi một phần — đã hết khả năng liên hệ', 'Kết luận không có vấn đề — mở khóa lô', 'Chuyển xử lý với nhà cung cấp']

export default function RecallDetail() {
  const { id } = useParams()
  const recalls = useRecalls()
  useOverrides()
  const r = recalls.find((x) => x.id === id)
  const toast = useToast()
  const { user, can } = useSession()
  const [tab, setTab] = useState('orders')
  const [refundFor, setRefundFor] = useState(null)
  const [closeOpen, setCloseOpen] = useState(false)
  const [outcome, setOutcome] = useState(OUTCOMES[0])
  const [outcomeNote, setOutcomeNote] = useState('')
  const [note, setNote] = useState('')
  const [msgDraft, setMsgDraft] = useState(null)

  if (!r)
    return (
      <>
        <PageHeader title="Vụ thu hồi" breadcrumbs={[{ label: 'Truy xuất' }, { label: 'Thu hồi lô', to: '/app/recalls' }, { label: id }]} />
        <Card>
          <EmptyState icon={ShieldAlert} title={`Không tìm thấy vụ thu hồi ${id}`} action={<Link to="/app/recalls"><Button variant="secondary">Về danh sách</Button></Link>} />
        </Card>
      </>
    )

  const lot = findLot(r.lotId)
  const product = productOf(lot?.productId)
  const imp = impactOf(r.lotId)
  const closed = r.status === 'closed'
  const p = recallProgress(r)
  const soldG = r.orders.reduce((n, o) => n + (o.weight ?? 0), 0)
  const returnedG = r.orders.reduce((n, o) => n + (o.returned ?? 0), 0)
  const unitPrice = product?.unit === 'kg' ? product.price : product?.packWeight ? (product.price / product.packWeight) * 1000 : product?.price ?? 0
  const estRefund = (o) => Math.round(((o.weight ?? (o.qty ?? 1) * (product?.packWeight ?? 300)) / 1000) * unitPrice / 1000) * 1000

  const update = (fn) => recallStore.set((s) => s.map((x) => (x.id === r.id ? fn(x) : x)))
  const log = (title, tone = 'info', description) => update((x) => ({ ...x, timeline: [...x.timeline, { at: nowIso(), by: user.name, title, description, tone }] }))
  const setOrder = (orderId, patch) => update((x) => ({ ...x, orders: x.orders.map((o) => (o.orderId === orderId ? { ...o, ...patch } : o)) }))

  const contactAction = (o, status) => {
    if (status === 'refunded') return setRefundFor(o)
    setOrder(o.orderId, { contact: status })
    log(`${CONTACT_STATUS[status].label}: ${o.orderId}${o.customerId ? ` — ${customerOf(o.customerId)?.name}` : ''}`, status === 'unreachable' ? 'warning' : 'info')
    toast(`${o.orderId}: ${CONTACT_STATUS[status].label}`)
  }

  const customerCell = (o) => {
    if (!o.customerId) return <span className="text-xs text-ink-subtle">Khách lẻ — không có liên hệ</span>
    const c = customerOf(o.customerId)
    if (!can('customer.view'))
      return (
        <span className="text-xs text-ink-subtle" title="Cần quyền Xem dữ liệu khách hàng">
          •••• (ẩn)
        </span>
      )
    return (
      <div>
        <Link to={`/app/customers/${c.id}`} className="font-medium hover:text-primary">
          {c.name}
        </Link>
        <p className="num text-xs text-ink-muted">{c.phone}</p>
      </div>
    )
  }

  const columns = [
    { key: 'orderId', header: 'Đơn', render: (o) => (<div><Link to={`/app/orders/${o.orderId}`} className="num font-medium text-primary hover:underline">{o.orderId}</Link><p className="text-xs text-ink-muted">{CHANNELS[o.channel]} · {dateTime(o.at)}</p></div>) },
    { key: 'customer', header: 'Khách & liên hệ', render: customerCell },
    { key: 'qty', header: 'Đã bán', align: 'right', render: (o) => (<div><span className="num">{o.weight ? weight(o.weight) : `${o.qty} gói`}</span>{(o.packId || o.via) && <p className="num text-[11px] text-ink-subtle">{o.packId ?? `qua ${o.via}`}</p>}</div>) },
    {
      key: 'contact',
      header: 'Thông báo',
      render: (o) =>
        closed ? (
          <StatusBadge map={CONTACT_STATUS} value={o.contact} />
        ) : (
          <Select
            size="sm"
            className="w-40"
            value={o.contact}
            onChange={(e) => contactAction(o, e.target.value)}
            options={Object.entries(CONTACT_STATUS).map(([k, v]) => ({ value: k, label: v.label, disabled: (k === 'refunded' && !can('refund.create')) || (o.contact === 'refunded' && k !== 'refunded') }))}
          />
        ),
    },
    {
      key: 'returned',
      header: 'Thu về',
      align: 'right',
      render: (o) =>
        closed || !o.weight ? (
          <span className="num">{o.returned ? weight(o.returned) : '—'}</span>
        ) : (
          <Input
            size="sm"
            type="number"
            min={0}
            max={o.weight}
            className="w-24 ml-auto"
            value={o.returned || ''}
            placeholder="0"
            suffix="g"
            onChange={(e) => setOrder(o.orderId, { returned: Math.min(o.weight, Math.max(0, Number(e.target.value))) })}
            onBlur={(e) => Number(e.target.value) > 0 && log(`Ghi nhận thu về ${weight(Number(e.target.value))} — ${o.orderId}`, 'info')}
          />
        ),
    },
    {
      key: 'resolution',
      header: 'Xử lý',
      render: (o) =>
        o.contact === 'refunded' ? (
          <div className="text-xs">
            <Badge tone="fresh">Hoàn tiền</Badge>
            <p className="mt-0.5"><Money value={o.refund} /></p>
          </div>
        ) : closed ? (
          <span className="text-xs">{o.resolution === 'exchange' ? 'Đổi hàng' : '—'}</span>
        ) : (
          <Select
            size="sm"
            className="w-32"
            value={o.resolution}
            placeholder="Chưa xử lý"
            onChange={(e) => {
              setOrder(o.orderId, { resolution: e.target.value })
              if (e.target.value === 'exchange') {
                log(`Đổi hàng cho ${o.orderId}`, 'fresh')
                toast(`Đã ghi nhận đổi hàng cho ${o.orderId}`)
              }
            }}
            options={[{ value: 'exchange', label: 'Đổi hàng' }]}
          />
        ),
    },
    {
      key: 'act',
      header: '',
      align: 'right',
      render: (o) =>
        !closed &&
        o.customerId && (
          <div className="flex justify-end gap-1">
            <Button size="xs" variant="ghost" icon={Phone} title="Gọi khách" disabled={!can('customer.view')} onClick={() => contactAction(o, 'called')} />
            <Button size="xs" variant="ghost" icon={MessageSquare} title="Gửi SMS thông báo" disabled={!can('customer.view')} onClick={() => contactAction(o, 'sms')} />
          </div>
        ),
    },
  ]

  const message = msgDraft ?? r.publicMessage

  return (
    <>
      <PageHeader
        title={`Vụ thu hồi ${r.id}`}
        badge={
          <>
            {closed ? <Badge tone="fresh">Đã đóng</Badge> : <Badge tone="danger">Đang xử lý</Badge>}
            <Badge tone={SEVERITY[r.severity]?.tone}>{SEVERITY[r.severity]?.label}</Badge>
          </>
        }
        subtitle={`Mở ${dateTime(r.createdAt)} bởi ${r.createdByName ?? STAFF_NAME(r.createdBy)}${closed ? ` · Đóng ${dateTime(r.closedAt)}` : ''}`}
        breadcrumbs={[{ label: 'Truy xuất' }, { label: 'Thu hồi lô', to: '/app/recalls' }, { label: r.id }]}
        actions={
          <>
            <Link to={`/app/trace?q=${r.lotId}`}>
              <Button variant="secondary" icon={PackageSearch}>
                Tra cứu lô
              </Button>
            </Link>
            <a href={`/t/${r.lotId}`} target="_blank" rel="noreferrer">
              <Button variant="secondary" icon={ExternalLink}>
                Trang QR
              </Button>
            </a>
            {!closed && (
              <Button icon={ShieldCheck} disabled={!can('lot.lock')} title={!can('lot.lock') ? 'Cần quyền Khóa / thu hồi lô' : undefined} onClick={() => setCloseOpen(true)}>
                Đóng vụ thu hồi
              </Button>
            )}
          </>
        }
      />

      {closed && (
        <Alert tone="fresh" title={`Kết quả: ${r.outcome}`} className="mb-5">
          {r.outcomeNote}
        </Alert>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
        <StatCard label="Đơn bị ảnh hưởng" value={number(p.total)} hint={`${r.orders.filter((o) => o.customerId).length} khách có liên hệ`} icon={ShieldAlert} tone="danger" />
        <StatCard label="Đã thông báo" value={`${p.contacted}/${p.total}`} hint={`${p.total ? Math.round((p.contacted / p.total) * 100) : 0}%`} icon={Phone} tone="info" />
        <StatCard label="Hàng thu về" value={weight(returnedG)} hint={`/ ${weight(soldG)} đã bán`} icon={Undo2} tone="warning" />
        <StatCard label="Đã hoàn tiền" value={<Money value={p.refund} />} hint={`${r.orders.filter((o) => o.contact === 'refunded').length} đơn`} icon={CheckCircle2} tone="fresh" />
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2" padded={false}>
          <div className="px-5 pt-2">
            <Tabs
              value={tab}
              onChange={setTab}
              tabs={[
                { id: 'orders', label: 'Đơn & khách', count: r.orders.length },
                { id: 'scope', label: 'Phạm vi' },
                { id: 'log', label: 'Nhật ký', count: r.timeline.length },
              ]}
            />
          </div>
          {tab === 'orders' && (
            <>
              {!can('customer.view') && (
                <Alert tone="warning" className="m-4" title="Thông tin liên hệ khách bị ẩn">
                  Vai trò hiện tại không có quyền “Xem dữ liệu khách hàng”.
                </Alert>
              )}
              <Table
                rows={r.orders}
                rowKey="orderId"
                rowClassName={(o) => (o.contact === 'none' && !closed ? 'bg-warning-soft/30' : undefined)}
                columns={columns}
                empty={<EmptyState title="Không có đơn nào đã bán" description="Chỉ cần cách ly và xử lý tồn kho." />}
              />
            </>
          )}
          {tab === 'scope' && (
            <div className="p-5 space-y-5">
              <div className="flex items-center gap-3">
                <ProductThumb product={product} size="lg" />
                <div>
                  <div className="flex items-center gap-2">
                    <LotChip lot={lot} to={`/app/trace?q=${lot?.id}`} />
                    {lot && <LotStatusBadge status={lot.status} />}
                  </div>
                  <p className="font-semibold mt-1">{product?.name}</p>
                  <p className="text-xs text-ink-muted">Nhập {date(lot?.receivedAt)} · HSD {date(lot?.expiry)} · vị trí {lot?.location}</p>
                </div>
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="rounded-lg border border-line p-4">
                  <p className="text-xs font-semibold text-ink-muted mb-3">Tồn bị khóa / cách ly</p>
                  {(imp?.stock ?? []).map((s) => (
                    <div key={s.lot.id} className="flex items-center justify-between py-1 text-sm">
                      <LotChip lot={s.lot} showExpiry={false} />
                      <span className="num">{s.unitCount ? `${s.qty} đv` : weight(s.qty)}</span>
                    </div>
                  ))}
                  {!imp && <p className="text-sm text-ink-subtle">Lô đã lưu trữ — tồn đã xử lý ({weight(r.stockQuarantined)}).</p>}
                  <p className="text-xs text-ink-muted mt-2">{r.quarantine ? 'Đã chuyển sang Khu cách ly.' : 'Chưa cách ly — chỉ khóa bán.'}</p>
                </div>
                <div className="rounded-lg border border-line p-4">
                  <p className="text-xs font-semibold text-ink-muted mb-3">Lô con & mã gói liên quan</p>
                  {imp?.childLots.length ? (
                    <div className="flex flex-wrap gap-1 mb-2">
                      {imp.childLots.map((c) => (
                        <LotChip key={c.id} lot={c} to={`/app/trace?q=${c.id}`} />
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-ink-subtle mb-2">Không có lô sơ chế.</p>
                  )}
                  <div className="flex flex-wrap gap-1">
                    {(imp?.packs ?? []).map((pk) => (
                      <PackChip key={pk.id} pack={pk} to={`/app/trace?q=${pk.id}`} />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
          {tab === 'log' && (
            <div className="p-5">
              {!closed && (
                <div className="flex gap-2 mb-5">
                  <Input className="flex-1" placeholder="Thêm ghi chú xử lý…" value={note} onChange={(e) => setNote(e.target.value)} />
                  <Button
                    variant="secondary"
                    disabled={!note.trim()}
                    onClick={() => {
                      log(note.trim(), 'neutral')
                      setNote('')
                      toast('Đã thêm ghi chú')
                    }}
                  >
                    Thêm
                  </Button>
                </div>
              )}
              <Timeline items={[...r.timeline].reverse().map((t) => ({ title: t.title, description: [t.by, t.description].filter(Boolean).join(' · '), time: dateTime(t.at), tone: t.tone }))} />
            </div>
          )}
        </Card>

        <div className="space-y-5">
          <Card>
            <CardHeader title="Lý do & phạm vi" />
            <KeyValue
              items={[
                ['Lý do', r.reason],
                ['Chi tiết', r.detail],
                ['Phản ánh liên quan', r.feedbackId ? <Link to={`/app/feedback/${r.feedbackId}`} className="num text-primary hover:underline">{r.feedbackId}</Link> : null],
                ['Đã bán', `${weight(soldG)} · ${r.orders.length} đơn`],
                ['Tồn bị khóa', weight(r.stockQuarantined)],
              ]}
            />
            <div className="mt-4 space-y-3">
              <div>
                <div className="flex justify-between text-xs mb-1"><span>Đã thông báo</span><span className="num">{p.contacted}/{p.total}</span></div>
                <Progress value={p.contacted} max={p.total || 1} tone={p.contacted === p.total ? 'fresh' : 'warning'} />
              </div>
              <div>
                <div className="flex justify-between text-xs mb-1"><span>Đã xử lý (hoàn/đổi)</span><span className="num">{p.refunded}/{p.total}</span></div>
                <Progress value={p.refunded} max={p.total || 1} tone="fresh" />
              </div>
              <div>
                <div className="flex justify-between text-xs mb-1"><span>Khối lượng thu về</span><span className="num">{soldG ? Math.round((returnedG / soldG) * 100) : 0}%</span></div>
                <Progress value={returnedG} max={soldG || 1} tone="info" />
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Cảnh báo trên trang QR"
              subtitle="Hiện cả với tem đã in trước đó"
              actions={
                <Switch
                  checked={r.publicWarning}
                  disabled={closed || !can('lot.lock')}
                  onChange={(v) => {
                    update((x) => ({ ...x, publicWarning: v }))
                    log(v ? 'Bật cảnh báo công khai' : 'Tắt cảnh báo công khai', v ? 'danger' : 'neutral')
                    toast(v ? 'Đã bật cảnh báo trên trang truy xuất' : 'Đã tắt cảnh báo công khai')
                  }}
                />
              }
            />
            {!closed && r.publicWarning && (
              <Field label="Nội dung cảnh báo" className="mb-3">
                <Textarea rows={3} value={message} onChange={(e) => setMsgDraft(e.target.value)} />
                {msgDraft != null && msgDraft !== r.publicMessage && (
                  <Button
                    size="xs"
                    className="mt-2"
                    onClick={() => {
                      update((x) => ({ ...x, publicMessage: msgDraft }))
                      setMsgDraft(null)
                      log('Cập nhật nội dung cảnh báo công khai', 'neutral')
                      toast('Đã cập nhật cảnh báo')
                    }}
                  >
                    Lưu nội dung
                  </Button>
                )}
              </Field>
            )}
            <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-subtle mb-2">Xem trước trên điện thoại</p>
            <div className="mx-auto w-full max-w-[260px] rounded-[22px] border-[6px] border-ink bg-surface-muted overflow-hidden">
              <div className="bg-surface px-3 py-2 text-[10px] font-semibold">{SHOP.name}</div>
              {r.publicWarning ? (
                <div className="bg-danger text-white px-3 py-3">
                  <p className="flex items-center gap-1.5 text-xs font-bold">
                    <AlertTriangle className="size-3.5" /> SẢN PHẨM BỊ THU HỒI
                  </p>
                  <p className="text-[10px] mt-1 leading-snug opacity-95">{message}</p>
                  <p className="text-[10px] mt-1.5 font-semibold">Gọi {SHOP.phone}</p>
                </div>
              ) : (
                <div className="bg-warning-soft text-[#B54708] px-3 py-3 text-[10px]">Cảnh báo đang tắt — khách chỉ thấy trạng thái “Bị thu hồi” chung.</div>
              )}
              <div className="p-3 flex items-center gap-2">
                <span className="text-2xl">{product?.image}</span>
                <div>
                  <p className="text-[11px] font-semibold">{product?.name}</p>
                  <p className="num text-[10px] text-ink-muted">Mã lô {r.lotId}</p>
                </div>
              </div>
              <div className="px-3 pb-3 space-y-1">
                <div className="h-2 rounded bg-line w-4/5" />
                <div className="h-2 rounded bg-line w-3/5" />
              </div>
            </div>
          </Card>
        </div>
      </div>

      <ReasonModal
        open={!!refundFor}
        onClose={() => setRefundFor(null)}
        title={`Hoàn tiền đơn ${refundFor?.orderId ?? ''}`}
        description={refundFor ? `Số tiền hoàn dự kiến: ${new Intl.NumberFormat('vi-VN').format(estRefund(refundFor))} ₫ (theo ${refundFor.weight ? weight(refundFor.weight) : `${refundFor.qty} gói`} đã bán). Liên kết giao dịch gốc, cần người duyệt.` : ''}
        reasons={['Thu hồi lô — hoàn toàn bộ', 'Thu hồi lô — khách đã dùng một phần', 'Khách không muốn đổi hàng']}
        confirmLabel="Xác nhận hoàn tiền"
        onConfirm={({ reason }) => {
          const o = refundFor
          const amt = estRefund(o)
          setOrder(o.orderId, { contact: 'refunded', resolution: 'refund', refund: amt, returned: o.returned || o.weight || 0 })
          log(`Hoàn tiền ${o.orderId} — ${new Intl.NumberFormat('vi-VN').format(amt)} ₫`, 'fresh', reason)
          setRefundFor(null)
          toast(`Đã hoàn ${new Intl.NumberFormat('vi-VN').format(amt)} ₫ cho ${o.orderId}`)
        }}
      />

      <Modal
        open={closeOpen}
        onClose={() => setCloseOpen(false)}
        title={`Đóng vụ thu hồi ${r.id}`}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setCloseOpen(false)}>
              Hủy
            </Button>
            <Button
              disabled={outcome === 'Khác' && !outcomeNote.trim()}
              onClick={() => {
                const at = nowIso()
                update((x) => ({ ...x, status: 'closed', closedAt: at, outcome, outcomeNote: outcomeNote || '—', timeline: [...x.timeline, { at, by: user.name, title: `Đóng vụ: ${outcome}`, description: outcomeNote, tone: 'fresh' }] }))
                setCloseOpen(false)
                toast(`Đã đóng vụ ${r.id}`)
              }}
            >
              Đóng vụ
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          {p.contacted < p.total && (
            <Alert tone="warning" title={`Còn ${p.total - p.contacted} đơn chưa liên hệ`}>
              Có thể đóng nếu đã hết khả năng liên hệ — ghi rõ trong kết quả.
            </Alert>
          )}
          <Field label="Kết quả" required>
            <Select value={outcome} onChange={(e) => setOutcome(e.target.value)} options={[...OUTCOMES, 'Khác']} />
          </Field>
          <Field label="Tổng kết" hint="VD: số lượng thu về, tiêu hủy, bồi hoàn từ NCC.">
            <Textarea value={outcomeNote} onChange={(e) => setOutcomeNote(e.target.value)} />
          </Field>
        </div>
      </Modal>
    </>
  )
}
