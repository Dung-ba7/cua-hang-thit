import { useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { Alert, Badge, Button, Field, Input, Modal, Select, useToast } from '@/components/ui'
import { ROLES } from '@/lib/permissions'
import { useSession } from '@/lib/session'
import { generateTempPassword } from '../api'
import { ROLE_TONE } from '../mocks'

export function RoleBadge({ role }) {
  return <Badge tone={ROLE_TONE[role]} dot={false}>{ROLES[role]?.label ?? role}</Badge>
}

/** Vai trò mà người dùng hiện tại được phép gán */
export function assignableRoles(myRole) {
  // Quản trị hệ thống tạo tài khoản và gán mọi vai trò; các vai trò khác không quản lý tài khoản
  if (myRole === 'admin') return ['admin', 'owner', 'staff', 'shipper']
  return []
}

const EMPTY = { name: '', phone: '', email: '', role: 'staff', vehicle: '' }
const VEHICLES = ['Xe máy', 'Xe máy điện', 'Xe đạp điện', 'Xe tải nhỏ']

/**
 * Modal tạo tài khoản nhân viên — gọi POST /api/staff qua onSubmit(payload) (async).
 * Mật khẩu tạm sinh ở client, gửi kèm payload, trả về onCreated({ staff, tempPassword })
 * để trang mở hộp "hiện mật khẩu một lần". Lỗi API hiện toast danger và giữ modal mở.
 */
export function InviteModal({ open, onClose, onSubmit, onCreated }) {
  const { role: myRole } = useSession()
  const toast = useToast()
  const roles = assignableRoles(myRole)
  const fresh = () => ({ ...EMPTY, role: roles.includes('staff') ? 'staff' : roles[0] ?? 'staff' })
  const [form, setForm] = useState(fresh)
  const [touched, setTouched] = useState(false)
  const [busy, setBusy] = useState(false)
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }))
  const setRole = (r) => setForm((f) => ({ ...f, role: r, vehicle: r === 'shipper' ? f.vehicle : '' }))
  const isShipper = form.role === 'shipper'
  // BE bắt buộc SĐT 10 chữ số (ràng buộc CK_Staff_Phone) — bỏ khoảng trắng trước khi gửi
  const phone = form.phone.trim().replace(/\s/g, '')
  const errors = {
    name: !form.name.trim() && 'Nhập họ tên',
    phone: !/^0\d{9}$/.test(phone) && 'SĐT gồm 10 chữ số, bắt đầu bằng 0 (VD: 0903123456)',
    email: form.email.trim() && !/^\S+@\S+\.\S+$/.test(form.email.trim()) && 'Email không hợp lệ',
    vehicle: isShipper && !form.vehicle && 'Chọn phương tiện giao hàng',
  }
  const valid = !Object.values(errors).some(Boolean)

  const submit = async () => {
    setTouched(true)
    if (!valid || busy) return
    setBusy(true)
    const tempPassword = generateTempPassword()
    try {
      const staff = await onSubmit({
        fullName: form.name.trim(),
        phone,
        email: form.email.trim() || undefined,
        role: form.role,
        vehicle: isShipper ? form.vehicle : undefined,
        tempPassword,
      })
      setForm(fresh())
      setTouched(false)
      onCreated?.({ staff, tempPassword })
    } catch (err) {
      toast(err.message, 'danger')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={busy ? undefined : onClose}
      title="Thêm nhân viên"
      subtitle="Tạo tài khoản ngay bằng mật khẩu tạm — nhân viên đổi mật khẩu ở lần đăng nhập đầu tiên."
      footer={
        <>
          <Button variant="secondary" disabled={busy} onClick={onClose}>Hủy</Button>
          <Button loading={busy} onClick={submit}>Tạo tài khoản</Button>
        </>
      }
    >
      <div className="grid sm:grid-cols-2 gap-4">
        <Field label="Họ tên" required error={touched && errors.name} className="sm:col-span-2">
          <Input value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="VD: Nguyễn Văn An" autoFocus />
        </Field>
        <Field label="Số điện thoại" required error={touched && errors.phone} hint="Dùng để đăng nhập">
          <Input value={form.phone} onChange={(e) => set('phone', e.target.value)} placeholder="0903123456" inputMode="tel" />
        </Field>
        <Field label="Email" error={touched && errors.email} hint="Không bắt buộc">
          <Input value={form.email} onChange={(e) => set('email', e.target.value)} placeholder="ten@freshmeat.vn" type="email" />
        </Field>
        <Field label="Vai trò" required className="sm:col-span-2">
          <div className="grid grid-cols-2 gap-2">
            {roles.map((r) => (
              <button
                type="button"
                key={r}
                onClick={() => setRole(r)}
                className={`h-10 rounded-md border text-sm font-medium transition-colors ${form.role === r ? 'border-primary bg-primary-soft text-primary' : 'border-line hover:bg-surface-muted'}`}
              >
                {ROLES[r].label}
              </button>
            ))}
          </div>
        </Field>
        {isShipper && (
          <Field label="Phương tiện giao hàng" required error={touched && errors.vehicle} className="sm:col-span-2">
            <Select
              value={form.vehicle}
              onChange={(e) => set('vehicle', e.target.value)}
              placeholder="Chọn phương tiện"
              options={VEHICLES.map((v) => ({ value: v, label: v }))}
            />
          </Field>
        )}
      </div>
    </Modal>
  )
}

/** Hiện mật khẩu tạm đúng một lần sau khi tạo tài khoản, kèm nút sao chép. */
export function TempPasswordModal({ data, onClose }) {
  const { staff, tempPassword } = data ?? {}
  const toast = useToast()
  // "copied" gắn với mật khẩu đang hiện — đổi mật khẩu thì tự reset, không cần effect
  const [copiedFor, setCopiedFor] = useState(null)
  const copied = !!tempPassword && copiedFor === tempPassword
  if (!staff) return null

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(tempPassword)
      setCopiedFor(tempPassword)
      toast('Đã sao chép mật khẩu tạm')
    } catch {
      toast('Không sao chép được tự động — hãy chép thủ công', 'danger')
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      size="sm"
      title="Đã tạo tài khoản nhân viên"
      subtitle="Mật khẩu tạm chỉ hiển thị một lần duy nhất"
      footer={<Button onClick={onClose}>Đã gửi cho nhân viên</Button>}
    >
      <div className="space-y-4">
        <div className="rounded-lg border border-line bg-surface-muted px-4 py-3 text-sm space-y-1">
          <p><span className="text-ink-muted">Tài khoản: </span><span className="font-medium text-ink">{staff.name}</span></p>
          <p><span className="text-ink-muted">Đăng nhập bằng SĐT: </span><span className="num font-medium text-ink">{staff.phone}</span></p>
        </div>
        <div className="flex items-center gap-2">
          <code className="flex-1 rounded-lg border border-dashed border-primary/40 bg-primary-soft/40 px-4 py-3 text-center text-lg font-semibold tracking-wider num select-all">{tempPassword}</code>
          <Button variant="secondary" icon={copied ? Check : Copy} onClick={copy}>{copied ? 'Đã chép' : 'Sao chép'}</Button>
        </div>
        <Alert tone="warning" title="Mật khẩu chỉ hiển thị lần này">
          Gửi ngay cho nhân viên qua kênh riêng (SMS / Zalo / email). Hệ thống không lưu bản rõ — nếu mất, quản trị phải cấp lại.
        </Alert>
      </div>
    </Modal>
  )
}
