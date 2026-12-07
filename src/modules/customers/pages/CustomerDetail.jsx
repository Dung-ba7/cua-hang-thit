import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft, Home, Lock, MapPin, MessageSquareWarning, Pencil, Phone, Plus, ShoppingCart, UserX, Check, Trash2,
} from 'lucide-react'
import {
  PageHeader, Card, CardHeader, Tabs, Table, Button, Badge, StatusBadge, Avatar, Money, KeyValue, EmptyState, Field, Input, Textarea, Select, Modal, Progress, Alert, useToast,
} from '@/components/ui'
import { useSession } from '@/lib/session'
import { ORDER_STATUS, PAYMENT_STATUS, CHANNELS, orderTotal, productOf } from '@/mocks/data'
import { date, dateTime, money, number } from '@/lib/format'
import { GROUPS, customerExtra, customerOrders, FB_CHANNELS } from '../mocks'
import { useCustomers, useFeedback } from '../components/store'
import { GroupBadge, FbStatusBadge, FbTypeBadge } from '../components/shared'

export default function CustomerDetail() {
  const { id } = useParams()
  const { can } = useSession()
  const navigate = useNavigate()
  const toast = useToast()
  const [list, setList] = useCustomers()
  const c = list.find((x) => x.id === id)
  const [tab, setTab] = useState('overview')
  const [editOpen, setEditOpen] = useState(false)

  if (!can('customer.view')) {
    return (
      <>
        <PageHeader title="Hồ sơ khách" breadcrumbs={[{ label: 'Khách hàng', to: '/app/customers' }, { label: 'Hồ sơ' }]} />
        <Card>
          <EmptyState icon={Lock} title="Không có quyền xem hồ sơ khách" description="Vai trò hiện tại không được cấp quyền “Xem dữ liệu khách hàng”. Liên hệ Chủ tiệm nếu cần." action={<Button variant="secondary" icon={ArrowLeft} onClick={() => navigate('/app/customers')}>Về danh sách</Button>} />
        </Card>
      </>
    )
  }

  if (!c) {
    return (
      <>
        <PageHeader title="Hồ sơ khách" breadcrumbs={[{ label: 'Khách hàng', to: '/app/customers' }, { label: id }]} />
        <Card>
          <EmptyState icon={UserX} title="Không tìm thấy khách hàng" description={`Không có hồ sơ với mã “${id}”. Có thể khách đã bị gộp hoặc xóa.`} action={<Button variant="secondary" icon={ArrowLeft} onClick={() => navigate('/app/customers')}>Về danh sách</Button>} />
        </Card>
      </>
    )
  }

  return <CustomerProfile key={c.id} c={c} tab={tab} setTab={setTab} editOpen={editOpen} setEditOpen={setEditOpen} setList={setList} toast={toast} />
}

function CustomerProfile({ c, tab, setTab, editOpen, setEditOpen, setList, toast }) {
  const extra = customerExtra(c.id)
  const [feedback] = useFeedback()
  const history = useMemo(() => customerOrders(c.id), [c.id])
  const fbs = feedback.filter((f) => f.customerId === c.id)
  const isWholesale = c.group === 'wholesale'
  const last = history[0]?.createdAt ?? c.lastOrder
  const aov = c.orders ? c.spent / c.orders : 0

  return (
    <>
      <PageHeader
        breadcrumbs={[{ label: 'Khách hàng', to: '/app/customers' }, { label: c.name }]}
        title={
          <span className="flex items-center gap-3">
            <Avatar name={c.name} size="lg" />
            <span>{c.name}</span>
          </span>
        }
        badge={
          <>
            <GroupBadge group={c.group} />
          </>
        }
        subtitle={<span className="num">{c.phone} · Khách từ {extra.joined ? date(extra.joined) : '—'}</span>}
        actions={
          <>
            <Button variant="secondary" icon={Phone} onClick={() => toast(`Đang gọi ${c.phone}…`)}>Gọi</Button>
            <Button variant="secondary" icon={Pencil} onClick={() => setEditOpen(true)}>Sửa</Button>
            <Link to={`/app/orders/new?customer=${c.id}`}>
              <Button icon={ShoppingCart}>Tạo đơn</Button>
            </Link>
          </>
        }
      />

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 min-w-0">
          <Card>
            <Tabs
              value={tab}
              onChange={setTab}
              tabs={[
                { id: 'overview', label: 'Tổng quan', content: <OverviewTab c={c} extra={extra} toast={toast} /> },
                { id: 'orders', label: 'Lịch sử mua', count: history.length, content: <OrdersTab orders={history} /> },
                { id: 'feedback', label: 'Phản ánh', count: fbs.length, content: <FeedbackTab fbs={fbs} /> },
              ]}
            />
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader title="Tóm tắt" />
            <dl className="space-y-3 text-sm">
              <Row k="Tổng chi"><Money value={c.spent} strong /></Row>
              <Row k="Số đơn"><span className="num">{number(c.orders)}</span></Row>
              <Row k="Giá trị TB / đơn"><Money value={aov} /></Row>
              <Row k="Lần mua gần nhất"><span className="num">{last ? dateTime(last) : '—'}</span></Row>
              <Row k="Phản ánh"><span className="num">{fbs.length}</span>{fbs.some((f) => !['resolved', 'closed'].includes(f.status)) && <Badge tone="warning" className="ml-2">Đang mở</Badge>}</Row>
            </dl>
          </Card>

          {isWholesale && (
            <Card>
              <CardHeader title="Công nợ khách sỉ" subtitle={extra.priceList} />
              <div className="flex items-baseline justify-between">
                <Money value={extra.debt} strong className="text-xl text-danger" />
                <span className="text-xs text-ink-muted">Hạn mức <Money value={extra.debtLimit} /></span>
              </div>
              <Progress value={extra.debt} max={extra.debtLimit} tone={extra.debt / extra.debtLimit > 0.8 ? 'danger' : 'warning'} className="mt-2" />
              <p className="text-xs text-ink-muted mt-2">Kỳ thanh toán 7 ngày · {extra.vat ?? 'Không yêu cầu VAT'}</p>
              <Button variant="secondary" size="sm" block className="mt-3" onClick={() => toast('Đã gửi nhắc công nợ qua Zalo')}>Nhắc thanh toán</Button>
            </Card>
          )}

          {c.note && (
            <Alert tone="info" title="Ghi chú nhanh">{c.note}</Alert>
          )}
        </div>
      </div>

      <EditCustomerModal
        open={editOpen}
        c={c}
        onClose={() => setEditOpen(false)}
        onSave={(patch) => {
          setList((s) => s.map((x) => (x.id === c.id ? { ...x, ...patch } : x)))
          setEditOpen(false)
          toast('Đã cập nhật hồ sơ khách')
        }}
      />
    </>
  )
}

function Row({ k, children }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-ink-muted">{k}</dt>
      <dd className="text-right flex items-center">{children}</dd>
    </div>
  )
}

function OverviewTab({ c, extra, toast }) {
  const [addresses, setAddresses] = useState(extra.addresses.length ? extra.addresses : c.address ? [{ label: 'Nhà', text: c.address, default: true }] : [])
  const [prefs, setPrefs] = useState(extra.prefs)
  const [saved, setSaved] = useState(extra.prefs)
  const [newAddr, setNewAddr] = useState('')
  const dirty = JSON.stringify(prefs) !== JSON.stringify(saved)

  const PREFS = [
    { k: 'prep', label: 'Sơ chế', ph: 'VD: Thái lát mỏng 2–3 mm, sườn chặt khúc 4 cm' },
    { k: 'pack', label: 'Đóng gói', ph: 'VD: Chia túi 300 g, hút chân không' },
    { k: 'delivery', label: 'Giao hàng', ph: 'VD: Giao trước 18h, gọi trước 10 phút' },
  ]

  return (
    <div className="space-y-6">
      <section>
        <h4 className="text-sm font-semibold mb-3">Liên hệ</h4>
        <KeyValue cols={2} items={[['Điện thoại', c.phone], ['Email', extra.email], ['Ngày sinh', extra.birthday ? date(extra.birthday) : null], ['Nhóm', GROUPS[c.group]?.label]]} />
      </section>

      <section>
        <h4 className="text-sm font-semibold mb-3">Địa chỉ giao hàng</h4>
        {addresses.length === 0 && <p className="text-sm text-ink-subtle italic mb-3">Chưa có địa chỉ — khách nhận tại tiệm.</p>}
        <ul className="space-y-2">
          {addresses.map((a, i) => (
            <li key={i} className="flex items-start gap-3 rounded-md border border-line p-3">
              {a.default ? <Home className="size-4 text-primary mt-0.5" /> : <MapPin className="size-4 text-ink-subtle mt-0.5" />}
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium flex items-center gap-2">
                  {a.label}
                  {a.default && <Badge tone="primary" dot={false}>Mặc định</Badge>}
                </p>
                <p className="text-sm text-ink-muted">{a.text}</p>
              </div>
              {!a.default && (
                <div className="flex gap-1">
                  <Button size="xs" variant="ghost" icon={Check} onClick={() => { setAddresses((s) => s.map((x, j) => ({ ...x, default: j === i }))); toast('Đã đặt làm địa chỉ mặc định') }}>Mặc định</Button>
                  <Button size="xs" variant="ghost" icon={Trash2} onClick={() => { setAddresses((s) => s.filter((_, j) => j !== i)); toast('Đã xóa địa chỉ') }} aria-label="Xóa" />
                </div>
              )}
            </li>
          ))}
        </ul>
        <div className="flex gap-2 mt-3">
          <Input size="sm" className="flex-1" value={newAddr} onChange={(e) => setNewAddr(e.target.value)} placeholder="Thêm địa chỉ mới…" />
          <Button
            size="sm"
            variant="secondary"
            icon={Plus}
            disabled={!newAddr.trim()}
            onClick={() => {
              setAddresses((s) => [...s, { label: `Địa chỉ ${s.length + 1}`, text: newAddr.trim(), default: s.length === 0 }])
              setNewAddr('')
              toast('Đã thêm địa chỉ')
            }}
          >
            Thêm
          </Button>
        </div>
      </section>

      <section>
        <div className="flex items-center justify-between mb-3">
          <h4 className="text-sm font-semibold">Sở thích & ghi chú phục vụ</h4>
          {dirty && <Badge tone="warning">Chưa lưu</Badge>}
        </div>
        <div className="grid gap-3">
          {PREFS.map((p) => (
            <Field key={p.k} label={p.label}>
              <Textarea rows={2} value={prefs[p.k]} onChange={(e) => setPrefs((s) => ({ ...s, [p.k]: e.target.value }))} placeholder={p.ph} />
            </Field>
          ))}
        </div>
        <div className="flex justify-end gap-2 mt-3">
          <Button variant="ghost" size="sm" disabled={!dirty} onClick={() => setPrefs(saved)}>Hoàn tác</Button>
          <Button size="sm" disabled={!dirty} onClick={() => { setSaved(prefs); toast('Đã lưu ghi chú sở thích') }}>Lưu ghi chú</Button>
        </div>
      </section>
    </div>
  )
}

function OrdersTab({ orders }) {
  const navigate = useNavigate()
  const [status, setStatus] = useState('')
  const rows = orders.filter((o) => !status || o.status === status)
  return (
    <div className="-mx-5 -mb-5">
      <div className="px-5 pb-3 flex items-center gap-2">
        <Select size="sm" className="w-48" value={status} onChange={(e) => setStatus(e.target.value)} options={[{ value: '', label: 'Mọi trạng thái' }, ...Object.entries(ORDER_STATUS).map(([value, s]) => ({ value, label: s.label }))]} />
        <span className="ml-auto text-xs text-ink-muted">{rows.length} đơn</span>
      </div>
      <Table
        dense
        rows={rows}
        onRowClick={(o) => navigate(`/app/orders/${o.id}`)}
        empty={<EmptyState icon={ShoppingCart} title="Chưa có đơn hàng" description="Khách chưa phát sinh đơn với bộ lọc này." />}
        columns={[
          { key: 'id', header: 'Mã đơn', render: (o) => <Link to={`/app/orders/${o.id}`} onClick={(e) => e.stopPropagation()} className="num font-medium text-primary hover:underline">{o.id}</Link> },
          { key: 'at', header: 'Thời gian', render: (o) => <span className="num text-ink-muted">{dateTime(o.createdAt)}</span> },
          { key: 'items', header: 'Sản phẩm', render: (o) => <span className="text-ink-muted truncate block max-w-56">{o.lines.map((l) => productOf(l.productId)?.name).join(', ')}</span> },
          { key: 'ch', header: 'Kênh', render: (o) => <span className="text-xs">{CHANNELS[o.channel]}</span> },
          { key: 'st', header: 'Trạng thái', render: (o) => <StatusBadge map={ORDER_STATUS} value={o.status} /> },
          { key: 'pay', header: 'Thanh toán', render: (o) => <StatusBadge map={PAYMENT_STATUS} value={o.payment} /> },
          { key: 'total', header: 'Tổng', align: 'right', render: (o) => <Money value={orderTotal(o)} strong /> },
        ]}
      />
    </div>
  )
}

function FeedbackTab({ fbs }) {
  if (!fbs.length) return <EmptyState icon={MessageSquareWarning} title="Khách chưa có phản ánh nào" description="Phản ánh từ trang QR, Zalo, Facebook, hotline… sẽ hiện tại đây." />
  return (
    <ul className="space-y-2">
      {fbs.map((f) => (
        <li key={f.id}>
          <Link to={`/app/feedback/${f.id}`} className="flex items-start gap-3 rounded-md border border-line p-3 hover:bg-surface-muted">
            <MessageSquareWarning className="size-4 text-ink-subtle mt-0.5" />
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="num text-xs font-medium">{f.id}</span>
                <FbTypeBadge type={f.type} />
                <span className="text-xs text-ink-subtle">{FB_CHANNELS[f.channel]}</span>
              </div>
              <p className="text-sm font-medium mt-1">{f.title}</p>
              <p className="text-xs text-ink-muted num">{dateTime(f.createdAt)}{f.orderId && ` · ${f.orderId}`}</p>
            </div>
            <FbStatusBadge status={f.status} />
          </Link>
        </li>
      ))}
    </ul>
  )
}

function EditCustomerModal({ open, c, onClose, onSave }) {
  const [f, setF] = useState({ name: c.name, phone: c.phone, group: c.group, note: c.note ?? '' })
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }))
  const valid = f.name.trim() && f.phone.replace(/\D/g, '').length >= 9
  return (
    <Modal open={open} onClose={onClose} title="Sửa hồ sơ khách" footer={<><Button variant="secondary" onClick={onClose}>Hủy</Button><Button disabled={!valid} onClick={() => onSave(f)}>Lưu</Button></>}>
      <div className="grid sm:grid-cols-2 gap-4">
        <Field label="Họ tên" required className="sm:col-span-2"><Input value={f.name} onChange={set('name')} /></Field>
        <Field label="Số điện thoại" required><Input value={f.phone} onChange={set('phone')} className="num" /></Field>
        <Field label="Nhóm khách"><Select value={f.group} onChange={set('group')} options={Object.entries(GROUPS).map(([value, g]) => ({ value, label: g.label }))} /></Field>
        <Field label="Ghi chú nhanh" className="sm:col-span-2"><Textarea value={f.note} onChange={set('note')} /></Field>
      </div>
      <p className="text-xs text-ink-subtle mt-3">Tổng chi: {money(c.spent)} · thay đổi nhóm khách sẽ áp dụng bảng giá tương ứng cho đơn mới.</p>
    </Modal>
  )
}
