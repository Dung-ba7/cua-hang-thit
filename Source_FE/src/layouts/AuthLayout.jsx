import { Outlet } from 'react-router-dom'
import { Scale, Soup, Truck } from 'lucide-react'
import Logo from '@/components/Logo'

export default function AuthLayout() {
  return (
    <div className="min-h-full grid lg:grid-cols-2">
      <div className="hidden lg:flex flex-col justify-between bg-sidebar text-sidebar-ink p-12">
        <Logo dark />
        <div>
          <h2 className="text-3xl font-bold text-white leading-tight">Thịt tươi cắt theo đơn —<br />giao tận nhà trong ngày.</h2>
          <ul className="mt-8 space-y-4 text-sm text-stone-300">
            <li className="flex gap-3"><Scale className="size-5 text-primary shrink-0" /> Chọn quy cách 300g / 500g / 1kg, giá cố định</li>
            <li className="flex gap-3"><Soup className="size-5 text-primary shrink-0" /> Set lẩu, combo trừ tồn theo từng thành phần</li>
            <li className="flex gap-3"><Truck className="size-5 text-primary shrink-0" /> Giao hàng lân cận, theo dõi tiền COD rõ ràng</li>
          </ul>
        </div>
        <p className="text-xs text-stone-500">© 2026 FreshMeat</p>
      </div>
      <div className="flex items-center justify-center p-6 bg-surface">
        <div className="w-full max-w-sm">
          <Outlet />
        </div>
      </div>
    </div>
  )
}
