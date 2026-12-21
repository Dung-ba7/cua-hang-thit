import { useMemo, useState } from 'react'
import { Loader2, Pencil, RefreshCw, Users } from 'lucide-react'
import { Alert, Avatar, Badge, Button, Card, EmptyState, Field, FilterBar, IconButton, Input, Modal, PageHeader, Table, useToast } from '@/components/ui'
import { useLoad } from '@/lib/useLoad'
import { dateTime } from '@/lib/format'
import { fetchCustomers, updateCustomer } from '../api'

const NO_CUSTOMERS = []

const normalizePhone = (v) => String(v ?? '').replace(/\s/g, '')
const isPhone = (v) => /^0\d{9}$/.test(normalizePhone(v))
const isEmail = (v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim())

function EditCustomerModal({ customer, onClose, onSaved }) {
  const toast = useToast()
  const [name, setName] = useState(customer.name ?? '')
  const [phone, setPhone] = useState(customer.phone ?? '')
  const [email, setEmail] = useState(customer.email ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const save = async (e) => {
    e.preventDefault()
    if (saving) return
    const cleanName = name.trim()
    const cleanPhone = normalizePhone(phone)
    const cleanEmail = email.trim().toLowerCase()
    if (!cleanName) return setError('Vui lòng nhập họ tên khách hàng')
    if (!isPhone(cleanPhone)) return setError('Số điện thoại phải có 10 chữ số và bắt đầu bằng 0')
    if (!isEmail(cleanEmail)) return setError('Địa chỉ email không hợp lệ')

    setError('')
    setSaving(true)
    try {
      await updateCustomer(customer.id, {
        name: cleanName,
        phone: cleanPhone,
        email: cleanEmail || null,
      })
      toast(`Đã cập nhật thông tin cho ${cleanName}`)
      await onSaved()
      onClose()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open
      onClose={saving ? undefined : onClose}
      title="Sửa thông tin khách hàng"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>Hủy</Button>
          <Button type="submit" form="edit-customer-form" loading={saving}>Lưu thay đổi</Button>
        </>
      }
    >
      <form id="edit-customer-form" onSubmit={save} noValidate className="space-y-4">
        <Alert tone="info">
          Hỗ trợ CSKH: Quản trị viên có thể cập nhật trực tiếp họ tên, số điện thoại và Gmail (bỏ qua giới hạn 24 giờ và đơn đang xử lý). Nếu đổi Gmail, hệ thống sẽ gửi email thông báo tới Gmail cũ.
        </Alert>
        <Field label="Họ tên" required>
          <Input value={name} onChange={(e) => { setName(e.target.value); setError('') }} disabled={saving} />
        </Field>
        <Field label="Số điện thoại" required>
          <Input value={phone} onChange={(e) => { setPhone(e.target.value); setError('') }} inputMode="tel" disabled={saving} className="num" />
        </Field>
        <Field label="Gmail đăng nhập" hint="Để trống nếu muốn gỡ Gmail khỏi tài khoản">
          <Input type="email" value={email} onChange={(e) => { setEmail(e.target.value); setError('') }} placeholder="khach@gmail.com" disabled={saving} />
        </Field>
        {error && <Alert tone="danger">{error}</Alert>}
      </form>
    </Modal>
  )
}

export default function CustomerList() {
  const { data, loading, error, reload } = useLoad(() => fetchCustomers(), [])
  const list = data ?? NO_CUSTOMERS
  const [q, setQ] = useState('')
  const [editing, setEditing] = useState(null)

  const rows = useMemo(
    () =>
      list.filter((c) => !q || `${c.name} ${c.phone} ${c.email ?? ''}`.toLowerCase().includes(q.toLowerCase())),
    [list, q],
  )

  return (
    <>
      <PageHeader
        title="Khách hàng"
        breadcrumbs={[{ label: 'Tài khoản' }, { label: 'Khách hàng' }]}
        subtitle="Tra cứu và hỗ trợ CSKH cập nhật họ tên, số điện thoại, Gmail cho khách hàng."
        actions={<Button variant="secondary" icon={RefreshCw} onClick={reload} disabled={loading}>Làm mới</Button>}
      />

      {loading ? (
        <Card>
          <div className="flex items-center justify-center gap-2 py-14 text-sm text-ink-muted">
            <Loader2 className="size-4 animate-spin" /> Đang tải danh sách khách hàng…
          </div>
        </Card>
      ) : error ? (
        <Alert tone="danger" title="Không tải được danh sách khách hàng">
          <p>{error}</p>
          <Button size="sm" variant="secondary" icon={RefreshCw} className="mt-3" onClick={reload}>Thử lại</Button>
        </Alert>
      ) : (
        <Card noPadding>
          <div className="p-4 border-b border-line">
            <FilterBar search={q} onSearch={setQ} searchPlaceholder="Tìm theo tên, SĐT, Gmail…" />
          </div>

          {rows.length === 0 ? (
            <EmptyState icon={Users} title="Không có khách hàng phù hợp" description="Thử đổi từ khóa tìm kiếm." />
          ) : (
            <Table
              rows={rows}
              keyOf={(c) => c.id}
              columns={[
                {
                  key: 'name',
                  label: 'Khách hàng',
                  render: (c) => (
                    <div className="flex items-center gap-3">
                      <Avatar name={c.name} />
                      <div>
                        <p className="font-medium">{c.name}</p>
                        <p className="text-xs text-ink-muted num">{c.phone}</p>
                      </div>
                    </div>
                  ),
                },
                {
                  key: 'email',
                  label: 'Gmail',
                  render: (c) => c.email ? (
                    <div className="flex items-center gap-2">
                      <span className="text-sm">{c.email}</span>
                      {c.emailVerified && <Badge tone="fresh">Đã xác minh</Badge>}
                    </div>
                  ) : <span className="text-xs text-ink-subtle">Chưa gắn Gmail</span>,
                },
                {
                  key: 'group',
                  label: 'Nhóm',
                  render: (c) => <Badge tone={c.group === 'regular' ? 'info' : 'neutral'}>{c.group === 'regular' ? 'Khách quen' : 'Khách mới'}</Badge>,
                },
                {
                  key: 'joined',
                  label: 'Tham gia',
                  render: (c) => <span className="text-xs text-ink-muted num">{c.joinedAt ? dateTime(c.joinedAt) : '—'}</span>,
                },
                {
                  key: 'actions',
                  label: '',
                  align: 'right',
                  render: (c) => (
                    <IconButton icon={Pencil} label="Sửa thông tin" onClick={() => setEditing(c)} />
                  ),
                },
              ]}
            />
          )}
        </Card>
      )}

      {editing && (
        <EditCustomerModal
          key={editing.id}
          customer={editing}
          onClose={() => setEditing(null)}
          onSaved={reload}
        />
      )}
    </>
  )
}
