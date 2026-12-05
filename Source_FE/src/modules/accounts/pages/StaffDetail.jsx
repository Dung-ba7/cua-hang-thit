import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { KeyRound, RotateCcw, Save, UserMinus, UserX } from 'lucide-react'
import {
  Alert, Avatar, Button, Card, CardHeader, ConfirmDialog, EmptyState, Field, Input, KeyValue, PageHeader, ReasonModal, StatusBadge,
  Tabs, Timeline, useToast,
} from '@/components/ui'
import { useSession } from '@/lib/session'
import { ROLES } from '@/lib/permissions'
import { date, dateTime, time } from '@/lib/format'
import { AUDIT_ACTIONS, ROLE_SCOPE, STAFF_STATUS } from '../mocks'
import { RoleBadge, assignableRoles, useAuditStore, useStaffStore } from '../components/shared'

function ProfileTab({ s, onSave, disabled }) {
  const [form, setForm] = useState({ name: s.name, phone: s.phone, email: s.email, joined: s.joined ?? '' })
  const dirty = form.name !== s.name || form.phone !== s.phone || form.email !== s.email || form.joined !== (s.joined ?? '')
  return (
    <Card>
      <CardHeader title="Thông tin cá nhân" />
      <div className="grid sm:grid-cols-2 gap-4">
        <Field label="Họ tên" required><Input value={form.name} disabled={disabled} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
        <Field label="Số điện thoại" required hint="Dùng để đăng nhập"><Input value={form.phone} disabled={disabled} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></Field>
        <Field label="Email"><Input value={form.email} disabled={disabled} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
        <Field label="Ngày vào làm"><Input type="date" value={form.joined} disabled={disabled} onChange={(e) => setForm({ ...form, joined: e.target.value })} /></Field>
      </div>
      <div className="flex justify-end gap-2 mt-5">
        <Button variant="secondary" disabled={!dirty} onClick={() => setForm({ name: s.name, phone: s.phone, email: s.email, joined: s.joined ?? '' })}>Hoàn tác</Button>
        <Button icon={Save} disabled={!dirty || disabled} onClick={() => onSave(form)}>Lưu thay đổi</Button>
      </div>
    </Card>
  )
}

function RoleTab({ s, onSave, disabled }) {
  const { role: myRole } = useSession()
  const [role, setRole] = useState(s.role)
  const dirty = role !== s.role
  const allowed = assignableRoles(myRole)
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader title="Vai trò" subtitle="Quyền của nhân viên lấy theo vai trò." />
        <div className="space-y-2">
          {Object.keys(ROLES).filter((r) => allowed.includes(r) || r === s.role).map((r) => {
            const ok = allowed.includes(r) || r === s.role
            return (
              <label key={r} className={`flex gap-3 rounded-lg border p-3 ${role === r ? 'border-primary bg-primary-soft/50' : 'border-line'} ${ok && !disabled ? 'cursor-pointer hover:bg-surface-muted' : 'opacity-50 cursor-not-allowed'}`}>
                <input type="radio" name="role" className="mt-1 accent-primary" checked={role === r} disabled={!ok || disabled} onChange={() => setRole(r)} />
                <span className="flex-1">
                  <span className="flex items-center gap-2">
                    <span className="font-medium">{ROLES[r].label}</span>
                  </span>
                  <span className="block text-xs text-ink-muted mt-0.5">{ROLE_SCOPE[r]}</span>
                </span>
              </label>
            )
          })}
        </div>
      </Card>
      <div className="flex justify-end gap-2">
        <Button variant="secondary" disabled={!dirty} onClick={() => setRole(s.role)}>Hoàn tác</Button>
        <Button icon={Save} disabled={!dirty || disabled} onClick={() => onSave({ role })}>Lưu vai trò</Button>
      </div>
    </div>
  )
}

function ActivityTab({ s, audit }) {
  const items = audit.filter((a) => a.actor === s.id || a.target?.includes(s.name))
  if (!items.length) return <Card><EmptyState title="Chưa có hoạt động" description="Các thao tác quan trọng của nhân viên này sẽ hiện ở đây." /></Card>
  const tone = (a) => (['lot.lock', 'invoice.cancel', 'auth.login_failed'].includes(a.action) ? 'danger' : ['refund.create', 'stock.adjust', 'discount.override', 'lot.update'].includes(a.action) ? 'warning' : 'info')
  return (
    <Card>
      <CardHeader title="Hoạt động gần đây" subtitle="Từ nhật ký thao tác (nghiệp vụ, đăng nhập, phân quyền)" actions={<Link to="/app/audit-log" className="text-xs text-info">Mở nhật ký</Link>} />
      <Timeline
        items={items.map((a) => ({
          title: `${AUDIT_ACTIONS[a.action] ?? a.action} · ${a.target}`,
          time: `${time(a.at)} ${date(a.at).slice(0, 5)}`,
          description: a.reason ? `Lý do: ${a.reason}` : undefined,
          tone: tone(a),
        }))}
      />
    </Card>
  )
}

export default function StaffDetail() {
  const { id } = useParams()
  const toast = useToast()
  const { can, user, role: myRole } = useSession()
  const [list, setList] = useStaffStore()
  const [audit, pushAudit] = useAuditStore()
  const [tab, setTab] = useState('profile')
  const [resetOpen, setResetOpen] = useState(false)
  const [deactOpen, setDeactOpen] = useState(false)
  const s = useMemo(() => list.find((x) => x.id === id), [list, id])

  if (!s) {
    return (
      <>
        <PageHeader title="Nhân viên" breadcrumbs={[{ label: 'Quản lý cửa hàng' }, { label: 'Nhân viên', to: '/app/staff' }, { label: id }]} />
        <Card><EmptyState icon={UserX} title="Không tìm thấy nhân viên" description={`Không có tài khoản mã ${id}.`} action={<Link to="/app/staff" className="text-sm text-info">← Về danh sách</Link>} /></Card>
      </>
    )
  }

  const manage = can('staff.manage')
  // Tài khoản Chủ tiệm luôn toàn quyền: không đổi vai trò, không cho nghỉ
  const protectedAcc = s.role === 'owner'
  const disabled = !manage
  const locked = disabled || protectedAcc
  const log = (action, reason, before, after) => pushAudit({ actor: null, actorLabel: user.name, actorRole: myRole, action, target: s.name, reason, before, after })
  const patch = (p) => setList((l) => l.map((x) => (x.id === s.id ? { ...x, ...p } : x)))

  const saveProfile = (form) => {
    log('staff.update', 'Cập nhật hồ sơ', { name: s.name, phone: s.phone, email: s.email }, { name: form.name, phone: form.phone, email: form.email })
    patch(form)
    toast('Đã lưu hồ sơ nhân viên')
  }
  const saveRole = ({ role }) => {
    log('staff.update', 'Đổi vai trò', { role: s.role }, { role })
    patch({ role })
    toast(`Đã chuyển vai trò sang ${ROLES[role].label}`)
  }

  return (
    <>
      <PageHeader
        title={s.name}
        breadcrumbs={[{ label: 'Quản lý cửa hàng' }, { label: 'Nhân viên', to: '/app/staff' }, { label: s.name }]}
        badge={<><RoleBadge role={s.role} /><StatusBadge map={STAFF_STATUS} value={s.status} /></>}
        actions={
          <>
            <Button variant="secondary" icon={KeyRound} disabled={disabled} title={disabled ? 'Không có quyền' : undefined} onClick={() => setResetOpen(true)}>Đặt lại mật khẩu</Button>
            {s.status === 'inactive' ? (
              <Button variant="fresh" icon={RotateCcw} disabled={locked} onClick={() => { patch({ status: 'active' }); log('staff.update', 'Kích hoạt lại', { status: 'inactive' }, { status: 'active' }); toast('Đã kích hoạt lại tài khoản') }}>Kích hoạt lại</Button>
            ) : (
              <Button variant="danger" icon={UserMinus} disabled={locked} title={protectedAcc ? 'Không thể cho nghỉ tài khoản Chủ tiệm' : undefined} onClick={() => setDeactOpen(true)}>Cho nghỉ</Button>
            )}
          </>
        }
      />

      {!manage && <Alert tone="info" className="mb-4">Bạn đang xem ở chế độ chỉ đọc — chỉ Chủ tiệm được chỉnh sửa.</Alert>}
      {protectedAcc && manage && <Alert tone="info" className="mb-4">Tài khoản Chủ tiệm luôn có toàn quyền — không đổi vai trò hay cho nghỉ tại đây.</Alert>}
      {s.status === 'inactive' && <Alert tone="warning" className="mb-4" title={`Đã nghỉ từ ${date(s.leftAt)}`}>{s.leftReason}</Alert>}

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <Tabs
            value={tab}
            onChange={setTab}
            tabs={[
              { id: 'profile', label: 'Hồ sơ', content: <ProfileTab key={s.id + s.name} s={s} onSave={saveProfile} disabled={disabled} /> },
              { id: 'role', label: 'Vai trò', content: <RoleTab key={s.role} s={s} onSave={saveRole} disabled={locked} /> },
              { id: 'activity', label: 'Hoạt động', content: <ActivityTab s={s} audit={audit} /> },
            ].filter(Boolean)}
          />
        </div>
        <div className="space-y-6">
          <Card>
            <div className="flex flex-col items-center text-center pb-4 border-b border-line">
              <Avatar name={s.name} size="lg" />
              <p className="font-semibold mt-2">{s.name}</p>
              <p className="text-xs text-ink-muted num">{s.phone}</p>
            </div>
            <KeyValue
              className="pt-4"
              items={[
                ['Vai trò', <RoleBadge key="r" role={s.role} />],
                ['Ngày vào làm', s.joined ? date(s.joined) : null],
                ['Đăng nhập gần nhất', s.lastLogin ? dateTime(s.lastLogin) : null],
              ]}
            />
          </Card>
        </div>
      </div>

      <ConfirmDialog
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="Đặt lại mật khẩu?"
        description={`Tạo mật khẩu tạm mới cho ${s.name}. Mật khẩu cũ hết hiệu lực; báo mật khẩu tạm cho nhân viên để đăng nhập.`}
        confirmLabel="Đặt lại"
        onConfirm={() => {
          setResetOpen(false)
          const temp = `fm${String(Date.now()).slice(-6)}`
          log('account.reset', 'Đặt lại mật khẩu', null, { passwordReset: true })
          toast(`Mật khẩu tạm của ${s.name}: ${temp}`)
        }}
      />
      <ReasonModal
        open={deactOpen}
        onClose={() => setDeactOpen(false)}
        danger
        title={`Cho nghỉ: ${s.name}`}
        description="Tài khoản không đăng nhập được nữa. Lịch sử thao tác vẫn được giữ."
        reasons={['Nghỉ việc theo nguyện vọng', 'Tạm nghỉ dài ngày', 'Kết thúc hợp đồng thời vụ', 'Vi phạm quy định']}
        confirmLabel="Cho nghỉ"
        onConfirm={({ reason, note }) => {
          setDeactOpen(false)
          patch({ status: 'inactive', leftAt: '2026-12-03', leftReason: note ? `${reason} — ${note}` : reason })
          log('staff.update', reason, { status: s.status }, { status: 'inactive' })
          toast(`${s.name} đã chuyển sang “Nghỉ”`)
        }}
      />
    </>
  )
}
