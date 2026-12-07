import { useNavigate } from 'react-router-dom'
import { LockKeyhole, PlayCircle } from 'lucide-react'
import { Button } from '@/components/ui'

/** Màn chặn khi chưa có ca đang mở trên quầy */
export default function NoShiftPanel({ title = 'Chưa mở ca bán hàng', description = 'Mọi hóa đơn, thu/chi và hoàn tiền tại quầy phải gắn với một ca đang mở. Hãy mở ca và khai báo tiền đầu ca trước khi bán.' }) {
  const navigate = useNavigate()
  return (
    <div className="h-full flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-surface border border-line rounded-xl p-8 text-center shadow-pop">
        <div className="mx-auto size-16 rounded-full bg-warning-soft text-warning flex items-center justify-center mb-4">
          <LockKeyhole className="size-8" />
        </div>
        <h2 className="text-xl font-bold">{title}</h2>
        <p className="text-sm text-ink-muted mt-2">{description}</p>
        <Button size="pos" block icon={PlayCircle} className="mt-6" onClick={() => navigate('/pos/shift/open')}>
          Mở ca ngay
        </Button>
      </div>
    </div>
  )
}
