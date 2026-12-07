import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertTriangle, FileText, Plus, Star, Store, Wallet } from 'lucide-react'
import { Button, Can, Card, EmptyState, Field, FilterBar, Input, Modal, Money, PageHeader, Select, StatCard, Table, Textarea, useToast } from '@/components/ui'
import { money } from '@/lib/format'
import { suppliers as seed } from '@/mocks/data'
import { purchaseOrders } from '../mocks'
import { Rating } from '../components/shared'

const EMPTY = { name: '', code: '', contact: '', phone: '', products: '', terms: '7', note: '' }

export default function Suppliers() {
  const navigate = useNavigate()
  const toast = useToast()
  const [list, setList] = useState(seed)
  const [search, setSearch] = useState('')
  const [debtFilter, setDebtFilter] = useState('')
  const [sort, setSort] = useState('name')
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState(EMPTY)

  const openPos = (id) => purchaseOrders.filter((p) => p.supplierId === id && ['sent', 'receiving'].includes(p.status)).length

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase()
    let r = list.filter((s) => !q || [s.name, s.code, s.contact, s.phone, s.products].join(' ').toLowerCase().includes(q))
    if (debtFilter === 'debt') r = r.filter((s) => s.debt > 0)
    if (debtFilter === 'clear') r = r.filter((s) => !s.debt)
    if (debtFilter === 'high') r = r.filter((s) => s.debt >= 40000000)
    return [...r].sort((a, b) => (sort === 'debt' ? b.debt - a.debt : sort === 'rating' ? b.rating - a.rating : a.name.localeCompare(b.name, 'vi')))
  }, [list, search, debtFilter, sort])

  const totalDebt = list.reduce((s, x) => s + x.debt, 0)
  const withDebt = list.filter((s) => s.debt > 0).length
  const openCount = purchaseOrders.filter((p) => ['sent', 'receiving'].includes(p.status)).length
  const avgRating = list.reduce((s, x) => s + x.rating, 0) / list.length

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))
  const valid = form.name.trim() && form.phone.trim()
  const save = () => {
    const id = `s${list.length + 1}-${Date.now() % 1000}`
    setList((l) => [{ id, code: form.code || `NCC-${String(l.length + 1).padStart(2, '0')}`, name: form.name.trim(), contact: form.contact, phone: form.phone, products: form.products, debt: 0, rating: 0 }, ...l])
    setOpen(false)
    setForm(EMPTY)
    toast(`Đã thêm nhà cung cấp “${form.name.trim()}”`)
  }

  return (
    <div>
      <PageHeader
        title="Nhà cung cấp"
        subtitle="Hồ sơ, bảng giá nhập, lịch sử nhập và công nợ nhà cung cấp"
        breadcrumbs={[{ label: 'Nhập hàng' }, { label: 'Nhà cung cấp' }]}
        actions={
          <>
            <Button variant="secondary" icon={FileText} onClick={() => navigate('/app/purchase-orders')}>
              Đơn đặt hàng
            </Button>
            <Button icon={Plus} onClick={() => setOpen(true)}>
              Thêm nhà cung cấp
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard label="Nhà cung cấp" value={list.length} hint="đang hợp tác" icon={Store} />
        <StatCard label="Tổng công nợ phải trả" value={<Can perm="finance.view" mode="mask">{money(totalDebt)}</Can>} hint={`${withDebt} NCC còn nợ`} icon={Wallet} tone="warning" />
        <StatCard label="Đơn đặt đang mở" value={openCount} hint="Đã gửi / đang nhận" icon={FileText} tone="info" />
        <StatCard label="Đánh giá trung bình" value={avgRating.toFixed(1).replace('.', ',')} hint="chất lượng & đúng hẹn" icon={Star} tone="fresh" />
      </div>

      <Card padded={false}>
        <FilterBar search={search} onSearch={setSearch} placeholder="Tìm tên, mã, người liên hệ, SĐT…">
          <Select
            size="sm"
            className="w-44"
            value={debtFilter}
            onChange={(e) => setDebtFilter(e.target.value)}
            options={[
              { value: '', label: 'Tất cả công nợ' },
              { value: 'debt', label: 'Còn công nợ' },
              { value: 'high', label: 'Nợ ≥ 40 triệu' },
              { value: 'clear', label: 'Không nợ' },
            ]}
          />
          <Select
            size="sm"
            className="w-44"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            options={[
              { value: 'name', label: 'Sắp theo tên' },
              { value: 'debt', label: 'Công nợ cao nhất' },
              { value: 'rating', label: 'Đánh giá cao nhất' },
            ]}
          />
        </FilterBar>
        <Table
          rows={rows}
          onRowClick={(s) => navigate(`/app/suppliers/${s.id}`)}
          empty={
            <EmptyState
              icon={Store}
              title="Không tìm thấy nhà cung cấp"
              description="Thử đổi từ khóa hoặc bộ lọc công nợ."
              action={
                <Button variant="secondary" size="sm" onClick={() => { setSearch(''); setDebtFilter('') }}>
                  Xóa bộ lọc
                </Button>
              }
            />
          }
          columns={[
            {
              key: 'name',
              header: 'Nhà cung cấp',
              render: (s) => (
                <div>
                  <p className="font-medium text-ink">{s.name}</p>
                  <p className="num text-xs text-ink-muted">{s.code}</p>
                </div>
              ),
            },
            {
              key: 'contact',
              header: 'Liên hệ',
              render: (s) => (
                <div>
                  <p>{s.contact || '—'}</p>
                  <p className="num text-xs text-ink-muted">{s.phone}</p>
                </div>
              ),
            },
            { key: 'products', header: 'Mặt hàng cung cấp', render: (s) => <span className="text-ink-muted">{s.products || '—'}</span> },
            { key: 'rating', header: 'Đánh giá', render: (s) => (s.rating ? <Rating value={s.rating} /> : <span className="text-xs text-ink-subtle">Chưa có</span>) },
            { key: 'open', header: 'Đơn đang mở', align: 'right', render: (s) => <span className="num">{openPos(s.id) || '—'}</span> },
            {
              key: 'debt',
              header: 'Công nợ',
              align: 'right',
              render: (s) => (
                <Can perm="finance.view" mode="mask">
                  {s.debt ? (
                    <span className="inline-flex items-center gap-1">
                      {s.debt >= 40000000 && <AlertTriangle className="size-3.5 text-warning" />}
                      <Money value={s.debt} strong />
                    </span>
                  ) : (
                    <span className="text-xs text-fresh">Đã tất toán</span>
                  )}
                </Can>
              ),
            },
          ]}
        />
        <div className="px-4 py-3 border-t border-line text-xs text-ink-muted">{rows.length} nhà cung cấp</div>
      </Card>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Thêm nhà cung cấp"
        subtitle="Thông tin liên hệ để đặt hàng và theo dõi công nợ"
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Hủy
            </Button>
            <Button disabled={!valid} onClick={save}>
              Lưu nhà cung cấp
            </Button>
          </>
        }
      >
        <div className="grid sm:grid-cols-2 gap-3">
          <Field label="Tên nhà cung cấp" required className="sm:col-span-2">
            <Input value={form.name} onChange={set('name')} placeholder="VD: Trang trại Heo Sạch Đồng Nai" />
          </Field>
          <Field label="Mã NCC" hint="Bỏ trống để tự sinh">
            <Input value={form.code} onChange={set('code')} placeholder="NCC-XX" />
          </Field>
          <Field label="Hạn thanh toán (ngày)">
            <Input type="number" value={form.terms} onChange={set('terms')} suffix="ngày" />
          </Field>
          <Field label="Người liên hệ">
            <Input value={form.contact} onChange={set('contact')} />
          </Field>
          <Field label="Số điện thoại" required>
            <Input value={form.phone} onChange={set('phone')} placeholder="09xx xxx xxx" />
          </Field>
          <Field label="Mặt hàng cung cấp" className="sm:col-span-2">
            <Input value={form.products} onChange={set('products')} placeholder="Heo, nội tạng…" />
          </Field>
          <Field label="Ghi chú" className="sm:col-span-2">
            <Textarea value={form.note} onChange={set('note')} rows={2} />
          </Field>
        </div>
      </Modal>
    </div>
  )
}
