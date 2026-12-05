import { Outlet } from 'react-router-dom'

/** Trang công khai (truy xuất QR): một cột, mobile-first, không đăng nhập */
export default function PublicLayout() {
  return (
    <div className="min-h-full bg-canvas flex justify-center">
      <div className="w-full max-w-[480px] min-h-full bg-surface-muted">
        <Outlet />
      </div>
    </div>
  )
}
