import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, KeyRound } from 'lucide-react'
import { Button } from '@/components/ui'
import Logo from '@/components/Logo'
import { api } from '@/lib/api'

/** Quên mật khẩu (bản đơn giản): nhân viên liên hệ cửa hàng để Quản trị hệ thống đặt lại mật khẩu trong màn Nhân viên. */
export default function ForgotPassword() {
  const navigate = useNavigate()
  const [contact, setContact] = useState(null)

  useEffect(() => {
    api.get('/auth/support').then(setContact).catch(() => setContact(null))
  }, [])

  return (
    <div>
      <div className="lg:hidden mb-8"><Logo /></div>
      <Link to="/login" className="inline-flex items-center gap-1 text-xs text-ink-muted hover:text-ink mb-6"><ArrowLeft className="size-3.5" /> Về đăng nhập</Link>
      <span className="size-12 rounded-full bg-canvas text-ink-muted flex items-center justify-center"><KeyRound className="size-6" /></span>
      <h1 className="text-2xl font-bold mt-4">Quên mật khẩu?</h1>
      <p className="text-sm text-ink-muted mt-2">
        Liên hệ <span className="font-medium text-ink">Quản trị hệ thống</span> để được đặt lại mật khẩu. Quản trị hệ thống đặt mật khẩu tạm trong mục <span className="font-medium text-ink">Nhân viên</span> và gửi lại cho bạn; lần đăng nhập sau bạn sẽ được yêu cầu đổi mật khẩu mới.
      </p>
      {contact?.phone && (
        <p className="text-sm mt-4">
          Điện thoại {contact.storeName || 'cửa hàng'}:{' '}
          <a href={`tel:${contact.phone}`} className="num font-medium text-info hover:underline">{contact.phone}</a>
        </p>
      )}
      <Button size="lg" block className="mt-6" onClick={() => navigate('/login')}>Về đăng nhập</Button>
    </div>
  )
}
