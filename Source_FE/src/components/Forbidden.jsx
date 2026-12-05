import { Link } from 'react-router-dom'
import { ShieldX } from 'lucide-react'
import { Button, EmptyState } from '@/components/ui'
import { useSession } from '@/lib/session'

/** Trang chặn khi vai trò hiện tại không có quyền vào màn hình */
export default function Forbidden({ standalone }) {
  const { roleInfo, home } = useSession()
  return (
    <div className={standalone ? 'min-h-full flex items-center justify-center p-6' : 'py-10'}>
      <EmptyState
        icon={ShieldX}
        title="Không có quyền truy cập"
        description={`Vai trò ${roleInfo?.label ?? ''} không được dùng màn hình này. Liên hệ Chủ tiệm nếu bạn cần được cấp quyền.`}
        action={<Link to={home}><Button>Về trang chính</Button></Link>}
      />
    </div>
  )
}
