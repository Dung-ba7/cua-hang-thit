// Đọc cấu hình từ file .env (xem .env.example). Mọi module lấy cấu hình qua object `config`, không đọc process.env trực tiếp.
import dotenv from 'dotenv'

dotenv.config({ quiet: true })

const env = (key, fallback) => {
  const v = process.env[key]
  return v === undefined || v === '' ? fallback : v
}

export const config = {
  port: Number(env('PORT', 4000)),

  db: {
    server: env('DB_SERVER', 'localhost'),
    // Dùng MỘT trong hai: DB_PORT (mặc định 1433) hoặc DB_INSTANCE (ví dụ SQLEXPRESS, cần bật dịch vụ SQL Server Browser)
    port: env('DB_INSTANCE') ? undefined : Number(env('DB_PORT', 1433)),
    instanceName: env('DB_INSTANCE'),
    database: env('DB_NAME', 'FreshMeat'),
    user: env('DB_USER', 'sa'),
    password: env('DB_PASSWORD', ''),
    encrypt: env('DB_ENCRYPT', 'true') === 'true',
  },

  jwt: {
    secret: env('JWT_SECRET', 'freshmeat-dev-secret-doi-khi-trien-khai'),
    expiresIn: env('JWT_EXPIRES_IN', '12h'),
    rememberExpiresIn: env('JWT_REMEMBER_EXPIRES_IN', '30d'),
  },

  // Các địa chỉ FE được gọi API (cách nhau bằng dấu phẩy)
  corsOrigins: env('CORS_ORIGINS', 'http://localhost:5173,http://localhost:5174').split(',').map((s) => s.trim()),
}
