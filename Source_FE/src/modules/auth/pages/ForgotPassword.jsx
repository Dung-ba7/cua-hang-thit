import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, KeyRound } from 'lucide-react'
import { Button } from '@/components/ui'
import Logo from '@/components/Logo'
import { store } from '@/mocks/data'

/** Quên mật khẩu (bản đơn giản): nhân viên liên hệ Chủ tiệm để được đặt lại mật khẩu trong màn Nhân viên. */
export default function ForgotPassword() {
  const navigate = useNavigate()
  return (
    <div>
      <div className="lg:hidden mb-8"><Logo /></div>
      <Link to="/login" className="inline-flex items-center gap-1 text-xs text-ink-muted hover:text-ink mb-6"><ArrowLeft className="size-3.5" /> Về đăng nhập</Link>
      <span className="size-12 rounded-full bg-canvas text-ink-muted flex items-center justify-center"><KeyRound className="size-6" /></span>
      <h1 className="text-2xl font-bold mt-4">Quên mật khẩu?</h1>
      <p className="text-sm text-ink-muted mt-2">
        Liên hệ <span className="font-medium text-ink">Chủ tiệm</span> để được đặt lại mật khẩu. Chủ tiệm đặt mật khẩu mới trong mục <span className="font-medium text-ink">Nhân viên</span> và gửi lại cho bạn.
      </p>
      {store.phone && <p className="text-sm mt-4">Điện thoại cửa hàng: <a href={`tel:${store.phone.replace(/\s/g, '')}`} className="num font-medium text-info hover:underline">{store.phone}</a></p>}
      <Button size="lg" block className="mt-6" onClick={() => navigate('/login')}>Về đăng nhập</Button>
    </div>
  )
}
