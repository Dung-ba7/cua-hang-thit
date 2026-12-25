import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

import { openDatabase } from '../../backend/src/config/database.js';

export const migrationsDirectory = fileURLToPath(new URL('../../backend/migrations/', import.meta.url));

export const testConnectionString = process.env.SQLSERVER_TEST_CONNECTION_STRING;

export const skipWithoutTestDatabase = testConnectionString
  ? false
  : 'Set SQLSERVER_TEST_CONNECTION_STRING to a separate empty test database.';

// Bảng do các migration của repo tạo ra, xóa theo thứ tự phụ thuộc (con trước, cha sau).
const migrationTables = [
  'dbo.product_change_log',
  'dbo.product_document',
  'dbo.product',
  'dbo.category',
  'dbo.schema_migrations',
];

// Các test tích hợp SQL Server dùng chung một database test và chạy tuần tự qua
// `--test-concurrency=1`. Helper này mở pool, kiểm tra đúng database test; mỗi test tự dọn
// schema ở khối finally bằng dropMigrationTables để test kế tiếp nhận database trống.
export async function openTestDatabase(t) {
  const pool = await openDatabase({
    connectionString: testConnectionString,
    driver: process.env.SQLSERVER_TEST_DRIVER,
  });
  t.after(() => pool.close());

  const initial = await pool.request().query(`
    SELECT DB_NAME() AS databaseName,
      (SELECT COUNT(*) FROM sys.tables WHERE is_ms_shipped = 0) AS tableCount
  `);
  const { databaseName, tableCount } = initial.recordset[0];
  assert.match(databaseName, /test/i, 'Use a dedicated test database with test in its name');
  assert.equal(tableCount, 0, 'Use an empty database dedicated to this test');
  return pool;
}

export async function dropMigrationTables(pool) {
  await pool.request().batch(migrationTables.map((table) => `DROP TABLE IF EXISTS ${table};`).join('\n'));
}

export async function expectRejected(pool, sql, constraint) {
  await assert.rejects(pool.request().query(sql), (error) => error.message.includes(constraint));
}

// Chèn một hồ sơ sản phẩm hợp lệ tối thiểu (chưa có giá, tạm ngừng) và trả về dòng đã chèn.
export async function insertTestProduct(pool, overrides = {}) {
  const row = {
    code: 'BO-NAM',
    name: 'Thịt bò nạm',
    category_id: 2,
    product_type: 'thịt cắt',
    unit: 'kg',
    storage_type: 'mát',
    price: null,
    description: 'Thịt bò nạm tươi',
    origin: 'Đà Lạt',
    storage_instructions: 'Bảo quản lạnh 0–4°C',
    image_url: 'files/bo-nam.jpg',
    status: 'tạm ngừng',
    created_by: 1,
    updated_by: 1,
    ...overrides,
  };
  const request = pool.request();
  for (const [column, value] of Object.entries(row)) request.input(column, value);
  const result = await request.query(`
    INSERT INTO dbo.product (${Object.keys(row).join(', ')}, updated_at)
    OUTPUT inserted.id AS id
    VALUES (${Object.keys(row).map((column) => `@${column}`).join(', ')}, SYSUTCDATETIME())
  `);
  return result.recordset[0];
}
