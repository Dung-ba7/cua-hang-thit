import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Download, Eye, Loader2, RefreshCw, UserMinus, UserPlus, Users } from 'lucide-react'
import { Alert, Avatar, Button, Card, EmptyState, FilterBar, IconButton, PageHeader, ReasonModal, Select, StatusBadge, Table, Tabs, useToast } from '@/components/ui'
import { useSession } from '@/lib/session'
import { useLoad } from '@/lib/useLoad'
import { ROLES } from '@/lib/permissions'
import { dateTime } from '@/lib/format'
import { createStaff, deactivateStaff, fetchStaff } from '../api'
import { STAFF_STATUS } from '../mocks'
import { InviteModal, RoleBadge, TempPasswordModal } from '../components/shared'

const NO_STAFF = [] // mảng rống dùng chung — giữ tham chiếu ổn định cho useMemo

export default function StaffList() {
  const navigate = useNavigate()
  const toast = useToast()
  const { can, user } = useSession()
  const { data, loading, error, reload } = useLoad(() => fetchStaff(), [])
  const list = data ?? NO_STAFF
  const [q, setQ] = useState('')
  const [roleF, setRoleF] = useState('')
  const [status, setStatus] = useState('all')
  const [inviteOpen, setInviteOpen] = useState(false)
  const [created, setCreated] = useState(null) // { staff, tempPassword } — hiện mật khẩu tạm đúng một lần
  const [deactivate, setDeactivate] = useState(null)
  const [deactBusy, setDeactBusy] = useState(false)
  // Quản trị hệ thống quản lý tài khoản đăng nhập của cửa hàng; Chủ tiệm chỉ xem.
  const manage = can('staff.manage')

  const rows = useMemo(
    () =>
      list
        .filter((s) => status === 'all' || s.status === status)
        .filter((s) => !roleF || s.role === roleF)
        .filter((s) => !q || `${s.name} ${s.phone} ${s.email ?? ''}`.toLowerCase().includes(q.toLowerCase())),
    [list, status, roleF, q],
  )
  const count = (st) => list.filter((s) => st === 'all' || s.status === st).length

  const confirmDeactivate = async ({ reason, note }) => {
    const s = deactivate
    if (!s || deactBusy) return
    setDeactBusy(true)
    try {
      await deactivateStaff(s.id, { reason, note })
      setDeactivate(null)
      await reload()
      toast(`${s.name} đã chuyển sang "Nghỉ". Tài khoản không đăng nhập được nữa.`)
    } catch (err) {
      toast(err.message, 'danger')
    } finally {
      setDeactBusy(false)
    }
  }

  const lockedTitle = manage ? undefined : 'Chỉ Quản trị hệ thống được thao tác'
  const protectedRow = (s) => s.id === user.id

  return (
    <>
      <PageHeader
        title="Nhân viên"
        breadcrumbs={[{ label: 'Quản lý cửa hàng' }, { label: 'Nhân viên' }]}
        subtitle="Nhân sự cửa hàng, vai trò, tài khoản đăng nhập và trạng thái làm việc."
        actions={
          <>
            <Button variant="secondary" icon={Download} onClick={() => toast('Đã xuất danh sách nhân viên (.xlsx)')}>Xuất danh sách</Button>
            <Button icon={UserPlus} disabled={!manage} title={lockedTitle} onClick={() => setInviteOpen(true)}>Thêm nhân viên</Button>
          </>
        }
      />

      {loading ? (
        <Card>
          <div className="flex items-center justify-center gap-2 py-14 text-sm text-ink-muted">
            <Loader2 className="size-4 animate-spin" /> Đang tải danh sách nhân viên…
          </div>
        </Card>
      ) : error ? (
        <Card>
          <Alert
            tone="danger"
            title="Không tải được danh sách nhân viên"
            action={<Button size="sm" variant="secondary" icon={RefreshCw} onClick={reload}>Thử lại</Button>}
          >
            {error.message}
          </Alert>
        </Card>
      ) : (
        <Card padded={false}>
          <Tabs
            className="px-4 pt-1"
            value={status}
            onChange={setStatus}
            tabs={[
              { id: 'all', label: 'Tất cả', count: count('all') },
              { id: 'active', label: 'Đang làm', count: count('active') },
              { id: 'invited', label: 'Đã mời', count: count('invited') },
              { id: 'inactive', label: 'Nghỉ', count: count('inactive') },
            ]}
          />
          <FilterBar search={q} onSearch={setQ} placeholder="Tên, SĐT, email…" className="-mt-px border-t">
            <Select size="sm" className="w-36" value={roleF} onChange={(e) => setRoleF(e.target.value)} placeholder="Mọi vai trò" options={Object.entries(ROLES).map(([v, r]) => ({ value: v, label: r.label }))} />
          </FilterBar>
          <Table
            rows={rows}
            onRowClick={(s) => navigate(`/app/staff/${s.id}`)}
            rowClassName={(s) => (s.status === 'inactive' ? 'opacity-60' : '')}
            empty={
              <EmptyState
                icon={Users}
                title="Không tìm thấy nhân viên"
                description="Thử đổi bộ lọc."
                action={manage && <Button size="sm" icon={UserPlus} onClick={() => setInviteOpen(true)}>Thêm nhân viên</Button>}
              />
            }
            columns={[
              {
                key: 'name',
                header: 'Nhân viên',
                render: (s) => (
                  <span className="flex items-center gap-3">
                    <Avatar name={s.name} />
                    <span className="font-medium text-ink">{s.name}</span>
                  </span>
                ),
              },
              { key: 'role', header: 'Vai trò', render: (s) => <RoleBadge role={s.role} /> },
              { key: 'phone', header: 'Điện thoại', render: (s) => <span className="num">{s.phone}</span> },
              {
                key: 'email',
                header: 'Email',
                render: (s) =>
                  s.email ? (
                    <span className="block max-w-44 truncate text-ink-muted" title={s.email}>{s.email}</span>
                  ) : (
                    <span className="text-ink-subtle">—</span>
                  ),
              },
              { key: 'status', header: 'Trạng thái', render: (s) => <StatusBadge map={STAFF_STATUS} value={s.status} /> },
              { key: 'last', header: 'Đăng nhập gần nhất', render: (s) => (s.lastLogin ? <span className="num text-xs">{dateTime(s.lastLogin)}</span> : <span className="text-xs text-ink-subtle italic">Chưa đăng nhập</span>) },
              {
                key: 'act',
                header: '',
                align: 'right',
                render: (s) => (
                  <span className="inline-flex items-center gap-0.5" onClick={(e) => e.stopPropagation()}>
                    <IconButton size="sm" icon={Eye} label="Xem chi tiết" onClick={() => navigate(`/app/staff/${s.id}`)} />
                    {s.status !== 'inactive' && (
                      <IconButton
                        size="sm"
                        icon={UserMinus}
                        label={!manage ? lockedTitle : protectedRow(s) ? 'Không thể tự cho nghỉ tài khoản của chính mình' : 'Cho nghỉ nhân viên'}
                        disabled={!manage || protectedRow(s)}
                        className="hover:text-danger"
                        onClick={() => setDeactivate(s)}
                      />
                    )}
                  </span>
                ),
              },
            ]}
          />
        </Card>
      )}

      <InviteModal
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        onSubmit={createStaff}
        onCreated={({ staff, tempPassword }) => {
          setInviteOpen(false)
          setCreated({ staff, tempPassword })
          reload()
        }}
      />
      <TempPasswordModal data={created} onClose={() => setCreated(null)} />
      <ReasonModal
        open={!!deactivate}
        onClose={() => setDeactivate(null)}
        onConfirm={confirmDeactivate}
        danger
        title={`Cho nghỉ: ${deactivate?.name ?? ''}`}
        description="Tài khoản sẽ bị khóa đăng nhập, mọi phiên đang mở bị thu hồi. Lịch sử thao tác vẫn được giữ nguyên."
        reasons={['Nghỉ việc theo nguyện vọng', 'Tạm nghỉ dài ngày', 'Kết thúc hợp đồng thời vụ', 'Vi phạm quy định', 'Nghi lộ mật khẩu / truy cập bất thường']}
        confirmLabel="Cho nghỉ"
      />
    </>
  )
}
