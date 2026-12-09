import { useEffect, useState } from 'react'
import { Badge, Button, Field, Input, Modal, Select } from '@/components/ui'
import { ROLES } from '@/lib/permissions'
import { useSession } from '@/lib/session'
import { AUDIT_LOG, ROLE_TONE, STAFF } from '../mocks'

// ===== Store cục bộ dùng chung giữa danh sách & chi tiết nhân viên (mô phỏng backend) =====
let staffState = STAFF
const staffListeners = new Set()
export function useStaffStore() {
  const [s, set] = useState(staffState)
  useEffect(() => {
    staffListeners.add(set)
    return () => staffListeners.delete(set)
  }, [])
  const update = (fn) => {
    staffState = typeof fn === 'function' ? fn(staffState) : fn
    staffListeners.forEach((l) => l(staffState))
  }
  return [s, update]
}

let auditState = AUDIT_LOG
const auditListeners = new Set()
export function useAuditStore() {
  const [s, set] = useState(auditState)
  useEffect(() => {
    auditListeners.add(set)
    return () => auditListeners.delete(set)
  }, [])
  const push = (entry) => {
    auditState = [{ id: `AL-${10425 + (auditState.length - AUDIT_LOG.length)}`, at: new Date('2026-12-03T09:00:00').toISOString().slice(0, 19), ip: '192.168.1.20', ...entry }, ...auditState]
    auditListeners.forEach((l) => l(auditState))
  }
  return [s, push]
}

export function RoleBadge({ role }) {
  return <Badge tone={ROLE_TONE[role]} dot={false}>{ROLES[role]?.label ?? role}</Badge>
}

/** Vai trò mà người dùng hiện tại được phép gán */
export function assignableRoles(myRole) {
  // Quản trị hệ thống tạo tài khoản và gán mọi vai trò; các vai trò khác không quản lý tài khoản
  if (myRole === 'admin') return ['admin', 'owner', 'staff', 'shipper']
  return []
}

const EMPTY = { name: '', phone: '', email: '', role: 'staff', via: 'sms' }

/** Modal mời / thêm nhân viên */
export function InviteModal({ open, onClose, onSubmit }) {
  const { role: myRole, storeId } = useSession()
  const roles = assignableRoles(myRole)
  const fresh = () => ({ ...EMPTY, role: roles.includes('staff') ? 'staff' : roles[0], stores: [storeId] })
  const [form, setForm] = useState(fresh)
  const [touched, setTouched] = useState(false)
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }))
  const errors = {
    name: !form.name.trim() && 'Nhập họ tên',
    phone: !/^0\d[\d ]{8,11}$/.test(form.phone.trim()) && 'SĐT không hợp lệ (VD: 0903 123 456)',
    email: form.email && !/^\S+@\S+\.\S+$/.test(form.email) && 'Email không hợp lệ',
  }
  const valid = !Object.values(errors).some(Boolean)
  const submit = () => {
    setTouched(true)
    if (!valid) return
    onSubmit(form)
    setForm(fresh())
    setTouched(false)
  }
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Thêm nhân viên"
      subtitle="Nhân viên nhận lời mời và tự đặt mật khẩu ở lần đăng nhập đầu."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Hủy</Button>
          <Button onClick={submit}>Gửi lời mời</Button>
        </>
      }
    >
      <div className="grid sm:grid-cols-2 gap-4">
        <Field label="Họ tên" required error={touched && errors.name} className="sm:col-span-2">
          <Input value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="VD: Nguyễn Văn An" autoFocus />
        </Field>
        <Field label="Số điện thoại" required error={touched && errors.phone}>
          <Input value={form.phone} onChange={(e) => set('phone', e.target.value)} placeholder="0903 123 456" inputMode="tel" />
        </Field>
        <Field label="Email" error={touched && errors.email} hint="Không bắt buộc">
          <Input value={form.email} onChange={(e) => set('email', e.target.value)} placeholder="ten@freshmeat.vn" type="email" />
        </Field>
        <Field label="Vai trò" required className="sm:col-span-2">
          <div className="grid grid-cols-2 gap-2">
            {roles.map((r) => {
              return (
                <button
                  type="button"
                  key={r}
                  onClick={() => set('role', r)}
                  className={`h-10 rounded-md border text-sm font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${form.role === r ? 'border-primary bg-primary-soft text-primary' : 'border-line hover:bg-surface-muted'}`}
                >
                  {ROLES[r].label}
                </button>
              )
            })}
          </div>
        </Field>
        <Field label="Gửi lời mời qua" className="sm:col-span-2">
          <Select value={form.via} onChange={(e) => set('via', e.target.value)} options={[{ value: 'sms', label: 'SMS tới số điện thoại' }, { value: 'zalo', label: 'Zalo ZNS' }, { value: 'email', label: 'Email', disabled: !form.email }]} />
        </Field>
      </div>
    </Modal>
  )
}
