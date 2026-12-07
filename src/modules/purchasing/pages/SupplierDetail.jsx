import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Banknote, FilePlus2, Pencil, Phone, Store, TrendingDown, TrendingUp, Wallet } from 'lucide-react'
import clsx from 'clsx'
import {
  Alert, Badge, Button, Can, Card, CardHeader, Divider, EmptyState, Field, Input, KeyValue, LotChip, Modal, Money, PageHeader, ProductThumb, Select,
  StatusBadge, Table, Tabs, Textarea, useToast,
} from '@/components/ui'
import { date, money, number, pct } from '@/lib/format'
import { useSession } from '@/lib/session'
import { lotOf, productOf, supplierOf } from '@/mocks/data'
import { LEDGER_TYPE, ledgerOf, poOrderedTotal, poReceivedTotal, posOfSupplier, pricesOf } from '../mocks'
import { PoProgress, PoStatusBadge, Qty, Rating, qtyText, unitName } from '../components/shared'

const METHODS = ['Chuyển khoản', 'Tiền mặt', 'Cấn trừ hàng trả']

export default function SupplierDetail() {
  const { id } = useParams()
  return <SupplierDetailView key={id} id={id} />
}

function SupplierDetailView({ id }) {
  const navigate = useNavigate()
  const toast = useToast()
  const { can, user } = useSession()
  const supplier = supplierOf(id)

  const [tab, setTab] = useState('profile')
  const [ledger, setLedger] = useState(() => ledgerOf(id))
  const [prices, setPrices] = useState(() => pricesOf(id))
  const [payOpen, setPayOpen] = useState(false)
  const [pay, setPay] = useState({ amount: '', method: 'Chuyển khoản', ref: '', date: '2026-12-03', note: '' })
  const [editPrice, setEditPrice] = useState(null)
  const [newPrice, setNewPrice] = useState('')

  const pos = useMemo(() => posOfSupplier(id), [id])

  const ledgerRows = useMemo(() => {
    let bal = 0
    return ledger.map((e) => {
      bal += e.amount
      return { ...e, balance: bal }
    })
  }, [ledger])

  if (!supplier)
    return (
      <Card>
        <EmptyState icon={Store} title="Không tìm thấy nhà cung cấp" description={`Mã “${id}” không tồn tại hoặc đã bị xóa.`} action={<Button onClick={() => navigate('/app/suppliers')}>Về danh sách NCC</Button>} />
      </Card>
    )

  const debt = ledgerRows.at(-1)?.balance ?? 0
  const completed = pos.filter((p) => p.status === 'completed')
  const monthValue = pos.filter((p) => p.createdAt >= '2026-12-01' && p.status !== 'cancelled').reduce((s, p) => s + (p.status === 'completed' ? poReceivedTotal(p) : poOrderedTotal(p)), 0)
  const fillRate = (() => {
    const lines = completed.flatMap((p) => p.lines)
    if (!lines.length) return null
    const ok = lines.filter((l) => l.received != null && l.received >= l.ordered * 0.95).length
    return Math.round((ok / lines.length) * 100)
  })()

  const payAmount = Number(pay.amount) || 0
  const payError = payAmount > debt ? `Vượt công nợ hiện tại (${money(debt)})` : null
  const canPay = can('finance.view')
  const submitPay = () => {
    const entry = { id: `PC-${Date.now()}`, supplierId: id, date: pay.date, type: 'payment', ref: pay.ref || `PC-${pay.date.slice(5).replace('-', '')}-${String(ledger.length).padStart(2, '0')}`, amount: -payAmount, note: `${pay.method}${pay.note ? ' — ' + pay.note : ''} · ${user.name}` }
    setLedger((l) => [...l, entry])
    setPayOpen(false)
    setPay({ amount: '', method: 'Chuyển khoản', ref: '', date: '2026-12-03', note: '' })
    setTab('ledger')
    toast(`Đã ghi nhận thanh toán ${money(payAmount)} cho ${supplier.name}`)
  }

  const savePrice = () => {
    const v = Number(newPrice)
    setPrices((ps) => ps.map((p) => (p.productId === editPrice.productId ? { ...p, prev: p.price, price: v, updatedAt: '2026-12-03' } : p)))
    toast(`Đã cập nhật giá nhập ${productOf(editPrice.productId).name}: ${money(v)}`)
    setEditPrice(null)
  }

  const profile = (
    <div className="space-y-5">
      <Card>
        <CardHeader title="Thông tin nhà cung cấp" />
        <KeyValue
          cols={2}
          items={[
            ['Tên', supplier.name],
            ['Mã NCC', <span className="num">{supplier.code}</span>],
            ['Người liên hệ', supplier.contact],
            ['Điện thoại', <a className="num text-info hover:underline" href={`tel:${supplier.phone}`}>{supplier.phone}</a>],
            ['Mặt hàng', supplier.products],
            ['Hạn thanh toán', '7 ngày kể từ ngày nhận hàng'],
            ['Giao hàng', 'Xe lạnh, giao 05:30 – 10:00 hằng ngày'],
            ['Giấy phép / chứng nhận', 'Giấy chứng nhận cơ sở đủ điều kiện ATTP · VietGAP'],
          ]}
        />
      </Card>
    </div>
  )

  const priceTab = (
    <Card padded={false}>
      <div className="flex items-center justify-between px-4 py-3 border-b border-line">
        <p className="text-sm text-ink-muted">Giá nhập hiện hành, áp dụng cho đơn đặt hàng mới</p>
        {!can('cost.view') && <Badge tone="warning">Cần quyền xem giá vốn</Badge>}
      </div>
      <Table
        rows={prices}
        rowKey="productId"
        empty={<EmptyState title="Chưa có bảng giá nhập" description="Thêm giá nhập để tạo đơn đặt hàng nhanh hơn." />}
        columns={[
          {
            key: 'product',
            header: 'Sản phẩm',
            render: (r) => {
              const p = productOf(r.productId)
              return (
                <div className="flex items-center gap-3">
                  <ProductThumb product={p} size="sm" />
                  <div>
                    <p className="font-medium">{p.name}</p>
                    <p className="num text-xs text-ink-muted">{p.sku}</p>
                  </div>
                </div>
              )
            },
          },
          { key: 'price', header: 'Giá nhập', align: 'right', render: (r) => <Can perm="cost.view" mode="mask"><Money value={r.price} strong /><span className="text-xs text-ink-muted">/{unitName(r.productId)}</span></Can> },
          {
            key: 'change',
            header: 'Thay đổi',
            align: 'right',
            render: (r) => {
              const d = r.prev ? ((r.price - r.prev) / r.prev) * 100 : 0
              if (!d) return <span className="text-xs text-ink-subtle">Không đổi</span>
              return (
                <Can perm="cost.view" mode="mask">
                  <span className={clsx('num text-xs inline-flex items-center gap-1', d > 0 ? 'text-danger' : 'text-fresh')}>
                    {d > 0 ? <TrendingUp className="size-3.5" /> : <TrendingDown className="size-3.5" />}
                    {pct(d)}
                  </span>
                </Can>
              )
            },
          },
          { key: 'min', header: 'Đặt tối thiểu', align: 'right', render: (r) => <Qty productId={r.productId} value={r.minOrder} /> },
          { key: 'updated', header: 'Cập nhật', render: (r) => <span className="num text-xs text-ink-muted">{date(r.updatedAt)}</span> },
          {
            key: 'act',
            header: '',
            align: 'right',
            render: (r) => (
              <Button size="xs" variant="ghost" icon={Pencil} disabled={!can('cost.view')} title={can('cost.view') ? 'Cập nhật giá nhập' : 'Cần quyền “Xem giá vốn” để sửa giá nhập'} onClick={() => { setEditPrice(r); setNewPrice(String(r.price)) }}>
                Sửa
              </Button>
            ),
          },
        ]}
      />
    </Card>
  )

  const historyTab = (
    <Card padded={false}>
      <Table
        rows={pos}
        onRowClick={(p) => navigate(`/app/purchase-orders/${p.id}`)}
        empty={<EmptyState title="Chưa có lịch sử nhập" action={<Button size="sm" icon={FilePlus2} onClick={() => navigate('/app/purchase-orders', { state: { createFor: id } })}>Tạo đơn đặt hàng</Button>} />}
        columns={[
          { key: 'id', header: 'Mã đơn', render: (p) => <span className="num font-medium">{p.id}</span> },
          { key: 'createdAt', header: 'Ngày đặt', render: (p) => <span className="num text-xs">{date(p.createdAt)}</span> },
          {
            key: 'lines',
            header: 'Sản phẩm',
            render: (p) => (
              <div className="space-y-1">
                {p.lines.map((l, i) => (
                  <div key={i} className="flex items-center gap-2 text-xs">
                    <span>{productOf(l.productId)?.name}</span>
                    {l.lotId && <LotChip lot={lotOf(l.lotId)} showExpiry={false} to={`/app/lots/${l.lotId}`} />}
                  </div>
                ))}
              </div>
            ),
          },
          { key: 'progress', header: 'Tiến độ', render: (p) => <PoProgress po={p} /> },
          { key: 'value', header: 'Giá trị', align: 'right', render: (p) => <Can perm="cost.view" mode="mask"><Money value={p.status === 'completed' ? poReceivedTotal(p) : poOrderedTotal(p)} /></Can> },
          { key: 'status', header: 'Trạng thái', render: (p) => <PoStatusBadge status={p.status} /> },
        ]}
      />
    </Card>
  )

  const ledgerTab = (
    <Card padded={false}>
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-line">
        <div>
          <p className="text-xs text-ink-muted">Công nợ hiện tại</p>
          <p className="num text-xl font-bold">
            <Can perm="finance.view" mode="mask">{money(debt)}</Can>
          </p>
        </div>
        <Button icon={Banknote} disabled={!canPay || debt <= 0} title={!canPay ? 'Cần quyền “Xem báo cáo tài chính” để ghi nhận thanh toán' : debt <= 0 ? 'Không còn công nợ' : undefined} onClick={() => setPayOpen(true)}>
          Ghi nhận thanh toán
        </Button>
      </div>
      {!can('finance.view') ? (
        <EmptyState icon={Wallet} title="Không có quyền xem công nợ" description="Liên hệ Chủ tiệm để được cấp quyền xem báo cáo tài chính." />
      ) : (
        <Table
          rows={[...ledgerRows].reverse()}
          dense
          columns={[
            { key: 'date', header: 'Ngày', render: (e) => <span className="num text-xs">{date(e.date)}</span> },
            { key: 'type', header: 'Loại', render: (e) => <StatusBadge map={LEDGER_TYPE} value={e.type} /> },
            {
              key: 'ref',
              header: 'Chứng từ',
              render: (e) => (e.ref.startsWith('PO-') ? <Link to={`/app/purchase-orders/${e.ref}`} className="num text-info hover:underline">{e.ref}</Link> : <span className="num">{e.ref}</span>),
            },
            { key: 'note', header: 'Diễn giải', render: (e) => <span className="text-ink-muted">{e.note}</span> },
            { key: 'inc', header: 'Phát sinh tăng', align: 'right', render: (e) => (e.amount > 0 ? <Money value={e.amount} /> : '') },
            { key: 'dec', header: 'Phát sinh giảm', align: 'right', render: (e) => (e.amount < 0 ? <Money value={-e.amount} className="text-fresh" /> : '') },
            { key: 'balance', header: 'Số dư', align: 'right', render: (e) => <Money value={e.balance} strong /> },
          ]}
        />
      )}
    </Card>
  )

  return (
    <div>
      <PageHeader
        title={supplier.name}
        subtitle={<span className="num">{supplier.code} · {supplier.products}</span>}
        badge={supplier.rating ? <Rating value={supplier.rating} /> : null}
        breadcrumbs={[{ label: 'Nhập hàng' }, { label: 'Nhà cung cấp', to: '/app/suppliers' }, { label: supplier.name }]}
        actions={
          <>
            <Button variant="secondary" icon={Phone} onClick={() => toast(`Đang gọi ${supplier.contact} — ${supplier.phone}`)}>
              Gọi NCC
            </Button>
            <Button variant="secondary" icon={Banknote} disabled={!canPay || debt <= 0} title={!canPay ? 'Cần quyền “Xem báo cáo tài chính”' : undefined} onClick={() => setPayOpen(true)}>
              Thanh toán
            </Button>
            <Button icon={FilePlus2} onClick={() => navigate('/app/purchase-orders', { state: { createFor: id } })}>
              Tạo đơn đặt hàng
            </Button>
          </>
        }
      />

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 min-w-0">
          <Tabs
            value={tab}
            onChange={setTab}
            tabs={[
              { id: 'profile', label: 'Hồ sơ', content: profile },
              { id: 'prices', label: 'Bảng giá nhập', count: prices.length, content: priceTab },
              { id: 'history', label: 'Lịch sử nhập', count: pos.length, content: historyTab },
              { id: 'ledger', label: 'Công nợ & thanh toán', content: ledgerTab },
            ]}
          />
        </div>

        <div className="space-y-4">
          <Card>
            <p className="text-xs text-ink-muted">Công nợ phải trả</p>
            <p className={clsx('num text-3xl font-bold mt-1', debt > 0 ? 'text-ink' : 'text-fresh')}>
              <Can perm="finance.view" mode="mask">{money(debt)}</Can>
            </p>
            {debt >= 40000000 && (
              <Alert tone="warning" className="mt-3" title="Công nợ cao">
                Vượt ngưỡng 40 triệu — ưu tiên thanh toán trước khi đặt đơn lớn.
              </Alert>
            )}
            <Divider className="my-4" />
            <KeyValue
              items={[
                ['Giá trị nhập tháng 12', <Can perm="cost.view" mode="mask"><Money value={monthValue} strong /></Can>],
                ['Số đơn đã hoàn tất', <span className="num">{completed.length}</span>],
                ['Tỷ lệ giao đủ (±5%)', fillRate == null ? null : <span className={clsx('num font-medium', fillRate >= 80 ? 'text-fresh' : 'text-warning')}>{fillRate}%</span>],
                ['Lần nhập gần nhất', pos.find((p) => p.receivedAt)?.receivedAt ? date(pos.find((p) => p.receivedAt).receivedAt) : null],
              ]}
            />
          </Card>
          <Card>
            <CardHeader title="Đánh giá nhà cung cấp" />
            {[
              ['Chất lượng cảm quan', supplier.rating],
              ['Đúng hẹn', Math.max(0, supplier.rating - 0.3)],
              ['Đủ trọng lượng', Math.min(5, supplier.rating + 0.1)],
              ['Giấy tờ đầy đủ', Math.max(0, supplier.rating - 0.1)],
            ].map(([k, v]) => (
              <div key={k} className="flex items-center gap-3 py-1.5">
                <span className="text-xs text-ink-muted w-36">{k}</span>
                <div className="flex-1 h-1.5 rounded-full bg-canvas overflow-hidden">
                  <div className="h-full bg-warning rounded-full" style={{ width: `${(v / 5) * 100}%` }} />
                </div>
                <span className="num text-xs w-8 text-right">{number(v, 1)}</span>
              </div>
            ))}
          </Card>
        </div>
      </div>

      <Modal
        open={payOpen}
        onClose={() => setPayOpen(false)}
        title="Ghi nhận thanh toán NCC"
        subtitle={supplier.name}
        footer={
          <>
            <Button variant="secondary" onClick={() => setPayOpen(false)}>
              Hủy
            </Button>
            <Button disabled={!payAmount || !!payError} onClick={submitPay}>
              Ghi nhận {payAmount ? money(payAmount) : ''}
            </Button>
          </>
        }
      >
        <div className="rounded-lg bg-surface-muted border border-line p-3 mb-4 flex items-center justify-between">
          <span className="text-sm text-ink-muted">Công nợ hiện tại</span>
          <Money value={debt} strong className="text-lg" />
        </div>
        <div className="grid sm:grid-cols-2 gap-3">
          <Field label="Số tiền thanh toán" required error={payError} className="sm:col-span-2">
            <Input type="number" size="lg" value={pay.amount} onChange={(e) => setPay((p) => ({ ...p, amount: e.target.value }))} suffix="₫" placeholder="0" />
          </Field>
          <div className="sm:col-span-2 flex flex-wrap gap-2">
            {[0.25, 0.5, 1].map((f) => (
              <Button key={f} size="xs" variant="secondary" onClick={() => setPay((p) => ({ ...p, amount: String(Math.round(debt * f)) }))}>
                {f === 1 ? 'Tất toán' : `${f * 100}%`} · {money(Math.round(debt * f))}
              </Button>
            ))}
          </div>
          <Field label="Hình thức">
            <Select value={pay.method} onChange={(e) => setPay((p) => ({ ...p, method: e.target.value }))} options={METHODS} />
          </Field>
          <Field label="Ngày thanh toán">
            <Input type="date" value={pay.date} onChange={(e) => setPay((p) => ({ ...p, date: e.target.value }))} />
          </Field>
          <Field label="Số chứng từ / mã giao dịch" className="sm:col-span-2" hint="Bỏ trống để tự sinh số phiếu chi">
            <Input value={pay.ref} onChange={(e) => setPay((p) => ({ ...p, ref: e.target.value }))} placeholder="VD: FT2633712345" />
          </Field>
          <Field label="Ghi chú" className="sm:col-span-2">
            <Textarea rows={2} value={pay.note} onChange={(e) => setPay((p) => ({ ...p, note: e.target.value }))} />
          </Field>
        </div>
        {payAmount > 0 && !payError && (
          <p className="text-sm text-ink-muted mt-3">
            Công nợ còn lại sau thanh toán: <Money value={debt - payAmount} strong className="text-ink" />
          </p>
        )}
      </Modal>

      <Modal
        open={!!editPrice}
        onClose={() => setEditPrice(null)}
        title="Cập nhật giá nhập"
        subtitle={editPrice && productOf(editPrice.productId)?.name}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditPrice(null)}>
              Hủy
            </Button>
            <Button disabled={!Number(newPrice)} onClick={savePrice}>
              Lưu giá
            </Button>
          </>
        }
      >
        {editPrice && (
          <div className="space-y-3">
            <KeyValue cols={2} items={[['Giá hiện tại', <Money value={editPrice.price} />], ['Áp dụng từ', '03/12/2026']]} />
            <Field label={`Giá nhập mới (/${unitName(editPrice.productId)})`} required>
              <Input type="number" value={newPrice} onChange={(e) => setNewPrice(e.target.value)} suffix="₫" />
            </Field>
            {Number(newPrice) > 0 && Number(newPrice) !== editPrice.price && (
              <p className={clsx('num text-xs', Number(newPrice) > editPrice.price ? 'text-danger' : 'text-fresh')}>
                {pct(((Number(newPrice) - editPrice.price) / editPrice.price) * 100)} so với giá hiện tại
              </p>
            )}
          </div>
        )}
      </Modal>
    </div>
  )
}
