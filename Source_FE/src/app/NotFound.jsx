import { Link } from 'react-router-dom'
import { Button, EmptyState } from '@/components/ui'
import { MapPinOff } from 'lucide-react'

export default function NotFound({ standalone }) {
  return (
    <div className={standalone ? 'min-h-full flex items-center justify-center' : ''}>
      <EmptyState icon={MapPinOff} title="Không tìm thấy trang" description="Đường dẫn không tồn tại hoặc bạn không có quyền truy cập." action={<Link to="/"><Button variant="secondary">Về trang chính</Button></Link>} />
    </div>
  )
}
