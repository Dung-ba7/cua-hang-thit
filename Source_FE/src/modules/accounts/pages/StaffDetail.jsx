import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Loader2, RefreshCw, UserMinus, UserX } from 'lucide-react'
import { Alert, Avatar, Button, Card, CardHeader, EmptyState, KeyValue, PageHeader, ReasonModal, StatusBadge, useToast } from '@/components/ui'
import { useSession } from '@/lib/session'
import { useLoad } from '@/lib/useLoad'
import { date, dateTime } from '@/lib/format'
import { deactivateStaff, fetchStaff } from '../api'
import { STAFF_STATUS } from '../mocks'
import { RoleBadge } from '../components/shared'

const BREADCRUMBS = [{ label: 'Quản lý cửa hàng' }, { label: 'Nhân viên', to: '/app/staff' }]

export default function StaffDetail() {
  const { id } = useParams()
  const toast = useToast()
  const { can, user } = useSession()
  const { data, loading, error, reload } = useLoad(() => fetchStaff(), [])
  const [deactOpen, setDeactOpen] = useState(false)
  const [deactBusy, setDeactBusy] = useState(false)
  const s = (data ?? []).find((x) => String(x.id) === String(id))
  const manage = can('staff.manage')
  // Không tự cho nghỉ tài khoản của chính mình (tránh khóa mất quyền quản trị)
  const protectedAcc = !!s && s.id === user.id
  const locked = !manage || protectedAcc

  if (loading) {
    return (
      <>
        <PageHeader title="Nhân viên" breadcrumbs={BREADCRUMBS} />
        <Card>
          <div className="flex items-center justify-center gap-2 py-14 text-sm text-ink-muted">
            <Loader2 className="size-4 animate-spin" /> Đang tải hồ sơ nhân viên…
          </div>
        </Card>
      </>
    )
  }

  if (error) {
    return (
      <>
        <PageHeader title="Nhân viên" breadcrumbs={BREADCRUMBS} />
        <Card>
          <Alert
            tone="danger"
            title="Không tải được hồ sơ nhân viên"
            action={<Button size="sm" variant="secondary" icon={RefreshCw} onClick={reload}>Thử lại</Button>}
          >
            {error.message}
          </Alert>
        </Card>
      </>
    )
  }

  if (!s) {
    return (
      <>
        <PageHeader title="Nhân viên" breadcrumbs={[...BREADCRUMBS, { label: id }]} />
        <Card><EmptyState icon={UserX} title="Không tìm thấy nhân viên" description={`Không có tài khoản mã ${id}.`} action={<Link to="/app/staff" className="text-sm text-info">← Về danh sách</Link>} /></Card>
      </>
    )
  }

  const confirmDeactivate = async ({ reason, note }) => {
    if (deactBusy) return
    setDeactBusy(true)
    try {
      await deactivateStaff(s.id, { reason, note })
      setDeactOpen(false)
      await reload()
      toast(`${s.name} đã chuyển sang "Nghỉ". Tài khoản không đăng nhập được nữa.`)
    } catch (err) {
      toast(err.message, 'danger')
    } finally {
      setDeactBusy(false)
    }
  }

  return (
    <>
      <PageHeader
        title={s.name}
        breadcrumbs={[...BREADCRUMBS, { label: s.name }]}
        badge={<><RoleBadge role={s.role} /><StatusBadge map={STAFF_STATUS} value={s.status} /></>}
        actions={
          s.status !== 'inactive' && (
            <Button
              variant="danger"
              icon={UserMinus}
              loading={deactBusy}
              disabled={locked}
              title={protectedAcc ? 'Không thể tự cho nghỉ tài khoản của chính mình' : undefined}
              onClick={() => setDeactOpen(true)}
            >
              Cho nghỉ
            </Button>
          )
        }
      />

      {!manage && <Alert tone="info" className="mb-4">Bạn đang xem ở chế độ chỉ đọc — chỉ Quản trị hệ thống được thao tác.</Alert>}
      {manage && protectedAcc && <Alert tone="info" className="mb-4">Đây là tài khoản của bạn — không thể tự cho nghỉ tại đây.</Alert>}
      {s.status === 'inactive' && (
        <Alert tone="warning" className="mb-4" title={s.leftAt ? `Đã nghỉ từ ${date(s.leftAt)}` : 'Đã nghỉ'}>
          {s.leftReason ?? 'Không ghi lý do.'}
        </Alert>
      )}

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <Card>
            <CardHeader title="Thông tin cá nhân" subtitle="Hồ sơ lấy từ hệ thống (chỉ đọc)." />
            <KeyValue
              cols={2}
              items={[
                ['Họ tên', s.name],
                ['Số điện thoại', <span key="p" className="num">{s.phone}</span>],
                ['Email', s.email ?? null],
                ['Vai trò', <RoleBadge key="r" role={s.role} />],
                s.role === 'shipper' ? ['Phương tiện giao hàng', s.vehicle ?? null] : null,
                ['Ngày vào làm', s.joined ? date(s.joined) : null],
              ]}
            />
          </Card>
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
                ['Vai trò', <RoleBadge key="r2" role={s.role} />],
                ['Trạng thái', <StatusBadge key="st" map={STAFF_STATUS} value={s.status} />],
                ['Đăng nhập gần nhất', s.lastLogin ? dateTime(s.lastLogin) : null],
              ]}
            />
          </Card>
        </div>
      </div>

      <ReasonModal
        open={deactOpen}
        onClose={() => setDeactOpen(false)}
        onConfirm={confirmDeactivate}
        danger
        title={`Cho nghỉ: ${s.name}`}
        description="Tài khoản không đăng nhập được nữa. Lịch sử thao tác vẫn được giữ."
        reasons={['Nghỉ việc theo nguyện vọng', 'Tạm nghỉ dài ngày', 'Kết thúc hợp đồng thời vụ', 'Vi phạm quy định']}
        confirmLabel="Cho nghỉ"
      />
    </>
  )
}
