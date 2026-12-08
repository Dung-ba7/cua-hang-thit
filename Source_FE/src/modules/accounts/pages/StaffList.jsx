import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Download, Eye, MailPlus, RotateCcw, UserMinus, UserPlus, Users } from 'lucide-react'
import { Avatar, Button, Card, EmptyState, FilterBar, IconButton, PageHeader, ReasonModal, Select, StatusBadge, Table, Tabs, useToast } from '@/components/ui'
import { useSession } from '@/lib/session'
import { ROLES } from '@/lib/permissions'
import { dateTime } from '@/lib/format'
import { STAFF_STATUS } from '../mocks'
import { InviteModal, RoleBadge, useAuditStore, useStaffStore } from '../components/shared'

export default function StaffList() {
  const navigate = useNavigate()
  const toast = useToast()
  const { can, role, user } = useSession()
  const [list, setList] = useStaffStore()
  const [, pushAudit] = useAuditStore()
  const [q, setQ] = useState('')
  const [roleF, setRoleF] = useState('')
  const [status, setStatus] = useState('all')
  const [inviteOpen, setInviteOpen] = useState(false)
  const [deactivate, setDeactivate] = useState(null)
  // Quản trị hệ thống quản lý tài khoản đăng nhập của cửa hàng; Chủ tiệm chỉ xem.
  const manage = can('staff.manage')

  const rows = useMemo(
    () =>
      list
        .filter((s) => status === 'all' || s.status === status)
        .filter((s) => !roleF || s.role === roleF)
        .filter((s) => !q || `${s.name} ${s.phone} ${s.email}`.toLowerCase().includes(q.toLowerCase())),
    [list, status, roleF, q],
  )
  const count = (st) => list.filter((s) => st === 'all' || s.status === st).length

  const addStaff = (form) => {
    const id = `u${list.length + 20}`
    setList((l) => [{ id, ...form, status: 'invited', lastLogin: null, joined: '2026-12-03' }, ...l])
    pushAudit({ actor: null, actorLabel: user.name, actorRole: role, action: 'staff.update', target: form.name, reason: 'Mời nhân viên mới', before: null, after: { role: form.role, status: 'invited' } })
    setInviteOpen(false)
    toast(`Đã gửi lời mời tới ${form.name} qua ${form.via === 'sms' ? 'SMS' : form.via === 'zalo' ? 'Zalo' : 'email'}`)
  }

  const confirmDeactivate = ({ reason, note }) => {
    const s = deactivate
    setList((l) => l.map((x) => (x.id === s.id ? { ...x, status: 'inactive', leftAt: '2026-12-03', leftReason: reason } : x)))
    pushAudit({ actor: null, actorLabel: user.name, actorRole: role, action: 'staff.update', target: s.name, reason: note ? `${reason} — ${note}` : reason, before: { status: s.status }, after: { status: 'inactive', sessionsRevoked: true } })
    setDeactivate(null)
    toast(`${s.name} đã chuyển sang “Nghỉ”. Tài khoản không đăng nhập được nữa.`)
  }

  const reactivate = (s) => {
    setList((l) => l.map((x) => (x.id === s.id ? { ...x, status: 'active' } : x)))
    toast(`Đã kích hoạt lại tài khoản ${s.name}`)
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
                  <span>
                    <span className="block font-medium text-ink">{s.name}</span>
                    <span className="block text-xs text-ink-subtle num">{s.phone} · {s.email}</span>
                  </span>
                </span>
              ),
            },
            { key: 'role', header: 'Vai trò', render: (s) => <RoleBadge role={s.role} /> },
            { key: 'status', header: 'Trạng thái', render: (s) => <StatusBadge map={STAFF_STATUS} value={s.status} /> },
            { key: 'last', header: 'Đăng nhập gần nhất', render: (s) => (s.lastLogin ? <span className="num text-xs">{dateTime(s.lastLogin)}</span> : <span className="text-xs text-ink-subtle italic">Chưa đăng nhập</span>) },
            {
              key: 'act',
              header: '',
              align: 'right',
              render: (s) => (
                <span className="inline-flex items-center gap-0.5" onClick={(e) => e.stopPropagation()}>
                  <IconButton size="sm" icon={Eye} label="Xem chi tiết" onClick={() => navigate(`/app/staff/${s.id}`)} />
                  {s.status === 'invited' && <IconButton size="sm" icon={MailPlus} label="Gửi lại lời mời" disabled={!manage} onClick={() => toast(`Đã gửi lại lời mời tới ${s.phone}`)} />}
                  {s.status === 'inactive' ? (
                    <IconButton size="sm" icon={RotateCcw} label={manage ? 'Kích hoạt lại' : lockedTitle} disabled={!manage} onClick={() => reactivate(s)} />
                  ) : (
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

      <InviteModal open={inviteOpen} onClose={() => setInviteOpen(false)} onSubmit={addStaff} />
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
