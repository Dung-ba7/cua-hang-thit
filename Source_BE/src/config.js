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

  gmail: {
    user: env('GMAIL_SMTP_USER', ''),
    appPassword: env('GMAIL_APP_PASSWORD', '').replace(/\s+/g, ''),
    otpSecret: env('EMAIL_OTP_SECRET', ''),
  },

  // Kho ảnh S3-compatible chạy bằng MinIO trong Docker.
  minio: {
    endPoint: env('MINIO_ENDPOINT', 'localhost'),
    port: Number(env('MINIO_PORT', 9000)),
    useSSL: env('MINIO_USE_SSL', 'false') === 'true',
    accessKey: env('MINIO_ROOT_USER', 'minioadmin'),
    secretKey: env('MINIO_ROOT_PASSWORD', 'minioadmin'),
    bucket: env('MINIO_BUCKET', 'freshmeat'),
    publicUrl: env('MINIO_PUBLIC_URL', 'http://localhost:9000').replace(/\/$/, ''),
  },

  // Các địa chỉ FE được gọi API (cách nhau bằng dấu phẩy)
  corsOrigins: env('CORS_ORIGINS', 'http://localhost:5173,http://localhost:5174').split(',').map((s) => s.trim()),

  payos: {
    baseUrl: env('PAYOS_BASE_URL', 'https://api-merchant.payos.vn').replace(/\/+$/, ''),
    clientId: env('PAYOS_CLIENT_ID', ''),
    apiKey: env('PAYOS_API_KEY', ''),
    checksumKey: env('PAYOS_CHECKSUM_KEY', ''),
    storefrontUrl: env('STOREFRONT_URL', 'http://localhost:5174').replace(/\/+$/, ''),
    returnUrl: env('PAYOS_RETURN_URL', ''),
    cancelUrl: env('PAYOS_CANCEL_URL', ''),
    // Cho phép giả lập ghi nhận thanh toán VietQR xuống SQL Server khi chưa cấu hình khóa PayOS thật
    simulateWhenUnconfigured: env('PAYOS_SIMULATE', 'true') === 'true',
  },

  vietqr: {
    secret: env('VIETQR_SECRET', env('JWT_SECRET', 'freshmeat-vietqr-dev-secret')),
    qrTtlSeconds: Number(env('VIETQR_QR_TTL_SECONDS', 300)),
    orderTimeoutMinutes: Number(env('VIETQR_ORDER_TIMEOUT_MINUTES', 20)),
  },

  demoCustomer: {
    enabled: env('DEMO_CUSTOMER_LOGIN', process.env.NODE_ENV === 'production' ? 'false' : 'true') === 'true',
  },
}
