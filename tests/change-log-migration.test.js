import assert from 'node:assert/strict';
import { test } from 'node:test';

import { applyMigrations } from '../backend/src/config/database.js';
import {
  dropMigrationTables,
  expectRejected,
  insertTestProduct,
  migrationsDirectory,
  openTestDatabase,
  skipWithoutTestDatabase,
} from './helpers/sqlserver-test-database.js';

const insertChangeLog = (pool, overrides = {}) => {
  const row = {
    product_id: 1,
    product_code: 'BO-NAM',
    product_name: 'Thịt bò nạm',
    change_type: 'tạo',
    changes: JSON.stringify([{ field: 'name', before: null, after: 'Thịt bò nạm' }]),
    reason: null,
    actor_id: 1,
    created_at: '2026-12-25T10:00:00',
    ...overrides,
  };
  const request = pool.request();
  for (const [column, value] of Object.entries(row)) request.input(column, value);
  return request.query(`
    INSERT INTO dbo.product_change_log (${Object.keys(row).join(', ')})
    VALUES (${Object.keys(row).map((column) => `@${column}`).join(', ')})
  `);
};

const readLogPage = (pool, where, offset) =>
  pool.request().query(`
    SELECT id, product_id, change_type, created_at
    FROM dbo.product_change_log
    WHERE ${where}
    ORDER BY created_at DESC, id DESC
    OFFSET ${offset} ROWS FETCH NEXT 20 ROWS ONLY
  `);

test('change log migration keeps immutable history with UC08 query support', {
  concurrency: false,
  skip: skipWithoutTestDatabase,
}, async (t) => {
  const pool = await openTestDatabase(t);

  try {
    await applyMigrations(pool, migrationsDirectory);

    // Không có khóa ngoại sang sản phẩm: lịch sử còn lại sau khi sản phẩm bị xóa (UC08-04).
    const foreignKeys = await pool.request().query(
      "SELECT name FROM sys.foreign_keys WHERE parent_object_id = OBJECT_ID(N'dbo.product_change_log')",
    );
    assert.deepEqual(foreignKeys.recordset, []);

    const product = await insertTestProduct(pool);
    const other = await insertTestProduct(pool, { code: 'HEO-BC', name: 'Ba chỉ heo', category_id: 1 });
    const productId = product.id;
    const otherId = other.id;

    await insertChangeLog(pool, { product_id: productId, change_type: 'tạo', created_at: '2026-12-25T10:00:00' });
    await insertChangeLog(pool, {
      product_id: productId,
      change_type: 'cập nhật',
      changes: JSON.stringify([{ field: 'description', before: 'Thịt bò nạm tươi', after: 'Thịt bò nạm tươi mỗi sáng' }]),
      created_at: '2026-12-25T11:00:00',
    });
    await insertChangeLog(pool, {
      product_id: productId,
      change_type: 'đổi trạng thái',
      changes: JSON.stringify([{ field: 'status', before: 'đang bán', after: 'tạm ngừng' }]),
      reason: 'Tạm nghỉ bán cuối tuần',
      actor_id: 2,
      created_at: '2026-12-25T12:00:00',
    });
    await insertChangeLog(pool, { product_id: otherId, product_code: 'HEO-BC', product_name: 'Ba chỉ heo', created_at: '2026-12-25T12:30:00' });

    // Loại thay đổi ngoài năm giá trị quy định và nội dung không phải JSON bị từ chối; lý do tùy chọn.
    await expectRejected(pool, `INSERT INTO dbo.product_change_log (product_id, product_code, product_name, change_type, changes, actor_id) VALUES (${productId}, 'BO-NAM', N'Thịt bò nạm', N'nháp', '[]', 1)`, 'CK_product_change_log_type');
    await expectRejected(pool, `INSERT INTO dbo.product_change_log (product_id, product_code, product_name, change_type, changes, actor_id) VALUES (${productId}, 'BO-NAM', N'Thịt bò nạm', N'tạo', 'không phải JSON', 1)`, 'CK_product_change_log_changes_json');
    await assert.rejects(
      insertChangeLog(pool, { product_id: productId, reason: 'a'.repeat(501) }),
      (error) => error.message.includes('would be truncated'),
    );

    // Xóa sản phẩm không làm mất lịch sử; bản chụp SKU/tên và tác nhân được giữ nguyên.
    await pool.request().query(`DELETE FROM dbo.product WHERE id = ${productId}`);
    const kept = await pool.request().query(`SELECT product_code, product_name, actor_id, reason FROM dbo.product_change_log WHERE product_id = ${productId} ORDER BY id`);
    assert.deepEqual(kept.recordset, [
      { product_code: 'BO-NAM', product_name: 'Thịt bò nạm', actor_id: 1, reason: null },
      { product_code: 'BO-NAM', product_name: 'Thịt bò nạm', actor_id: 1, reason: null },
      { product_code: 'BO-NAM', product_name: 'Thịt bò nạm', actor_id: 2, reason: 'Tạm nghỉ bán cuối tuần' },
    ]);

    // Nhật ký chỉ thêm: sửa và xóa bản ghi đều bị từ chối (UC08-05).
    await expectRejected(pool, `UPDATE dbo.product_change_log SET reason = N'Sửa lý do' WHERE product_id = ${productId}`, 'chỉ được thêm');
    await expectRejected(pool, `DELETE FROM dbo.product_change_log WHERE product_id = ${productId}`, 'chỉ được thêm');
    assert.equal((await pool.request().query('SELECT COUNT(*) AS count FROM dbo.product_change_log')).recordset[0].count, 4);

    // Lọc theo sản phẩm, loại thay đổi, khoảng thời gian; mới nhất trước (UC08-01, UC08-02).
    const filtered = await readLogPage(
      pool,
      `product_id = ${productId} AND change_type IN (N'cập nhật', N'đổi trạng thái')
       AND created_at >= '2026-12-25T10:30:00' AND created_at < '2026-12-25T13:00:00'`,
      0,
    );
    assert.deepEqual(filtered.recordset.map((row) => row.change_type), ['đổi trạng thái', 'cập nhật']);

    // Phân trang 20 dòng: 29 bản ghi chia thành 2 trang theo thứ tự thời điểm giảm dần (UC08-03).
    await pool.request().query(`
      INSERT INTO dbo.product_change_log (product_id, product_code, product_name, change_type, changes, actor_id, created_at)
      SELECT TOP (25) ${otherId}, 'HEO-BC', N'Ba chỉ heo', N'cập nhật', '[]', 1,
        DATEADD(minute, CAST(ROW_NUMBER() OVER (ORDER BY (SELECT NULL)) AS int), '2026-01-01T00:00:00')
      FROM sys.all_objects
    `);
    const pages = [(await readLogPage(pool, '1 = 1', 0)).recordset, (await readLogPage(pool, '1 = 1', 20)).recordset];
    assert.deepEqual(pages.map((page) => page.length), [20, 9]);
    const orderedAt = pages.flat().map((row) => row.created_at.getTime());
    assert.ok(orderedAt.every((time, index) => index === 0 || orderedAt[index - 1] >= time));

    // Chỉ mục phục vụ truy vấn lịch sử tồn tại.
    const indexes = (await pool.request().query(
      "SELECT name FROM sys.indexes WHERE object_id = OBJECT_ID(N'dbo.product_change_log') AND name IS NOT NULL",
    )).recordset.map((row) => row.name);
    for (const name of ['IX_product_change_log_created', 'IX_product_change_log_product']) {
      assert.equal(indexes.includes(name), true, `${name} must exist`);
    }
  } finally {
    await dropMigrationTables(pool);
  }
});
