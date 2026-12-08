import { Link } from 'react-router-dom'
import { ShieldX } from 'lucide-react'
import { Button, EmptyState } from '@/components/ui'
import { useSession } from '@/lib/session'

/** Trang chặn khi vai trò hiện tại không có quyền vào màn hình */
export default function Forbidden({ standalone }) {
  const { role, roleInfo, home } = useSession()
  // Quản trị hệ thống chỉ lo cấu hình; màn hình kinh doanh (đơn, tồn, doanh thu) dành cho Chủ tiệm / Staff
  const hint = role === 'admin' ? 'Màn hình nghiệp vụ bán hàng dành cho Chủ tiệm và Staff.' : 'Liên hệ Quản trị hệ thống nếu bạn cần được cấp quyền.'
  return (
    <div className={standalone ? 'min-h-full flex items-center justify-center p-6' : 'py-10'}>
      <EmptyState
        icon={ShieldX}
        title="Không có quyền truy cập"
        description={`Vai trò ${roleInfo?.label ?? ''} không được dùng màn hình này. ${hint}`}
        action={<Link to={home}><Button>Về trang chính</Button></Link>}
      />
    </div>
  )
}
