import assert from 'node:assert/strict';
import { test } from 'node:test';

import { applyMigrations } from '../backend/src/config/database.js';
import {
  dropMigrationTables,
  expectRejected,
  migrationsDirectory,
  openTestDatabase,
  skipWithoutTestDatabase,
} from './helpers/sqlserver-test-database.js';

const seed = ['Thịt heo', 'Thịt bò', 'Thịt gà', 'Nội tạng', 'Sơ chế sẵn', 'Set lẩu và combo', 'Sản phẩm khác'];

test('category migration seeds defaults once without overwriting user changes', {
  concurrency: false,
  skip: skipWithoutTestDatabase,
}, async (t) => {
  const pool = await openTestDatabase(t);
  const names = async () =>
    (await pool.request().query('SELECT name FROM dbo.category ORDER BY id')).recordset.map((row) => row.name);

  try {
    await applyMigrations(pool, migrationsDirectory);
    assert.deepEqual(await names(), seed);

    // Chạy lặp: không nhân đôi.
    await applyMigrations(pool, migrationsDirectory);
    assert.deepEqual(await names(), seed);

    // Người dùng đổi tên danh mục mặc định: chạy lặp không tạo lại tên cũ và không ghi đè.
    await pool.request().query("UPDATE dbo.category SET name = N'Thịt heo Việt Nam' WHERE name = N'Thịt heo'");
    await applyMigrations(pool, migrationsDirectory);
    assert.deepEqual(await names(), ['Thịt heo Việt Nam', ...seed.slice(1)]);

    // Tên duy nhất không phân biệt hoa thường, kể cả khi trạng thái khác nhau.
    await expectRejected(pool, "INSERT INTO dbo.category (name, status) VALUES (N'SET LẨU VÀ COMBO', N'ngừng dùng')", 'UX_category_name');
    // Trạng thái ngoài hai giá trị quy định và tên quá 100 ký tự bị từ chối
    // (tên quá dài bị chặn bởi cột nvarchar(100) hoặc bởi CHECK, tùy thứ tự SQL Server xử lý).
    await expectRejected(pool, "INSERT INTO dbo.category (name, status) VALUES (N'Đồ uống', N'ẩn')", 'CK_category_status');
    await assert.rejects(
      pool.request().query(`INSERT INTO dbo.category (name, status) VALUES (N'${'a'.repeat(101)}', N'đang dùng')`),
      (error) => error.message.includes('CK_category_name_length') || error.message.includes('would be truncated'),
    );
    assert.equal((await names()).length, 7);
  } finally {
    await dropMigrationTables(pool);
  }
});
