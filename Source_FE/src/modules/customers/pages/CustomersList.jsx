import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Download, Lock, Star, UserPlus, Users, Wallet, Sparkles, SearchX } from 'lucide-react'
import {
  PageHeader, Card, FilterBar, Table, Tabs, Select, Button, Modal, Field, Input, Textarea, Alert, Avatar, Money, EmptyState, StatCard, useToast,
} from '@/components/ui'
import { useSession } from '@/lib/session'
import { date, money, number } from '@/lib/format'
import { GROUPS, maskPhone } from '../mocks'
import { useCustomers } from '../components/store'
import { GroupBadge } from '../components/shared'

const norm = (s) => (s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd')
const digits = (s) => (s ?? '').replace(/\D/g, '')

const SORTS = [
  { value: 'recent', label: 'Mua gần nhất' },
  { value: 'spent', label: 'Tổng chi cao nhất' },
  { value: 'orders', label: 'Nhiều đơn nhất' },
]

export default function CustomersList() {
  const { can } = useSession()
  const canView = can('customer.view')
  const navigate = useNavigate()
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? ''
  const [list, setList] = useCustomers()
  const [tab, setTab] = useState('all')
  const [sort, setSort] = useState('recent')
  const [openAdd, setOpenAdd] = useState(false)

  const setQ = (v) => {
    const next = new URLSearchParams(params)
    if (v) next.set('q', v)
    else next.delete('q')
    setParams(next, { replace: true })
  }

  const counts = useMemo(() => {
    const c = { all: list.length }
    Object.keys(GROUPS).forEach((g) => (c[g] = list.filter((x) => x.group === g).length))
    return c
  }, [list])

  const rows = useMemo(() => {
    const nq = norm(q.trim())
    const dq = digits(q)
    let r = list.filter((c) => {
      if (tab !== 'all' && c.group !== tab) return false
      if (!nq) return true
      return norm(c.name).includes(nq) || (dq.length >= 3 && digits(c.phone).includes(dq))
    })
    const by = { recent: (a, b) => (b.lastOrder ?? '').localeCompare(a.lastOrder ?? ''), spent: (a, b) => b.spent - a.spent, orders: (a, b) => b.orders - a.orders }[sort]
    return [...r].sort(by)
  }, [list, q, tab, sort])

  const totalSpent = list.reduce((s, c) => s + c.spent, 0)
  const newThisMonth = list.filter((c) => c.joined >= '2026-11-01').length

  const columns = [
    {
      key: 'name',
      header: 'Khách hàng',
      render: (c) => (
        <div className="flex items-center gap-3 min-w-0">
          <Avatar name={c.name} size="sm" />
          <div className="min-w-0">
            <p className="font-medium text-ink truncate">{c.name}</p>
            <p className="text-xs text-ink-muted truncate max-w-64">{canView ? c.address : <span className="inline-flex items-center gap-1 text-ink-subtle"><Lock className="size-3" />Đã ẩn</span>}</p>
          </div>
        </div>
      ),
    },
    { key: 'phone', header: 'Điện thoại', render: (c) => <span className="num whitespace-nowrap">{canView ? c.phone : maskPhone(c.phone)}</span> },
    { key: 'group', header: 'Nhóm', render: (c) => <GroupBadge group={c.group} /> },
    { key: 'orders', header: 'Số đơn', align: 'right', render: (c) => <span className="num">{number(c.orders)}</span> },
    { key: 'spent', header: 'Tổng chi', align: 'right', render: (c) => <Money value={c.spent} strong /> },
    { key: 'last', header: 'Đơn gần nhất', align: 'right', render: (c) => <span className="num text-ink-muted">{c.lastOrder ? date(c.lastOrder) : '—'}</span> },
  ]

  return (
    <>
      <PageHeader
        title="Khách hàng"
        subtitle="Hồ sơ, lịch sử mua và ghi chú sở thích sơ chế / giao hàng"
        breadcrumbs={[{ label: 'Khách hàng' }, { label: 'Danh sách khách' }]}
        actions={
          <>
            <Button variant="secondary" icon={Download} disabled={!canView} title={canView ? undefined : 'Cần quyền xem dữ liệu khách hàng'} onClick={() => toast(`Đã xuất ${rows.length} khách ra Excel`)}>
              Xuất Excel
            </Button>
            <Button icon={UserPlus} onClick={() => setOpenAdd(true)}>
              Thêm khách
            </Button>
          </>
        }
      />

      {!canView && (
        <Alert tone="warning" title="Dữ liệu khách hàng đang được ẩn" className="mb-4">
          Vai trò hiện tại không có quyền “Xem dữ liệu khách hàng”. Số điện thoại và địa chỉ được che; liên hệ Chủ tiệm để được cấp quyền.
        </Alert>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard label="Tổng khách hàng" value={number(list.length)} icon={Users} hint={`${counts.regular} thường xuyên`} />
        <StatCard label="Khách sỉ" value={number(counts.wholesale)} icon={Wallet} tone="info" hint="Giá bảng B, công nợ" />
        <StatCard label="Khách mới (từ 01/11)" value={number(newThisMonth)} icon={Sparkles} tone="fresh" delta={12} />
        <StatCard label="Tổng doanh thu khách" value={money(totalSpent)} icon={Star} tone="primary" hint="Lũy kế" />
      </div>

      <Card padded={false}>
        <div className="px-4 pt-2">
          <Tabs
            value={tab}
            onChange={setTab}
            tabs={[
              { id: 'all', label: 'Tất cả', count: counts.all },
              ...Object.entries(GROUPS).map(([id, g]) => ({ id, label: g.label, count: counts[id] })),
            ]}
          />
        </div>
        <FilterBar
          search={q}
          onSearch={setQ}
          placeholder="Tìm tên hoặc số điện thoại…"
          actions={<span className="text-xs text-ink-muted">{rows.length} khách</span>}
        >
          <Select size="sm" className="w-44" value={sort} onChange={(e) => setSort(e.target.value)} options={SORTS} />
        </FilterBar>
        <Table
          columns={columns}
          rows={rows}
          onRowClick={(c) => navigate(`/app/customers/${c.id}`)}
          empty={
            <EmptyState
              icon={SearchX}
              title={q ? `Không tìm thấy khách khớp “${q}”` : 'Chưa có khách trong nhóm này'}
              description="Thử tìm theo 3 số cuối điện thoại hoặc thêm khách mới."
              action={<Button size="sm" icon={UserPlus} onClick={() => setOpenAdd(true)}>Thêm khách</Button>}
            />
          }
        />
      </Card>

      <AddCustomerModal
        open={openAdd}
        onClose={() => setOpenAdd(false)}
        existing={list}
        initialPhone={/^\d[\d\s]{6,}$/.test(q) ? q : ''}
        onSave={(c) => {
          setList((s) => [c, ...s])
          setOpenAdd(false)
          toast(`Đã thêm khách ${c.name}`)
        }}
      />
    </>
  )
}

function AddCustomerModal({ open, onClose, onSave, existing, initialPhone }) {
  const blank = { name: '', phone: initialPhone, group: 'new', address: '', note: '' }
  const [f, setF] = useState(blank)
  const [touched, setTouched] = useState(false)
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }))
  const dup = f.phone && existing.find((c) => digits(c.phone) === digits(f.phone))
  const errors = {
    name: !f.name.trim() ? 'Nhập tên khách' : null,
    phone: !f.phone.trim() ? 'Nhập số điện thoại' : digits(f.phone).length < 9 ? 'Số điện thoại chưa hợp lệ (tối thiểu 9 số)' : dup ? `Số này đã thuộc khách “${dup.name}”` : null,
  }
  const valid = !errors.name && !errors.phone
  const close = () => {
    setF(blank)
    setTouched(false)
    onClose()
  }
  const submit = () => {
    setTouched(true)
    if (!valid) return
    onSave({ id: `c${Date.now()}`, name: f.name.trim(), phone: f.phone.trim(), group: f.group, address: f.address.trim(), note: f.note.trim(), orders: 0, spent: 0, lastOrder: null, joined: '2026-12-03' })
    setF(blank)
    setTouched(false)
  }
  return (
    <Modal
      open={open}
      onClose={close}
      title="Thêm khách hàng"
      subtitle="Số điện thoại là định danh duy nhất của khách"
      footer={
        <>
          <Button variant="secondary" onClick={close}>Hủy</Button>
          <Button onClick={submit} disabled={touched && !valid}>Lưu khách</Button>
        </>
      }
    >
      <div className="grid sm:grid-cols-2 gap-4">
        <Field label="Họ tên / tên quán" required error={touched && errors.name} className="sm:col-span-2">
          <Input value={f.name} onChange={set('name')} placeholder="VD: Nguyễn Văn A" autoFocus />
        </Field>
        <Field label="Số điện thoại" required error={(touched || dup) && errors.phone}>
          <Input value={f.phone} onChange={set('phone')} placeholder="09xx xxx xxx" className="num" />
        </Field>
        <Field label="Nhóm khách">
          <Select value={f.group} onChange={set('group')} options={Object.entries(GROUPS).map(([value, g]) => ({ value, label: g.label }))} />
        </Field>
        <Field label="Địa chỉ giao hàng" className="sm:col-span-2">
          <Input value={f.address} onChange={set('address')} placeholder="Số nhà/thôn, đường, khu vực/xã" />
        </Field>
        <Field label="Ghi chú sở thích" hint="Sơ chế, đóng gói, giờ giao… hiển thị cho nhân viên khi tạo đơn." className="sm:col-span-2">
          <Textarea value={f.note} onChange={set('note')} placeholder="VD: Thái lát mỏng, chia túi 300 g" />
        </Field>
      </div>
    </Modal>
  )
}
