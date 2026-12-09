import { SearchX } from 'lucide-react'
import { Button, EmptyState } from '@/components/ui'

export default function NotFound() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <EmptyState icon={SearchX} title="Không tìm thấy trang" description="Đường dẫn không tồn tại hoặc đã thay đổi." action={<Button to="/">Về trang chủ</Button>} />
    </div>
  )
}
