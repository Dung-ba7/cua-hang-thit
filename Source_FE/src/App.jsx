import { createBrowserRouter, RouterProvider } from 'react-router-dom'
import { HomeRedirect, RequireAuth, SessionProvider } from '@/lib/session'
import { PosProvider } from '@/lib/pos'
import { ToastProvider } from '@/components/ui'
import { MODULES } from '@/app/modules'
import AppLayout from '@/layouts/AppLayout'
import PosLayout from '@/layouts/PosLayout'
import ShipperLayout from '@/layouts/ShipperLayout'
import PublicLayout from '@/layouts/PublicLayout'
import AuthLayout from '@/layouts/AuthLayout'
import NotFound from '@/app/NotFound'

const collect = (surface) =>
  Object.values(MODULES)
    .flatMap((m) => m[surface] ?? [])
    .map(({ path, ...r }) => (path === '' ? { index: true, ...r } : { path, ...r }))

const router = createBrowserRouter([
  { path: '/', element: <HomeRedirect /> },
  { element: <AuthLayout />, children: collect('auth') },
  { path: '/app', element: <RequireAuth><AppLayout /></RequireAuth>, children: [...collect('app'), { path: '*', element: <NotFound /> }] },
  { path: '/pos', element: <RequireAuth><PosLayout /></RequireAuth>, children: collect('pos') },
  { path: '/shipper', element: <RequireAuth><ShipperLayout /></RequireAuth>, children: collect('shipper') },
  { element: <PublicLayout />, children: collect('public') },
  { path: '*', element: <NotFound standalone /> },
])

export default function App() {
  return (
    <SessionProvider>
      <PosProvider>
        <ToastProvider>
          <RouterProvider router={router} />
        </ToastProvider>
      </PosProvider>
    </SessionProvider>
  )
}
