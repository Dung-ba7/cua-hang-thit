import { createElement } from 'react'
import Placeholder from '@/components/Placeholder'
import auth from '@/modules/auth/routes'
import reports from '@/modules/reports/routes'

// Bản web-v02-dashboard: trang chủ của vai trò chưa có ở bản này → hiện trang "Đang dựng giao diện".
// File này được ghi đè ở các bản sau.
const upcoming = {
  app: [
    { path: 'store', element: createElement(Placeholder, { title: 'Thông tin & cấu hình cửa hàng', module: 'stores — có từ bản web-v03-store-config' }) },
  ],
}

// Đăng ký module có trong bản web-v02-dashboard. Thêm module mới: tạo modules/<id>/routes.jsx rồi thêm vào đây.
export const MODULES = { auth, reports, upcoming }
