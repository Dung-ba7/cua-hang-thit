import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Ban, Clock, ExternalLink, FileText, History, Lock, PackageSearch, Printer, ScanLine, Search, Users, X } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import {
  Alert, Badge, Button, Can, Card, CardHeader, EmptyState, ExpiryTag, Input, KeyValue, LotChip, LotStatusBadge, PageHeader, ProductThumb,
  StorageTag, Switch, Table, Tabs, Timeline, Weight, useToast,
} from '@/components/ui'
import { CHANNELS, customerOf } from '@/mocks/data'
import { date, dateTime, money, number, weight } from '@/lib/format'
import { useSession } from '@/lib/session'
import Genealogy from '../components/Genealogy'
import { InternalTag, TraceStatusBadge } from '../components/shared'
import { useRecentSearches } from '../components/useRecentSearches'
import { KIND_LABEL, STAFF_NAME, buildTrace, lotBalance, traceUrl, useOverrides, useRecalls } from '../mocks'

const EXAMPLES = ['PK-1203-0042', 'SC-1203-01', 'L-1203-01', 'L-1201-07', 'PK-1130-0009']

export default function TraceSearch() {
  const [params, setParams] = useSearchParams()
  const q = (params.get('q') ?? '').trim().toUpperCase()
  const [input, setInput] = useState(q)
  const overrides = useOverrides()
  const recalls = useRecalls()
  const recent = useRecentSearches()
  const navigate = useNavigate()
  const { can } = useSession()

  const [prevQ, setPrevQ] = useState(q)
  if (prevQ !== q) {
    setPrevQ(q)
    setInput(q)
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const trace = useMemo(() => (q ? buildTrace(q) : null), [q, overrides])
  const { push } = recent
  useEffect(() => {
    if (trace) push(trace.code)
  }, [trace, push])

  const search = (code) => {
    const c = (code ?? '').trim().toUpperCase()
    setParams(c ? { q: c } : {})
  }
  const recall = trace && recalls.find((r) => r.status === 'active' && [trace.lot.id, ...trace.rootLots.map((l) => l.id)].includes(r.lotId))
  const recallLot = trace ? (trace.kind === 'lot' ? trace.lot.id : trace.rootLots[0]?.id) : null

  return (
    <>
      <PageHeader
        title="Tra cứu lô / gói"
        subtitle="Truy ngược nguồn gốc (gói → lô sơ chế → lô nhập → NCC) và truy xuôi tới đơn hàng, tồn kho."
        breadcrumbs={[{ label: 'Truy xuất' }, { label: 'Tra cứu lô / gói' }]}
        actions={
          trace && (
            <>
              <a href={`/t/${trace.code}`} target="_blank" rel="noreferrer">
                <Button variant="secondary" icon={ExternalLink}>
                  Trang công khai
                </Button>
              </a>
              <Button variant="secondary" icon={Printer} onClick={() => navigate(`/app/labels?lot=${trace.lot.id}${trace.kind === 'pack' ? `&pack=${trace.pack.id}` : ''}`)}>
                In tem
              </Button>
              <Button
                variant="danger"
                icon={Ban}
                disabled={!can('lot.lock') || !!recall}
                title={!can('lot.lock') ? 'Cần quyền Khóa / thu hồi lô' : recall ? `Đã có vụ thu hồi ${recall.id}` : undefined}
                onClick={() => navigate(`/app/recalls?new=1&lot=${recallLot}`)}
              >
                Tạo thu hồi
              </Button>
            </>
          )
        }
      />

      <Card className="mb-5">
        <form
          className="flex flex-col sm:flex-row gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            search(input)
          }}
        >
          <Input icon={ScanLine} size="lg" className="flex-1" value={input} onChange={(e) => setInput(e.target.value)} placeholder="Nhập hoặc quét mã lô / mã gói — VD: L-1203-01, SC-1203-01, PK-1203-0042" autoFocus />
          <Button size="lg" icon={Search} type="submit" disabled={!input.trim()}>
            Tra cứu
          </Button>
        </form>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 mt-3 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-ink-muted">Ví dụ:</span>
            {EXAMPLES.map((c) => (
              <button key={c} onClick={() => search(c)} className="num rounded-sm border border-line px-1.5 py-0.5 hover:border-primary hover:text-primary">
                {c}
              </button>
            ))}
          </div>
          {recent.items.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-ink-muted inline-flex items-center gap-1">
                <History className="size-3.5" /> Gần đây:
              </span>
              {recent.items.map((c) => (
                <button key={c} onClick={() => search(c)} className="num rounded-full bg-canvas px-2 py-0.5 hover:bg-primary-soft hover:text-primary">
                  {c}
                </button>
              ))}
              <button onClick={recent.clear} className="text-ink-subtle hover:text-ink inline-flex items-center" title="Xóa lịch sử">
                <X className="size-3.5" />
              </button>
            </div>
          )}
        </div>
      </Card>

      {!q && (
        <Card>
          <EmptyState
            icon={PackageSearch}
            title="Nhập mã để bắt đầu truy xuất"
            description="Hỗ trợ mã lô nhập (L-MMDD-xx), lô sơ chế (SC-MMDD-xx) và mã gói (PK-MMDD-xxxx). Có thể dùng máy quét mã vạch/QR."
          />
        </Card>
      )}

      {q && !trace && (
        <Card>
          <EmptyState
            icon={Search}
            title={`Không tìm thấy mã “${q}”`}
            description="Kiểm tra lại định dạng: L-MMDD-xx (lô nhập), SC-MMDD-xx (lô sơ chế), PK-MMDD-xxxx (mã gói). Mã đã vô hiệu hóa vẫn tra cứu được."
            action={
              <Button variant="secondary" onClick={() => search('')}>
                Xóa tìm kiếm
              </Button>
            }
          />
        </Card>
      )}

      {trace && <TraceResult trace={trace} recall={recall} onSelect={search} />}
    </>
  )
}

function TraceResult({ trace, recall, onSelect }) {
  const { kind, code, pack, lot, product, status, roots, processed, procTrace, sales } = trace
  const { can } = useSession()
  const toast = useToast()
  const [docPublic, setDocPublic] = useState({})
  const [tab, setTab] = useState('timeline')

  const docs = roots.flatMap((r) => r.trace.docs.map((d) => ({ ...d, key: `${r.lot.id}:${d.id}`, lotId: r.lot.id })))
  const isPublic = (d) => docPublic[d.key] ?? d.public
  const customers = [...new Set(sales.map((s) => s.customerId).filter(Boolean))].map(customerOf).filter(Boolean)

  const kpis =
    kind === 'pack'
      ? [
          ['Trọng lượng gói', <Weight key="w" grams={pack.weight} className="text-lg font-bold" />],
          ['Đóng gói', <span key="p" className="num">{dateTime(pack.packedAt)}</span>],
          ['Tình trạng gói', pack.status === 'sold' ? 'Đã bán' : pack.status === 'invalidated' ? 'Đã vô hiệu hóa' : 'Trong kho'],
          ['Lô trực tiếp', <LotChip key="l" lot={lot} to={`/app/trace?q=${lot.id}`} />],
        ]
      : kind === 'processed'
        ? [
            ['Sản xuất', <span key="p" className="num">{number(procTrace.produced)} đơn vị</span>],
            ['Đã bán', <span key="s" className="num">{number(sales.reduce((n, s) => n + (s.qty ?? 1), 0))} đơn vị</span>],
            ['Tồn còn lại', <span key="t" className="num font-bold">{number(lot.qty)} đơn vị</span>],
            ['Lô đầu vào', <span key="i" className="num">{roots.length} lô</span>],
          ]
        : (() => {
            const b = lotBalance(lot)
            return [
              ['Đã nhập', <Weight key="n" grams={b.received} className="font-semibold" />],
              ['Đã bán trực tiếp', <Weight key="s" grams={b.sold} />],
              ['Đưa vào sơ chế', <Weight key="p" grams={b.processed} />],
              ['Tồn còn lại', <Weight key="t" grams={b.stock} className="font-bold text-lg" />],
            ]
          })()

  const saleCols = [
    { key: 'orderId', header: 'Đơn hàng', render: (s) => <Link to={`/app/orders/${s.orderId}`} className="num font-medium text-primary hover:underline">{s.orderId}</Link> },
    { key: 'at', header: 'Thời gian', render: (s) => <span className="num text-ink-muted">{dateTime(s.at)}</span> },
    { key: 'channel', header: 'Kênh', render: (s) => CHANNELS[s.channel] ?? s.channel },
    {
      key: 'customer',
      header: 'Khách',
      render: (s) =>
        !s.customerId ? (
          <span className="text-ink-subtle">Khách lẻ</span>
        ) : (
          <Can perm="customer.view" mode="mask">
            <Link to={`/app/customers/${s.customerId}`} className="hover:text-primary">
              {customerOf(s.customerId)?.name}
            </Link>
          </Can>
        ),
    },
    { key: 'via', header: 'Qua lô / gói', render: (s) => (s.via ? <span className="num text-xs">{s.via}</span> : s.packId ? <span className="num text-xs">{s.packId}</span> : <span className="text-ink-subtle">—</span>) },
    { key: 'qty', header: 'Số lượng', align: 'right', render: (s) => <span className="num">{s.weight ? weight(s.weight) : `${s.qty} gói`}</span> },
  ]

  return (
    <div className="space-y-5">
      {status === 'recalled' && (
        <Alert
          tone="danger"
          title={`Lô đang bị thu hồi${recall ? ` — vụ ${recall.id}` : ''}`}
          action={
            recall && (
              <Link to={`/app/recalls/${recall.id}`}>
                <Button size="sm" variant="danger-solid">
                  Mở vụ thu hồi
                </Button>
              </Link>
            )
          }
        >
          Đã khóa bán và cách ly tồn. Trang QR công khai đang hiển thị cảnh báo cho khách đã mua.
        </Alert>
      )}
      {status === 'invalidated' && (
        <Alert tone="warning" title="Mã gói đã bị vô hiệu hóa">
          {pack.invalidReason} · {STAFF_NAME(pack.invalidBy)} · {dateTime(pack.invalidAt)}. Trang công khai vẫn hiển thị trạng thái để không mất dấu vết.
        </Alert>
      )}
      {status === 'expired' && (
        <Alert tone="danger" title="Đã quá hạn sử dụng">
          Không được bán. Lập phiếu hủy cho phần tồn còn lại (nếu có).
        </Alert>
      )}
      {status === 'suspended' && (
        <Alert tone="warning" title="Lô đang bị khóa bán">
          {lot.lockReason ?? 'Đang chờ kiểm tra.'}
        </Alert>
      )}

      <Card>
        <div className="flex flex-wrap items-start gap-4">
          <ProductThumb product={product} size="lg" />
          <div className="flex-1 min-w-[240px]">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={kind === 'pack' ? 'info' : kind === 'processed' ? 'primary' : 'neutral'} dot={false}>
                {KIND_LABEL[kind]}
              </Badge>
              <TraceStatusBadge status={status} />
              {kind !== 'pack' && <LotStatusBadge status={lot.status} />}
              <ExpiryTag expiry={trace.expiry} />
              <StorageTag storage={product?.storage} />
            </div>
            <h2 className="num text-2xl font-bold mt-1.5">{code}</h2>
            <p className="text-sm text-ink-muted">
              {product?.name} · {product?.sku} · HSD <span className="num">{date(trace.expiry)}</span>
            </p>
          </div>
          <dl className="grid grid-cols-2 md:grid-cols-4 gap-x-6 gap-y-3 w-full lg:w-auto">
            {kpis.map(([k, v]) => (
              <div key={k}>
                <dt className="text-xs text-ink-muted">{k}</dt>
                <dd className="text-sm mt-0.5">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </Card>

      <Card>
        <CardHeader title="Sơ đồ truy xuất" subtitle="Truy ngược bên trái → truy xuôi bên phải" />
        <Genealogy trace={trace} onSelect={onSelect} />
      </Card>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <Tabs
            value={tab}
            onChange={setTab}
            tabs={[
              { id: 'timeline', label: 'Dòng thời gian', count: trace.timeline.length },
              { id: 'sales', label: 'Đơn hàng & tồn', count: sales.length },
              { id: 'docs', label: 'Chứng từ', count: docs.length },
              { id: 'origin', label: 'Nguồn gốc' },
            ]}
          />
          <div className="pt-5">
            {tab === 'timeline' && (
              <Timeline
                items={trace.timeline.map((e) => ({
                  title: e.title,
                  description: e.description,
                  tone: e.tone,
                  time: e.dateOnly ? date(e.at) : dateTime(e.at),
                }))}
              />
            )}

            {tab === 'sales' && (
              <div className="space-y-4">
                <StockBlock trace={trace} />
                <div className="border border-line rounded-lg overflow-hidden">
                  <Table dense columns={saleCols} rows={sales} rowKey="orderId" empty={<EmptyState icon={Clock} title="Chưa có đơn nào dùng mã này" description="Toàn bộ hàng còn trong kho." />} />
                </div>
              </div>
            )}

            {tab === 'docs' &&
              (docs.length === 0 ? (
                <EmptyState icon={FileText} title="Chưa có chứng từ" description="Lô này chưa đính kèm chứng từ. Trang công khai sẽ ghi “Chưa có dữ liệu”." />
              ) : (
                <div className="border border-line rounded-lg overflow-hidden">
                  <Table
                    dense
                    rowKey="key"
                    rows={docs}
                    columns={[
                      { key: 'name', header: 'Chứng từ', render: (d) => (<div><p className="font-medium">{d.name}</p><p className="text-xs text-ink-muted">{d.issuer}</p></div>) },
                      { key: 'no', header: 'Số', render: (d) => <span className="num text-xs">{d.no}</span> },
                      { key: 'lot', header: 'Lô', render: (d) => <span className="num text-xs">{d.lotId}</span> },
                      { key: 'public', header: 'Mức hiển thị', render: (d) => (isPublic(d) ? <Badge tone="fresh">Công khai</Badge> : <Badge>Nội bộ</Badge>) },
                      {
                        key: 'toggle',
                        header: 'Hiện trên QR',
                        align: 'right',
                        render: (d) => (
                          <span title={can('trace.edit') ? undefined : 'Cần quyền Sửa nguồn gốc / HSD'} className="inline-flex">
                            <Switch
                              checked={isPublic(d)}
                              disabled={!can('trace.edit')}
                              onChange={(v) => {
                                setDocPublic((s) => ({ ...s, [d.key]: v }))
                                toast(v ? `Đã công khai “${d.name}”` : `Đã chuyển “${d.name}” về nội bộ`)
                              }}
                            />
                          </span>
                        ),
                      },
                    ]}
                  />
                </div>
              ))}

            {tab === 'origin' && (
              <div className="space-y-4">
                {roots.map(({ lot: l, product: p, supplier, trace: t, input }) => (
                  <div key={l.id} className="rounded-lg border border-line p-4">
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <div className="flex items-center gap-2">
                        <LotChip lot={l} />
                        <span className="text-sm text-ink-muted">{p?.name}</span>
                      </div>
                      {input && <span className="text-xs text-ink-muted">Dùng cho sơ chế: <Weight grams={input} className="font-semibold text-ink" /></span>}
                    </div>
                    <KeyValue
                      cols={3}
                      items={[
                        ['Nhà cung cấp', supplier?.name],
                        ['Nguồn gốc (công khai)', t.origin],
                        ['Lò giết mổ', t.slaughterHouse],
                        ['Ngày giết mổ / sản xuất', t.slaughterAt ? date(t.slaughterAt) : l.producedAt ? date(l.producedAt) : null],
                        ['Ngày nhập', date(l.receivedAt)],
                        ['HSD', date(l.expiry)],
                        ['Kiểm tra nhập', `${t.qc.result} · ${t.qc.temp.toLocaleString('vi-VN')}°C`],
                        ['Người kiểm', STAFF_NAME(t.qc.by)],
                        ['Bảo quản', l.storage === 'frozen' ? 'Đông lạnh' : 'Mát 0–4°C'],
                      ]}
                    />
                  </div>
                ))}
                {processed && (
                  <div className="rounded-lg border border-primary/30 bg-primary-soft/30 p-4">
                    <p className="text-sm font-semibold mb-3">Sơ chế — {processed.id}</p>
                    <KeyValue
                      cols={3}
                      items={[
                        ['Quy trình', procTrace.method],
                        ['Người thực hiện', STAFF_NAME(procTrace.by)],
                        ['Sơ chế lúc', `${procTrace.processedTime} ${date(processed.producedAt)}`],
                        ['Đóng gói lúc', `${procTrace.packedTime} ${date(processed.producedAt)}`],
                        ['Đầu vào', procTrace.inputs.map((i) => `${i.lotId} (${weight(i.weight)})`).join(' + ')],
                        ['Hao hụt', `${procTrace.loss} g`],
                      ]}
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        </Card>

        <div className="space-y-5">
          <Card>
            <CardHeader title="Thông tin nội bộ" subtitle="Không hiển thị trên tem & trang QR" actions={<InternalTag />} />
            <div className="space-y-4">
              {roots.map(({ lot: l, product: p, trace: t }) => (
                <div key={l.id} className="space-y-2 text-sm">
                  {roots.length > 1 && <p className="num text-xs font-semibold text-ink-muted">{l.id}</p>}
                  <Row k="Phiếu nhập" v={<span className="num">{t.receipt}</span>} />
                  <Row k="Đơn đặt hàng" v={t.po ? <span className="num">{t.po}</span> : null} />
                  <Row k="Mã lô NCC" v={<span className="num">{l.supplierLot}</span>} />
                  <Row k="Người nhận" v={STAFF_NAME(t.receivedBy)} />
                  <Row k="Vị trí kho" v={l.location} />
                  <Row k="Giá vốn" v={<Can perm="cost.view" mode="mask"><span className="num">{money(p?.cost)}/kg</span></Can>} />
                  {t.internalNote && <p className="rounded-md bg-warning-soft px-3 py-2 text-xs text-[#B54708]">{t.internalNote}</p>}
                </div>
              ))}
              {processed && procTrace.internalNote && <p className="rounded-md bg-canvas px-3 py-2 text-xs text-ink-muted">Sơ chế: {procTrace.internalNote}</p>}
            </div>
          </Card>

          <Card>
            <CardHeader title="Khách đã mua" subtitle={`${customers.length} khách có hồ sơ · ${sales.filter((s) => !s.customerId).length} lượt khách lẻ`} actions={<Users className="size-4 text-ink-subtle" />} />
            {!can('customer.view') ? (
              <div className="flex items-start gap-2 rounded-md bg-canvas p-3 text-xs text-ink-muted">
                <Lock className="size-4 shrink-0" /> Cần quyền “Xem dữ liệu khách hàng” để xem danh sách khách và thông tin liên hệ.
              </div>
            ) : customers.length === 0 ? (
              <p className="text-sm text-ink-subtle">Chưa có khách có hồ sơ mua mã này.</p>
            ) : (
              <ul className="divide-y divide-line -my-2">
                {customers.map((c) => (
                  <li key={c.id} className="flex items-center justify-between gap-2 py-2">
                    <Link to={`/app/customers/${c.id}`} className="text-sm font-medium hover:text-primary truncate">
                      {c.name}
                    </Link>
                    <span className="num text-xs text-ink-muted">{c.phone}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <CardHeader title="Trang truy xuất công khai" subtitle="Khách quét QR sẽ thấy trang này" />
            <div className="flex items-center gap-4">
              <div className="rounded-md border border-line p-2 bg-white">
                <QRCodeSVG value={traceUrl(code)} size={88} marginSize={0} />
              </div>
              <div className="min-w-0 text-xs space-y-2">
                <p className="num break-all text-ink-muted">{traceUrl(code)}</p>
                <a href={`/t/${code}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium text-primary hover:underline">
                  Mở trang <ExternalLink className="size-3" />
                </a>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  )
}

function Row({ k, v }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <span className="text-ink-muted text-xs">{k}</span>
      <span className="text-right">{v ?? <span className="text-ink-subtle italic text-xs">Chưa có dữ liệu</span>}</span>
    </div>
  )
}

function StockBlock({ trace }) {
  const { kind, lot, childLots, pack, procTrace, sales } = trace
  if (kind === 'pack')
    return (
      <div className="rounded-lg bg-canvas p-4 text-sm">
        Gói <b className="num">{pack.id}</b> —{' '}
        {pack.status === 'sold' ? `đã bán${sales[0] ? ` trong đơn ${sales[0].orderId}` : ''}.` : pack.status === 'invalidated' ? 'đã vô hiệu hóa, không lưu hành.' : 'còn trong kho.'} Lô {lot.id} còn tồn{' '}
        <b className="num">{lot.unitCount ? `${lot.qty} đơn vị` : weight(lot.qty)}</b>.
      </div>
    )
  if (kind === 'processed') {
    const sold = sales.reduce((n, s) => n + (s.qty ?? 1), 0)
    const segs = [
      ['Đã bán', sold, 'bg-fresh'],
      ['Giữ cho đơn', lot.reserved, 'bg-warning'],
      ['Còn bán được', Math.max(0, lot.qty - lot.reserved), 'bg-info'],
    ]
    return <Segments total={procTrace.produced} segs={segs} unit="đơn vị" />
  }
  const b = lotBalance(lot)
  return (
    <div className="space-y-3">
      <Segments
        total={b.received}
        grams
        segs={[
          ['Bán trực tiếp', b.sold, 'bg-fresh'],
          ['Sơ chế', b.processed, 'bg-primary'],
          ['Hao hụt', b.waste, 'bg-ink-subtle'],
          ['Tồn còn lại', b.stock, lot.status === 'recalled' || lot.status === 'expired' ? 'bg-danger' : 'bg-info'],
        ]}
      />
      {childLots.length > 0 && (
        <p className="text-xs text-ink-muted">
          Lô con còn tồn: {childLots.map((c) => `${c.id} (${c.qty} đơn vị)`).join(', ')}
        </p>
      )}
    </div>
  )
}

function Segments({ total, segs, grams, unit }) {
  return (
    <div className="rounded-lg border border-line p-4">
      <div className="flex h-3 w-full overflow-hidden rounded-full bg-canvas">
        {segs.map(([k, v, c]) => (
          <span key={k} className={c} style={{ width: `${total ? (v / total) * 100 : 0}%` }} />
        ))}
      </div>
      <div className="flex flex-wrap gap-x-5 gap-y-1 mt-3 text-xs">
        {segs.map(([k, v, c]) => (
          <span key={k} className="inline-flex items-center gap-1.5">
            <span className={`size-2 rounded-full ${c}`} /> {k}: <b className="num">{grams ? weight(v) : `${number(v)} ${unit}`}</b>
          </span>
        ))}
        <span className="text-ink-muted ml-auto">
          Tổng: <b className="num text-ink">{grams ? weight(total) : `${number(total)} ${unit}`}</b>
        </span>
      </div>
    </div>
  )
}
