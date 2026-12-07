import { createBrowserRouter, RouterProvider } from 'react-router-dom'
import { HomeRedirect, RequireAuth, SessionProvider } from '@/lib/session'
import { ToastProvider } from '@/components/ui'
import { MODULES } from '@/app/modules'
import AppLayout from '@/layouts/AppLayout'
import ShipperLayout from '@/layouts/ShipperLayout'
import PublicLayout from '@/layouts/PublicLayout'
import AuthLayout from '@/layouts/AuthLayout'
import NotFound from '@/app/NotFound'
import Placeholder from '@/components/Placeholder'
import ShipperAccount from '@/modules/accounts/pages/ShipperAccount'

const collect = (surface) =>
  Object.values(MODULES)
    .flatMap((m) => m[surface] ?? [])
    .map(({ path, ...r }) => (path === '' ? { index: true, ...r } : { path, ...r }))

const router = createBrowserRouter([
  { path: '/', element: <HomeRedirect /> },
  { element: <AuthLayout />, children: collect('auth') },
  { path: '/app', element: <RequireAuth><AppLayout /></RequireAuth>, children: [{ index: true, element: <Placeholder title="Tổng quan" module="dashboard" /> }, ...collect('app'), { path: '*', element: <NotFound /> }] },
  { path: '/shipper', element: <RequireAuth><ShipperLayout /></RequireAuth>, children: [{ index: true, element: <Placeholder title="Đơn giao hàng" module="shipper" /> }, { path: 'account', element: <ShipperAccount /> }, ...collect('shipper')] },
  { element: <PublicLayout />, children: collect('public') },
  { path: '*', element: <NotFound standalone /> },
])

export default function App() {
  return (
    <SessionProvider>
      <ToastProvider>
        <RouterProvider router={router} />
      </ToastProvider>
    </SessionProvider>
  )
}
